import { describe, expect, test } from 'bun:test';
import {
  SigningAttempt,
  acquireSigningAttempt,
  releaseSigningAttempt,
  isPreparedTxValid,
  milestoneOrderOk,
} from './walletSigningAttempt';
import { detectWalletKind, resolveReopenWalletKind } from './walletKind';

// Hồi quy vòng sửa hộp xác nhận ví iOS 26/12/2026, thiết kế V1.1.

describe('connector recognition', () => {
  test('id wins when specific', () => {
    expect(detectWalletKind('io.metamask', 'WalletConnect')).toBe('metamask');
  });
  test('generic WalletConnect id falls through to connector name', () => {
    expect(detectWalletKind('walletConnect', 'MetaMask')).toBe('metamask');
    expect(detectWalletKind('walletConnect', 'Trust Wallet')).toBe('trust');
    expect(detectWalletKind('walletConnect', 'Rainbow')).toBe('rainbow');
  });
  test('session metadata is the last resort', () => {
    expect(detectWalletKind('walletConnect', 'WalletConnect', 'Bitget Wallet')).toBe('bitget');
    expect(detectWalletKind(null, null, 'Coinbase Wallet')).toBe('coinbase');
  });
  test('unknown wallet is never guessed', () => {
    expect(detectWalletKind('walletConnect', 'WalletConnect', null)).toBe('unknown');
    expect(detectWalletKind(null, null, null)).toBe('unknown');
  });
});

describe('prepared transaction invalidation', () => {
  const base = {
    sender: '0xAbC0000000000000000000000000000000000001',
    recipient: '0xDef0000000000000000000000000000000000002',
    tokenAddress: '0x55d398326f99059fF775485246999027B3197955',
    amount: '30',
    chainId: 56,
  };
  test('same identity stays valid, case-insensitive addresses', () => {
    expect(isPreparedTxValid(base, { ...base, sender: base.sender.toLowerCase() })).toBe(true);
  });
  test('any gift change invalidates preparation', () => {
    expect(isPreparedTxValid(base, { ...base, amount: '31' })).toBe(false);
    expect(isPreparedTxValid(base, { ...base, recipient: base.sender })).toBe(false);
    expect(isPreparedTxValid(base, { ...base, tokenAddress: null })).toBe(false);
    expect(isPreparedTxValid(base, { ...base, chainId: 1 })).toBe(false);
    expect(isPreparedTxValid(null, base)).toBe(false);
  });
});

describe('one gift intent, one active signing request', () => {
  test('double click and reopen never create a second request', () => {
    const first = acquireSigningAttempt('intent-a');
    expect(first).not.toBeNull();
    expect(acquireSigningAttempt('intent-a')).toBeNull();
    first!.transition('ready');
    first!.transition('signing_pending');
    // Reopen wallet is navigation only, the slot stays taken.
    expect(acquireSigningAttempt('intent-a')).toBeNull();
    first!.transition('pending_unknown');
    // Timeout or unknown outcome is not cancellation proof.
    expect(acquireSigningAttempt('intent-a')).toBeNull();
    // A late hash still resolves the same attempt.
    expect(first!.transition('broadcasted')).toBe(true);
    releaseSigningAttempt('intent-a', first!);
    const next = acquireSigningAttempt('intent-a');
    expect(next).not.toBeNull();
    next!.transition('failed');
    releaseSigningAttempt('intent-a', next!);
  });
  test('rejection frees the intent for a fresh attempt', () => {
    const a = acquireSigningAttempt('intent-b')!;
    a.transition('ready');
    a.transition('signing_pending');
    a.transition('rejected');
    releaseSigningAttempt('intent-b', a);
    const b = acquireSigningAttempt('intent-b');
    expect(b).not.toBeNull();
    b!.transition('failed');
    releaseSigningAttempt('intent-b', b!);
  });
  test('terminal states never reopen', () => {
    const a = new SigningAttempt('x');
    a.transition('ready');
    a.transition('signing_pending');
    a.transition('broadcasted');
    a.transition('verifying');
    a.transition('confirmed');
    expect(a.transition('signing_pending')).toBe(false);
    expect(a.isActive).toBe(false);
  });
});

describe('milestone ordering', () => {
  test('prepared, provider invoked, wallet opened', () => {
    const a = new SigningAttempt('m1');
    a.record('SEND_CLICKED');
    a.record('PREPARE_STARTED');
    a.record('TX_PREPARED');
    a.record('SIGN_CALL_STARTED');
    a.record('PROVIDER_REQUEST_INVOKED');
    a.record('WALLET_OPEN_ATTEMPTED');
    a.record('WALLET_REOPEN_CLICKED');
    a.record('TX_HASH_RECEIVED');
    expect(milestoneOrderOk(a.records)).toBe(true);
    // No unobservable delivery claim exists in the event vocabulary.
    expect(a.records.some((r) => (r.event as string) === 'REQUEST_DELIVERED')).toBe(false);
  });
  test('wallet opened before provider invocation is flagged', () => {
    const a = new SigningAttempt('m2');
    a.record('WALLET_OPEN_ATTEMPTED');
    a.record('PROVIDER_REQUEST_INVOKED');
    expect(milestoneOrderOk(a.records)).toBe(false);
  });
  test('telemetry carries attempt id and clocks, no payload fields', () => {
    const a = new SigningAttempt('m3');
    const rec = a.record('PROVIDER_REQUEST_INVOKED', { walletKind: 'metamask', chainId: 56 });
    expect(rec.attemptId).toBe('m3');
    expect(Object.keys(rec).sort()).toEqual(['atIso', 'attemptId', 'chainId', 'event', 'perfMs', 'walletKind']);
  });
});


describe('reopen wallet after reload', () => {
  test('live connector wins over remembered kind', () => {
    expect(resolveReopenWalletKind('trust', 'metamask')).toBe('trust');
  });
  test('remembered kind restores deep link when connector is generic', () => {
    expect(resolveReopenWalletKind(detectWalletKind('walletConnect', 'WalletConnect'), 'metamask')).toBe('metamask');
  });
  test('no evidence stays unknown, never guessed', () => {
    expect(resolveReopenWalletKind('unknown', null)).toBe('unknown');
    expect(resolveReopenWalletKind('unknown', 'something-else')).toBe('unknown');
  });
});

describe('two-tap mobile flow', () => {
  test('publish then user tap opens, one request, order ok', () => {
    const a = new SigningAttempt('t1');
    a.transition('ready'); a.transition('signing_pending');
    a.record('PROVIDER_REQUEST_INVOKED');
    a.record('REQUEST_SENT_EVENT');
    a.record('REQUEST_PUBLISHED_AWAITING_USER_OPEN');
    a.record('WALLET_OPEN_TAPPED');
    a.record('TX_HASH_RECEIVED');
    expect(a.state).toBe('signing_pending');
    expect(milestoneOrderOk(a.records)).toBe(true);
    expect(a.records.filter((r) => r.event === 'PROVIDER_REQUEST_INVOKED')).toHaveLength(1);
  });
  test('reopen after tap is navigation only, no second invocation', () => {
    const a = new SigningAttempt('t2');
    a.record('PROVIDER_REQUEST_INVOKED');
    a.record('REQUEST_PUBLISHED_AWAITING_USER_OPEN');
    a.record('WALLET_OPEN_TAPPED');
    a.record('WALLET_REOPEN_CLICKED');
    expect(a.records.filter((r) => r.event === 'PROVIDER_REQUEST_INVOKED')).toHaveLength(1);
  });
});
