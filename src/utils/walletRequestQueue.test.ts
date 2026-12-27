import { beforeEach, describe, expect, test } from 'bun:test';
import {
  __resetPreparedSendCacheForTests,
  __resetWalletRequestQueueForTests,
  createRequestSentWaiter,
  ensureWalletSessionHealthy,
  getOrPrepareSend,
  hasUnresolvedWalletRequest,
  isProvablyUndeliveredError,
  trackWalletRequest,
  waitForPreviousWalletRequest,
} from './walletRequestQueue';

// Regression: iOS second-send stuck, Tri video 2026-12-26. First CAMLY gift
// broadcast and recorded; second USDT gift opened MetaMask home with no
// confirmation sheet and never broadcast.

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

beforeEach(() => {
  __resetWalletRequestQueueForTests();
  __resetPreparedSendCacheForTests();
});

describe('sequential provider request gate', () => {
  test('first settled, then second may proceed immediately', async () => {
    const first = deferred<string>();
    trackWalletRequest(first.promise);
    expect(hasUnresolvedWalletRequest()).toBe(true);
    first.resolve('0xhash1');
    await first.promise;
    expect(await waitForPreviousWalletRequest()).toBe('none');
  });

  test('second waits for first settlement instead of invoking over it', async () => {
    const first = deferred<string>();
    trackWalletRequest(first.promise);
    const waiting = waitForPreviousWalletRequest({ unresolvedWaitMs: 5_000 });
    setTimeout(() => first.resolve('0xhash1'), 20);
    expect(await waiting).toBe('settled');
  });

  test('unresolved and not proven broadcast: second is blocked, never invoked', async () => {
    const first = deferred<string>();
    trackWalletRequest(first.promise);
    const outcome = await waitForPreviousWalletRequest({ unresolvedWaitMs: 30 });
    expect(outcome).toBe('unresolved_timeout');
    first.reject(new Error('user rejected'));
    await first.promise.catch(() => null);
  });

  test('scan-proven broadcast with lost wallet response: shorter wait, then proceed', async () => {
    const first = deferred<string>();
    const tracked = trackWalletRequest(first.promise);
    tracked.markProvenBroadcast();
    const started = Date.now();
    const outcome = await waitForPreviousWalletRequest({
      unresolvedWaitMs: 5_000,
      provenBroadcastWaitMs: 30,
    });
    expect(outcome).toBe('proven_broadcast_timeout');
    expect(Date.now() - started).toBeLessThan(1_000);
    first.resolve('0xhash1');
    await first.promise;
  });

  test('double tap: only the tracked request exists until it settles', async () => {
    const first = deferred<string>();
    trackWalletRequest(first.promise);
    // A double tap observes the unresolved request and must not create one.
    expect(hasUnresolvedWalletRequest()).toBe(true);
    expect(await waitForPreviousWalletRequest({ unresolvedWaitMs: 20 })).toBe('unresolved_timeout');
    first.resolve('0xhash1');
    await first.promise;
    expect(hasUnresolvedWalletRequest()).toBe(false);
  });
});

describe('session health before invoking (stale session)', () => {
  function fakeProvider(pingImpl: () => Promise<void>, restartImpl?: () => Promise<void>) {
    return {
      session: { topic: 'topic-never-logged' },
      signer: {
        client: {
          ping: pingImpl,
          core: { relayer: { restartTransport: restartImpl ?? (async () => {}) } },
        },
      },
    };
  }

  test('healthy session pings ok', async () => {
    const health = await ensureWalletSessionHealthy(fakeProvider(async () => {}));
    expect(health.status).toBe('healthy');
  });

  test('stale relay: ping fails, transport restarts, ping recovers', async () => {
    let pings = 0;
    let restarts = 0;
    const events: string[] = [];
    const health = await ensureWalletSessionHealthy(
      fakeProvider(
        async () => { pings += 1; if (pings === 1) throw new Error('relay disconnected'); },
        async () => { restarts += 1; },
      ),
      { onEvent: (e) => events.push(e) },
    );
    expect(health.status).toBe('recovered');
    expect(restarts).toBe(1);
    expect(events).toEqual(['ping_started', 'ping_failed', 'relayer_restarted', 'ping_started', 'ping_ok']);
  });

  test('dead session: unhealthy before request, provably undelivered', async () => {
    const health = await ensureWalletSessionHealthy(
      fakeProvider(async () => { throw new Error('relay disconnected'); }),
      { pingTimeoutMs: 50 },
    );
    expect(health.status).toBe('unhealthy');
    expect(isProvablyUndeliveredError(new Error('WALLET_SESSION_UNHEALTHY_BEFORE_REQUEST'))).toBe(true);
  });

  test('no sign client exposed: unavailable, caller falls back to settle window', async () => {
    expect((await ensureWalletSessionHealthy({ request: async () => null })).status).toBe('unavailable');
    expect((await ensureWalletSessionHealthy(null)).status).toBe('unavailable');
  });

  test('generic timeout is never proof of non-delivery', () => {
    expect(isProvablyUndeliveredError(new Error('SIGN_REQUEST timeout'))).toBe(false);
    expect(isProvablyUndeliveredError(new Error('User rejected'))).toBe(false);
    expect(isProvablyUndeliveredError(new Error('Failed to publish request'))).toBe(true);
  });
});

describe('publish settle window before opening wallet', () => {
  function fakeEmitterProvider() {
    const listeners = new Map<string, Array<(p: any) => void>>();
    return {
      emit: (event: string, payload: any) => listeners.get(event)?.forEach((fn) => fn(payload)),
      listenerCount: (event: string) => listeners.get(event)?.length ?? 0,
      provider: {
        session: { topic: 'topic-never-logged' },
        signer: {
          client: {
            ping: async () => {},
            on: (event: string, fn: (p: any) => void) => {
              listeners.set(event, [...(listeners.get(event) ?? []), fn]);
            },
            removeListener: (event: string, fn: (p: any) => void) => {
              listeners.set(event, (listeners.get(event) ?? []).filter((f) => f !== fn));
            },
          },
        },
      },
    };
  }

  test('session_request_sent event plus settle delay, listener cleaned up', async () => {
    const fake = fakeEmitterProvider();
    const waiter = createRequestSentWaiter(fake.provider, {
      eventTimeoutMs: 1_000,
      settleAfterEventMs: 30,
      fallbackWindowMs: 500,
    });
    const started = Date.now();
    const waiting = waiter.wait();
    fake.emit('session_request_sent', { request: { method: 'eth_sendTransaction' } });
    expect(await waiting).toBe('event');
    expect(Date.now() - started).toBeGreaterThanOrEqual(25);
    expect(fake.listenerCount('session_request_sent')).toBe(0);
  });

  test('relay ack/event timeout: fallback foreground window still elapses', async () => {
    const fake = fakeEmitterProvider();
    const waiter = createRequestSentWaiter(fake.provider, {
      eventTimeoutMs: 30,
      settleAfterEventMs: 10,
      fallbackWindowMs: 60,
    });
    const started = Date.now();
    expect(await waiter.wait()).toBe('timeout');
    expect(Date.now() - started).toBeGreaterThanOrEqual(55);
    expect(fake.listenerCount('session_request_sent')).toBe(0);
  });

  test('no event API: unavailable after fallback window', async () => {
    const waiter = createRequestSentWaiter({ request: async () => null }, { fallbackWindowMs: 30 });
    expect(await waiter.wait()).toBe('unavailable');
  });
});

describe('prepared transaction cache (slow preparation)', () => {
  test('preparation started at review is reused at confirm, coalesced', async () => {
    let calls = 0;
    const prepare = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 30));
      return { gas: 100n, gasPrice: 5n };
    };
    const [a, b] = await Promise.all([
      getOrPrepareSend('gift-1', prepare),
      getOrPrepareSend('gift-1', prepare),
    ]);
    const c = await getOrPrepareSend('gift-1', prepare);
    expect(calls).toBe(1);
    expect(a.gas).toBe(100n);
    expect(b).toBe(a);
    expect(c).toBe(a);
  });

  test('expired or different identity prepares again; failure does not poison', async () => {
    let now = 1_000;
    let calls = 0;
    const prepare = async () => { calls += 1; return { gas: BigInt(calls) }; };
    await getOrPrepareSend('gift-1', prepare, { ttlMs: 100, now: () => now });
    now += 200;
    const again = await getOrPrepareSend('gift-1', prepare, { ttlMs: 100, now: () => now });
    expect(again.gas).toBe(2n);
    await expect(getOrPrepareSend('gift-2', async () => { throw new Error('rpc down'); }))
      .rejects.toThrow('rpc down');
    const recovered = await getOrPrepareSend('gift-2', prepare);
    expect(recovered.gas).toBe(3n);
  });
});

import { assessWalletSession, createSendGuard } from './walletRequestQueue';

describe('send guard regression 2026-12-27 (confirm tap bailed itself)', () => {
  test('holder proceeds; second tap blocked; release allows next send', () => {
    const guard = createSendGuard();
    expect(guard.tryAcquire()).toBe(true);
    // The holder itself must never be treated as a competing send.
    expect(guard.active).toBe(true);
    expect(guard.tryAcquire()).toBe(false);
    guard.release();
    expect(guard.tryAcquire()).toBe(true);
    guard.release();
  });
});

describe('wallet session assessment across preview origins', () => {
  const nowSec = 1_800_000_000;
  test('healthy session with ttl ok', () => {
    const r = assessWalletSession(
      { session: { topic: 't', expiry: nowSec + 3600, peer: { metadata: { name: 'MetaMask' } } } },
      { nowSec },
    );
    expect(r.status).toBe('ok');
    expect(r.peerName).toBe('MetaMask');
  });
  test('expired or near-expiry session stale before request', () => {
    expect(assessWalletSession({ session: { topic: 't', expiry: nowSec - 5 } }, { nowSec }).status).toBe('stale');
    expect(assessWalletSession({ session: { topic: 't', expiry: nowSec + 30 } }, { nowSec }).status).toBe('stale');
    expect(isProvablyUndeliveredError(new Error('WALLET_SESSION_STALE_BEFORE_REQUEST'))).toBe(true);
    expect(isProvablyUndeliveredError(new Error('WALLET_PREPARE_TIMEOUT_BEFORE_REQUEST'))).toBe(true);
  });
  test('session without topic missing; no session unavailable', () => {
    expect(assessWalletSession({ session: { expiry: nowSec + 3600 } }, { nowSec }).status).toBe('missing_topic');
    expect(assessWalletSession({ request: async () => null }, { nowSec }).status).toBe('unavailable');
  });
});
