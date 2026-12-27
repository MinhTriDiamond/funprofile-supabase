/**
 * Wallet signing attempt state machine + telemetry (iOS confirmation fix V1.1).
 *
 * Invariant: ONE GIFT INTENT - ONE ACTIVE SIGNING REQUEST.
 * Timeout, UI reset, disconnect or dialog close never prove cancellation:
 * an attempt whose outcome is unknown stays pending_unknown and blocks a
 * second signing request for the same intent until it resolves.
 *
 * Telemetry records only observable milestones. There is deliberately no
 * REQUEST_DELIVERED event: the dApp cannot observe the wallet receiving
 * the request or the confirmation sheet appearing inside the wallet app.
 * No secrets, WalletConnect URI, session topic, signature or full payload
 * ever enter telemetry; the tx hash lives only in the business system.
 */

export type SigningState =
  | 'preparing'
  | 'ready'
  | 'signing_pending'
  | 'broadcasted'
  | 'verifying'
  | 'confirmed'
  | 'pending_unknown'
  | 'rejected'
  | 'failed';

export type SigningEvent =
  | 'SEND_CLICKED'
  | 'PREPARE_STARTED'
  | 'TX_PREPARED'
  | 'SIGN_CALL_STARTED'
  | 'PROVIDER_REQUEST_INVOKED'
  | 'WALLET_OPEN_ATTEMPTED'
  | 'PAGE_HIDDEN'
  | 'PAGE_VISIBLE'
  | 'WALLET_REOPEN_CLICKED'
  | 'TX_HASH_RECEIVED'
  | 'USER_REJECTED'
  | 'RESULT_UNKNOWN'
  | 'PREPARE_CACHE_HIT'
  | 'PREVIOUS_REQUEST_WAIT'
  | 'PREVIOUS_REQUEST_SETTLED'
  | 'PREVIOUS_REQUEST_PROVEN_BROADCAST'
  | 'PREVIOUS_REQUEST_UNRESOLVED'
  | 'SESSION_PING_STARTED'
  | 'SESSION_PING_OK'
  | 'SESSION_PING_FAILED'
  | 'RELAYER_RESTARTED'
  | 'SESSION_UNHEALTHY_BEFORE_REQUEST'
  | 'REQUEST_SENT_EVENT'
  | 'REQUEST_SENT_TIMEOUT'
  | 'PROVIDER_REQUEST_SETTLED'
  | 'SAFE_RETRY_AVAILABLE'
  | 'REQUEST_PUBLISHED_AWAITING_USER_OPEN'
  | 'WALLET_OPEN_TAPPED';

export interface SigningTelemetryRecord {
  attemptId: string;
  event: SigningEvent;
  /** Monotonic clock within the page session, for ordering and durations. */
  perfMs: number;
  /** Wall clock, for correlation across reloads. */
  atIso: string;
  walletKind?: string;
  chainId?: number;
}

const ACTIVE_STATES: ReadonlySet<SigningState> = new Set([
  'preparing',
  'ready',
  'signing_pending',
  'pending_unknown',
]);

export function isActiveSigningState(state: SigningState): boolean {
  return ACTIVE_STATES.has(state);
}

/** Legal transitions. Terminal states never reopen for the same attempt. */
const TRANSITIONS: Record<SigningState, SigningState[]> = {
  preparing: ['ready', 'failed'],
  ready: ['signing_pending', 'failed'],
  signing_pending: ['broadcasted', 'pending_unknown', 'rejected', 'failed'],
  // A late hash can still arrive after an unknown outcome.
  pending_unknown: ['broadcasted', 'rejected', 'failed'],
  broadcasted: ['verifying'],
  verifying: ['confirmed', 'failed'],
  confirmed: [],
  rejected: [],
  failed: [],
};

export class SigningAttempt {
  readonly attemptId: string;
  state: SigningState = 'preparing';
  readonly records: SigningTelemetryRecord[] = [];
  private readonly startedPerf: number;

  constructor(attemptId?: string) {
    this.attemptId =
      attemptId ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
    this.startedPerf = typeof performance !== 'undefined' ? performance.now() : 0;
  }

  transition(next: SigningState): boolean {
    if (!TRANSITIONS[this.state].includes(next)) return false;
    this.state = next;
    return true;
  }

  record(event: SigningEvent, extra?: { walletKind?: string; chainId?: number }): SigningTelemetryRecord {
    const rec: SigningTelemetryRecord = {
      attemptId: this.attemptId,
      event,
      perfMs: Math.round((typeof performance !== 'undefined' ? performance.now() : 0) - this.startedPerf),
      atIso: new Date().toISOString(),
      ...(extra?.walletKind ? { walletKind: extra.walletKind } : {}),
      ...(extra?.chainId ? { chainId: extra.chainId } : {}),
    };
    this.records.push(rec);
    return rec;
  }

  get isActive(): boolean {
    return isActiveSigningState(this.state);
  }
}

/**
 * One active signing request per gift intent, surviving component remounts
 * within the page session. Reopening the wallet never acquires a new slot.
 */
const activeByIntent = new Map<string, SigningAttempt>();

export function acquireSigningAttempt(intentKey: string): SigningAttempt | null {
  const existing = activeByIntent.get(intentKey);
  if (existing && existing.isActive) return null;
  const attempt = new SigningAttempt();
  activeByIntent.set(intentKey, attempt);
  return attempt;
}

export function releaseSigningAttempt(intentKey: string, attempt: SigningAttempt): void {
  if (activeByIntent.get(intentKey) === attempt && !attempt.isActive) {
    activeByIntent.delete(intentKey);
  }
}

export function activeSigningAttempt(intentKey: string): SigningAttempt | null {
  const existing = activeByIntent.get(intentKey);
  return existing && existing.isActive ? existing : null;
}

/** Identity of the gift a prepared transaction was built for. */
export interface PreparedTxIdentity {
  sender: string;
  recipient: string;
  tokenAddress: string | null;
  amount: string;
  chainId: number;
}

export function preparedTxKey(id: PreparedTxIdentity): string {
  return [
    id.sender.toLowerCase(),
    id.recipient.toLowerCase(),
    (id.tokenAddress ?? 'native').toLowerCase(),
    id.amount,
    String(id.chainId),
  ].join('|');
}

/**
 * A prepared transaction is usable only for the exact gift identity it was
 * prepared for. Any change of sender, recipient, token, amount or chain
 * invalidates it, so stale gas/fee/data can never ride along.
 */
export function isPreparedTxValid(
  preparedFor: PreparedTxIdentity | null,
  current: PreparedTxIdentity,
): boolean {
  if (!preparedFor) return false;
  return preparedTxKey(preparedFor) === preparedTxKey(current);
}

/** Milestone ordering guard: wallet opens only after the provider request. */
export function milestoneOrderOk(records: SigningTelemetryRecord[]): boolean {
  const idx = (e: SigningEvent) => records.findIndex((r) => r.event === e);
  const prepared = idx('TX_PREPARED');
  const invoked = idx('PROVIDER_REQUEST_INVOKED');
  const opened = idx('WALLET_OPEN_ATTEMPTED');
  if (prepared !== -1 && invoked !== -1 && prepared > invoked) return false;
  if (invoked !== -1 && opened !== -1 && invoked > opened) return false;
  return true;
}
