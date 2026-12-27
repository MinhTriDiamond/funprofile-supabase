import { describe, expect, test } from 'bun:test';
import {
  scanGiftTransferDetailed,
  decideGiftCandidate,
  verifyGiftTransferOnChain,
  createGiftPublicClient,
  type GiftScanClient,
  type GiftScanDescriptor,
} from './giftChainScan';
import { acquireGiftSendLock, releaseGiftSendLock } from './giftSendLock';
import { classifyUndelivered, createRequestSentWaiter } from './walletRequestQueue';

const SENDER = '0x1111111111111111111111111111111111111111';
const RECIPIENT = '0x2222222222222222222222222222222222222222';
const CAMLY = '0x0910320181889feFDE0BB1Ca63962b0A8882e413';
const desc: GiftScanDescriptor = {
  chainId: 56, tokenAddress: CAMLY, tokenDecimals: 3, amount: '10000',
  from: SENDER, to: RECIPIENT, startBlock: '1000',
};
const log = (hash: string, block: bigint, value = 10000000n) => ({
  args: { value }, transactionHash: hash, blockNumber: block, logIndex: 0,
});
function client(latest: bigint, logs: Array<Record<string, any>>, fail = false): GiftScanClient {
  return {
    getBlockNumber: async () => latest,
    getLogs: async () => { if (fail) throw new Error('RPC down'); return logs; },
  };
}

describe('Angel GPT HOLD checklist (automated subset)', () => {
  test('1-2 same amount twice: two candidates are ambiguous, never earliest-picked', async () => {
    const { candidates } = await scanGiftTransferDetailed(desc, {
      client: client(1100n, [log('0xa', 1005n), log('0xb', 1006n)]),
    });
    expect(candidates.length).toBe(2);
    expect(decideGiftCandidate(candidates, { hasStartBlock: true }).kind).toBe('ambiguous');
  });
  test('3 old recorded gift in window excluded by server hashes', async () => {
    const { candidates } = await scanGiftTransferDetailed(desc, {
      client: client(1100n, [log('0xold', 1005n), log('0xnew', 1006n)]),
    });
    const d = decideGiftCandidate(candidates, { hasStartBlock: true, recordedTxHashes: ['0xOLD'] });
    expect(d.kind).toBe('unique');
    if (d.kind === 'unique') expect(d.hit.txHash).toBe('0xnew');
  });
  test('4 external same-shape tx without startBlock linkage is ambiguous', () => {
    const d = decideGiftCandidate(
      [{ txHash: '0xext', blockNumber: 1005n, logIndex: 0 }], { hasStartBlock: false },
    );
    expect(d.kind).toBe('ambiguous');
  });
  test('5-6 late different hash: classification unknown after invoke, snapshot path covered in pendingDonation.test', () => {
    expect(classifyUndelivered(new Error('timeout'), { providerInvoked: true })).toBe('unknown');
    expect(classifyUndelivered(new Error('timeout'), { providerInvoked: false })).toBe('provably_undelivered');
  });
  test('7 reload: unresolved evidence survives (state-based, covered) + lock stale expiry', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    } as Storage;
    expect(acquireGiftSendLock('tab-a', { storage, now: 1000 })).toBe(true);
    expect(acquireGiftSendLock('tab-b', { storage, now: 2000 })).toBe(false);
    expect(acquireGiftSendLock('tab-b', { storage, now: 1000 + 91_000 })).toBe(true);
    releaseGiftSendLock('tab-b', { storage });
  });
  test('9 RPC failure mid-window: detailed scan rejects, coverage never complete', async () => {
    await expect(scanGiftTransferDetailed(desc, { client: client(1100n, [], true) })).rejects.toThrow('RPC down');
  });
  test('10 window beyond 20k cap: coverage incomplete, capApplied', async () => {
    const { candidates, coverage } = await scanGiftTransferDetailed(desc, {
      client: client(100_000n, []), maxBlocks: 20_000,
    });
    expect(candidates.length).toBe(0);
    expect(coverage.complete).toBe(false);
    expect(coverage.capApplied).toBe(true);
    expect(coverage.toBlock).toBe(1000n + 20_000n - 1n);
  });
  test('11 reverted receipt and mismatched transfer fail verification', async () => {
    const topic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
    const pad = (a: string) => `0x${'0'.repeat(24)}${a.slice(2)}`;
    const mk = (status: string, value: bigint) => ({
      getBlockNumber: async () => 1100n,
      getLogs: async () => [],
      getTransactionReceipt: async () => ({
        status,
        logs: [{ address: CAMLY, topics: [topic, pad(SENDER), pad(RECIPIENT)], data: `0x${value.toString(16)}` }],
      }),
    });
    expect(await verifyGiftTransferOnChain(desc, '0x1', mk('success', 10000000n) as any)).toBe(true);
    expect(await verifyGiftTransferOnChain(desc, '0x1', mk('reverted', 10000000n) as any)).toBe(false);
    expect(await verifyGiftTransferOnChain(desc, '0x1', mk('success', 999n) as any)).toBe(false);
  });
  test('12 two tabs: second acquire blocked while first holds', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    } as Storage;
    expect(acquireGiftSendLock('a', { storage, now: 0 })).toBe(true);
    expect(acquireGiftSendLock('b', { storage, now: 1000 })).toBe(false);
  });
  test('13-14 account/chain change + reject-retry: unknown chain refused, never BSC guess', () => {
    expect(() => createGiftPublicClient(999999)).toThrow('UNSUPPORTED_CHAIN');
  });
  test('15 one hash never two gifts: already_recorded decision', () => {
    const d = decideGiftCandidate(
      [{ txHash: '0xsame', blockNumber: 1005n, logIndex: 0 }],
      { hasStartBlock: true, recordedTxHashes: ['0xsame'] },
    );
    expect(d.kind).toBe('already_recorded');
  });
  test('P1-02 session_request_sent early event not lost, wrong method ignored', async () => {
    const listeners: Record<string, (p: any) => void> = {};
    const provider = { session: { topic: 't' }, client: { on: (e: string, fn: any) => { listeners[e] = fn; }, removeListener: () => {} } };
    const waiter = createRequestSentWaiter(provider, { settleAfterEventMs: 1, fallbackWindowMs: 5, eventTimeoutMs: 50 });
    listeners['session_request_sent']({ request: { method: 'wallet_switchEthereumChain' } });
    listeners['session_request_sent']({ request: { method: 'eth_sendTransaction' } });
    expect(await waiter.wait()).toBe('event');
  });
});
