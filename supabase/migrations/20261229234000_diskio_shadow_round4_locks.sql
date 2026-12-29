-- Round 4 locks (Angel GPT P0-R4-01..03), PR A addendum. Shadow only.
-- Scope: Unified Transactions Snapshot ONLY. App Stats, Honor Board,
-- User Light Totals, Donation Board are NOT covered by PR A and must not
-- cut over until their production dependency map is verified.
-- No production application without GATE 2 approval. Rollback at end.
set lock_timeout = '5s';
set statement_timeout = '120s';

-- P0-R4-01 backlog recovery safety: high backlog alone NEVER pauses the
-- worker that drains it. States: RUNNING, DRAINING (small oldest-first
-- batches), PAUSED (operator), CAPTURE_DISABLED, EMERGENCY_STOP.
-- Resource signals (IO/latency) throttle to DRAINING; only an explicit
-- resource emergency stops the worker, with operator recovery.
alter table public.stats_shadow_config
  add column if not exists shadow_state text not null default 'PAUSED',
  add column if not exists draining_batch integer not null default 50;

create or replace function public.shadow_set_state(_state text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if _state = 'RUNNING' then
    update public.stats_shadow_config set worker_enabled=true, capture_enabled=true,
      shadow_state='RUNNING', updated_at=now() where id;
  elsif _state = 'DRAINING' then
    update public.stats_shadow_config set worker_enabled=true,
      shadow_state='DRAINING', updated_at=now() where id;
  elsif _state = 'PAUSED' then
    update public.stats_shadow_config set worker_enabled=false,
      shadow_state='PAUSED', updated_at=now() where id;
  elsif _state = 'CAPTURE_DISABLED' then
    update public.stats_shadow_config set capture_enabled=false,
      shadow_trusted=false, shadow_state='CAPTURE_DISABLED', updated_at=now() where id;
  elsif _state = 'EMERGENCY_STOP' then
    update public.stats_shadow_config set worker_enabled=false, capture_enabled=false,
      shadow_trusted=false, shadow_state='EMERGENCY_STOP', updated_at=now() where id;
  else raise exception 'unknown shadow state: %', _state; end if;
end $$;
revoke execute on function public.shadow_set_state(text) from anon, authenticated, public;
grant execute on function public.shadow_set_state(text) to service_role;

-- Guardrail: backlog count/age -> DRAINING + alert, worker keeps draining.
-- _resource_emergency=true (IO balance/latency critical, supplied by
-- monitoring) -> EMERGENCY_STOP. Recovery: DRAINING auto-returns to
-- RUNNING once backlog is back within limits.
drop function if exists public.shadow_guardrail_check();
create or replace function public.shadow_guardrail_check(_resource_emergency boolean default false)
returns table(ok boolean, backlog_keys bigint, oldest_age_seconds bigint, action text)
language plpgsql security definer set search_path to 'public' as $$
declare cfg public.stats_shadow_config%rowtype; n bigint; age bigint;
begin
  select * into cfg from public.stats_shadow_config where id;
  select count(*), coalesce(extract(epoch from now()-min(enqueued_at))::bigint,0)
    into n, age from public.stats_dirty_keys;
  if _resource_emergency then
    perform public.shadow_set_state('EMERGENCY_STOP');
    return query select false, n, age, 'EMERGENCY_STOP_RESOURCE'::text;
  elsif n > cfg.max_backlog_keys or age > cfg.max_backlog_age_seconds then
    if cfg.shadow_state = 'RUNNING' then perform public.shadow_set_state('DRAINING'); end if;
    return query select false, n, age, 'DRAINING_BACKLOG_ALERT'::text;
  else
    if cfg.shadow_state = 'DRAINING' then perform public.shadow_set_state('RUNNING'); end if;
    return query select true, n, age, 'OK'::text;
  end if;
end $$;
revoke execute on function public.shadow_guardrail_check(boolean) from anon, authenticated, public;
grant execute on function public.shadow_guardrail_check(boolean) to service_role;

-- P0-R4-03 runtime guardrails: worker timeout from config (not hardcoded),
-- DRAINING caps batch, oldest-first order already guarantees priority.
-- Timeout aborts the whole worker transaction: snapshot writes roll back
-- and queue rows survive for retry (proven in isolated test).
create or replace function public.process_stats_dirty_keys(_batch integer default null)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare cfg public.stats_shadow_config%rowtype; claimed record;
  processed integer := 0; batch integer; cap integer; deadline timestamptz;
begin
  select * into cfg from public.stats_shadow_config where id;
  if not coalesce(cfg.worker_enabled,false) then return 0; end if;
  cap := case when cfg.shadow_state='DRAINING'
              then least(cfg.draining_batch, cfg.max_batch) else cfg.max_batch end;
  batch := greatest(1, least(coalesce(_batch, cap), cap));
  if not pg_try_advisory_xact_lock(hashtext('stats_dirty_worker')) then return 0; end if;
  perform set_config('statement_timeout',
    (greatest(1, cfg.max_worker_seconds) * 1000)::text, true);
  -- statement_timeout timer starts at caller statement start, so the cron
  -- caller must also SET statement_timeout before calling; in-loop deadline
  -- below is the in-function backstop that aborts and rolls back.
  deadline := clock_timestamp() + make_interval(secs => greatest(1, cfg.max_worker_seconds));
  for claimed in
    select scope, dirty_key, version, generation from public.stats_dirty_keys
    where scope='unified_source' order by enqueued_at limit batch
  loop
    delete from public.unified_transactions_snapshot s
    where s.source_table || ':' || s.source_id = claimed.dirty_key;
    insert into public.unified_transactions_snapshot
    select * from public.v_unified_transactions_primary v
    where v.source_table || ':' || v.source_id = claimed.dirty_key;
    delete from public.stats_dirty_keys
    where scope=claimed.scope and dirty_key=claimed.dirty_key
      and version=claimed.version and generation=claimed.generation;
    processed := processed + 1;
    if clock_timestamp() > deadline then
      raise exception 'shadow worker deadline exceeded (%s)', cfg.max_worker_seconds;
    end if;
  end loop;
  return processed;
end $$;
revoke execute on function public.process_stats_dirty_keys(integer) from anon, authenticated, public;
grant execute on function public.process_stats_dirty_keys(integer) to service_role;

-- Rollback (manual, approved): restore shadow_set_state,
-- shadow_guardrail_check() and process_stats_dirty_keys from round 3
-- migration; drop shadow_state and draining_batch columns.
