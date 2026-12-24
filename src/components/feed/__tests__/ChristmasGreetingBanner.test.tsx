// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const friend = { id: 'friend-1', username: 'banmot', full_name: 'Bạn Một', avatar_url: null };
const member = { id: 'member-1', username: 'thanhvien', full_name: 'Thành Viên', avatar_url: null };

function queryResult(table: string) {
  const data =
    table === 'friendships'
      ? [{ user_id: 'me', friend_id: 'friend-1' }]
      : table === 'profiles'
        ? [friend]
        : table === 'public_profiles'
          ? [member]
          : [];
  const builder: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'or', 'in', 'limit']) {
    builder[method] = () => builder;
  }
  builder.then = (resolve: (value: { data: unknown; error: null }) => void) =>
    resolve({ data, error: null });
  return builder;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: { user: { id: 'me', last_sign_in_at: '2026-12-24T15:00:00Z' } } },
      })),
    },
    from: (table: string) => queryResult(table),
  },
}));

vi.mock('@/lib/appUpdateRecovery', () => ({
  lazyNamedWithChunkRecovery: () =>
    function MockGiftDialog(props: { isOpen: boolean; presetRecipient?: { username?: string } }) {
      return props.isOpen ? <div>Hộp tặng quà cho @{props.presetRecipient?.username}</div> : null;
    },
}));

vi.mock('@/components/providers/OptionalWeb3Provider', () => ({
  OptionalWeb3Provider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import {
  ChristmasGreetingBanner,
  christmasDismissalKey,
  filterChristmasGiftPeople,
  isChristmasGreetingWindow,
} from '../ChristmasGreetingBanner';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 11, 24, 22, 0, 0));
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Christmas greeting window', () => {
  it('shows only from 24/12/2026 through 01/01/2027 local time', () => {
    expect(isChristmasGreetingWindow(new Date(2026, 11, 23, 23, 59))).toBe(false);
    expect(isChristmasGreetingWindow(new Date(2026, 11, 24, 0, 0))).toBe(true);
    expect(isChristmasGreetingWindow(new Date(2026, 11, 25, 12, 0))).toBe(true);
    expect(isChristmasGreetingWindow(new Date(2027, 0, 1, 23, 59))).toBe(true);
    expect(isChristmasGreetingWindow(new Date(2027, 0, 2, 0, 0))).toBe(false);
    expect(isChristmasGreetingWindow(new Date(2027, 11, 24, 12, 0))).toBe(false);
  });

  it('filters people by name or username', () => {
    expect(filterChristmasGiftPeople([friend, member], 'bạn')).toEqual([friend]);
    expect(filterChristmasGiftPeople([friend, member], 'thanhvien')).toEqual([member]);
    expect(filterChristmasGiftPeople([friend, member], '')).toEqual([friend, member]);
  });
});

describe('ChristmasGreetingBanner', () => {
  it('shows the greeting, opens the friend list and opens the gift dialog for the chosen friend', async () => {
    render(<ChristmasGreetingBanner currentUserId="me" />);

    const giftButton = await screen.findByRole('button', { name: 'Trao quà yêu thương đến bạn bè' });
    expect(screen.getByRole('button', { name: 'Đóng thông báo Giáng Sinh' })).toBeTruthy();

    fireEvent.click(giftButton);
    expect(await screen.findByText('Bạn Một')).toBeTruthy();
    expect(screen.getByPlaceholderText('Tìm bạn bè hoặc thành viên...')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Tặng quà cho Bạn Một' }));
    expect(await screen.findByText('Hộp tặng quà cho @banmot')).toBeTruthy();
  });

  it('hides after pressing X and remembers it for this sign-in', async () => {
    render(<ChristmasGreetingBanner currentUserId="me" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Đóng thông báo Giáng Sinh' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Trao quà yêu thương đến bạn bè' })).toBeNull(),
    );
    expect(
      window.sessionStorage.getItem(christmasDismissalKey('me', '2026-12-24T15:00:00Z')),
    ).toBe('1');
  });

  it('does not show outside the Christmas window', async () => {
    vi.setSystemTime(new Date(2027, 0, 2, 9, 0, 0));
    render(<ChristmasGreetingBanner currentUserId="me" />);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Trao quà yêu thương đến bạn bè' })).toBeNull(),
    );
  });
});
