-- PR A: Disk IO shadow infrastructure, CONSOLIDATED (29/12/2026)
-- Angel GPT rounds 1-8 (FINAL-01..05). Scope: Unified Transactions Snapshot ONLY.
-- App Stats, Honor Board, User Light Totals, Donation Board NOT covered.
--
-- R6-01 TRUE SHADOW ISOLATION: worker writes ONLY to
-- public.unified_transactions_snapshot_shadow. PR A never writes the live
-- public.unified_transactions_snapshot, never changes read source, full
-- refresh jobs or cron schedules. Cutover is PR B, separately approved.
-- R6-02 MIGRATION CHAIN: the four earlier shadow migrations were never
-- applied anywhere; they are consolidated into this single migration so
-- the chain applies cleanly from scratch (no return-type conflicts).
-- Production application requires GATE 2 approval. Rollback at end.
set lock_timeout = '5s';
set statement_timeout = '120s';

-- Config: single state machine (R6-05). shadow_state is the only source of
-- truth; worker_enabled/capture_enabled are derived flags kept in sync
-- exclusively by shadow_set_state(). No other function toggles them.
create table if not exists public.stats_shadow_config (
  id boolean primary key default true check (id),
  shadow_state text not null default 'PAUSED'
    check (shadow_state in ('RUNNING','DRAINING','PAUSED','CAPTURE_DISABLED','EMERGENCY_STOP')),
  worker_enabled boolean not null default false,
  capture_enabled boolean not null default true,
  capture_gap boolean not null default false,
  resync_pending boolean not null default false,
  shadow_trusted boolean not null default false,
  max_batch integer not null default 500 check (max_batch between 1 and 5000),
  draining_batch integer not null default 50 check (draining_batch between 1 and 5000),
  max_backlog_keys bigint not null default 50000,
  max_backlog_age_seconds integer not null default 1800,
  max_worker_seconds integer not null default 60,
  reconcile_min_interval_seconds integer not null default 3600
    check (reconcile_min_interval_seconds >= 900),
  last_reconcile_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.stats_shadow_config (id) values (true) on conflict (id) do nothing;
alter table public.stats_shadow_config enable row level security;
revoke all on public.stats_shadow_config from anon, authenticated, public;
grant select, update on public.stats_shadow_config to service_role;

-- Dirty-key queue with STRUCTURED source key (R6-06): source_table and
-- source_id are separate columns so worker predicates use the composite
-- index directly, never string concatenation.
-- first_enqueued_at never resets while a key is pending (R6-04 backlog age
-- integrity, oldest-first cannot starve); last_changed_at tracks updates.
-- generation is globally unique per queue-row lifetime (ABA guard).
create sequence if not exists public.stats_dirty_generation_seq;
revoke all on sequence public.stats_dirty_generation_seq from anon, authenticated, public;
grant usage, select on sequence public.stats_dirty_generation_seq to service_role;

create table if not exists public.stats_dirty_keys (
  scope text not null,
  source_table text not null,
  source_id text not null,
  version bigint not null default 1,
  generation bigint not null default nextval('public.stats_dirty_generation_seq'),
  first_enqueued_at timestamptz not null default now(),
  last_changed_at timestamptz not null default now(),
  primary key (scope, source_table, source_id)
);
create index if not exists idx_stats_dirty_keys_age
  on public.stats_dirty_keys (scope, first_enqueued_at);
alter table public.stats_dirty_keys enable row level security;
revoke all on public.stats_dirty_keys from anon, authenticated, public;
grant all on public.stats_dirty_keys to service_role;

-- Backfill cursor state: batched, resumable, never one huge transaction.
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

-- TRUE SHADOW TABLE (R6-01): independent copy of the live snapshot shape.
-- Worker, indexes and reconciliation touch ONLY this table.
create table if not exists public.unified_transactions_snapshot_shadow
  (like public.unified_transactions_snapshot including defaults);
create index if not exists idx_uts_shadow_source_key
  on public.unified_transactions_snapshot_shadow (source_table, source_id);
alter table public.unified_transactions_snapshot_shadow enable row level security;
revoke all on public.unified_transactions_snapshot_shadow from anon, authenticated, public;
grant all on public.unified_transactions_snapshot_shadow to service_role;

-- Unified state machine (R6-05). States:
-- RUNNING: worker + capture on. DRAINING: worker on, small oldest-first
-- batches, capture on. PAUSED: no new worker run, capture continues, queue
-- preserved. CAPTURE_DISABLED: capture off AND worker off, capture_gap set,
-- shadow untrusted until resync. EMERGENCY_STOP: worker off, capture off,
-- untrusted; cancelling a running backend is an operator action
-- (pg_cancel_backend), a config flag never stops an executing transaction.
-- Returning to RUNNING never restores shadow_trusted by itself; only a
-- passing reconciliation after full resync does (R6-03/R6-05).
create or replace function public.shadow_set_state(_state text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if _state = 'RUNNING' then
    update public.stats_shadow_config set shadow_state='RUNNING',
      worker_enabled=true, capture_enabled=true, updated_at=now() where id;
  elsif _state = 'DRAINING' then
    update public.stats_shadow_config set shadow_state='DRAINING',
      worker_enabled=true, capture_enabled=true, updated_at=now() where id;
  elsif _state = 'PAUSED' then
    update public.stats_shadow_config set shadow_state='PAUSED',
      worker_enabled=false, updated_at=now() where id;
  elsif _state = 'CAPTURE_DISABLED' then
    update public.stats_shadow_config set shadow_state='CAPTURE_DISABLED',
      worker_enabled=false, capture_enabled=false, capture_gap=true,
      resync_pending=false,
      shadow_trusted=false, updated_at=now() where id;
  elsif _state = 'EMERGENCY_STOP' then
    update public.stats_shadow_config set shadow_state='EMERGENCY_STOP',
      worker_enabled=false, capture_enabled=false, capture_gap=true,
      resync_pending=false,
      shadow_trusted=false, updated_at=now() where id;
  else raise exception 'unknown shadow state: %', _state; end if;
end $$;
revoke execute on function public.shadow_set_state(text) from anon, authenticated, public;
grant execute on function public.shadow_set_state(text) to service_role;

-- Change capture. When capture is disabled, mark the gap ONCE: the
-- conditional update matches no row once capture_gap is already true, so
-- user transactions never contend on the config row repeatedly (R6-05).
create or replace function public.enqueue_stats_dirty(_scope text, _source_table text, _source_id text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if _source_id is null or _source_id = '' then return; end if;
  if not coalesce((select capture_enabled from public.stats_shadow_config where id), true) then
    update public.stats_shadow_config
    set capture_gap = true, shadow_trusted = false, updated_at = now()
    where id and not capture_gap;
    return;
  end if;
  insert into public.stats_dirty_keys(scope, source_table, source_id, generation)
  values (_scope, _source_table, _source_id, nextval('public.stats_dirty_generation_seq'))
  on conflict (scope, source_table, source_id)
  do update set version = public.stats_dirty_keys.version + 1,
                last_changed_at = now();
  -- first_enqueued_at intentionally NOT updated (R6-04).
end $$;
revoke execute on function public.enqueue_stats_dirty(text, text, text) from anon, authenticated, public;
grant execute on function public.enqueue_stats_dirty(text, text, text) to service_role;

-- Capture OLD and NEW: party changes, historical edits, deletes.
create or replace function public.trg_enqueue_stats_dirty()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.enqueue_stats_dirty('unified_source', tg_table_name, old.id::text);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.enqueue_stats_dirty('unified_source', tg_table_name, new.id::text);
  end if;
  return coalesce(new, old);
end $$;
revoke execute on function public.trg_enqueue_stats_dirty() from anon, authenticated, public;

do $$
declare t text;
begin
  foreach t in array array['donations','transactions','wallet_transfers','swap_transactions']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists trg_stats_dirty on public.%I', t);
      execute format(
        'create trigger trg_stats_dirty after insert or update or delete on public.%I
         for each row execute function public.trg_enqueue_stats_dirty()', t);
    end if;
  end loop;
end $$;

-- Worker: writes ONLY the shadow table (R6-01), structured index-aware
-- predicates (R6-06), advisory lock vs concurrent workers, bounded batch,
-- DRAINING caps batch, oldest-first by first_enqueued_at, generation +
-- version guard keeps keys changed mid-processing, in-loop deadline
-- backstop (caller must also SET statement_timeout before calling; a
-- timeout aborts the whole transaction so queue rows survive for retry).
create or replace function public.process_stats_dirty_keys(_batch integer default null)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare cfg public.stats_shadow_config%rowtype; claimed record;
  processed integer := 0; batch integer; cap integer; deadline timestamptz;
begin
  select * into cfg from public.stats_shadow_config where id;
  if cfg.shadow_state not in ('RUNNING','DRAINING') then return 0; end if;
  cap := case when cfg.shadow_state='DRAINING'
              then least(cfg.draining_batch, cfg.max_batch) else cfg.max_batch end;
  batch := greatest(1, least(coalesce(_batch, cap), cap));
  if not pg_try_advisory_xact_lock(hashtext('stats_dirty_worker')) then return 0; end if;
  deadline := clock_timestamp() + make_interval(secs => greatest(1, cfg.max_worker_seconds));
  -- PRE-04 (30/12 production EXPLAIN): per-key predicate on the source view
  -- does NOT push down (seq scans + WindowAgg sort, cost ~84k per key).
  -- Materialize the view ONCE per batch and join claimed keys instead.
  drop table if exists pg_temp._shadow_claimed;
  create temp table pg_temp._shadow_claimed on commit drop as
    select scope, source_table, source_id, version, generation
    from public.stats_dirty_keys
    where scope = 'unified_source'
    order by first_enqueued_at
    limit batch;
  select count(*) into processed from pg_temp._shadow_claimed;
  if processed = 0 then return 0; end if;
  delete from public.unified_transactions_snapshot_shadow s
  using pg_temp._shadow_claimed c
  where s.source_table = c.source_table and s.source_id = c.source_id;
  -- MATERIALIZED forces one source-view execution per batch (RESOURCE LOCK).
  insert into public.unified_transactions_snapshot_shadow
  with src as materialized (select * from public.v_unified_transactions_primary)
  select v.* from src v
  join pg_temp._shadow_claimed c
    on v.source_table = c.source_table and v.source_id = c.source_id;
  delete from public.stats_dirty_keys q
  using pg_temp._shadow_claimed c
  where q.scope = c.scope and q.source_table = c.source_table
    and q.source_id = c.source_id
    and q.version = c.version and q.generation = c.generation;
  if clock_timestamp() > deadline then
    raise exception 'shadow worker deadline exceeded (%s)', cfg.max_worker_seconds;
  end if;
  return processed;
end $$;
revoke execute on function public.process_stats_dirty_keys(integer) from anon, authenticated, public;
grant execute on function public.process_stats_dirty_keys(integer) to service_role;

-- Batched backfill: enqueue source ids after cursor; capture stays on so
-- concurrent changes are kept and stale backfill never overwrites worker
-- results (backfill only enqueues keys, worker recomputes from source).
-- Obeys the state machine (R6-05): only RUNNING/DRAINING.
create or replace function public.shadow_backfill_enqueue(_table text, _batch integer default 1000)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare cfg public.stats_shadow_config%rowtype;
  cur text; n integer := 0; r record;
begin
  select * into cfg from public.stats_shadow_config where id;
  if cfg.shadow_state not in ('RUNNING','DRAINING') then
    raise exception 'shadow backfill requires RUNNING or DRAINING state, current %', cfg.shadow_state;
  end if;
  if _table not in ('donations','transactions','wallet_transfers','swap_transactions') then
    raise exception 'table not allowed for shadow backfill: %', _table;
  end if;
  insert into public.stats_shadow_backfill_state(source_table) values (_table)
  on conflict (source_table) do nothing;
  select last_id into cur from public.stats_shadow_backfill_state where source_table = _table;
  for r in execute format(
    'select id::text as id from public.%I where ($1 is null or id::text > $1) order by id::text limit $2',
    _table) using cur, greatest(1, least(coalesce(_batch,1000), 5000))
  loop
    perform public.enqueue_stats_dirty('unified_source', _table, r.id);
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

-- Backfill complete only when every existing source table reports done.
create or replace function public.shadow_backfill_complete()
returns boolean language plpgsql stable security definer set search_path to 'public' as $$
declare t text;
begin
  foreach t in array array['donations','transactions','wallet_transfers','swap_transactions']
  loop
    if to_regclass('public.' || t) is not null then
      if not coalesce((select done from public.stats_shadow_backfill_state
                       where source_table = t), false) then
        return false;
      end if;
    end if;
  end loop;
  return true;
end $$;
revoke execute on function public.shadow_backfill_complete() from anon, authenticated, public;
grant execute on function public.shadow_backfill_complete() to service_role;

-- Operator resync after a capture gap (R7-02): enqueue ORPHAN shadow keys
-- (rows deleted from source while capture was off are invisible to backfill,
-- so their shadow rows must be queued for worker deletion), reset backfill,
-- and KEEP capture_gap=true until a passing reconciliation clears it.
-- Trust is re-earned only by full backfill + orphan drain + passing reconcile.
create or replace function public.shadow_begin_resync()
returns void language plpgsql security definer set search_path to 'public' as $$
declare cfg public.stats_shadow_config%rowtype;
begin
  select * into cfg from public.stats_shadow_config where id for update;
  -- FINAL-02: resync cannot certify while capture is off; a later capture
  -- toggle-off clears resync_pending in shadow_set_state, forcing a fresh
  -- resync (orphan scan included) before trust can be re-earned.
  if not cfg.capture_enabled or cfg.shadow_state in ('CAPTURE_DISABLED','EMERGENCY_STOP') then
    raise exception 'shadow resync requires capture enabled, current state %', cfg.shadow_state;
  end if;
  -- FINAL-03/05: DISTINCT collapses duplicate orphan rows sharing a source
  -- key before UPSERT (otherwise ON CONFLICT DO UPDATE errors: same target
  -- row updated twice in one statement). Cost: one anti-join scan of the
  -- shadow table against the source view, index-assisted on
  -- (source_table, source_id); bounded by shadow size, run only on resync.
  insert into public.stats_dirty_keys(scope, source_table, source_id, generation)
  select 'unified_source', o.source_table, o.source_id,
         nextval('public.stats_dirty_generation_seq')
  from (select distinct sh.source_table, sh.source_id
        from public.unified_transactions_snapshot_shadow sh
        where not exists (select 1 from public.v_unified_transactions_primary v
                          where v.source_table = sh.source_table
                            and v.source_id = sh.source_id)) o
  on conflict (scope, source_table, source_id)
  do update set version = public.stats_dirty_keys.version + 1,
                last_changed_at = now();
  update public.stats_shadow_config
  set resync_pending = true, shadow_trusted = false, updated_at = now() where id;
  update public.stats_shadow_backfill_state
  set last_id = null, rows_enqueued = 0, done = false, updated_at = now();
end $$;
revoke execute on function public.shadow_begin_resync() from anon, authenticated, public;
grant execute on function public.shadow_begin_resync() to service_role;

create or replace function public.stats_dirty_backlog()
returns table(scope text, pending bigint, oldest timestamptz)
language sql security definer set search_path to 'public' as $$
  select scope, count(*), min(first_enqueued_at)
  from public.stats_dirty_keys group by scope;
$$;
revoke execute on function public.stats_dirty_backlog() from anon, authenticated, public;
grant execute on function public.stats_dirty_backlog() to service_role;

-- Guardrails: backlog count/age -> DRAINING + alert, worker keeps draining
-- (never self-lock). Only an explicit resource emergency stops the worker.
-- DRAINING auto-recovers to RUNNING within limits.
create or replace function public.shadow_guardrail_check(_resource_emergency boolean default false)
returns table(ok boolean, backlog_keys bigint, oldest_age_seconds bigint, action text)
language plpgsql security definer set search_path to 'public' as $$
declare cfg public.stats_shadow_config%rowtype; n bigint; age bigint;
begin
  -- FINAL-04: lock the config row so a concurrent operator PAUSED /
  -- EMERGENCY_STOP / CAPTURE_DISABLED cannot be overwritten from stale
  -- state; guardrail only ever transitions RUNNING<->DRAINING, or
  -- RUNNING/DRAINING -> EMERGENCY_STOP on explicit resource emergency.
  select * into cfg from public.stats_shadow_config where id for update;
  select count(*), coalesce(extract(epoch from now()-min(first_enqueued_at))::bigint,0)
    into n, age from public.stats_dirty_keys;
  if cfg.shadow_state in ('PAUSED','CAPTURE_DISABLED','EMERGENCY_STOP') then
    return query select cfg.shadow_state = 'PAUSED', n, age,
      ('OPERATOR_STATE_PRESERVED_' || cfg.shadow_state)::text;
  elsif _resource_emergency then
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


-- SCHEMA LOCK (30/12): dedup_rank partitions by (user_id, tx_hash, direction)
-- across source keys/tables, and primary view filters via token_ingest_filters,
-- blacklisted_wallets, hidden_misrecorded_donations, transactions.is_junk_token,
-- profiles wallet addresses and v_internal_addresses. A change to key A can
-- therefore change key B. Capture alone cannot guarantee cross-key integrity;
-- this repair pass enqueues every mismatched source key (both sides) so the
-- worker recomputes them, and reconcile PASS remains the trust gate.
create or replace function public.shadow_enqueue_mismatches()
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer;
begin
  with snap as (select id, source_table, source_id, md5(s::text) h
                from public.unified_transactions_snapshot_shadow s),
  src as materialized (select id, source_table, source_id, md5(v::text) h
                from public.v_unified_transactions_primary v),
  bad as (select distinct coalesce(snap.source_table, src.source_table) st,
                 coalesce(snap.source_id, src.source_id) sid
          from snap full join src on snap.id = src.id
          where snap.h is distinct from src.h)
  insert into public.stats_dirty_keys(scope, source_table, source_id, generation)
  select 'unified_source', st, sid, nextval('public.stats_dirty_generation_seq')
  from bad where st is not null and sid is not null
  on conflict (scope, source_table, source_id)
  do update set version = public.stats_dirty_keys.version + 1,
                last_changed_at = now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.shadow_enqueue_mismatches() from anon, authenticated, public;
grant execute on function public.shadow_enqueue_mismatches() to service_role;

-- Filter-table changes can affect arbitrary keys: revoke trust and require
-- resync + mismatch repair before shadow can be trusted again.
create or replace function public.trg_shadow_filter_changed()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  update public.stats_shadow_config
  set shadow_trusted = false, resync_pending = true, updated_at = now()
  where id and (shadow_trusted or not resync_pending);
  return coalesce(new, old);
end $$;
revoke execute on function public.trg_shadow_filter_changed() from anon, authenticated, public;
do $$
declare t text;
begin
  foreach t in array array['token_ingest_filters','blacklisted_wallets',
                           'hidden_misrecorded_donations']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists trg_shadow_filter_changed on public.%I', t);
      execute format(
        'create trigger trg_shadow_filter_changed after insert or update or delete on public.%I
         for each row execute function public.trg_shadow_filter_changed()', t);
    end if;
  end loop;
end $$;

-- Reconciliation acceptance (R6-03 + R7-01). PASS requires ALL of:
-- every row MATCHED, pending = 0, recheck = 0, integrity_mismatch = 0,
-- duplicate_rows = 0 (shadow and source), backlog empty, backfill complete,
-- capture enabled, no unresolved capture gap (a gap is resolved only when
-- resync_pending and this same consistent check passes), state not
-- CAPTURE_DISABLED/EMERGENCY_STOP. Integrity = 0 with pending is NOT a pass.
-- R7-01: config row is locked FOR UPDATE (serializes state transitions and
-- resync), and every data check runs in ONE SQL statement, so all checks
-- observe a single statement snapshot under READ COMMITTED. A passing run
-- is the only path setting shadow_trusted=true and clearing capture_gap;
-- an integrity/duplicate mismatch REVOKES shadow_trusted immediately.
-- Rate limited so reconciliation itself cannot recreate the IO problem.
create or replace function public.shadow_reconcile_states(_backlog_max_age_seconds integer default 900)
returns table(matched bigint, pending bigint, integrity_mismatch bigint,
              recheck_required bigint, duplicate_rows bigint,
              backlog_keys bigint, oldest_backlog_age_seconds bigint,
              backfill_complete boolean, capture_gap boolean,
              shadow_trusted boolean, pass boolean)
language plpgsql security definer set search_path to 'public' as $$
declare cfg public.stats_shadow_config%rowtype;
  v_matched bigint; v_pending bigint; v_integrity bigint; v_recheck bigint;
  v_dup bigint; v_backlog bigint; v_age bigint; v_bf boolean; v_pass boolean;
begin
  select * into cfg from public.stats_shadow_config where id for update;
  if cfg.shadow_state = 'EMERGENCY_STOP' then
    raise exception 'shadow reconcile blocked in EMERGENCY_STOP state';
  end if;
  if cfg.last_reconcile_at is not null
     and cfg.last_reconcile_at > now() - make_interval(secs => cfg.reconcile_min_interval_seconds) then
    raise exception 'shadow reconcile rate limited, min interval %s', cfg.reconcile_min_interval_seconds;
  end if;

  with snap as (
    select id, source_table, source_id, md5(s::text) as h
    from public.unified_transactions_snapshot_shadow s),
  src as (
    select id, source_table, source_id, md5(v::text) as h
    from public.v_unified_transactions_primary v),
  classified as (
    select case
        when snap.h is not distinct from src.h then 'MATCHED'
        when exists (select 1 from public.stats_dirty_keys q
                     where q.scope = 'unified_source'
                       and q.source_table = coalesce(snap.source_table, src.source_table)
                       and q.source_id = coalesce(snap.source_id, src.source_id)
                       and q.first_enqueued_at > now() - make_interval(secs => _backlog_max_age_seconds))
          then 'PENDING'
        when exists (select 1 from public.stats_dirty_keys q
                     where q.scope = 'unified_source'
                       and q.source_table = coalesce(snap.source_table, src.source_table)
                       and q.source_id = coalesce(snap.source_id, src.source_id))
          then 'RECHECK_REQUIRED'
        else 'INTEGRITY_MISMATCH' end as state
    from snap full join src
      on snap.id = src.id),
  dup as (
    select (select coalesce(sum(c - 1), 0) from (
              select count(*) c from public.unified_transactions_snapshot_shadow
              group by id having count(*) > 1) d)
         + (select coalesce(sum(c - 1), 0) from (
              select count(*) c from public.v_unified_transactions_primary
              group by id having count(*) > 1) d) as n),
  backlog as (
    select count(*) as n,
           coalesce(extract(epoch from now()-min(first_enqueued_at))::bigint,0) as age
    from public.stats_dirty_keys where scope = 'unified_source'),
  bf as (
    -- FINAL-01: inlined (not the volatile helper) so backfill state is read
    -- in this same statement snapshot as every other check.
    select coalesce(bool_and(coalesce(st.done, false)), true) as complete
    from unnest(array['donations','transactions','wallet_transfers',
                      'swap_transactions']) as t(name)
    left join public.stats_shadow_backfill_state st on st.source_table = t.name
    where to_regclass('public.' || t.name) is not null)
  select (select count(*) from classified where state = 'MATCHED'),
         (select count(*) from classified where state = 'PENDING'),
         (select count(*) from classified where state = 'INTEGRITY_MISMATCH'),
         (select count(*) from classified where state = 'RECHECK_REQUIRED'),
         (select n from dup), (select n from backlog), (select age from backlog),
         (select complete from bf)
    into v_matched, v_pending, v_integrity, v_recheck,
         v_dup, v_backlog, v_age, v_bf;

  v_pass := v_pending = 0 and v_recheck = 0 and v_integrity = 0
    and v_dup = 0 and v_backlog = 0 and v_bf
    and cfg.capture_enabled
    and (not cfg.capture_gap or cfg.resync_pending)
    and cfg.shadow_state in ('RUNNING','DRAINING','PAUSED');

  update public.stats_shadow_config c
  set last_reconcile_at = now(), updated_at = now(),
      shadow_trusted = case when v_pass then true
                            when v_integrity > 0 or v_dup > 0 then false
                            else c.shadow_trusted end,
      capture_gap = case when v_pass then false else c.capture_gap end,
      resync_pending = case when v_pass then false else c.resync_pending end
  where c.id;

  return query select v_matched, v_pending, v_integrity, v_recheck, v_dup,
    v_backlog, v_age, v_bf,
    (select c.capture_gap from public.stats_shadow_config c where c.id),
    (select c.shadow_trusted from public.stats_shadow_config c where c.id), v_pass;
end $$;
revoke execute on function public.shadow_reconcile_states(integer) from anon, authenticated, public;
grant execute on function public.shadow_reconcile_states(integer) to service_role;

-- Rollback (manual, approved): drop triggers trg_stats_dirty on the 5 source
-- tables; drop functions shadow_reconcile_states, shadow_guardrail_check,
-- stats_dirty_backlog, shadow_begin_resync, shadow_backfill_complete,
-- shadow_backfill_enqueue, process_stats_dirty_keys, trg_enqueue_stats_dirty,
-- enqueue_stats_dirty, shadow_set_state; drop tables
-- unified_transactions_snapshot_shadow, stats_dirty_keys,
-- stats_shadow_backfill_state, stats_shadow_config; drop sequence
-- stats_dirty_generation_seq. Live snapshot and full refresh never changed.
