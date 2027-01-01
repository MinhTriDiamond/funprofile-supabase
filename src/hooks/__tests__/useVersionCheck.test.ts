import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/appUpdateRecovery', () => ({
  applyHardUpdate: vi.fn(),
  clearReloadBudget: vi.fn(),
}));
vi.mock('@/lib/logger', () => ({ default: { debug: vi.fn() } }));

import { claimAutoUpdateAttempt } from '../useVersionCheck';

describe('claimAutoUpdateAttempt', () => {
  it('allows only one automatic reload in a browser session', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    };

    expect(claimAutoUpdateAttempt(storage, 'build-a')).toBe(true);
    expect(claimAutoUpdateAttempt(storage, 'build-b')).toBe(false);
    expect(claimAutoUpdateAttempt(storage, 'build-a')).toBe(false);
  });

  it('does not auto reload when session storage is unavailable', () => {
    const storage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    };
    expect(claimAutoUpdateAttempt(storage, 'build-a')).toBe(false);
  });
});
