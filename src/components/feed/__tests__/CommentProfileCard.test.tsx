// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vi, it, expect } from 'vitest';
import { CommentProfileCard } from '../CommentProfileCard';
const { select } = vi.hoisted(() => ({ select: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select }) } }));
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: () => ({ userId: 'self' }) }));
vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
vi.mock('@/modules/chat/chatRpc', () => ({ chatRpc: { createDirectConversation: vi.fn() } }));
it('loads only on opening and hides connection actions on own profile', async () => {
  select.mockReturnValue({ eq: () => ({ maybeSingle: async () => ({ data: { username: 'muse', display_name: 'Muse', bio: 'Hello' }, error: null }) }) });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>
    <CommentProfileCard userId="self" username="muse"><span>muse</span></CommentProfileCard>
  </MemoryRouter></QueryClientProvider>);
  expect(select).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'viewProfile: muse' }));
  await waitFor(() => expect(screen.getByText('Hello')).toBeTruthy());
  expect(screen.queryByText('sendMessage')).toBeNull();
  expect(screen.getByRole('link', { name: 'viewProfile' }).getAttribute('href')).toBe('/profile/self');
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByText('Hello')).toBeNull());
});
