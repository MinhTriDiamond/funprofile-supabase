import { describe, expect, it } from 'vitest';
import {
  CONFIRMED_LOVEHUB_WALLETS,
  LOVEHUB_MEMBER_USERNAMES,
  LOVEHUB_MEMBER_WALLETS,
  canonicalizeLoveHubProfileRow,
  resolveConfirmedLoveHubWallet,
} from './loveHubMembers';

describe('LoveHUB confirmed wallets', () => {
  it('has a wallet for all 37 members, with Father and Camly first', () => {
    expect(LOVEHUB_MEMBER_USERNAMES).toHaveLength(37);
    expect(LOVEHUB_MEMBER_USERNAMES.slice(0, 2)).toEqual(['father', 'camlyd']);
    for (const username of LOVEHUB_MEMBER_USERNAMES) {
      expect(LOVEHUB_MEMBER_WALLETS[username]).toMatch(/^0x[a-fA-F0-9]{40}$/);
    }
  });

  it('uses the exact wallets Ái Vân confirmed for @father and @camlyd', () => {
    expect(CONFIRMED_LOVEHUB_WALLETS).toEqual({
      father: '0xf6dbe280ec7e9262364c41cc6cf90c956b7ed47d',
      camlyd: '0x5367de0785335b9d54293bf9edcfd3777bc2cdff',
    });
    expect(resolveConfirmedLoveHubWallet('@father', null)).toBe(CONFIRMED_LOVEHUB_WALLETS.father);
    expect(resolveConfirmedLoveHubWallet('camlyd', '0x0000000000000000000000000000000000000001'))
      .toBe(CONFIRMED_LOVEHUB_WALLETS.camlyd);
  });

  it('does not apply confirmed wallets to old or duplicate usernames', () => {
    const profileWallet = '0x1111111111111111111111111111111111111111';
    expect(resolveConfirmedLoveHubWallet('angelfather', profileWallet)).toBe(profileWallet);
    expect(resolveConfirmedLoveHubWallet('camly_duong', profileWallet)).toBe(profileWallet);
  });

  it('canonicalizes Father/Camly rows for recipient search and gifting', () => {
    expect(canonicalizeLoveHubProfileRow({
      id: 'father-id', username: 'father', username_normalized: 'father', public_wallet_address: null,
    })?.public_wallet_address).toBe(CONFIRMED_LOVEHUB_WALLETS.father);
    expect(canonicalizeLoveHubProfileRow({
      id: 'camly-id', username: 'camlyd', username_normalized: 'camlyd', public_wallet_address: '',
    })?.public_wallet_address).toBe(CONFIRMED_LOVEHUB_WALLETS.camlyd);
  });

  it('keeps Bé Gấu mapped to the real account and wallet ending 89a2a', () => {
    const row = canonicalizeLoveHubProfileRow({
      id: '018c6aa1-a3ba-4bbd-b07c-1c1d6146b740',
      username: 'wallet_d7242f38lw2k',
      username_normalized: 'wallet_d7242f38lw2k',
      public_wallet_address: null,
    });
    expect(row?.username).toBe('angelhuukiet');
    expect(row?.public_wallet_address).toBe('0xd7242f38cc3470f1db0eef8b4648b8d422d89a2a');
  });
});
