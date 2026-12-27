export interface PendingDonationPayload {
  txHash: string;
  recipientId: string;
  senderId?: string;
  amount: string;
  tokenSymbol: string;
  tokenAddress?: string;
  chainId?: number;
  message?: string;
  messageTemplate?: string;
  postId?: string;
  cardTheme?: string;
  cardSound?: string;
  timestamp: number;
  senderWallet?: string;
  tokenDecimals?: number;
  /** Late/ambiguous hash: verify independently before any gift effect. */
  reconciliationNeeded?: boolean;
}

/** Persist as soon as a broadcast hash exists, before waiting for its receipt. */
export function rememberPendingDonation(payload: PendingDonationPayload): boolean {
  try {
    window.localStorage.setItem(`pending_donation_${payload.txHash}`, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export type GiftIntentState =
  | 'prepared'
  | 'signing_pending'
  | 'pending_unknown'
  | 'broadcasted'
  | 'verifying'
  | 'confirmed'
  | 'rejected'
  | 'failed'
  | 'recorded'
  | 'cancelled'
  | 'reconciliation_needed';

export interface GiftRecordIntent {
  intentId: string;
  recipientId: string;
  recipientWallet?: string;
  recipientUsername?: string;
  recipientDisplayName?: string | null;
  recipientAvatarUrl?: string | null;
  senderId?: string;
  senderWallet?: string;
  amount: string;
  tokenSymbol: string;
  tokenAddress?: string;
  tokenDecimals?: number;
  chainId?: number;
  message?: string;
  messageTemplate?: string;
  postId?: string;
  startBlock?: string;
  txHash?: string;
  /** Hashes that must never satisfy this intent (claimed by other intents / late duplicates). */
  excludedTxHashes?: string[];
  /** Signing lifecycle persisted in the intent itself, surviving reload / tab kill. */
  state?: GiftIntentState;
  attemptId?: string;
  /** Native / disperse sends have no ERC20 Transfer scan; never lock on them. */
  scanExcluded?: boolean;
  timestamp: number;
  updatedAt?: number;
  reconciliationReason?: string;
  candidateTxHashes?: string[];
}

const INTENT_PREFIX = 'gift_record_intent_';
export const GIFT_INTENT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** Prepared = signing request never invoked. A lingering prepared intent
 * (crash before invoke) sent nothing, so it expires quickly. */
export const GIFT_INTENT_PREPARED_MAX_AGE_MS = 15 * 60 * 1000;
/** No-hash unresolved intents only restore while genuinely recent. After
 * this, a complete chain scan that finds nothing expires the lock. */
export const GIFT_INTENT_RESTORE_MAX_AGE_MS = 60 * 60 * 1000;
/** Past this age, a complete chain scan finding no tx auto-expires the lock. */
export const GIFT_INTENT_UNRESOLVED_NO_TX_MS = 15 * 60 * 1000;

export function rememberGiftRecordIntent(
  payload: Omit<GiftRecordIntent, 'intentId' | 'timestamp' | 'updatedAt'>,
): string {
  const intentId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  const now = Date.now();
  try {
    window.localStorage.setItem(
      INTENT_PREFIX + intentId,
      JSON.stringify({ state: 'prepared', ...payload, intentId, timestamp: now, updatedAt: now }),
    );
  } catch {}
  return intentId;
}

export function readGiftRecordIntent(intentId?: string): GiftRecordIntent | null {
  if (!intentId) return null;
  try {
    const raw = window.localStorage.getItem(INTENT_PREFIX + intentId);
    return raw ? (JSON.parse(raw) as GiftRecordIntent) : null;
  } catch {
    return null;
  }
}

/** Merge a patch into a stored intent. Never resurrects a cleared intent. */
export function updateGiftRecordIntent(
  intentId: string | undefined,
  patch: Partial<GiftRecordIntent>,
): GiftRecordIntent | null {
  if (!intentId) return null;
  const current = readGiftRecordIntent(intentId);
  if (!current) return null;
  const next: GiftRecordIntent = { ...current, ...patch, intentId: current.intentId, updatedAt: Date.now() };
  try {
    window.localStorage.setItem(INTENT_PREFIX + intentId, JSON.stringify(next));
  } catch {}
  return next;
}

export function excludeGiftRecordIntentHash(intentId: string | undefined, txHash: string): void {
  const current = readGiftRecordIntent(intentId);
  if (!current) return;
  const excluded = new Set((current.excludedTxHashes || []).map((h) => h.toLowerCase()));
  excluded.add(txHash.toLowerCase());
  updateGiftRecordIntent(intentId, { excludedTxHashes: Array.from(excluded) });
}

/**
 * Claim a hash for exactly this intent, synchronously, before any await.
 * Returns false when the intent already claimed a different hash: that late
 * hash is excluded here and must be safety-netted by the caller, never
 * silently swapped in.
 */
export function claimGiftRecordIntentHash(intentId: string | undefined, txHash: string): boolean {
  if (!intentId) return false;
  const intent = readGiftRecordIntent(intentId);
  if (!intent) return false;
  if (intent.txHash && intent.txHash.toLowerCase() !== txHash.toLowerCase()) {
    excludeGiftRecordIntentHash(intentId, txHash);
    return false;
  }
  const next = updateGiftRecordIntent(intentId, { txHash, state: 'broadcasted' });
  if (!next) return false;
  rememberPendingDonation({
    txHash,
    recipientId: next.recipientId,
    senderId: next.senderId,
    amount: next.amount,
    tokenSymbol: next.tokenSymbol,
    tokenAddress: next.tokenAddress,
    chainId: next.chainId,
    message: next.message,
    messageTemplate: next.messageTemplate,
    postId: next.postId,
    timestamp: next.timestamp,
  });
  return true;
}

export function attachGiftRecordIntentHash(intentId: string | undefined, txHash: string): boolean {
  return claimGiftRecordIntentHash(intentId, txHash);
}

export function clearGiftRecordIntent(intentId?: string) {
  if (intentId) {
    try { window.localStorage.removeItem(INTENT_PREFIX + intentId); } catch {}
  }
}

export function listGiftRecordIntents(): GiftRecordIntent[] {
  const out: GiftRecordIntent[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k?.startsWith(INTENT_PREFIX)) {
        try { out.push(JSON.parse(window.localStorage.getItem(k) || '')); } catch {}
      }
    }
  } catch {}
  return out.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

export function removeGiftRecordIntentById(intentId: string) {
  clearGiftRecordIntent(intentId);
}

/**
 * Evidence lifecycle (Angel GPT P0-01/P0-02, 2026-12-27): an invoked
 * signing request whose outcome is unknown is NEVER deleted by age and
 * NEVER treated as cancelled by a chain scan that found nothing.
 * Display, send-lock, evidence retention and reconciliation are separate:
 * - evidence: unresolved until recorded / wallet-rejected / provably
 *   undelivered, however old;
 * - send-lock: only while recent (or while a known hash is unrecorded);
 * - after the lock window the intent moves to reconciliation_needed and
 *   background recovery keeps checking it, without blocking a new gift.
 */
export function isUnresolvedGiftIntent(intent: GiftRecordIntent, now = Date.now()): boolean {
  void now;
  if (!intent?.intentId) return false;
  if (intent.state === 'recorded' || intent.state === 'cancelled'
    || intent.state === 'rejected' || intent.state === 'failed'
    || intent.state === 'prepared') return false;
  return true;
}

/** Send-lock only: recent unknown outcome, or known hash not yet recorded. */
export function isLockingGiftIntent(intent: GiftRecordIntent, now = Date.now()): boolean {
  if (!isUnresolvedGiftIntent(intent, now)) return false;
  if (intent.state === 'reconciliation_needed') return false;
  const age = now - (intent.timestamp || 0);
  if (intent.txHash) return age <= GIFT_INTENT_MAX_AGE_MS;
  return age <= GIFT_INTENT_RESTORE_MAX_AGE_MS;
}

/**
 * A chain scan that finds nothing proves only "not observed yet":
 * the WalletConnect request may still sit in the wallet, the tx may be
 * in mempool, the user may sign later. Timeout is not cancellation, so
 * this never auto-expires an invoked intent. Kept for call-site clarity.
 */
export function shouldAutoExpireUnresolvedIntent(
  intent: GiftRecordIntent,
  opts: { now?: number; scanComplete: boolean; scanFoundTx: boolean },
): boolean {
  void intent; void opts;
  return false;
}

/** Move an unknown-outcome intent to reconciliation, keeping all evidence. */
export function markGiftIntentReconciliation(
  intentId: string | undefined,
  reason: string,
  candidateTxHashes?: string[],
): GiftRecordIntent | null {
  if (!intentId) return null;
  return updateGiftRecordIntent(intentId, {
    state: 'reconciliation_needed',
    reconciliationReason: reason,
    ...(candidateTxHashes?.length ? { candidateTxHashes } : {}),
  });
}

/** Immutable snapshot captured before provider invocation (P0-04). */
export function snapshotGiftIntent(intent: GiftRecordIntent | null): Readonly<GiftRecordIntent> | null {
  if (!intent) return null;
  return Object.freeze(JSON.parse(JSON.stringify(intent)) as GiftRecordIntent);
}

/** Deletable only when terminal, or prepared (never invoked) and expired. */
export function isPrunableGiftIntent(intent: GiftRecordIntent, now = Date.now()): boolean {
  if (!intent?.intentId) return true;
  if (intent.state === 'recorded' || intent.state === 'cancelled'
    || intent.state === 'rejected' || intent.state === 'failed') return true;
  if (intent.state === 'prepared' && !intent.txHash) {
    return now - (intent.timestamp || 0) > GIFT_INTENT_PREPARED_MAX_AGE_MS;
  }
  return false;
}

/**
 * Delete only terminal / never-invoked-expired intents. Unknown-outcome
 * evidence is retained for reconciliation however old it is.
 */
export function pruneGiftRecordIntents(now = Date.now()): number {
  let removed = 0;
  for (const intent of listGiftRecordIntents()) {
    if (isPrunableGiftIntent(intent, now)) {
      clearGiftRecordIntent(intent.intentId);
      removed += 1;
    }
  }
  return removed;
}

export function findUnresolvedGiftRecordIntent(opts?: {
  senderId?: string | null;
  recipientId?: string | null;
}): GiftRecordIntent | null {
  const now = Date.now();
  pruneGiftRecordIntents(now);
  for (const intent of listGiftRecordIntents()) {
    if (!isLockingGiftIntent(intent, now)) continue;
    if (intent.scanExcluded && !intent.txHash) continue;
    if (opts?.senderId && intent.senderId && intent.senderId !== opts.senderId) continue;
    if (opts?.recipientId && intent.recipientId !== opts.recipientId) continue;
    return intent;
  }
  return null;
}

/** Hashes already claimed by other intents must never satisfy a new intent. */
export function claimedGiftTxHashes(exceptIntentId?: string): string[] {
  const hashes = new Set<string>();
  for (const intent of listGiftRecordIntents()) {
    if (exceptIntentId && intent.intentId === exceptIntentId) continue;
    if (intent.txHash) hashes.add(intent.txHash.toLowerCase());
    for (const h of intent.excludedTxHashes || []) hashes.add(h.toLowerCase());
  }
  return Array.from(hashes);
}
