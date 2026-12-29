-- PR A: Disk IO shadow infrastructure (29/12/2026, Angel GPT round 2, 8 SHADOW locks)
-- Shadow only: does NOT change read source, full-refresh jobs or cron schedules.
-- Production application requires separate Tri approval (GATE 2). Rollback at end.
set lock_timeout = '5s';
set statement_timeout = '120s';

-- SHADOW-06: kill switch + resource guardrails config (service_role only)
create table if not exists public.stats_shadow_config (
  id boolean primary key default true check (id),
  worker_enabled boolean not null default false,
  capture_enabled boolean not null default true,
  max_batch integer not null default 500 check (max_batch between 1 and 5000),
  reconcile_min_interval_seconds integer not null default 3600
    check (reconcile_min_interval_seconds >= 900),
  last_reconcile_at timestamptz,
  shadow_trusted boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.stats_shadow_config (id) values (true) on conflict (id) do nothing;
alter table public.stats_shadow_config enable row level security;
revoke all on public.stats_shadow_config from anon, authenticated, public;
grant select, update on public.stats_shadow_config to service_role;

-- Dirty-key queue: version guards changes arriving during worker processing (SHADOW-02)
create table if not exists public.stats_dirty_keys (
  scope text not null,
  dirty_key text not null,
  version bigint not null default 1,
  enqueued_at timestamptz not null default now(),
  primary key (scope, dirty_key)
);
alter table public.stats_dirty_keys enable row level security;
revoke all on public.stats_dirty_keys from anon, authenticated, public;
grant all on public.stats_dirty_keys to service_role;

-- Backfill cursor state (SHADOW-03): batched, resumable, never one huge transaction
create table if not exists public.stats_shadow_backfill_state (
  source_table text primary key,
  last_id text,
  rows_enqueued bigint not null default 0,
  done boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.stats_shadow_backfill_state enable row level security;
revoke all on public.stats_shadow_backfill_state from anon, authenticated, public;
grant all on public.stats_shadow_backfill_state to service_role;

create or replace function public.enqueue_stats_dirty(_scope text, _key text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if _key is null or _key = '' then return; end if;
  if not coalesce((select capture_enabled from public.stats_shadow_config where id), true) then
    -- Capture disabled: shadow can no longer be trusted until resync (SHADOW-06)
    update public.stats_shadow_config set shadow_trusted = false, updated_at = now() where id;
    return;
  end if;
  insert into public.stats_dirty_keys(scope, dirty_key) values (_scope, _key)
  on conflict (scope, dirty_key)
  do update set version = public.stats_dirty_keys.version + 1, enqueued_at = now();
end $$;
revoke execute on function public.enqueue_stats_dirty(text, text) from anon, authenticated, public;
grant execute on function public.enqueue_stats_dirty(text, text) to service_role;

-- Capture OLD and NEW (SHADOW-02/P0-02): party changes, historical edits, deletes
create or replace function public.trg_enqueue_stats_dirty()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.enqueue_stats_dirty('unified_source', tg_table_name || ':' || old.id::text);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.enqueue_stats_dirty('unified_source', tg_table_name || ':' || new.id::text);
  end if;
  return coalesce(new, old);
end $$;
revoke execute on function public.trg_enqueue_stats_dirty() from anon, authenticated, public;

do $$
declare t text;
begin
  foreach t in array array['donations','transactions','wallet_transfers','swap_transactions','light_actions']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists trg_stats_dirty on public.%I', t);
      execute format(
        'create trigger trg_stats_dirty after insert or update or delete on public.%I
         for each row execute function public.trg_enqueue_stats_dirty()', t);
    end if;
  end loop;
end $$;

create index if not exists idx_uts_source_key
  on public.unified_transactions_snapshot (source_table, source_id);

-- Worker: advisory lock vs concurrent workers, bounded batch, kill switch,
-- no row lock held on queue rows so user transactions never wait on the worker;
-- version check keeps keys changed mid-processing for the next run (SHADOW-02/04/06).
-- Crash or rollback leaves queue intact (same transaction) (SHADOW-04 idempotency).
create or replace function public.process_stats_dirty_keys(_batch integer default null)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare
  cfg public.stats_shadow_config%rowtype;
  claimed record;
  processed integer := 0;
  batch integer;
begin
  select * into cfg from public.stats_shadow_config where id;
  if not coalesce(cfg.worker_enabled, false) then return 0; end if;
  batch := greatest(1, least(coalesce(_batch, cfg.max_batch), cfg.max_batch));
  if not pg_try_advisory_xact_lock(hashtext('stats_dirty_worker')) then return 0; end if;
  set local statement_timeout = '60s';
  for claimed in
    select scope, dirty_key, version from public.stats_dirty_keys
    where scope = 'unified_source' order by enqueued_at limit batch
  loop
    delete from public.unified_transactions_snapshot s
    where s.source_table || ':' || s.source_id = claimed.dirty_key;
    insert into public.unified_transactions_snapshot
    select * from public.v_unified_transactions_primary v
    where v.source_table || ':' || v.source_id = claimed.dirty_key;
    delete from public.stats_dirty_keys
    where scope = claimed.scope and dirty_key = claimed.dirty_key
      and version = claimed.version;
    processed := processed + 1;
  end loop;
  return processed;
end $$;
revoke execute on function public.process_stats_dirty_keys(integer) from anon, authenticated, public;
grant execute on function public.process_stats_dirty_keys(integer) to service_role;

-- Batched backfill: enqueue source ids after cursor; capture stays on so
-- concurrent changes are kept and worker results are never overwritten by
-- stale backfill (backfill only enqueues keys, worker recomputes from source).
create or replace function public.shadow_backfill_enqueue(_table text, _batch integer default 1000)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare
  cur text; n integer := 0; r record;
begin
  if _table not in ('donations','transactions','wallet_transfers','swap_transactions','light_actions') then
    raise exception 'table not allowed for shadow backfill: %', _table;
  end if;
  insert into public.stats_shadow_backfill_state(source_table) values (_table)
  on conflict (source_table) do nothing;
  select last_id into cur from public.stats_shadow_backfill_state where source_table = _table;
  for r in execute format(
    'select id::text as id from public.%I where ($1 is null or id::text > $1) order by id::text limit $2',
    _table) using cur, greatest(1, least(coalesce(_batch,1000), 5000))
  loop
    perform public.enqueue_stats_dirty('unified_source', _table || ':' || r.id);
    cur := r.id; n := n + 1;
  end loop;
  update public.stats_shadow_backfill_state
  set last_id = cur, rows_enqueued = rows_enqueued + n,
      done = (n = 0), updated_at = now()
  where source_table = _table;
  return n;
end $$;
revoke execute on function public.shadow_backfill_enqueue(text, integer) from anon, authenticated, public;
grant execute on function public.shadow_backfill_enqueue(text, integer) to service_role;

create or replace function public.stats_dirty_backlog()
returns table(scope text, pending bigint, oldest timestamptz)
language sql security definer set search_path to 'public' as $$
  select scope, count(*), min(enqueued_at) from public.stats_dirty_keys group by scope;
$$;
revoke execute on function public.stats_dirty_backlog() from anon, authenticated, public;
grant execute on function public.stats_dirty_backlog() to service_role;

-- Granular reconciliation (SHADOW-04/05): full-row hash comparison, classified.
-- Keys still queued = freshness/backlog difference; mismatched rows whose key
-- is NOT queued = integrity difference (acceptance threshold: 0).
-- Rate limited so reconciliation itself cannot recreate the IO problem.
create or replace function public.shadow_reconcile_unified_snapshot()
returns table(snapshot_rows bigint, view_rows bigint, queued_keys bigint,
              freshness_diff bigint, integrity_diff bigint)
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
    select source_table || ':' || source_id as k,
           md5(s::text) as h from public.unified_transactions_snapshot s),
  src as (
    select source_table || ':' || source_id as k,
           md5(v::text) as h from public.v_unified_transactions_primary v),
  diff as (
    select coalesce(snap.k, src.k) as k
    from snap full join src on snap.k = src.k
    where snap.h is distinct from src.h)
  select (select count(*) from snap), (select count(*) from src),
         (select count(*) from public.stats_dirty_keys where scope = 'unified_source'),
         (select count(*) from diff d where exists (
            select 1 from public.stats_dirty_keys q
            where q.scope = 'unified_source' and q.dirty_key = d.k)),
         (select count(*) from diff d where not exists (
            select 1 from public.stats_dirty_keys q
            where q.scope = 'unified_source' and q.dirty_key = d.k));
end $$;
revoke execute on function public.shadow_reconcile_unified_snapshot() from anon, authenticated, public;
grant execute on function public.shadow_reconcile_unified_snapshot() to service_role;

-- Kill switch helper (SHADOW-06): pause worker/backfill/reconcile instantly,
-- main traffic and full refresh untouched.
create or replace function public.shadow_kill_switch(_pause boolean)
returns void language sql security definer set search_path to 'public' as $$
  update public.stats_shadow_config
  set worker_enabled = not _pause, updated_at = now() where id;
$$;
revoke execute on function public.shadow_kill_switch(boolean) from anon, authenticated, public;
grant execute on function public.shadow_kill_switch(boolean) to service_role;

-- Rollback (manual, approved): drop triggers trg_stats_dirty on the 5 source
-- tables; drop functions process_stats_dirty_keys, shadow_backfill_enqueue,
-- shadow_reconcile_unified_snapshot, stats_dirty_backlog, shadow_kill_switch,
-- trg_enqueue_stats_dirty, enqueue_stats_dirty; drop tables stats_dirty_keys,
-- stats_shadow_backfill_state, stats_shadow_config. Full refresh never changed.
