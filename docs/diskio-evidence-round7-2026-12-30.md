# Disk IO PR A - Evidence Round 7 (Angel GPT P0-R7-01..04) - 30/12/2026

Shadow only. No production migration, no cutover, GATE 2 HOLD. PR #366 draft.

## Fixes
- R7-01 CONSISTENT RECONCILIATION: shadow_reconcile_states locks the config
  row FOR UPDATE (serializes state transitions/resync) and runs every data
  check (row classification, duplicates, backlog, backfill-complete) in ONE
  SQL statement with CTEs, so all checks observe a single statement snapshot
  under READ COMMITTED. Integrity or duplicate mismatch now REVOKES
  shadow_trusted immediately (tested: duplicate and tampered row both flip
  trusted true -> false); only a passing run sets it true.
- R7-02 CAPTURE-GAP RESYNC ORPHANS: shadow_begin_resync enqueues orphan
  shadow keys (shadow rows with no source row, e.g. deleted while capture
  was off and invisible to backfill) so the worker deletes them; resets
  backfill; adds resync_pending; capture_gap stays TRUE until a passing
  reconciliation clears gap + resync_pending and restores trust. New test:
  Delete During Capture Gap -> Resync -> No Orphan Shadow Rows (orphan
  present, gap kept at begin_resync, orphan enqueued, drained, PASS clears).
- R7-03 CONCURRENCY TEST LOCK SAFETY: pg-concurrency ABA section drains the
  queue first for a deterministic claim, sets lock_timeout 5s and
  statement_timeout 15s on both connections, runs B delete+update WITHOUT
  awaiting (barrier delay 300ms), commits A before awaiting B, and bounds
  B with a 10s withTimeout race. No indefinite lock wait possible.
- R7-04 TEST PATH: shadow-integration.test.mjs now reads
  ../../supabase/migrations/20261229213000_diskio_shadow_pr_a.sql (correct
  from tests/diskio-shadow/). Reran from repo-mirroring layout: 40/40 pass
  (33 prior + duplicate-trust-revoke + 6 orphan-resync checks).

## Honest limits
- Real Postgres multi-connection run still pending CI/test project
  (workflow push was 403); pg-concurrency code updated, not yet executed
  on real Postgres. Production metadata still HTTP 403.
- Preview must correspond to latest head SHA after this push.
