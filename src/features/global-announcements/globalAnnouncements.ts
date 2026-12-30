// GATE 1: feature flag OFF by default. No production read/write until separate approval.
export const GLOBAL_ANNOUNCEMENTS_UI_ENABLED = false;
export interface GlobalAnnouncement { id:string; publish_seq:number; category:string; severity:string; title:string; body:string; status:string; published_at:string|null; metadata:Record<string,unknown>; }
