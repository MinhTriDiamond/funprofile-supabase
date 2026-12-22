/**
 * Test cho useBtcTransactionPolling — vòng #23 lớp 1.
 * Kiểm chứng: baseline không bao giờ khớp, khớp đúng số tiền satoshi,
 * kiểm tra input người tặng, giao dịch confirmed cũ không khớp,
 * và mỗi tick chỉ một endpoint luân phiên hai nhà cung cấp.
 *
 * Chạy: npx vitest run src/hooks/__tests__/useBtcTransactionPolling.test.ts
 */
import { describe, it, expect } from 'vitest';
import { btcTxMatchesGift, BTC_POLL_PROVIDERS } from '../useBtcTransactionPolling';

const ADDR = 'bc1qxcagz3sjqh6q37au9sf8yk8x8h42cfzul93sph';
const SENDER = 'bc1qfdx27jqfn604dmnzljylpxyh40pw2v3rzamepw';
const START = 1_797_000_000_000;

function tx(overrides: Record<string, unknown> = {}) {
  return {
    txid: 'aa'.repeat(32),
    vin: [{ prevout: { scriptpubkey_address: SENDER, value: 10000 } }],
    vout: [{ scriptpubkey_address: ADDR, value: 2000 }],
    status: { confirmed: false },
    ...overrides,
  } as never;
}

const baseOpts = {
  recipientAddress: ADDR,
  expectedSats: 2000,
  baselineTxids: new Set<string>(),
  senderAddresses: [SENDER],
  startTimeMs: START,
};

describe('btcTxMatchesGift (vòng #23 lớp 1)', () => {
  it('khớp giao dịch mempool mới đúng số tiền và đúng người tặng', () => {
    expect(btcTxMatchesGift(tx(), baseOpts)).toBe(true);
  });

  it('giao dịch trong baseline không bao giờ khớp', () => {
    const opts = { ...baseOpts, baselineTxids: new Set(['aa'.repeat(32)]) };
    expect(btcTxMatchesGift(tx(), opts)).toBe(false);
  });

  it('không khớp khi input không thuộc ví người tặng', () => {
    const other = tx({ vin: [{ prevout: { scriptpubkey_address: 'bc1qother00000000000000000000000000000000', value: 10000 } }] });
    expect(btcTxMatchesGift(other, baseOpts)).toBe(false);
  });

  it('không khớp khi số tiền lệch quá 2 satoshi', () => {
    const wrong = tx({ vout: [{ scriptpubkey_address: ADDR, value: 5000 }] });
    expect(btcTxMatchesGift(wrong, baseOpts)).toBe(false);
  });

  it('giao dịch confirmed cũ trước khi mở hộp thoại không khớp', () => {
    const old = tx({ status: { confirmed: true, block_time: Math.floor(START / 1000) - 3600 } });
    expect(btcTxMatchesGift(old, baseOpts)).toBe(false);
  });

  it('không biết ví người tặng thì vẫn khớp theo địa chỉ nhận và số tiền', () => {
    expect(btcTxMatchesGift(tx(), { ...baseOpts, senderAddresses: null })).toBe(true);
  });
});

describe('BTC_POLL_PROVIDERS (vòng #23 lớp 1)', () => {
  it('luân phiên hai nhà cung cấp, mỗi tick một endpoint mempool', () => {
    expect(BTC_POLL_PROVIDERS[0](ADDR, false)).toBe(`https://mempool.space/api/address/${ADDR}/txs/mempool`);
    expect(BTC_POLL_PROVIDERS[1](ADDR, false)).toBe(`https://blockstream.info/api/address/${ADDR}/txs/mempool`);
    expect(BTC_POLL_PROVIDERS[0](ADDR, true)).toBe(`https://mempool.space/api/address/${ADDR}/txs`);
  });
});
