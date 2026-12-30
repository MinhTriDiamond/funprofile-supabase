-- Rollback GATE 2B.1A supplementary only. Restores pre-supplementary
-- shadow_enqueue_mismatches, drops profile wallet trigger + canary wrapper.
-- Never touches live snapshot, source data, queue rows or worker state.
set lock_timeout = '5s';
set statement_timeout = '120s';
begin;
drop trigger if exists trg_shadow_profile_wallet_changed on public.profiles;
drop function if exists public.trg_shadow_profile_wallet_changed();
drop function if exists public.shadow_canary(integer);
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
commit;
