-- Rollback PR A shadow only. Approved manual use. Never touches live snapshot,
-- source tables data, full refresh or cron.
set lock_timeout = '5s';
set statement_timeout = '120s';
begin;
do $$ begin if to_regprocedure('public.shadow_set_state(text)') is not null then perform public.shadow_set_state('EMERGENCY_STOP'); end if; end $$;
do $$ declare t text; begin
  foreach t in array array['donations','transactions','wallet_transfers','swap_transactions','token_ingest_filters','blacklisted_wallets','hidden_misrecorded_donations'] loop
    if to_regclass('public.'||t) is not null then
      execute format('drop trigger if exists trg_stats_dirty on public.%I', t);
      execute format('drop trigger if exists trg_shadow_filter_changed on public.%I', t);
    end if;
  end loop;
end $$;
drop function if exists public.shadow_reconcile_states(integer);
drop function if exists public.shadow_enqueue_mismatches();
drop function if exists public.trg_shadow_filter_changed();
drop function if exists public.shadow_guardrail_check(boolean);
drop function if exists public.stats_dirty_backlog();
drop function if exists public.shadow_begin_resync();
drop function if exists public.shadow_backfill_complete();
drop function if exists public.shadow_backfill_enqueue(text, integer);
drop function if exists public.process_stats_dirty_keys(integer);
drop function if exists public.trg_enqueue_stats_dirty();
drop function if exists public.enqueue_stats_dirty(text, text, text);
drop function if exists public.shadow_set_state(text);
drop table if exists public.unified_transactions_snapshot_shadow;
drop table if exists public.stats_dirty_keys;
drop table if exists public.stats_shadow_backfill_state;
drop table if exists public.stats_shadow_config;
drop sequence if exists public.stats_dirty_generation_seq;
commit;
