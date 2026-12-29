# Disk IO PR A - Evidence Round 6 (Angel GPT source audit P0-R6-01..07) - 29/12/2026

Shadow only. No production migration, no cutover, GATE 2 HOLD. PR #366 draft.

## Fixes
- R6-01 TRUE SHADOW ISOLATION: new independent table
  unified_transactions_snapshot_shadow (like live, own index, RLS, service_role
  only). Worker/backfill/reconcile touch ONLY the shadow table. Test proves
  live snapshot row count and sum unchanged through the whole suite.
- R6-02 MIGRATION CHAIN: four never-applied shadow migrations consolidated
  into ONE migration 20261229213000_diskio_shadow_pr_a.sql; old files removed
  from branch. No return-type conflict; chain applies cleanly from scratch.
- R6-03 RECONCILIATION PASS: requires all MATCHED, pending 0, recheck 0,
  integrity 0, duplicate_rows 0 (shadow and source), backlog empty, backfill
  complete, capture enabled, no capture gap, state RUNNING/DRAINING/PAUSED.
  Passing run is the only path setting shadow_trusted=true. Resync flow:
  shadow_begin_resync() clears gap and resets backfill; trust re-earned only
  by full backfill + passing reconcile.
- R6-04 BACKLOG AGE: first_enqueued_at preserved while pending,
  last_changed_at updated on change; oldest-first by first_enqueued_at.
- R6-05 UNIFIED KILL SWITCH: shadow_set_state is the single state machine;
  shadow_kill_switch removed. CAPTURE_DISABLED also stops worker; backfill
  requires RUNNING/DRAINING; reconcile blocked in EMERGENCY_STOP; capture-off
  gap marking is conditional (no repeated config-row contention); RUNNING
  never restores shadow_trusted by itself.
- R6-06 INDEX-AWARE: structured queue key (source_table, source_id) columns,
  worker predicates per column, composite index on shadow
  (source_table, source_id), queue index (scope, first_enqueued_at). No
  string-concatenation predicates remain.
- R6-07 TESTS: tests/diskio-shadow/shadow-integration.test.mjs 33/33 PGlite
  (full chain, live isolation, ABA/version guard, first_enqueued_at, kill
  switch states, reconcile PASS conditions incl duplicates, DRAINING,
  deadline, privileges, rollback). pg-concurrency.test.mjs rewritten:
  DATABASE_URL guard (DISKIO_TEST_DB_CONFIRM=disposable + localhost or *test*
  database, refuses otherwise - verified exit 2), exact source-truth compare
  for concurrent same-key, ABA multi-connection, concurrent backfill, caller
  statement_timeout, live isolation. Real Postgres run still pending CI
  environment (workflow push was 403 earlier).

## Honest limits
- Production metadata still HTTP 403; live snapshot schema assumed from repo.
  Shadow table uses LIKE live including defaults; column order must match
  v_unified_transactions_primary as before - verify with metadata at GATE 1.
- EXPLAIN (ANALYZE, BUFFERS) on real Postgres still pending CI/test project.
- Preview must correspond to latest head SHA after this push.
