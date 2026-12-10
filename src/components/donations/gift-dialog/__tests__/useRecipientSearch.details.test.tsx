/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { useRecipientSearch } from '../useRecipientSearch';
const mocks = vi.hoisted(() => ({ select: vi.fn(), limit: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: mocks.select }) } }));
vi.mock('@/hooks/useDebounce', () => ({ useDebounce: (value: string) => value }));
vi.mock('@/lib/logger', () => ({ default: { error: vi.fn() } }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it('loads full name and preserves the same receiving wallet when selecting a username', async () => {
  const profile = { id: 'receiver', username: 'receiver', full_name: 'Nguyễn Văn An', display_name: 'An', avatar_url: null, public_wallet_address: '0x1234567890123456789012345678901234567890', external_wallet_address: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd', wallet_address: null, btc_address: 'bc1qexample' };
  mocks.select.mockReturnValue({ or: () => ({ limit: mocks.limit }) });
  mocks.limit.mockResolvedValue({ data: [profile], error: null });
  const { result } = renderHook(() => useRecipientSearch({ isOpen: true, isPresetMode: false, senderUserId: 'sender' }));
  act(() => result.current.setSearchQuery('@receiver'));
  await waitFor(() => expect(result.current.searchResults).toHaveLength(1));
  expect(mocks.select.mock.calls[0][0]).toContain('full_name');
  expect(result.current.searchResults[0].displayName).toBe('Nguyễn Văn An');
  act(() => result.current.handleSelectRecipient(result.current.searchResults[0]));
  expect(result.current.resolvedRecipients[0].walletAddress).toBe(profile.public_wallet_address);
  expect(result.current.resolvedRecipients[0].btcAddress).toBe(profile.btc_address);
});
