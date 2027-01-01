import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, from: vi.fn() } }));
vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string) => key, tDynamic: (value: { en: string }) => value.en }) }));

import { isAuthUserSwitch } from '../LawOfLightGuard';

describe('isAuthUserSwitch', () => {
  it('does not treat the first late session as a user switch', () => {
    expect(isAuthUserSwitch(false, null, 'user-1')).toBe(false);
  });

  it('does not treat token refresh for the same user as a switch', () => {
    expect(isAuthUserSwitch(true, 'user-1', 'user-1')).toBe(false);
  });

  it('detects a real account switch', () => {
    expect(isAuthUserSwitch(true, 'user-1', 'user-2')).toBe(true);
  });
});
