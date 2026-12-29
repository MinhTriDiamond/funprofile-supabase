-- Round 3 locks (Angel GPT P0-R3-01..06), PR A addendum. Shadow only.
-- No production application without GATE 2 approval. Rollback at end.
set lock_timeout = '5s';
set statement_timeout = '120s';

-- P0-R3-01 ABA guard: every queue row generation is globally unique, so a
-- key deleted and recreated during worker processing can never match the
-- version the worker claimed.
create sequence if not exists public.stats_dirty_generation_seq;
alter table public.stats_dirty_keys
  add column if not exists generation bigint
  not null default nextval('public.stats_dirty_generation_seq');
revoke all on sequence public.stats_dirty_generation_seq from anon, authenticated, public;
grant usage, select on sequence public.stats_dirty_generation_seq to service_role;

create or replace function public.enqueue_stats_dirty(_scope text, _key text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if _key is null or _key = '' then return; end if;
  if not coalesce((select capture_enabled from public.stats_shadow_config where id), true) then
    update public.stats_shadow_config set shadow_trusted = false, updated_at = now() where id;
    return;
  end if;
  insert into public.stats_dirty_keys(scope, dirty_key, generation)
  values (_scope, _key, nextval('public.stats_dirty_generation_seq'))
  on conflict (scope, dirty_key)
  do update set version = public.stats_dirty_keys.version + 1, enqueued_at = now();
end $$;
revoke execute on function public.enqueue_stats_dirty(text, text) from anon, authenticated, public;
grant execute on function public.enqueue_stats_dirty(text, text) to service_role;

-- Worker delete now matches generation AND version (ABA-safe).
create or replace function public.process_stats_dirty_keys(_batch integer default null)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare
  cfg public.stats_shadow_config%rowtype;
  claimed record; processed integer := 0; batch integer;
begin
  select * into cfg from public.stats_shadow_config where id;
  if not coalesce(cfg.worker_enabled, false) then return 0; end if;
  batch := greatest(1, least(coalesce(_batch, cfg.max_batch), cfg.max_batch));
  if not pg_try_advisory_xact_lock(hashtext('stats_dirty_worker')) then return 0; end if;
  set local statement_timeout = '60s';
  for claimed in
    select scope, dirty_key, version, generation from public.stats_dirty_keys
    where scope = 'unified_source' order by enqueued_at limit batch
  loop
    delete from public.unified_transactions_snapshot s
    where s.source_table || ':' || s.source_id = claimed.dirty_key;
    insert into public.unified_transactions_snapshot
    select * from public.v_unified_transactions_primary v
    where v.source_table || ':' || v.source_id = claimed.dirty_key;
    delete from public.stats_dirty_keys
    where scope = claimed.scope and dirty_key = claimed.dirty_key
      and version = claimed.version and generation = claimed.generation;
    processed := processed + 1;
  end loop;
  return processed;
end $$;
revoke execute on function public.process_stats_dirty_keys(integer) from anon, authenticated, public;
grant execute on function public.process_stats_dirty_keys(integer) to service_role;

-- P0-R3-02 reconciliation states: integrity_diff = 0 is NOT a pass while
-- pending or recheck rows remain. Pass requires matched = all, pending = 0,
-- recheck = 0, integrity_mismatch = 0, backlog age within limit.
create or replace function public.shadow_reconcile_states(_backlog_max_age_seconds integer default 900)
returns table(matched bigint, pending bigint, integrity_mismatch bigint,
              recheck_required bigint, oldest_backlog_age_seconds bigint,
              pass boolean)
language plpgsql security definer set search_path to 'public' as $$
declare cfg public.stats_shadow_config%rowtype;
begin
  select * into cfg from public.stats_shadow_config where id;
  if cfg.last_reconcile_at is not null
     and cfg.last_reconcile_at > now() - make_interval(secs => cfg.reconcile_min_interval_seconds) then
    raise exception 'shadow reconcile rate limited, min interval %s', cfg.reconcile_min_interval_seconds;
  end if;
  update public.stats_shadow_config set last_reconcile_at = now(), updated_at = now() where id;
  return query
  with snap as (
    select source_table || ':' || source_id as k, md5(s::text) as h
    from public.unified_transactions_snapshot s),
  src as (
    select source_table || ':' || source_id as k, md5(v::text) as h
    from public.v_unified_transactions_primary v),
  classified as (
    select coalesce(snap.k, src.k) as k,
      case
        when snap.h is not distinct from src.h then 'MATCHED'
        when exists (select 1 from public.stats_dirty_keys q
                     where q.scope = 'unified_source'
                       and q.dirty_key = coalesce(snap.k, src.k)
                       and q.enqueued_at > now() - make_interval(secs => _backlog_max_age_seconds))
          then 'PENDING'
        when exists (select 1 from public.stats_dirty_keys q
                     where q.scope = 'unified_source'
                       and q.dirty_key = coalesce(snap.k, src.k))
          then 'RECHECK_REQUIRED'
        else 'INTEGRITY_MISMATCH' end as state
    from snap full join src on snap.k = src.k),
  backlog as (
    select coalesce(extract(epoch from now() - min(enqueued_at))::bigint, 0) as age
    from public.stats_dirty_keys where scope = 'unified_source')
  select
    count(*) filter (where state = 'MATCHED'),
    count(*) filter (where state = 'PENDING'),
    count(*) filter (where state = 'INTEGRITY_MISMATCH'),
    count(*) filter (where state = 'RECHECK_REQUIRED'),
    (select age from backlog),
    (count(*) filter (where state <> 'MATCHED') = 0
     and (select age from backlog) <= _backlog_max_age_seconds)
  from classified;
end $$;
revoke execute on function public.shadow_reconcile_states(integer) from anon, authenticated, public;
grant execute on function public.shadow_reconcile_states(integer) to service_role;

-- P0-R3-04 kill switch semantics, three distinct states:
-- PAUSED: no new worker run, capture continues, queue preserved.
-- CAPTURE_DISABLED: capture stops, shadow_trusted = false, resync required.
-- EMERGENCY_STOP: worker paused + capture disabled + untrusted; cancelling a
-- running backend is an operator action (pg_cancel_backend by admin), a
-- config flag alone never claims to stop an executing transaction.
create or replace function public.shadow_set_state(_state text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if _state = 'RUNNING' then
    update public.stats_shadow_config
    set worker_enabled = true, capture_enabled = true, updated_at = now() where id;
  elsif _state = 'PAUSED' then
    update public.stats_shadow_config
    set worker_enabled = false, updated_at = now() where id;
  elsif _state = 'CAPTURE_DISABLED' then
    update public.stats_shadow_config
    set capture_enabled = false, shadow_trusted = false, updated_at = now() where id;
  elsif _state = 'EMERGENCY_STOP' then
    update public.stats_shadow_config
    set worker_enabled = false, capture_enabled = false,
        shadow_trusted = false, updated_at = now() where id;
  else
    raise exception 'unknown shadow state: %', _state;
  end if;
end $$;
revoke execute on function public.shadow_set_state(text) from anon, authenticated, public;
grant execute on function public.shadow_set_state(text) to service_role;

-- P0-R3-05 measurable guardrails: thresholds in config, auto-pause check
-- callable by cron before each worker run. Baseline numbers recorded in
-- evidence report; thresholds are starting values for GATE 2 tuning.
alter table public.stats_shadow_config
  add column if not exists max_backlog_keys bigint not null default 50000,
  add column if not exists max_backlog_age_seconds integer not null default 1800,
  add column if not exists max_worker_seconds integer not null default 60;

create or replace function public.shadow_guardrail_check()
returns table(ok boolean, backlog_keys bigint, oldest_age_seconds bigint, action text)
language plpgsql security definer set search_path to 'public' as $$
declare cfg public.stats_shadow_config%rowtype; n bigint; age bigint;
begin
  select * into cfg from public.stats_shadow_config where id;
  select count(*), coalesce(extract(epoch from now() - min(enqueued_at))::bigint, 0)
    into n, age from public.stats_dirty_keys;
  if n > cfg.max_backlog_keys or age > cfg.max_backlog_age_seconds then
    update public.stats_shadow_config set worker_enabled = false, updated_at = now() where id;
    return query select false, n, age, 'AUTO_PAUSED_BACKLOG_LIMIT'::text;
  else
    return query select true, n, age, 'OK'::text;
  end if;
end $$;
revoke execute on function public.shadow_guardrail_check() from anon, authenticated, public;
grant execute on function public.shadow_guardrail_check() to service_role;

-- Rollback (manual, approved): drop functions shadow_guardrail_check,
-- shadow_set_state, shadow_reconcile_states; restore process_stats_dirty_keys
-- and enqueue_stats_dirty from PR A migration; drop generation column and
-- sequence; drop guardrail columns. Full refresh never changed.
