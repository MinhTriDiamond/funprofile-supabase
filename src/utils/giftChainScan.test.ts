import { describe, expect, test } from 'bun:test';
import {
  scanGiftTransferOnce,
  pollGiftTransfer,
  raceWalletHashWithScan,
  type GiftScanClient,
  type GiftScanDescriptor,
} from './giftChainScan';
import { createRecoveryScheduler } from './giftRecoverySchedule';

const SENDER = '0x1111111111111111111111111111111111111111';
const RECIPIENT = '0x2222222222222222222222222222222222222222';
const USDT = '0x55d398326f99059fF775485246999027B3197955';
const CAMLY = '0x0910320181889feFDE0BB1Ca63962b0A8882e413';

function fakeClient(opts: {
  latest: bigint;
  logsByRange?: (from: bigint, to: bigint) => Array<Record<string, any>>;
  failFirstLogs?: number;
  calls?: Array<{ from: bigint; to: bigint }>;
}): GiftScanClient {
  let failures = opts.failFirstLogs || 0;
  return {
    getBlockNumber: async () => opts.latest,
    getLogs: async (args: Record<string, any>) => {
      opts.calls?.push({ from: args.fromBlock, to: args.toBlock });
      if (failures > 0) { failures -= 1; throw new Error('RPC 429'); }
      return opts.logsByRange ? opts.logsByRange(args.fromBlock, args.toBlock) : [];
    },
  };
}

const usdtDesc: GiftScanDescriptor = {
  chainId: 56, tokenAddress: USDT, tokenDecimals: 18, amount: '5',
  from: SENDER, to: RECIPIENT, startBlock: '1000',
};

describe('gift chain scan matching', () => {
  test('USDT 18 decimals: exact 5 USDT value matches, other values do not', async () => {
    const client = fakeClient({
      latest: 1100n,
      logsByRange: () => [
        { args: { value: 4999999999999999999n }, transactionHash: '0xaaa', blockNumber: 1005n, logIndex: 1 },
        { args: { value: 5000000000000000000n }, transactionHash: '0xbbb', blockNumber: 1006n, logIndex: 2 },
      ],
    });
    const hit = await scanGiftTransferOnce(usdtDesc, { client });
    expect(hit?.txHash).toBe('0xbbb');
  });

  test('CAMLY 3 decimals: 10000 CAMLY is 10000000 base units', async () => {
    const client = fakeClient({
      latest: 1100n,
      logsByRange: () => [
        { args: { value: 10000n }, transactionHash: '0xwrong', blockNumber: 1005n, logIndex: 0 },
        { args: { value: 10000000n }, transactionHash: '0xright', blockNumber: 1007n, logIndex: 0 },
      ],
    });
    const hit = await scanGiftTransferOnce(
      { ...usdtDesc, tokenAddress: CAMLY, tokenDecimals: 3, amount: '10000' },
      { client },
    );
    expect(hit?.txHash).toBe('0xright');
  });

  test('chunks of 1000 blocks, excluded skipped, two candidates ambiguous never earliest-picked (P0-03)', async () => {
    const calls: Array<{ from: bigint; to: bigint }> = [];
    const client = fakeClient({
      latest: 3500n,
      calls,
      logsByRange: (from) => from === 3000n
        ? [
            { args: { value: 5000000000000000000n }, transactionHash: '0xlater', blockNumber: 3200n, logIndex: 5 },
            { args: { value: 5000000000000000000n }, transactionHash: '0xexcluded', blockNumber: 3100n, logIndex: 1 },
            { args: { value: 5000000000000000000n }, transactionHash: '0xearliest', blockNumber: 3150n, logIndex: 2 },
          ]
        : [],
    });
    const hit = await scanGiftTransferOnce(
      { ...usdtDesc, excludeTxHashes: ['0xEXCLUDED'] },
      { client },
    );
    expect(calls).toEqual([
      { from: 1000n, to: 1999n },
      { from: 2000n, to: 2999n },
      { from: 3000n, to: 3500n },
    ]);
    expect(hit).toBeNull();
  });

  test('missing startBlock uses bounded lookback latest-2000', async () => {
    const calls: Array<{ from: bigint; to: bigint }> = [];
    const client = fakeClient({ latest: 10000n, calls });
    const { startBlock, ...noStart } = usdtDesc;
    const hit = await scanGiftTransferOnce(noStart, { client });
    expect(hit).toBeNull();
    expect(calls[0].from).toBe(8000n);
  });

  test('incomplete scan rejects instead of claiming nothing was sent', async () => {
    const client = fakeClient({ latest: 1100n, failFirstLogs: 1 });
    await expect(scanGiftTransferOnce(usdtDesc, { client })).rejects.toThrow('RPC 429');
  });

  test('poll backs off on RPC error and still finds the transfer', async () => {
    let attempt = 0;
    const client: GiftScanClient = {
      getBlockNumber: async () => 1100n,
      getLogs: async () => {
        attempt += 1;
        if (attempt < 3) throw new Error('RPC down');
        return [{ args: { value: 5000000000000000000n }, transactionHash: '0xfound', blockNumber: 1050n, logIndex: 0 }];
      },
    };
    const poll = pollGiftTransfer(usdtDesc, {
      client, firstDelayMs: 0, intervalMs: 1, deadlineMs: 5000,
    });
    const hit = await poll.promise;
    expect(hit?.txHash).toBe('0xfound');
    expect(attempt).toBe(3);
  });
});

describe('wallet vs scan race', () => {
  const hitClient = fakeClient({
    latest: 1100n,
    logsByRange: () => [
      { args: { value: 5000000000000000000n }, transactionHash: '0xscanhash', blockNumber: 1050n, logIndex: 0 },
    ],
  });

  test('scan hash wins while wallet is silent; late different hash is safety-netted', async () => {
    let resolveWallet: (h: string) => void = () => {};
    const wallet = new Promise<string>((r) => { resolveWallet = r; });
    const late: string[] = [];
    const poll = pollGiftTransfer(usdtDesc, { client: hitClient, firstDelayMs: 0, intervalMs: 1 });
    const result = await raceWalletHashWithScan(wallet, poll, {
      onLateDifferentHash: (h) => late.push(h),
    });
    expect(result).toEqual({ hash: '0xscanhash', source: 'scan' });
    resolveWallet('0xotherhash');
    await new Promise((r) => setTimeout(r, 10));
    expect(late).toEqual(['0xotherhash']);
  });

  test('late wallet rejection after scan hit is ignored', async () => {
    let rejectWallet: (e: Error) => void = () => {};
    const wallet = new Promise<string>((_, rej) => { rejectWallet = rej; });
    const lateErrors: unknown[] = [];
    const poll = pollGiftTransfer(usdtDesc, { client: hitClient, firstDelayMs: 0, intervalMs: 1 });
    const result = await raceWalletHashWithScan(wallet, poll, {
      onLateRejection: (e) => lateErrors.push(e),
    });
    expect(result.source).toBe('scan');
    rejectWallet(new Error('session expired'));
    await new Promise((r) => setTimeout(r, 10));
    expect(lateErrors.length).toBe(1);
  });

  test('wallet hash wins when it answers first', async () => {
    const emptyClient = fakeClient({ latest: 1100n });
    const poll = pollGiftTransfer(usdtDesc, { client: emptyClient, firstDelayMs: 50, intervalMs: 1 });
    const result = await raceWalletHashWithScan(Promise.resolve('0xwallethash'), poll);
    expect(result).toEqual({ hash: '0xwallethash', source: 'wallet' });
  });

  test('wallet rejection gets one immediate scan before failing', async () => {
    const poll = pollGiftTransfer(usdtDesc, { client: hitClient, firstDelayMs: 5000, intervalMs: 1 });
    const result = await raceWalletHashWithScan(
      Promise.reject(new Error('User rejected')),
      poll,
    );
    expect(result).toEqual({ hash: '0xscanhash', source: 'scan' });
  });
});

describe('recovery scheduler triggers', () => {
  test('visibility triggers are throttled, auth force runs, mutex queues one follow-up', async () => {
    let now = 0;
    const runs: string[] = [];
    let release: () => void = () => {};
    const scheduler = createRecoveryScheduler(
      async (reason) => {
        runs.push(reason);
        if (reason === 'mount') await new Promise<void>((r) => { release = r; });
      },
      { throttleMs: 15_000, now: () => now },
    );

    const mountRun = scheduler.trigger('mount');
    // While running: visibility is dropped, auth queues exactly one follow-up.
    expect(await scheduler.trigger('visibility')).toBe(false);
    expect(await scheduler.trigger('auth:SIGNED_IN', { force: true })).toBe(false);
    release();
    await mountRun;
    expect(runs).toEqual(['mount', 'auth:SIGNED_IN']);

    // Inside the throttle window a visibility return does not rerun.
    now = 5_000;
    expect(await scheduler.trigger('visibility')).toBe(false);
    // After the window it does - the retry path for a missed hash.
    now = 20_000;
    expect(await scheduler.trigger('visibility')).toBe(true);
    expect(runs).toEqual(['mount', 'auth:SIGNED_IN', 'visibility']);
  });
});
