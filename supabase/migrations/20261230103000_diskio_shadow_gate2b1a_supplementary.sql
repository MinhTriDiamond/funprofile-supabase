-- GATE 2B.1A supplementary migration. NOT applied without Tri approval.
-- Fixes: OLD+NEW source keys, mismatch state guards, narrow profiles wallet
-- trigger, canary wrapper requiring caller hard statement_timeout <= 60s.
-- Worker state untouched (stays PAUSED in production).
create or replace function public.shadow_enqueue_mismatches()
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer; cfg record;
begin
  -- Lock config for whole repair: state transition cannot race the guard.
  select * into cfg from public.stats_shadow_config where id for update;
  if cfg.shadow_state not in ('RUNNING','DRAINING') then
    raise exception 'shadow mismatch repair blocked in % state', cfg.shadow_state;
  end if;
  with snap as (select id, source_table, source_id, md5(s::text) h
                from public.unified_transactions_snapshot_shadow s),
  src as materialized (select id, source_table, source_id, md5(v::text) h
                from public.v_unified_transactions_primary v),
  bad as (
    select snap.source_table st, snap.source_id sid
    from snap full join src on snap.id = src.id
    where snap.h is distinct from src.h and snap.source_table is not null
    union
    select src.source_table, src.source_id
    from snap full join src on snap.id = src.id
    where snap.h is distinct from src.h and src.source_table is not null)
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

-- Profiles wallet dependency: narrow, no scan in profile transaction.
create or replace function public.trg_shadow_profile_wallet_changed()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  update public.stats_shadow_config
  set shadow_trusted = false, resync_pending = true, updated_at = now()
  where id and (shadow_trusted or not resync_pending);
  return coalesce(new, old);
end $$;
revoke execute on function public.trg_shadow_profile_wallet_changed() from anon, authenticated, public;
do $$
declare cols text[];
begin
  if to_regclass('public.profiles') is not null then
    select array_agg(column_name) into cols from information_schema.columns
    where table_schema='public' and table_name='profiles'
      and column_name in ('public_wallet_address','wallet_address');
    if cols is not null and array_length(cols,1) > 0 then
      execute 'drop trigger if exists trg_shadow_profile_wallet_changed on public.profiles';
      execute format(
        'create trigger trg_shadow_profile_wallet_changed '
        'after update of %s on public.profiles for each row '
        'when (%s) execute function public.trg_shadow_profile_wallet_changed()',
        (select string_agg(quote_ident(c), ', ') from unnest(cols) c),
        (select string_agg(format('old.%I is distinct from new.%I', c, c), ' or ') from unnest(cols) c));
    end if;
  end if;
end $$;

-- Canary wrapper: caller MUST set statement_timeout (<=60s, >0) BEFORE call;
-- timeout then cancels the whole caller transaction, queue preserved.
create or replace function public.shadow_canary(_batch integer default 25)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare cfg record; tmo interval;
begin
  tmo := current_setting('statement_timeout')::interval;
  if tmo <= interval '0' or tmo > interval '60 seconds' then
    raise exception 'shadow canary requires caller statement_timeout in (0,60s], got %', tmo;
  end if;
  select * into cfg from public.stats_shadow_config where id for update;
  if cfg.shadow_state <> 'DRAINING' then
    raise exception 'shadow canary requires DRAINING state, got %', cfg.shadow_state;
  end if;
  return public.process_stats_dirty_keys(least(greatest(coalesce(_batch,25),1),25));
end $$;
revoke execute on function public.shadow_canary(integer) from anon, authenticated, public;
grant execute on function public.shadow_canary(integer) to service_role;
