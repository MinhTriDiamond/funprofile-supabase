import { MemoryRouter } from 'react-router-dom';
/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LazyCreatePost } from '../LazyCreatePost';
vi.mock('@/hooks/useAccountCapabilities', () => ({useAccountCapabilities: () => ({canCreatePost: true, isLoading: false})}));
vi.mock('@/hooks/useCurrentUser', () => ({useCurrentUser: () => ({userId: null})}));
vi.mock('@/i18n/LanguageContext', () => ({useLanguage: () => ({t: (key: string) => key})}));
vi.mock('@/components/live/LiveAvatarBadge', () => ({LiveAvatarBadge: () => <span>avatar</span>}));
vi.mock('@/lib/appUpdateRecovery', () => ({lazyNamedWithChunkRecovery: () => ({initialAction}: {initialAction: string}) => <div>opened:{initialAction}</div>}));
vi.mock('../FacebookCreatePost', () => ({CreatePost: () => null}));
afterEach(cleanup);
it('keeps all three actions when changing to compact on scroll', () => {
  const {rerender} = render(<LazyCreatePost compact={false} />);
  expect(screen.getByText('avatar')).toBeTruthy();
  rerender(<LazyCreatePost compact />);
  expect(screen.queryByText('avatar')).toBeNull();
  for (const label of ['Live/Video', 'lcpPhoto', 'lcpFeeling']) {
    expect(screen.getByRole('button', {name: label})).toBeTruthy();
  }
});
it.each([['lcpPhoto', 'media'], ['lcpFeeling', 'feeling']])('compact %s opens the matching action', (label, action) => {
  render(<LazyCreatePost compact />);
  fireEvent.click(screen.getByRole('button', {name: label}));
  expect(screen.getByText(`opened:${action}`)).toBeTruthy();
});

it('guest LIVE asks for login without loading the composer', () => {
 render(<MemoryRouter><LazyCreatePost compact /></MemoryRouter>);
 fireEvent.click(screen.getByRole('button', {name: 'Live/Video'}));
 expect(screen.getByRole('link', {name: 'loginToPostMessage'}).getAttribute('href')).toBe('/auth');
 expect(screen.queryByText('opened:live')).toBeNull();
});
