import { describe, expect, test } from 'bun:test';
import { isUnresolvedGiftIntent, isPrunableGiftIntent, type GiftRecordIntent } from './pendingDonation';

const now = 1_800_000_000_000;
const base: GiftRecordIntent = {
  intentId: 'i1', recipientId: 'r1', amount: '10000', tokenSymbol: 'CAMLY',
  timestamp: now - 60_000, state: 'signing_pending',
};

describe('gift intent lifecycle', () => {
  test('recorded CAMLY intent never restores', () => {
    expect(isUnresolvedGiftIntent({ ...base, state: 'recorded', txHash: '0x661e' }, now)).toBe(false);
    expect(isPrunableGiftIntent({ ...base, state: 'recorded', txHash: '0x661e' }, now)).toBe(true);
  });
  test('cancelled, rejected and failed never lock a later gift', () => {
    for (const state of ['cancelled', 'rejected', 'failed'] as const) {
      expect(isUnresolvedGiftIntent({ ...base, state }, now)).toBe(false);
    }
  });
  test('genuinely unresolved recent signing attempt restores', () => {
    expect(isUnresolvedGiftIntent(base, now)).toBe(true);
    expect(isUnresolvedGiftIntent({ ...base, state: 'pending_unknown' }, now)).toBe(true);
  });
  test('prepared intent expires in minutes, sent nothing', () => {
    expect(isUnresolvedGiftIntent({ ...base, state: 'prepared', timestamp: now - 16 * 60_000 }, now)).toBe(false);
    expect(isUnresolvedGiftIntent({ ...base, state: 'prepared', timestamp: now - 5 * 60_000 }, now)).toBe(true);
  });
  test('no-hash attempt older than 24h expires, known hash stays recoverable', () => {
    expect(isUnresolvedGiftIntent({ ...base, timestamp: now - 25 * 3600_000 }, now)).toBe(false);
    expect(isUnresolvedGiftIntent({ ...base, state: 'broadcasted', txHash: '0xabc', timestamp: now - 25 * 3600_000 }, now)).toBe(true);
    expect(isUnresolvedGiftIntent({ ...base, state: 'broadcasted', txHash: '0xabc', timestamp: now - 8 * 24 * 3600_000 }, now)).toBe(false);
  });
});
