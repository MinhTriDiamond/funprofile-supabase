/**
 * Sequential WalletConnect signing-request gate + session health (iOS fix).
 *
 * Why this exists (Tri video 2026-12-26): the first CAMLY gift broadcast and
 * was recorded, then a second USDT gift opened MetaMask on its home screen
 * with no confirmation sheet for ~25s and never broadcast. Two mechanisms in
 * the old flow can produce exactly that:
 *
 * 1. The app considered the first send finished when a hash arrived (wallet
 *    response OR chain scan), but the underlying provider.request promise can
 *    still be unresolved when the scan wins or the WalletConnect response is
 *    missed while iOS backgrounds the tab. A second eth_sendTransaction then
 *    goes out on a session whose previous request the wallet/relay may still
 *    treat as pending, and MetaMask shows home instead of a second prompt.
 * 2. The wallet app was opened 300ms after invoking provider.request. On iOS
 *    that backgrounds Safari almost immediately, which can suspend the relay
 *    WebSocket before the session-request publish has actually left the page.
 *    The request then sits unpublished/queued while the user stares at the
 *    wallet home screen. Reopening the wallet cannot show a prompt for a
 *    request the relay never received.
 *
 * Rules enforced here:
 * - One provider signing request at a time, tracked by its real settlement,
 *   not by UI state. A second send waits a bounded time for the first to
 *   settle; if the first is provably broadcast on-chain (hash seen) the
 *   wallet queue is clear, so a shorter wait is enough. If the first is
 *   unresolved and NOT proven broadcast, the second request is never invoked.
 * - Session health is checked with the WalletConnect session ping
 *   (signClient.ping), never with eth_chainId: eth_chainId is itself a
 *   session request that can queue behind a pending signing prompt.
 * - If the session is unhealthy BEFORE the signing request is invoked, the
 *   request is provably undelivered, so the user may safely tap again after
 *   reconnecting. Nothing here ever re-invokes a signing request.
 * - After invoking, we wait for the sign client's session_request_sent event
 *   (when exposed) plus a foreground settle window so the relay publish can
 *   leave the page before the wallet app backgrounds it. The event alone is
 *   not a relay acknowledgement, hence the settle window. No event API means
 *   a longer fixed foreground window. Telemetry never carries topic/URI.
 */

export type PreviousRequestOutcome =
  | 'none'
  | 'settled'
  | 'proven_broadcast_timeout'
  | 'unresolved_timeout';

interface TrackedRequest {
  id: number;
  settled: boolean;
  provenBroadcast: boolean;
  startedAt: number;
  settledPromise: Promise<void>;
}

/**
 * Send-in-flight guard. Regression 2026-12-27: the hook set a boolean true
 * at confirm tap, then later re-checked that same boolean after the
 * duplicate query and bailed out of its OWN send before any attempt,
 * provider request or two-tap button existed. A guard must distinguish
 * "another send is running" from "this send holds the guard".
 */
export interface SendGuard {
  tryAcquire: () => boolean;
  release: () => void;
  readonly active: boolean;
}
export function createSendGuard(): SendGuard {
  let held = false;
  return {
    tryAcquire: () => {
      if (held) return false;
      held = true;
      return true;
    },
    release: () => { held = false; },
    get active() { return held; },
  };
}

let nextId = 1;
let current: TrackedRequest | null = null;

/** Test seam: forget tracked state between unit tests. */
export function __resetWalletRequestQueueForTests(): void {
  current = null;
  nextId = 1;
}

export function hasUnresolvedWalletRequest(): boolean {
  return !!current && !current.settled;
}

export function previousWalletRequestProvenBroadcast(): boolean {
  return !!current && !current.settled && current.provenBroadcast;
}

/**
 * Register the real provider promise. Settlement is observed even when the
 * caller stops awaiting it (chain scan won, dialog closed, timeout toast).
 */
export function trackWalletRequest<T>(promise: Promise<T>): { id: number; markProvenBroadcast: () => void } {
  const entry: TrackedRequest = {
    id: nextId++,
    settled: false,
    provenBroadcast: false,
    startedAt: Date.now(),
    settledPromise: Promise.resolve(),
  };
  entry.settledPromise = promise.then(
    () => { entry.settled = true; },
    () => { entry.settled = true; },
  );
  current = entry;
  return {
    id: entry.id,
    markProvenBroadcast: () => { entry.provenBroadcast = true; },
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Bounded wait for the previous provider request before invoking a new one.
 * - none/settled: safe to proceed.
 * - proven_broadcast_timeout: first tx is on-chain, wallet prompt queue is
 *   clear even though its response was lost; proceed after session ping.
 * - unresolved_timeout: outcome unknown; caller must NOT invoke a second
 *   signing request.
 */
export async function waitForPreviousWalletRequest(opts?: {
  unresolvedWaitMs?: number;
  provenBroadcastWaitMs?: number;
  sleepFn?: (ms: number) => Promise<void>;
}): Promise<PreviousRequestOutcome> {
  const entry = current;
  if (!entry || entry.settled) return 'none';
  const waitMs = entry.provenBroadcast
    ? (opts?.provenBroadcastWaitMs ?? 2_500)
    : (opts?.unresolvedWaitMs ?? 8_000);
  const doSleep = opts?.sleepFn ?? sleep;
  const outcome = await Promise.race([
    entry.settledPromise.then(() => 'settled' as const),
    doSleep(waitMs).then(() => 'timeout' as const),
  ]);
  if (outcome === 'settled' || entry.settled) return 'settled';
  return entry.provenBroadcast ? 'proven_broadcast_timeout' : 'unresolved_timeout';
}

// ── WalletConnect session health ──────────────────────────────────────────

export interface WalletSessionHealth {
  status: 'healthy' | 'recovered' | 'unhealthy' | 'unavailable';
  pingMs?: number;
}

type AnyRecord = Record<string, any>;

export function extractSignClient(provider: unknown): AnyRecord | null {
  const p = provider as AnyRecord | null;
  if (!p) return null;
  // @walletconnect/ethereum-provider 2.21: provider.signer is the
  // UniversalProvider, signer.client is the SignClient.
  return p.signer?.client ?? p.client ?? p.signer ?? null;
}

export function extractSessionTopic(provider: unknown): string | null {
  const p = provider as AnyRecord | null;
  if (!p) return null;
  const topic = p.session?.topic ?? p.signer?.session?.topic ?? p.signer?.client?.session?.topic;
  return typeof topic === 'string' && topic.length > 0 ? topic : null;
}

export function extractWalletSession(provider: unknown): AnyRecord | null {
  const p = provider as AnyRecord | null;
  if (!p) return null;
  const session = p.session ?? p.signer?.session ?? p.signer?.client?.session;
  return session && typeof session === 'object' ? session : null;
}

export interface WalletSessionAssessment {
  status: 'ok' | 'stale' | 'missing_topic' | 'unavailable';
  /** Seconds until session expiry, when exposed. Never logged with topic. */
  expiresInSec?: number;
  peerName?: string;
}

/**
 * Detect a dead WalletConnect session BEFORE invoking a signing request:
 * expired/near-expiry session or a session object without a topic means
 * the request would publish into a queue MetaMask will never present.
 * Across preview origins each origin owns separate WC storage, so a
 * session paired on an old preview/fun.rich is invisible here and the
 * connector can report connected while its session is stale. Failing
 * here is provably undelivered: guided reconnect, then user taps again.
 */
export function assessWalletSession(
  provider: unknown,
  opts?: { nowSec?: number; minTtlSec?: number },
): WalletSessionAssessment {
  const session = extractWalletSession(provider);
  if (!session) return { status: 'unavailable' };
  const peerName = typeof session.peer?.metadata?.name === 'string'
    ? session.peer.metadata.name : undefined;
  if (!session.topic || typeof session.topic !== 'string') {
    return { status: 'missing_topic', peerName };
  }
  const expiry = typeof session.expiry === 'number' ? session.expiry : null;
  if (expiry !== null) {
    const nowSec = opts?.nowSec ?? Math.floor(Date.now() / 1000);
    const expiresInSec = expiry - nowSec;
    if (expiresInSec <= (opts?.minTtlSec ?? 60)) {
      return { status: 'stale', expiresInSec, peerName };
    }
    return { status: 'ok', expiresInSec, peerName };
  }
  return { status: 'ok', peerName };
}

export function extractRelayer(provider: unknown): AnyRecord | null {
  const client = extractSignClient(provider);
  return client?.core?.relayer ?? (provider as AnyRecord | null)?.core?.relayer ?? null;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Ping the WalletConnect session; on failure restart the relay transport
 * once and ping again. Runs while the page is still foreground, BEFORE any
 * signing request is invoked, so an unhealthy result means the signing
 * request was provably never sent.
 */
export async function ensureWalletSessionHealthy(
  provider: unknown,
  opts?: {
    pingTimeoutMs?: number;
    restartTimeoutMs?: number;
    onEvent?: (event: 'ping_started' | 'ping_ok' | 'ping_failed' | 'relayer_restarted') => void;
  },
): Promise<WalletSessionHealth> {
  const client = extractSignClient(provider);
  const topic = extractSessionTopic(provider);
  if (!client || typeof client.ping !== 'function' || !topic) {
    return { status: 'unavailable' };
  }
  const pingTimeoutMs = opts?.pingTimeoutMs ?? 6_000;
  const pingOnce = async (): Promise<number> => {
    const started = Date.now();
    opts?.onEvent?.('ping_started');
    await withTimeout(Promise.resolve(client.ping({ topic })), pingTimeoutMs, 'WC_SESSION_PING');
    return Date.now() - started;
  };
  try {
    const pingMs = await pingOnce();
    opts?.onEvent?.('ping_ok');
    return { status: 'healthy', pingMs };
  } catch {
    opts?.onEvent?.('ping_failed');
  }
  const relayer = extractRelayer(provider);
  if (relayer && typeof relayer.restartTransport === 'function') {
    try {
      await withTimeout(
        Promise.resolve(relayer.restartTransport()),
        opts?.restartTimeoutMs ?? 6_000,
        'WC_RELAYER_RESTART',
      );
      opts?.onEvent?.('relayer_restarted');
    } catch { /* fall through to second ping / unhealthy */ }
  }
  try {
    const pingMs = await pingOnce();
    opts?.onEvent?.('ping_ok');
    return { status: 'recovered', pingMs };
  } catch {
    opts?.onEvent?.('ping_failed');
    return { status: 'unhealthy' };
  }
}

// ── Publish settle window before opening the wallet app ───────────────────

export interface RequestSentWaiter {
  /** Call right after invoking provider.request. Resolves when it is safe
   *  to background the page by opening the wallet app. */
  wait: () => Promise<'event' | 'timeout' | 'unavailable'>;
  cancel: () => void;
}

/**
 * Register the session_request_sent listener BEFORE invoking the request.
 * The sign client emits it when the session request publish is invoked; it
 * is not a relay ack, so after the event we still hold the page foreground
 * for a settle window. Without the event API we hold a longer fixed window.
 */
export function createRequestSentWaiter(
  provider: unknown,
  opts?: {
    method?: string;
    eventTimeoutMs?: number;
    settleAfterEventMs?: number;
    fallbackWindowMs?: number;
    sleepFn?: (ms: number) => Promise<void>;
  },
): RequestSentWaiter {
  const client = extractSignClient(provider);
  const emitter: AnyRecord | null =
    client && typeof client.on === 'function' ? client
    : client?.events && typeof client.events.on === 'function' ? client.events
    : null;
  const method = opts?.method ?? 'eth_sendTransaction';
  const eventTimeoutMs = opts?.eventTimeoutMs ?? 2_500;
  const settleAfterEventMs = opts?.settleAfterEventMs ?? 1_200;
  const fallbackWindowMs = opts?.fallbackWindowMs ?? 1_800;
  const doSleep = opts?.sleepFn ?? sleep;

  let resolveEvent: ((seen: boolean) => void) | null = null;
  let cancelled = false;
  let earlyEventAt = 0;
  const registeredAt = Date.now();
  const listener = (payload: AnyRecord) => {
    // Correlate by method when the payload carries one; an event for a
    // different method (e.g. chain switch) must not settle this waiter.
    // Events arriving before wait() are timestamped, not lost (P1-02).
    const sentMethod = payload?.request?.method;
    if (sentMethod && sentMethod !== method) return;
    if (resolveEvent) resolveEvent(true);
    else earlyEventAt = Date.now();
  };
  if (emitter) {
    try { emitter.on('session_request_sent', listener); } catch { /* unavailable */ }
  }
  const cleanup = () => {
    if (!emitter) return;
    try {
      if (typeof emitter.removeListener === 'function') emitter.removeListener('session_request_sent', listener);
      else if (typeof emitter.off === 'function') emitter.off('session_request_sent', listener);
    } catch { /* best effort */ }
  };

  return {
    cancel: () => { cancelled = true; cleanup(); },
    wait: async () => {
      const invokedAt = Date.now();
      try {
        if (!emitter) {
          await doSleep(fallbackWindowMs);
          return 'unavailable';
        }
        const seen = earlyEventAt >= registeredAt && earlyEventAt > 0
          ? true
          : await Promise.race([
              new Promise<boolean>((resolve) => { resolveEvent = resolve; }),
              doSleep(eventTimeoutMs).then(() => false),
            ]);
        if (cancelled) return seen ? 'event' : 'timeout';
        if (seen) {
          await doSleep(settleAfterEventMs);
          return 'event';
        }
        // No event: hold foreground until the fallback window has elapsed
        // since invocation, so the publish still gets its chance to leave.
        const remaining = fallbackWindowMs - (Date.now() - invokedAt);
        if (remaining > 0) await doSleep(remaining);
        return 'timeout';
      } finally {
        cleanup();
      }
    },
  };
}

/**
 * Errors that prove the signing request never reached the wallet, so a
 * user-tapped retry cannot duplicate a transfer. Generic timeouts and
 * unknown errors are deliberately NOT in this list.
 */
/** State evidence beats error-string matching (P1-03). */
export function classifyUndelivered(
  error: unknown,
  state: { providerInvoked: boolean; sessionHealthyBeforeInvoke?: boolean },
): 'provably_undelivered' | 'unknown' {
  if (!state.providerInvoked) return 'provably_undelivered';
  return isProvablyUndeliveredError(error) ? 'provably_undelivered' : 'unknown';
}

export function isProvablyUndeliveredError(error: unknown): boolean {
  const msg = String((error as { message?: string })?.message ?? error ?? '').toLowerCase();
  return (
    msg.includes('wallet_session_unhealthy_before_request') ||
    msg.includes('wallet_session_stale_before_request') ||
    msg.includes('wallet_prepare_timeout_before_request') ||
    msg.includes('failed to publish') ||
    msg.includes('publish failed') ||
    msg.includes('no matching key') ||
    msg.includes('session topic') && msg.includes('not found') ||
    msg.includes('request expired before') ||
    msg.includes('couldn\'t establish socket connection to the relay')
  );
}

// ── Prepared-transaction cache (prepare at review step, reuse at confirm) ─

export interface PreparedSendValues {
  gas?: bigint;
  gasPrice?: bigint;
  preparedAt: number;
}

const preparedCache = new Map<string, { promise: Promise<PreparedSendValues>; expiresAt: number }>();

/**
 * Coalescing TTL cache: preparation started on the review step is reused by
 * the confirm tap for the exact same gift identity, so gas/RPC latency does
 * not sit between the tap and the wallet prompt. Slow preparation therefore
 * shows on the review step, not as a dead confirm button.
 */
export function getOrPrepareSend(
  key: string,
  prepare: () => Promise<Omit<PreparedSendValues, 'preparedAt'>>,
  opts?: { ttlMs?: number; now?: () => number },
): Promise<PreparedSendValues> {
  const now = opts?.now ?? Date.now;
  const ttlMs = opts?.ttlMs ?? 60_000;
  const existing = preparedCache.get(key);
  if (existing && existing.expiresAt > now()) return existing.promise;
  const promise = prepare().then((values) => ({ ...values, preparedAt: now() }));
  preparedCache.set(key, { promise, expiresAt: now() + ttlMs });
  // A failed preparation must not poison the cache for the confirm tap.
  promise.catch(() => {
    if (preparedCache.get(key)?.promise === promise) preparedCache.delete(key);
  });
  return promise;
}

export function __resetPreparedSendCacheForTests(): void {
  preparedCache.clear();
}
