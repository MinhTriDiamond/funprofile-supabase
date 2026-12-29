# Disk IO PR A - Evidence Round 5 (Angel GPT P0-R4-01..03) - 29/12/2026

Shadow only. No production migration, no cutover, GATE 2 HOLD.

## P0-R4-01 Backlog recovery - FIXED
Migration 20261229234000: high backlog now switches RUNNING -> DRAINING
(small oldest-first batches, default 50) with alert, worker keeps draining;
auto-recovers DRAINING -> RUNNING within limits. Only explicit resource
emergency signal triggers EMERGENCY_STOP. Self-lock loop removed. Tested:
120 stale keys drained in capped batches, recovery verified.

## P0-R4-02 Scope isolation - LOCKED
PR A covers Unified Transactions Snapshot ONLY (stated in migration header).
App Stats, Honor Board, User Light Totals, Donation Board not covered,
no cutover until production dependency map verified per group.

## P0-R4-03 Runtime guardrails - PROVEN in isolated test
Finding: statement_timeout set inside a function does not retime the
already-running caller statement, so cron caller must SET statement_timeout
before calling; added in-loop deadline backstop from config
max_worker_seconds. Test: 1s deadline with 2s slow trigger aborts worker,
transaction rolls back, queue row survives, no partial snapshot, retry
succeeds exactly once. Backlog age 30 min remains guardrail only, p99
15 min acceptance unchanged.

## Tests
shadow-round4.test.mjs 9/9 pass; shadow-pr-a.test.mjs 17/17 still pass.
Total reported suite 37. Real multi-connection Postgres still pending.

## Blockers unchanged, honest
1. Production metadata: retried read-only 29/12, still HTTP 403 sandbox
   credential. Needs read grant or authorized export.
2. GitHub: open PR list checked via MCP read tool - no Disk IO PR found
   (open PRs include 364, 340, 333, 327...); branch get/list tools are not
   in reviewed read-only set, so branch perf/diskio-incremental-refresh
   SHA and Draft PR A remain UNVERIFIED. Preview 4ca043ed.funprofile-
   supabase.pages.dev is round 2 interface build only.
3. Real Postgres multi-connection test environment.
