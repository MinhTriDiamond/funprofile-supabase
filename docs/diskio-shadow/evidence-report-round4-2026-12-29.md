# Disk IO PR A - Evidence Round 4 (Angel GPT 6 P0-R3 locks) - 29/12/2026

Shadow only. No production migration, no cutover, no full-refresh change.
GATE 2 still HOLD pending production metadata (SHADOW-01, HTTP 403 earlier)
and real multi-connection Postgres test.

## P0-R3-01 Real Postgres concurrency - PARTIAL, honest limit
- No Postgres server binary on this machine (client tools only).
- Attempt to fetch an embedded Postgres package was stopped by an
  execution-risk check on the downloaded package; it was not run.
- ABA hole found and fixed in SQL: queue rows now carry a globally unique
  generation from a sequence; worker delete matches generation AND version,
  so delete-and-recreate during processing cannot lose the new request.
- PGlite simulation tests pass (below). Still required before GATE 2:
  two independent connections on isolated real Postgres - late commit,
  concurrent same-key update, two workers, backfill plus new traffic.

## P0-R3-02 Reconciliation states - DONE in SQL
- shadow_reconcile_states(): MATCHED, PENDING (queued, within age limit),
  RECHECK_REQUIRED (queued past age limit), INTEGRITY_MISMATCH (unqueued).
- pass = true only when every row MATCHED and backlog age within limit.
  Integrity 0 with pending rows is explicitly not a pass. Tested.

## P0-R3-03 Dependency map - PARTIAL from repo, production metadata missing
Repo migrations (795 files) contain refresh_app_stats_cache (15 references).
The other four functions named from production observation -
refresh_stalest_honor_stats, refresh_unified_transactions_snapshot,
refresh_user_light_totals, refresh_donation_board_base - have no definition
in repo migrations, so their source tables, cron schedules and indirect
dependencies (profile visibility, time boundaries, rank shifts, price rules)
cannot be verified from source alone. This is exactly SHADOW-01: production
metadata read access or an authorized metadata export is required before
GATE 2. Capture currently covers donations, transactions, wallet_transfers,
swap_transactions, light_actions for the unified snapshot scope only.
Other scopes must not cut over until their dependency map is verified.

## P0-R3-04 Kill switch semantics - DONE in SQL
- shadow_set_state(): RUNNING, PAUSED (no new worker, capture continues,
  queue preserved), CAPTURE_DISABLED (capture off, shadow_trusted = false,
  resync required), EMERGENCY_STOP (worker and capture off, untrusted).
- A config flag does not stop an executing transaction; cancelling a running
  backend remains an operator action. Worker statement_timeout 60s is set
  inside the function; real-call timeout proof needs real Postgres test.

## P0-R3-05 Measurable guardrails - DONE starting thresholds
- Config: max_batch 500 (cap 5000), reconcile min interval 3600s (floor 900s),
  max_backlog_keys 50000, max_backlog_age_seconds 1800, max_worker_seconds 60.
- shadow_guardrail_check() auto-pauses worker when backlog count or age
  exceeds threshold; intended cron call before each worker run.
- Baseline 29/12: disk read about 185 GB/day, WAL about 26 GB/day,
  cache hit 96.79%, database 3,947 MB. Shadow cost itself unmeasured until
  controlled deployment; thresholds to tune at GATE 2 with IO Balance data.
- Reconciliation tiers: per-batch key check in worker, sampled reconcile by
  rate-limited function, full reconcile only by approval.

## P0-R3-06 PR A evidence package
- Migrations: 20261229223000_diskio_shadow_infrastructure_pr_a.sql,
  20261229233000_diskio_shadow_round3_locks.sql (this round).
- Tests: shadow-pr-a.test.mjs 17/17 pass, shadow-round3.test.mjs 11/11 pass
  (states, pending-blocks-pass, ABA, kill states, guardrail auto-pause,
  RPC denial, rollback execution removing all shadow objects, source intact).
- Preview from round 2 build: https://4ca043ed.funprofile-supabase.pages.dev
  (interface only, not migration proof).
- Commit SHA and Draft PR: branch perf/diskio-incremental-refresh was
  reported created with mailbox recorded in round 2; this session's clone
  does not show the remote branch, so SHA and PR number are NOT verified
  here and must be confirmed on GitHub before Angel GPT source audit.
- Rollback: executed in isolated test, all shadow objects dropped,
  source rows intact, full refresh never changed.

## Remaining before GATE 2
1. Production metadata verification (SHADOW-01) - read access or export.
2. Real Postgres multi-connection concurrency test.
3. Verified commit SHA, Draft PR A, migration diff for source audit.
4. Tri preview acceptance and separate GATE 2 approval.
