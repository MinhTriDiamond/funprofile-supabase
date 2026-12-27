/**
 * Chain scan fallback for gift signing on mobile.
 *
 * When iOS backgrounds the browser tab while MetaMask confirms, the
 * WalletConnect response carrying the tx hash can be missed even though the
 * transfer already broadcast and confirmed on-chain. This module finds that
 * exact transfer again from the chain itself: an ERC20 Transfer log matching
 * token, sender, recipient and exact value (parseUnits with the token's real
 * decimals - USDT on BSC is 18, CAMLY is 3), inside a bounded block window
 * captured before signing, excluding hashes already claimed elsewhere.
 *
 * It never sends anything and never invents a hash: no matching log, no hit.
 */
import { createPublicClient, http, parseAbiItem, parseUnits } from 'viem';
import { mainnet, bsc, bscTestnet, polygon } from 'viem/chains';

/** Single source for the public RPCs also used as wagmi transports (src/config/web3.ts). */
export const GIFT_CHAIN_RPC_URLS: Record<number, string> = {
  [mainnet.id]: 'https://ethereum-rpc.publicnode.com',
  [bsc.id]: 'https://bsc-rpc.publicnode.com',
  [bscTestnet.id]: 'https://data-seed-prebsc-1-s1.binance.org:8545/',
  [polygon.id]: 'https://polygon-bor-rpc.publicnode.com',
};

const CHAINS: Record<number, typeof bsc> = {
  [mainnet.id]: mainnet as typeof bsc,
  [bsc.id]: bsc,
  [bscTestnet.id]: bscTestnet as typeof bsc,
  [polygon.id]: polygon as typeof bsc,
};

export function createGiftPublicClient(chainId: number) {
  const chain = CHAINS[chainId];
  // Unknown chain: refuse, never guess BSC (Angel GPT P1-05).
  if (!chain) throw new Error(`UNSUPPORTED_CHAIN_${chainId}`);
  const url = GIFT_CHAIN_RPC_URLS[chain.id];
  return createPublicClient({
    chain,
    transport: http(url, { timeout: 8_000, retryCount: 0 }),
  });
}

export interface GiftScanDescriptor {
  intentId?: string;
  chainId: number;
  tokenAddress: string;
  tokenDecimals: number;
  /** Human amount string, exactly as signed, e.g. "5" USDT or "10000" CAMLY. */
  amount: string;
  from: string;
  to: string;
  /** Block captured (latest - 10) before signing. Missing = bounded lookback. */
  startBlock?: string | bigint;
  excludeTxHashes?: string[];
}

export interface GiftScanHit {
  txHash: string;
  blockNumber: bigint;
  logIndex: number;
}

export interface GiftScanClient {
  getBlockNumber: () => Promise<bigint>;
  getLogs: (args: Record<string, unknown>) => Promise<Array<Record<string, any>>>;
  getTransactionReceipt?: (args: { hash: `0x${string}` }) => Promise<{ status: string }>;
}

export interface GiftScanOptions {
  client?: GiftScanClient;
  chunkSize?: bigint | number;
  /** Per-request timeout. One hung RPC call must never stall the scan. */
  timeoutMs?: number;
  /** Window when startBlock is missing: latest - lookbackBlocks. */
  lookbackBlocks?: bigint | number;
  /** Hard cap on blocks scanned from the window start (bounded recovery). */
  maxBlocks?: bigint | number;
  fromBlockOverride?: bigint;
}

const TRANSFER_EVENT = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)');

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms)),
  ]);
}

export interface GiftScanCoverage {
  fromBlock: bigint;
  toBlock: bigint;
  latestBlock: bigint;
  /** True only when the whole required window was scanned without RPC error. */
  complete: boolean;
  capApplied: boolean;
  hasStartBlock: boolean;
  rpcErrors: string[];
}

export interface GiftScanDetailedResult {
  candidates: GiftScanHit[];
  coverage: GiftScanCoverage;
}

interface ScanWindowResult {
  hit: GiftScanHit | null;
  candidates: GiftScanHit[];
  latest: bigint;
  windowFrom: bigint;
  coverage: GiftScanCoverage;
}

async function scanWindow(
  descriptor: GiftScanDescriptor,
  opts: GiftScanOptions,
): Promise<ScanWindowResult> {
  const client = opts.client || (createGiftPublicClient(descriptor.chainId) as unknown as GiftScanClient);
  const timeoutMs = opts.timeoutMs ?? 8_000;
  const chunkSize = BigInt(opts.chunkSize ?? 1000);
  const lookback = BigInt(opts.lookbackBlocks ?? 2000);

  if (!CHAINS[descriptor.chainId]) throw new Error(`UNSUPPORTED_CHAIN_${descriptor.chainId}`);
  const emptyCoverage: GiftScanCoverage = {
    fromBlock: 0n, toBlock: 0n, latestBlock: 0n, complete: false,
    capApplied: false, hasStartBlock: false, rpcErrors: ['invalid descriptor'],
  };
  let expected: bigint;
  try {
    expected = parseUnits(descriptor.amount, descriptor.tokenDecimals);
  } catch {
    return { hit: null, candidates: [], latest: 0n, windowFrom: 0n, coverage: emptyCoverage };
  }
  if (expected <= 0n || !descriptor.tokenAddress || !descriptor.from || !descriptor.to) {
    return { hit: null, candidates: [], latest: 0n, windowFrom: 0n, coverage: emptyCoverage };
  }

  const latest = await withTimeout(client.getBlockNumber(), timeoutMs, 'GIFT_SCAN_BLOCK');
  let windowFrom: bigint;
  if (opts.fromBlockOverride !== undefined) {
    windowFrom = opts.fromBlockOverride;
  } else if (descriptor.startBlock !== undefined && descriptor.startBlock !== null && descriptor.startBlock !== '') {
    windowFrom = BigInt(descriptor.startBlock);
  } else {
    windowFrom = latest > lookback ? latest - lookback : 0n;
  }
  if (windowFrom < 0n) windowFrom = 0n;
  if (windowFrom > latest) windowFrom = latest;

  let windowTo = latest;
  if (opts.maxBlocks !== undefined) {
    const cap = windowFrom + BigInt(opts.maxBlocks) - 1n;
    if (cap < windowTo) windowTo = cap;
  }

  const excluded = new Set((descriptor.excludeTxHashes || []).map((h) => h.toLowerCase()));
  const hits: GiftScanHit[] = [];
  let firstError: Error | null = null;

  for (let from = windowFrom; from <= windowTo; from += chunkSize) {
    const to = from + chunkSize - 1n > windowTo ? windowTo : from + chunkSize - 1n;
    try {
      const logs = await withTimeout(
        client.getLogs({
          address: descriptor.tokenAddress as `0x${string}`,
          event: TRANSFER_EVENT,
          args: {
            from: descriptor.from as `0x${string}`,
            to: descriptor.to as `0x${string}`,
          },
          fromBlock: from,
          toBlock: to,
        }),
        timeoutMs,
        'GIFT_SCAN_LOGS',
      );
      for (const log of logs || []) {
        const value = log?.args?.value;
        const hash = log?.transactionHash as string | undefined;
        if (!hash || value !== expected) continue;
        if (excluded.has(hash.toLowerCase())) continue;
        hits.push({
          txHash: hash,
          blockNumber: BigInt(log.blockNumber ?? from),
          logIndex: Number(log.logIndex ?? 0),
        });
      }
    } catch (err) {
      // Keep scanning other chunks; an incomplete scan with no hit is an
      // error, never proof that nothing broadcast.
      if (!firstError) firstError = err as Error;
    }
    // No early break: uniqueness needs every candidate in the window.
  }

  hits.sort((a, b) =>
    a.blockNumber === b.blockNumber ? a.logIndex - b.logIndex : a.blockNumber < b.blockNumber ? -1 : 1,
  );
  const deduped = hits.filter((h, i) => hits.findIndex((x) => x.txHash.toLowerCase() === h.txHash.toLowerCase()) === i);
  const hasStartBlock = descriptor.startBlock !== undefined && descriptor.startBlock !== null && descriptor.startBlock !== '';
  const coverage: GiftScanCoverage = {
    fromBlock: windowFrom,
    toBlock: windowTo,
    latestBlock: latest,
    // A capped window (e.g. 20,000 blocks) that stops before latest is
    // incomplete coverage, never proof of absence (P0-02).
    complete: !firstError && windowTo >= latest && hasStartBlock,
    capApplied: windowTo < latest,
    hasStartBlock,
    rpcErrors: firstError ? [firstError.message] : [],
  };
  // Exactly one candidate is a hit; several candidates are ambiguous and
  // must go to reconciliation, never auto-pick the earliest (P0-03).
  if (deduped.length === 1) return { hit: deduped[0], candidates: deduped, latest, windowFrom, coverage };
  if (deduped.length > 1) return { hit: null, candidates: deduped, latest, windowFrom, coverage };
  if (firstError) throw firstError;
  return { hit: null, candidates: [], latest, windowFrom, coverage };
}

/**
 * One bounded scan. Resolves the earliest matching transfer, or null when a
 * complete scan found nothing. Rejects when the scan was incomplete (RPC
 * error / timeout), so callers never treat blindness as "not sent".
 */
export async function scanGiftTransferOnce(
  descriptor: GiftScanDescriptor,
  opts: GiftScanOptions = {},
): Promise<GiftScanHit | null> {
  const { hit } = await scanWindow(descriptor, opts);
  return hit;
}

/**
 * Structured scan (P0-02/P0-03): candidates plus coverage. A null/empty
 * candidate list is only "not observed in the covered window", never
 * proof the signing request was cancelled.
 */
export async function scanGiftTransferDetailed(
  descriptor: GiftScanDescriptor,
  opts: GiftScanOptions = {},
): Promise<GiftScanDetailedResult> {
  const { candidates, coverage } = await scanWindow(descriptor, opts);
  return { candidates, coverage };
}

export type GiftCandidateDecision =
  | { kind: 'unique'; hit: GiftScanHit }
  | { kind: 'none' }
  | { kind: 'ambiguous'; candidates: GiftScanHit[] }
  | { kind: 'already_recorded'; candidates: GiftScanHit[] };

/**
 * Decide whether scan candidates may be assigned to this intent.
 * Server-recorded hashes are excluded first; assignment needs a captured
 * startBlock (exact linkage window) and exactly one remaining candidate.
 */
export function decideGiftCandidate(
  candidates: GiftScanHit[],
  opts: { recordedTxHashes?: string[]; hasStartBlock: boolean },
): GiftCandidateDecision {
  const recorded = new Set((opts.recordedTxHashes || []).map((h) => h.toLowerCase()));
  const fresh = candidates.filter((c) => !recorded.has(c.txHash.toLowerCase()));
  if (candidates.length > 0 && fresh.length === 0) return { kind: 'already_recorded', candidates };
  if (fresh.length === 0) return { kind: 'none' };
  if (!opts.hasStartBlock || fresh.length > 1) return { kind: 'ambiguous', candidates: fresh };
  return { kind: 'unique', hit: fresh[0] };
}

/**
 * Verify a candidate hash on-chain before any gift effect (P0-05):
 * receipt success plus an ERC20 Transfer log matching token contract,
 * sender, recipient and exact minor-unit amount.
 */
export async function verifyGiftTransferOnChain(
  descriptor: GiftScanDescriptor,
  txHash: string,
  client?: GiftScanClient & { getTransactionReceipt: (args: { hash: `0x${string}` }) => Promise<any> },
): Promise<boolean> {
  const c = client || (createGiftPublicClient(descriptor.chainId) as unknown as GiftScanClient & { getTransactionReceipt: (args: { hash: `0x${string}` }) => Promise<any> });
  const receipt = await c.getTransactionReceipt({ hash: txHash as `0x${string}` });
  if (!receipt || receipt.status !== 'success') return false;
  let expected: bigint;
  try { expected = parseUnits(descriptor.amount, descriptor.tokenDecimals); } catch { return false; }
  const transferTopic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
  for (const log of (receipt as { logs?: Array<Record<string, any>> }).logs || []) {
    if (String(log.address || '').toLowerCase() !== descriptor.tokenAddress.toLowerCase()) continue;
    const topics: string[] = log.topics || [];
    if (!topics[0] || topics[0].toLowerCase() !== transferTopic) continue;
    const fromTopic = topics[1] ? `0x${topics[1].slice(-40)}` : '';
    const toTopic = topics[2] ? `0x${topics[2].slice(-40)}` : '';
    if (fromTopic.toLowerCase() !== descriptor.from.toLowerCase()) continue;
    if (toTopic.toLowerCase() !== descriptor.to.toLowerCase()) continue;
    try { if (BigInt(log.data) === expected) return true; } catch { /* keep looking */ }
  }
  return false;
}

export interface GiftScanPoll {
  /** Resolves the first hit, or null on deadline / stop. Never rejects. */
  promise: Promise<GiftScanHit | null>;
  /** Scan right now (visibility return, check-now). Coalesces overlap. */
  scanNow: () => Promise<GiftScanHit | null>;
  stop: () => void;
}

export interface GiftScanPollOptions extends GiftScanOptions {
  firstDelayMs?: number;
  intervalMs?: number;
  deadlineMs?: number;
  overlapBlocks?: bigint | number;
  onError?: (err: Error) => void;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Live poll while the wallet request is outstanding: first scan after ~6s
 * (giving the wallet a chance to answer normally), then every ~4s with RPC
 * error backoff, rescanning a 20-block overlap so a log landing between
 * scans is never skipped, until a 10 minute deadline.
 */
export function pollGiftTransfer(
  descriptor: GiftScanDescriptor,
  opts: GiftScanPollOptions = {},
): GiftScanPoll {
  const firstDelayMs = opts.firstDelayMs ?? 6_000;
  const intervalMs = opts.intervalMs ?? 4_000;
  const deadlineMs = opts.deadlineMs ?? 10 * 60_000;
  const overlap = BigInt(opts.overlapBlocks ?? 20);
  const sleep = opts.sleep || ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const startedAt = Date.now();

  let stopped = false;
  let failures = 0;
  let lastLatest: bigint | null = null;
  let inFlight: Promise<GiftScanHit | null> | null = null;
  let wake: (() => void) | null = null;
  let resolvePromise: (hit: GiftScanHit | null) => void = () => {};
  const promise = new Promise<GiftScanHit | null>((resolve) => { resolvePromise = resolve; });
  let settled = false;
  const settle = (hit: GiftScanHit | null) => {
    if (settled) return;
    settled = true;
    resolvePromise(hit);
  };

  const doScan = async (): Promise<GiftScanHit | null> => {
    const fromBlockOverride = lastLatest !== null
      ? (lastLatest > overlap ? lastLatest - overlap : 0n)
      : undefined;
    try {
      const { hit, latest } = await scanWindow(descriptor, { ...opts, fromBlockOverride });
      lastLatest = latest;
      failures = 0;
      if (hit) settle(hit);
      return hit;
    } catch (err) {
      failures += 1;
      opts.onError?.(err as Error);
      return null;
    }
  };

  const scanNow = (): Promise<GiftScanHit | null> => {
    if (settled) return promise;
    if (wake) { const w = wake; wake = null; w(); }
    if (!inFlight) {
      inFlight = doScan().finally(() => { inFlight = null; });
    }
    return inFlight;
  };

  const waitInterruptible = async (ms: number) => {
    if (ms <= 0 || stopped) return;
    await Promise.race([
      sleep(ms),
      new Promise<void>((resolve) => { wake = resolve; }),
    ]);
    wake = null;
  };

  void (async () => {
    await waitInterruptible(firstDelayMs);
    while (!stopped && !settled) {
      if (Date.now() - startedAt >= deadlineMs) break;
      const hit = await scanNow();
      if (hit || stopped || settled) break;
      const backoff = failures > 0
        ? Math.min(intervalMs * 2 ** failures, 30_000)
        : intervalMs;
      const remaining = deadlineMs - (Date.now() - startedAt);
      if (remaining <= 0) break;
      await waitInterruptible(Math.min(backoff, remaining));
    }
    settle(null);
  })();

  return {
    promise,
    scanNow,
    stop: () => {
      stopped = true;
      if (wake) { const w = wake; wake = null; w(); }
      settle(null);
    },
  };
}

export interface WalletScanRaceResult {
  hash: string;
  source: 'wallet' | 'scan';
}

/**
 * First hash wins: the wallet response or the chain scan, whichever proves
 * broadcast first. A late wallet rejection after a scan hit is ignored; a
 * late different wallet hash is safety-netted through the callback, never
 * dropped and never swapped over the claimed hash. A wallet rejection that
 * arrives first still gets one immediate scan before failing, in case the
 * rejection was a transport error after broadcast.
 */
export async function raceWalletHashWithScan(
  walletPromise: Promise<string>,
  poll: GiftScanPoll,
  callbacks?: {
    onLateDifferentHash?: (hash: string) => void;
    onLateRejection?: (err: unknown) => void;
  },
): Promise<WalletScanRaceResult> {
  let winner: WalletScanRaceResult | null = null;

  const walletSettled = walletPromise.then(
    (hash) => ({ kind: 'wallet' as const, hash }),
    (err) => ({ kind: 'wallet-error' as const, err }),
  );
  const scanSettled = poll.promise.then((hit) =>
    hit ? { kind: 'scan' as const, hash: hit.txHash } : { kind: 'scan-empty' as const },
  );

  const first = await Promise.race([walletSettled, scanSettled]);

  if (first.kind === 'wallet') {
    winner = { hash: first.hash, source: 'wallet' };
    poll.stop();
    return winner;
  }
  if (first.kind === 'scan') {
    winner = { hash: first.hash, source: 'scan' };
    // Keep watching the wallet promise only as a safety net.
    void walletPromise.then(
      (hash) => {
        if (hash.toLowerCase() !== winner!.hash.toLowerCase()) {
          callbacks?.onLateDifferentHash?.(hash);
        }
      },
      (err) => callbacks?.onLateRejection?.(err),
    );
    poll.stop();
    return winner;
  }
  if (first.kind === 'wallet-error') {
    const hit = await poll.scanNow().catch(() => null);
    poll.stop();
    if (hit) return { hash: hit.txHash, source: 'scan' };
    throw first.err;
  }
  // Scan deadline reached with the wallet still silent: outcome unknown.
  // A hash arriving after this point is still safety-netted.
  void walletPromise.then(
    (hash) => callbacks?.onLateDifferentHash?.(hash),
    (err) => callbacks?.onLateRejection?.(err),
  );
  throw new Error('SIGN_REQUEST timeout: wallet result unknown, chain scan found no transfer yet');
}
