import { describe, expect, test } from 'bun:test';
import {
  isUnresolvedGiftIntent,
  shouldAutoExpireUnresolvedIntent,
  type GiftRecordIntent,
} from './pendingDonation';

const now = 1_800_000_000_000;
function intent(patch: Partial<GiftRecordIntent>): GiftRecordIntent {
  return {
    intentId: 'i1', recipientId: 'r1', amount: '10000', tokenSymbol: 'CAMLY',
    timestamp: now, ...patch,
  };
}

describe('unresolved intent lifecycle', () => {
  test('prepared/failed/rejected never lock a new gift', () => {
    for (const state of ['prepared', 'failed', 'rejected', 'recorded', 'cancelled'] as const) {
      expect(isUnresolvedGiftIntent(intent({ state }), now)).toBe(false);
    }
  });
  test('recent signing_pending locks; past hard window never restores', () => {
    expect(isUnresolvedGiftIntent(intent({ state: 'signing_pending', timestamp: now - 60_000 }), now)).toBe(true);
    expect(isUnresolvedGiftIntent(intent({ state: 'signing_pending', timestamp: now - 41 * 60_000 }), now)).toBe(true);
    expect(isUnresolvedGiftIntent(intent({ state: 'signing_pending', timestamp: now - 61 * 60_000 }), now)).toBe(false);
  });
  test('auto-expire only after complete scan, no tx, past 15 minutes', () => {
    const old = intent({ state: 'signing_pending', timestamp: now - 41 * 60_000 });
    expect(shouldAutoExpireUnresolvedIntent(old, { now, scanComplete: true, scanFoundTx: false })).toBe(true);
    expect(shouldAutoExpireUnresolvedIntent(old, { now, scanComplete: false, scanFoundTx: false })).toBe(false);
    expect(shouldAutoExpireUnresolvedIntent(old, { now, scanComplete: true, scanFoundTx: true })).toBe(false);
    const recent = intent({ state: 'signing_pending', timestamp: now - 5 * 60_000 });
    expect(shouldAutoExpireUnresolvedIntent(recent, { now, scanComplete: true, scanFoundTx: false })).toBe(false);
    const withHash = intent({ state: 'broadcasted', txHash: '0xabc', timestamp: now - 41 * 60_000 });
    expect(shouldAutoExpireUnresolvedIntent(withHash, { now, scanComplete: true, scanFoundTx: false })).toBe(false);
  });
});
