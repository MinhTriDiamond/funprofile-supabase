import { describe, expect, test } from 'bun:test';
import { classifyBtcTxMatch } from './useBtcTransactionPolling';
import { isResumableBtcIntent } from './useBtcGiftIntent';

// Hồi quy lỗi thiệp giả 25/12/2026: quà lần một 0,00002 BTC còn trong
// mempool, quà lần hai cùng người nhận cùng số tiền, user chưa phê
// duyệt ví. Giao dịch cũ tuyệt đối không được khớp lại.
const recipient = 'bc1qxcagz3sjqh6q37au9sf8yk8x8h42cfzul93sph';
const oldTx = {
  txid: '0a5339faecce9e326e7fe02cc4f89355cd300b328e47d9d8ba0b9f28fa10b65d',
  vin: [{ prevout: { scriptpubkey_address: 'bc1qfdx27jqfn604dmnzljylpxyh40pw2v3rzamepw' } }],
  vout: [{ scriptpubkey_address: recipient, value: 2000 }],
  status: { confirmed: false },
};
const newTx = { ...oldTx, txid: 'b'.repeat(64) };
const opts = (baselineTxids: Set<string>) => ({
  recipientAddress: recipient,
  expectedSats: 2000,
  baselineTxids,
  senderAddresses: ['bc1qfdx27jqfn604dmnzljylpxyh40pw2v3rzamepw'],
  startTimeMs: Date.now(),
});

describe('round31 fake card regression', () => {
  test('existing unconfirmed same-amount tx in baseline never matches', () => {
    const baseline = new Set([oldTx.txid]); // lần quét đầu chụp baseline
    expect(classifyBtcTxMatch(oldTx, opts(baseline))).toBeNull();
  });
  test('genuinely new txid after baseline matches', () => {
    const baseline = new Set([oldTx.txid]);
    expect(classifyBtcTxMatch(newTx, opts(baseline))).toBe('sender');
  });
  test('confirmed or allocated intent never resumes for a new gift', () => {
    expect(isResumableBtcIntent('confirmed', 'b0da9f3d-7c4a-4a5c-bed8-a07d68003e10')).toBe(false);
    expect(isResumableBtcIntent('confirmed', null)).toBe(false);
    expect(isResumableBtcIntent('credited', null)).toBe(false);
    expect(isResumableBtcIntent('pending', 'some-donation')).toBe(false);
    expect(isResumableBtcIntent('awaiting', null)).toBe(true);
  });
});
