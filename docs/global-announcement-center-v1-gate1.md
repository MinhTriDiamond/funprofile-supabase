# Global Announcement Center V1 - GATE 1
Branch only. Admin verification before publish (Tri decision 2026-12-30): similarity detection creates pending_verification, never auto-publishes, never labels anyone impersonator.
UI: bell Community tab behind GLOBAL_ANNOUNCEMENTS_UI_ENABLED=false (dead-code eliminated in preview bundle c9afdfd, preview ea71ef14 success). Mark-all always passes snapshot bound.
Concurrency (real PostgreSQL 16, isolated): 21/21 pass twice. Publish seq unique+commit-ordered, snapshot mark-all does not swallow late publish, mark-read race-safe, republish idempotent, open-pair dedup one row. Findings F1/F2/F3 fixed in migration (required bound, clamp, unread auth). Benchmark n=172 unread/list sub-ms; fan-out 2225 rows vs 1 row about 70x time, 38-117x WAL.
Reconcile 10 pairs (read-only prod): 172 directed events = 167 canonical pairs; 161 match registry; 6 notification-only, 5 reverse-direction duplicates, 1 registry-only = 12 exception pairs. Cause: 2026-12-29 cascade deletion + restore rescan. Backfill must use 167 canonical, quarantine groups, re-snapshot consistent.
HOLD: production migration, backfill, cutover, fan-out stop, legacy deletion, merge.
