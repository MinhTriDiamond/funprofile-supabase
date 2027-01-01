import { describe, expect, it } from 'vitest';
import { isGiftEligibleProfile } from './giftEligibility';

describe('gift eligibility', () => {
  it('blocks a wallet-first limited account until registration is completed', () => {
    expect(isGiftEligibleProfile({
      id: 'wallet-user',
      username: 'wallet_0x1234567890abcdef',
      signup_method: 'wallet',
      account_status: 'limited',
      reward_locked: true,
    })).toBe(false);
  });

  it('allows a wallet-first account after it becomes active and unlocked', () => {
    expect(isGiftEligibleProfile({
      id: 'wallet-user',
      username: 'wallet_0x1234567890abcdef',
      signup_method: 'wallet',
      account_status: 'active',
      reward_locked: false,
    })).toBe(true);
  });

  it('does not block an active real account only because username still looks like a wallet', () => {
    expect(isGiftEligibleProfile({
      id: 'real-user',
      username: 'wallet_0x1234567890abcdef',
      full_name: 'Người Thật',
      avatar_url: 'https://example.com/avatar.jpg',
    })).toBe(true);
  });

  it('hides an empty temporary wallet profile before gift_eligible migration runs', () => {
    expect(isGiftEligibleProfile({
      id: 'temporary-user',
      username: 'wallet_0x1234567890abcdef',
      full_name: null,
      display_name: null,
      avatar_url: null,
    })).toBe(false);
  });

  it('uses server gift_eligible when present', () => {
    expect(isGiftEligibleProfile({
      id: 'named-limited-user',
      username: 'nameduser',
      full_name: 'Named User',
      gift_eligible: false,
    })).toBe(false);
    expect(isGiftEligibleProfile({
      id: 'active-user',
      username: 'wallet_0x1234567890abcdef',
      gift_eligible: true,
    })).toBe(true);
  });

  it('always allows LoveHUB identities and blocks banned or wrong 089 account', () => {
    expect(isGiftEligibleProfile({
      id: 'father-id', username: 'father', account_status: 'limited', reward_locked: true,
    })).toBe(true);
    expect(isGiftEligibleProfile({
      id: 'camly-id', username: 'camlyd', gift_eligible: false,
    })).toBe(true);
    expect(isGiftEligibleProfile({
      id: '018c6aa1-a3ba-4bbd-b07c-1c1d6146b740',
      username: 'wallet_d7242f38lw2k',
      gift_eligible: false,
    })).toBe(true);
    expect(isGiftEligibleProfile({
      id: 'ce0b52c6-cd6f-4978-9ab7-6d36562bb49a',
      username: 'angelhuukiet',
      gift_eligible: true,
    })).toBe(false);
    expect(isGiftEligibleProfile({
      id: 'banned-user', username: 'banneduser', is_banned: true, gift_eligible: true,
    })).toBe(false);
  });
});
