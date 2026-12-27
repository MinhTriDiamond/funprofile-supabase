/**
 * Cross-tab gift-send lock (Angel GPT P1-04). localStorage heartbeat lock:
 * one tab may hold an active signing flow; other tabs see the lock and
 * must not start a second signing request for the same gift surface.
 * Stale locks (tab killed, no heartbeat) expire.
 */
const LOCK_KEY = 'gift_send_lock_v1';
export const GIFT_SEND_LOCK_TTL_MS = 90_000;

interface LockRecord { owner: string; at: number }

function readLock(storage: Storage): LockRecord | null {
  try {
    const raw = storage.getItem(LOCK_KEY);
    return raw ? (JSON.parse(raw) as LockRecord) : null;
  } catch { return null; }
}

export function acquireGiftSendLock(
  owner: string,
  opts?: { storage?: Storage; now?: number; ttlMs?: number },
): boolean {
  const storage = opts?.storage ?? window.localStorage;
  const now = opts?.now ?? Date.now();
  const ttl = opts?.ttlMs ?? GIFT_SEND_LOCK_TTL_MS;
  const current = readLock(storage);
  if (current && current.owner !== owner && now - current.at < ttl) return false;
  try { storage.setItem(LOCK_KEY, JSON.stringify({ owner, at: now })); } catch { return false; }
  // Read back: another tab may have won the race between read and write.
  const after = readLock(storage);
  return !!after && after.owner === owner;
}

export function heartbeatGiftSendLock(owner: string, opts?: { storage?: Storage; now?: number }): void {
  const storage = opts?.storage ?? window.localStorage;
  const current = readLock(storage);
  if (current?.owner === owner) {
    try { storage.setItem(LOCK_KEY, JSON.stringify({ owner, at: opts?.now ?? Date.now() })); } catch {}
  }
}

export function releaseGiftSendLock(owner: string, opts?: { storage?: Storage }): void {
  const storage = opts?.storage ?? window.localStorage;
  const current = readLock(storage);
  if (current?.owner === owner) {
    try { storage.removeItem(LOCK_KEY); } catch {}
  }
}
