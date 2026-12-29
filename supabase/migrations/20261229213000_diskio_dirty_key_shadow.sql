-- Disk IO optimization shadow phase (29/12/2026)
-- Dirty-key queue + incremental unified snapshot worker + shadow reconcile.
-- Does NOT replace full refresh jobs. Cutover is a separate approved step.
-- Rollback: drop triggers, worker functions and stats_dirty_keys table.

create table if not exists public.stats_dirty_keys (
  scope text not null,
  dirty_key text not null,
  version bigint not null default 1,
  enqueued_at timestamptz not null default now(),
  primary key (scope, dirty_key)
);

alter table public.stats_dirty_keys enable row level security;
revoke all on public.stats_dirty_keys from anon, authenticated;
grant all on public.stats_dirty_keys to service_role;

create or replace function public.enqueue_stats_dirty(_scope text, _key text)
returns void
language sql
security definer
set search_path to 'public'
as $$
  insert into public.stats_dirty_keys(scope, dirty_key)
  values (_scope, _key)
  on conflict (scope, dirty_key)
  do update set version = public.stats_dirty_keys.version + 1,
                enqueued_at = now()
  where _key is not null and _key <> '';
$$;

revoke execute on function public.enqueue_stats_dirty(text, text) from anon, authenticated;
grant execute on function public.enqueue_stats_dirty(text, text) to service_role;

create or replace function public.trg_enqueue_stats_dirty()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  -- Capture OLD and NEW so historical mutations and party changes are kept.
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.enqueue_stats_dirty(
      'unified_source', tg_table_name || ':' || old.id::text);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.enqueue_stats_dirty(
      'unified_source', tg_table_name || ':' || new.id::text);
  end if;
  return coalesce(new, old);
end;
$$;

revoke execute on function public.trg_enqueue_stats_dirty() from anon, authenticated;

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

-- Incremental worker: recompute only snapshot rows for dirty source keys.
-- Idempotent: delete + reinsert from the source view per key.
create or replace function public.process_stats_dirty_keys(_batch integer default 500)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  claimed record;
  processed integer := 0;
begin
  if not pg_try_advisory_xact_lock(hashtext('stats_dirty_worker')) then
    return 0;
  end if;

  for claimed in
    select scope, dirty_key, version
    from public.stats_dirty_keys
    where scope = 'unified_source'
    order by enqueued_at
    limit greatest(1, least(coalesce(_batch, 500), 5000))
    for update skip locked
  loop
    delete from public.unified_transactions_snapshot s
    where s.source_table || ':' || s.source_id = claimed.dirty_key;

    insert into public.unified_transactions_snapshot
    select * from public.v_unified_transactions_primary v
    where v.source_table || ':' || v.source_id = claimed.dirty_key;

    -- Only clear the key if no newer change arrived while processing.
    delete from public.stats_dirty_keys
    where scope = claimed.scope
      and dirty_key = claimed.dirty_key
      and version = claimed.version;

    processed := processed + 1;
  end loop;

  return processed;
end;
$$;

revoke execute on function public.process_stats_dirty_keys(integer) from anon, authenticated;
grant execute on function public.process_stats_dirty_keys(integer) to service_role;

create or replace function public.stats_dirty_backlog()
returns table(scope text, pending bigint, oldest timestamptz)
language sql
security definer
set search_path to 'public'
as $$
  select scope, count(*), min(enqueued_at)
  from public.stats_dirty_keys
  group by scope;
$$;

revoke execute on function public.stats_dirty_backlog() from anon, authenticated;
grant execute on function public.stats_dirty_backlog() to service_role;

-- Shadow reconciliation: compare snapshot vs source view at one moment.
create or replace function public.shadow_reconcile_unified_snapshot()
returns table(snapshot_rows bigint, view_rows bigint, only_in_snapshot bigint, only_in_view bigint)
language sql
security definer
set search_path to 'public'
as $$
  select
    (select count(*) from public.unified_transactions_snapshot),
    (select count(*) from public.v_unified_transactions_primary),
    (select count(*) from (
       select source_table, source_id, id from public.unified_transactions_snapshot
       except
       select source_table, source_id, id from public.v_unified_transactions_primary) d),
    (select count(*) from (
       select source_table, source_id, id from public.v_unified_transactions_primary
       except
       select source_table, source_id, id from public.unified_transactions_snapshot) d);
$$;

revoke execute on function public.shadow_reconcile_unified_snapshot() from anon, authenticated;
grant execute on function public.shadow_reconcile_unified_snapshot() to service_role;
