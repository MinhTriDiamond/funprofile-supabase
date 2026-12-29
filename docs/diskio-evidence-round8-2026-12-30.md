# Evidence Report Round 8 - Disk IO PR #366 FINAL-01..05 (30/12/2026)

Scope unchanged: Unified Transactions Snapshot shadow only. No merge, no
production migration, no cutover, GATE 2 HOLD.

## Fixes
- FINAL-01: backfill-complete check inlined as CTE in the single reconcile
  statement (same snapshot as row/dup/backlog checks); helper marked STABLE.
- FINAL-02: shadow_begin_resync raises while capture disabled;
  CAPTURE_DISABLED/EMERGENCY_STOP clears resync_pending, so a capture
  toggle-off mid-resync forces a fresh resync before trust re-earned.
- FINAL-03: orphan scan SELECT DISTINCT source key before UPSERT, duplicate
  orphan rows sharing a key no longer error ON CONFLICT DO UPDATE.
- FINAL-04: guardrail locks config row FOR UPDATE and never transitions
  operator PAUSED/CAPTURE_DISABLED/EMERGENCY_STOP; only RUNNING<->DRAINING
  and RUNNING/DRAINING -> EMERGENCY_STOP on explicit resource emergency.
- FINAL-05: orphan scan cost measured in PGlite: 5,000 orphan rows,
  resync enqueue 102 ms, 5,000 distinct keys queued, drained to clean PASS.
  Production cost still needs EXPLAIN ANALYZE on real PostgreSQL.

## Tests
shadow-integration.test.mjs: 49 pass, 0 fail (40 prior + 9 FINAL checks).

## Still blocked
- Production metadata read: HTTP 403 (unchanged).
- Real PostgreSQL multi-connection CI: workflow push permission blocked.
- Preview SHA for this commit: pending Cloudflare bot after push.
