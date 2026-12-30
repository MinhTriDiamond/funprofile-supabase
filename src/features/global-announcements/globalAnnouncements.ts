// Global Announcement Center V1 - GATE 1.
// Feature flag OFF by default: no production read/write until separate
// owner approval (GATE 2+). Admin verification before publish (Tri
// decision 2026-12-30): similarity alerts stay pending_verification
// and are never auto-published or labelled impersonation.
export const GLOBAL_ANNOUNCEMENTS_UI_ENABLED = false;

export interface GlobalAnnouncement {
  id: string;
  publish_seq: number;
  category: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  body: string;
  status: string;
  published_at: string | null;
  metadata: Record<string, unknown>;
}
