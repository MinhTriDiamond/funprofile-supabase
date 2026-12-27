import { describe, expect, test } from 'bun:test';
import {
  isUnresolvedGiftIntent,
  isLockingGiftIntent,
  isPrunableGiftIntent,
  shouldAutoExpireUnresolvedIntent,
  snapshotGiftIntent,
  type GiftRecordIntent,
} from './pendingDonation';

const now = 1_800_000_000_000;
function intent(patch: Partial<GiftRecordIntent>): GiftRecordIntent {
  return {
    intentId: 'i1', recipientId: 'r1', amount: '10000', tokenSymbol: 'CAMLY',
    timestamp: now, ...patch,
  };
}

describe('unresolved intent lifecycle (Angel GPT P0-01/P0-02)', () => {
  test('prepared/failed/rejected never lock a new gift', () => {
    for (const state of ['prepared', 'failed', 'rejected', 'recorded', 'cancelled'] as const) {
      expect(isUnresolvedGiftIntent(intent({ state }), now)).toBe(false);
      expect(isLockingGiftIntent(intent({ state }), now)).toBe(false);
    }
  });
  test('evidence retained past 15m, 1h and 7d; only the send-lock releases', () => {
    for (const ageMin of [16, 61, 24 * 60, 8 * 24 * 60]) {
      const old = intent({ state: 'signing_pending', timestamp: now - ageMin * 60_000 });
      expect(isUnresolvedGiftIntent(old, now)).toBe(true);
      expect(isPrunableGiftIntent(old, now)).toBe(false);
    }
    expect(isLockingGiftIntent(intent({ state: 'signing_pending', timestamp: now - 41 * 60_000 }), now)).toBe(true);
    expect(isLockingGiftIntent(intent({ state: 'signing_pending', timestamp: now - 61 * 60_000 }), now)).toBe(false);
    expect(isLockingGiftIntent(intent({ state: 'reconciliation_needed', timestamp: now - 60_000 }), now)).toBe(false);
    expect(isUnresolvedGiftIntent(intent({ state: 'reconciliation_needed', timestamp: now - 60_000 }), now)).toBe(true);
  });
  test('scan finding nothing never auto-expires an invoked intent', () => {
    const old = intent({ state: 'signing_pending', timestamp: now - 41 * 60_000 });
    expect(shouldAutoExpireUnresolvedIntent(old, { now, scanComplete: true, scanFoundTx: false })).toBe(false);
    expect(shouldAutoExpireUnresolvedIntent(old, { now, scanComplete: false, scanFoundTx: false })).toBe(false);
  });
  test('snapshot is immutable and independent of later mutation', () => {
    const live = intent({ state: 'signing_pending', message: 'goc' });
    const snap = snapshotGiftIntent(live)!;
    live.message = 'doi';
    expect(snap.message).toBe('goc');
    expect(Object.isFrozen(snap)).toBe(true);
  });
});
