# Global Announcement Center V1 - GATE 1
Branch only. Admin verification before publish (Tri decision 2026-12-30): similarity detection creates pending_verification, never auto-publishes, never labels anyone impersonator.
8 P0: 10-pair reconciliation table required before backfill (legacy_announcement_mapping.reconciliation_status); publish_seq under counter lock; cursor+exceptions preserve read state; legacy audience not widened (counts_for_unread=false history plan); event_key + open-pair unique + idempotent publish; rollback replay required before fan-out stop; no concurrent large backfill with DiskIO; no realtime publication, polling debounce in UI plan.
HOLD: production migration, backfill, cutover, fan-out stop, legacy deletion, merge.
