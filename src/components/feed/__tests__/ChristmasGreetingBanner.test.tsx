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
  CHRISTMAS_FLY_MS,
  CHRISTMAS_INTRO_HOLD_MS,
  ChristmasGreetingBanner,
  christmasDismissalKey,
  christmasPlayedKey,
  filterChristmasGiftPeople,
  isChristmasGreetingWindow,
} from '../ChristmasGreetingBanner';

const audioInstances: Array<{ play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>; volume: number; currentTime: number }> = [];
let audioPlayImpl: () => Promise<void> = async () => {};

class MockAudio {
  play = vi.fn(() => audioPlayImpl());
  pause = vi.fn();
  volume = 1;
  currentTime = 0;
  preload = '';
  constructor(public src: string) {
    audioInstances.push(this);
  }
}

function mockViewport({ desktop = false, reducedMotion = false } = {}) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes('min-width: 1024px') ? desktop : query.includes('prefers-reduced-motion') ? reducedMotion : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onchange: null,
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 11, 24, 22, 0, 0));
  window.sessionStorage.clear();
  audioInstances.length = 0;
  audioPlayImpl = async () => {};
  vi.stubGlobal('Audio', MockAudio);
  mockViewport();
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

  it('jumps in once per sign-in, plays the ding-dong music, then settles at the top of the mobile feed', async () => {
    const { unmount } = render(<ChristmasGreetingBanner currentUserId="me" />);

    expect(await screen.findByTestId('christmas-intro')).toBeTruthy();
    await waitFor(() => expect(audioInstances[0]?.play).toHaveBeenCalledTimes(1));
    expect(audioInstances[0].volume).toBeLessThan(1);
    expect(window.sessionStorage.getItem(christmasPlayedKey('me', '2026-12-24T15:00:00Z'))).toBe('1');

    await vi.advanceTimersByTimeAsync(CHRISTMAS_INTRO_HOLD_MS + CHRISTMAS_FLY_MS + 200);
    expect(await screen.findByTestId('christmas-settled')).toBeTruthy();
    expect(screen.queryByTestId('christmas-intro')).toBeNull();

    // Quay lại trang chủ trong cùng phiên đăng nhập: nằm yên sẵn, không nhảy/đọc lại.
    unmount();
    render(<ChristmasGreetingBanner currentUserId="me" />);
    expect(await screen.findByTestId('christmas-settled')).toBeTruthy();
    expect(screen.queryByTestId('christmas-intro')).toBeNull();
    expect(audioInstances[0].play).toHaveBeenCalledTimes(1);
  });

  it('settles under the FUN Ecosystem wheel slot on desktop', async () => {
    mockViewport({ desktop: true });
    render(
      <>
        <div id="christmas-greeting-slot" />
        <ChristmasGreetingBanner currentUserId="me" />
      </>,
    );
    expect(await screen.findByTestId('christmas-intro')).toBeTruthy();
    await vi.advanceTimersByTimeAsync(CHRISTMAS_INTRO_HOLD_MS + CHRISTMAS_FLY_MS + 200);
    const settled = await screen.findByTestId('christmas-settled');
    expect(document.getElementById('christmas-greeting-slot')?.contains(settled)).toBe(true);
  });

  it('shows the speaker button when autoplay is blocked and plays on tap; X stops the music', async () => {
    audioPlayImpl = async () => {
      throw new Error('autoplay blocked');
    };
    render(<ChristmasGreetingBanner currentUserId="me" />);
    const speaker = await screen.findByRole('button', { name: 'Nghe nhạc Giáng Sinh' });
    await waitFor(() => expect(audioInstances[0]?.play).toHaveBeenCalledTimes(1));

    audioPlayImpl = async () => {};
    fireEvent.click(speaker);
    await waitFor(() => expect(audioInstances[0].play).toHaveBeenCalledTimes(2));

    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo Giáng Sinh' }));
    expect(audioInstances[0].pause).toHaveBeenCalled();
  });

  it('skips the jump and slide with reduced motion but still attempts the music', async () => {
    mockViewport({ reducedMotion: true });
    render(<ChristmasGreetingBanner currentUserId="me" />);
    expect(await screen.findByTestId('christmas-settled')).toBeTruthy();
    expect(screen.queryByTestId('christmas-intro')).toBeNull();
    await waitFor(() => expect(audioInstances[0]?.play).toHaveBeenCalledTimes(1));
  });

  it('opens the friend list immediately when tapping gift during the intro', async () => {
    render(<ChristmasGreetingBanner currentUserId="me" />);
    expect(await screen.findByTestId('christmas-intro')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Trao quà yêu thương đến bạn bè' }));
    expect(await screen.findByText('Bạn Một')).toBeTruthy();
    expect(screen.queryByTestId('christmas-intro')).toBeNull();
  });

  it('does not show outside the Christmas window', async () => {
    vi.setSystemTime(new Date(2027, 0, 2, 9, 0, 0));
    render(<ChristmasGreetingBanner currentUserId="me" />);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Trao quà yêu thương đến bạn bè' })).toBeNull(),
    );
  });
});
