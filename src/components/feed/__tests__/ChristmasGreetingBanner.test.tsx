// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const friend = { id: 'friend-1', username: 'banmot', full_name: 'Bạn Một', avatar_url: null };
const member = { id: 'member-1', username: 'thanhvien', full_name: 'Thành Viên', avatar_url: null };
const father = { id: 'father-1', username: 'angelfather', full_name: 'Father', avatar_url: null };
const camly = { id: 'camly-1', username: 'camly_duong', full_name: 'Camly Duong', avatar_url: null };

function queryResult(table: string) {
  const calls: Array<[string, unknown[]]> = [];
  const builder: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'or', 'in', 'ilike', 'limit', 'order', 'range']) {
    builder[method] = (...args: unknown[]) => {
      calls.push([method, args]);
      return builder;
    };
  }
  builder.then = (resolve: (value: { data: unknown; error: null }) => void) => {
    const inCall = calls.find(([method]) => method === 'in');
    const ilikeCall = calls.find(([method]) => method === 'ilike');
    const data =
      table === 'friendships'
        ? [{ user_id: 'me', friend_id: 'friend-1' }]
        : table === 'profiles'
          ? [friend]
          : table === 'public_profiles' && inCall
            ? [camly, father]
            : table === 'public_profiles' && ilikeCall
              ? [camly]
              : table === 'public_profiles'
                ? [member]
                : [];
    resolve({ data, error: null });
  };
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
    rpc: vi.fn(async () => ({
      data: [{ user_id: 'friend-1', total_amount_usd: 1234.5 }],
      error: null,
    })),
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
  collectAllChristmasPages,
  filterChristmasGiftPeople,
  isChristmasGreetingWindow,
  mergeChristmasGiftPeople,
  pickChristmasPinnedPeople,
  sortChristmasGiftPeople,
} from '../ChristmasGreetingBanner';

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
  mockViewport();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Christmas intro hold timing', () => {
  it('holds the image open about 3.5 seconds before flying down', () => {
    expect(CHRISTMAS_INTRO_HOLD_MS).toBe(3500);
  });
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

  it('collects every page so the full friend list is not cut off', async () => {
    const all = Array.from({ length: 2500 }, (_, i) => i);
    const collected = await collectAllChristmasPages(async (from, to) => all.slice(from, to + 1));
    expect(collected).toHaveLength(2500);
    expect(collected[2499]).toBe(2499);
  });

  it('sorts people who received the most money first, then by name', () => {
    const people = [
      { id: '1', username: 'b', full_name: 'Bình', avatar_url: null, total_received_usd: 10 },
      { id: '2', username: 'a', full_name: 'An', avatar_url: null, total_received_usd: 500 },
      { id: '3', username: 'c', full_name: 'Chi', avatar_url: null, total_received_usd: 0 },
      { id: '4', username: 'd', full_name: 'Dung', avatar_url: null },
      { id: '5', username: 'e', full_name: 'Em', avatar_url: null, total_received_usd: 10 },
    ];
    expect(sortChristmasGiftPeople(people).map((p) => p.username)).toEqual(['a', 'b', 'e', 'c', 'd']);
    // Tìm kiếm lọc trên toàn bộ danh sách và giữ thứ tự xếp hạng.
    expect(filterChristmasGiftPeople(sortChristmasGiftPeople(people), '').map((p) => p.username)).toEqual([
      'a',
      'b',
      'e',
      'c',
      'd',
    ]);
  });

  it('keeps all 347 friends through sorting and search filtering', () => {
    const people = Array.from({ length: 347 }, (_, i) => ({
      id: `friend-${i}`,
      username: `ban${i}`,
      full_name: `Bạn ${i}`,
      avatar_url: null,
      total_received_usd: 347 - i,
    }));
    const sorted = sortChristmasGiftPeople(people);
    expect(sorted).toHaveLength(347);
    expect(sorted[0].username).toBe('ban0');
    expect(sorted[346].username).toBe('ban346');
    expect(filterChristmasGiftPeople(sorted, '')).toHaveLength(347);
    expect(filterChristmasGiftPeople(sorted, 'bạn 34').length).toBeGreaterThan(0);
  });

  it('pins Father then Camly Duong first, without duplicates', () => {
    const pinned = pickChristmasPinnedPeople([
      camly,
      { id: 'x', username: 'camlyduongfake', full_name: 'Camly Duongg', avatar_url: null },
      father,
      { id: 'y', username: 'father', full_name: 'Father', avatar_url: null },
    ]);
    expect(pinned.map((person) => person.username)).toEqual(['angelfather', 'camly_duong']);
    // Camly khớp đúng tên hiển thị khi username khác, nhưng mơ hồ thì không ghim.
    expect(
      pickChristmasPinnedPeople([
        { id: 'c1', username: 'becamly', full_name: 'Camly Dương', avatar_url: null },
      ]).map((person) => person.username),
    ).toEqual(['becamly']);
    expect(
      pickChristmasPinnedPeople([
        { id: 'c1', username: 'becamly', full_name: 'Camly Duong', avatar_url: null },
        { id: 'c2', username: 'camly2', full_name: 'Camly Duong', avatar_url: null },
      ]),
    ).toEqual([]);
    // Ghim lên đầu kể cả khi không phải bạn bè; là bạn bè thì không trùng hai lần.
    const friends = sortChristmasGiftPeople([
      { ...friend, total_received_usd: 9999 },
      { ...camly, total_received_usd: 1 },
    ]);
    expect(mergeChristmasGiftPeople(pinned, friends).map((person) => person.username)).toEqual([
      'angelfather',
      'camly_duong',
      'banmot',
    ]);
    expect(mergeChristmasGiftPeople(pinned, [friend]).map((person) => person.username)).toEqual([
      'angelfather',
      'camly_duong',
      'banmot',
    ]);
    // Tìm kiếm lọc cả hai người ghim.
    expect(filterChristmasGiftPeople(pinned, 'camly').map((person) => person.username)).toEqual([
      'camly_duong',
    ]);
    expect(filterChristmasGiftPeople(pinned, 'father').map((person) => person.username)).toEqual([
      'angelfather',
    ]);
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

    const giftButton = await screen.findByRole('button', { name: 'Trao quà yêu thương đến gia đình và bạn bè' });
    expect(screen.getByRole('button', { name: 'Đóng thông báo Giáng Sinh' })).toBeTruthy();

    fireEvent.click(giftButton);
    expect(await screen.findByText('Bạn Một')).toBeTruthy();
    expect(screen.getByText('Bạn bè (1)')).toBeTruthy();
    // Father và Camly Duong ghim mặc định lên đầu, đúng thứ tự, chỉ hiện tên.
    expect(screen.getByText('Mặc định')).toBeTruthy();
    const rows = screen.getAllByRole('button', { name: /^Tặng quà cho / });
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
      'Tặng quà cho Father',
      'Tặng quà cho Camly Duong',
      'Tặng quà cho Bạn Một',
    ]);
    expect(screen.queryByText('@angelfather')).toBeNull();
    expect(screen.queryByText('@camly_duong')).toBeNull();
    // Chỉ hiện ảnh đại diện + tên: không số tiền, không @username bên cạnh.
    expect(screen.queryByText('Tổng nhận')).toBeNull();
    expect(screen.queryByText(/\$1,234/)).toBeNull();
    expect(screen.queryByText('@banmot')).toBeNull();
    // Khung danh sách kéo xuống được, thanh trượt luôn hiện rõ.
    const scroller = screen.getByTestId('christmas-friend-scroll');
    expect(scroller.className).toContain('overflow-y-scroll');
    expect(scroller.className).toContain('christmas-friend-scroll');
    expect(scroller.className).toContain('h-[52dvh]');
    expect(scroller.className).toContain('touch-pan-y');
    expect(
      Array.from(document.querySelectorAll('style'))
        .map((el) => el.textContent)
        .join(' '),
    ).toContain('.christmas-friend-scroll::-webkit-scrollbar');
    expect(screen.getByPlaceholderText('Tìm bạn bè hoặc thành viên...')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Tặng quà cho Bạn Một' }));
    expect(await screen.findByText('Hộp tặng quà cho @banmot')).toBeTruthy();
  });

  it('opens the gift dialog for pinned Father and Camly Duong', async () => {
    render(<ChristmasGreetingBanner currentUserId="me" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Trao quà yêu thương đến gia đình và bạn bè' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Tặng quà cho Camly Duong' }));
    expect(await screen.findByText('Hộp tặng quà cho @camly_duong')).toBeTruthy();
  });

  it('hides after pressing X and remembers it for this sign-in', async () => {
    render(<ChristmasGreetingBanner currentUserId="me" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Đóng thông báo Giáng Sinh' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Trao quà yêu thương đến gia đình và bạn bè' })).toBeNull(),
    );
    expect(
      window.sessionStorage.getItem(christmasDismissalKey('me', '2026-12-24T15:00:00Z')),
    ).toBe('1');
  });

  it('jumps in once per sign-in, then settles at the top of the mobile feed', async () => {
    const { unmount } = render(<ChristmasGreetingBanner currentUserId="me" />);

    expect(await screen.findByTestId('christmas-intro')).toBeTruthy();
    expect(window.sessionStorage.getItem(christmasPlayedKey('me', '2026-12-24T15:00:00Z'))).toBe('1');

    await vi.advanceTimersByTimeAsync(CHRISTMAS_INTRO_HOLD_MS + CHRISTMAS_FLY_MS + 200);
    expect(await screen.findByTestId('christmas-settled')).toBeTruthy();
    expect(screen.queryByTestId('christmas-intro')).toBeNull();

    // Quay lại trang chủ trong cùng phiên đăng nhập: nằm yên sẵn, không nhảy/đọc lại.
    unmount();
    render(<ChristmasGreetingBanner currentUserId="me" />);
    expect(await screen.findByTestId('christmas-settled')).toBeTruthy();
    expect(screen.queryByTestId('christmas-intro')).toBeNull();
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

  it('skips the jump and slide with reduced motion', async () => {
    mockViewport({ reducedMotion: true });
    render(<ChristmasGreetingBanner currentUserId="me" />);
    expect(await screen.findByTestId('christmas-settled')).toBeTruthy();
    expect(screen.queryByTestId('christmas-intro')).toBeNull();
  });

  it('opens the friend list immediately when tapping gift during the intro', async () => {
    render(<ChristmasGreetingBanner currentUserId="me" />);
    expect(await screen.findByTestId('christmas-intro')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Trao quà yêu thương đến gia đình và bạn bè' }));
    expect(await screen.findByText('Bạn Một')).toBeTruthy();
    expect(screen.queryByTestId('christmas-intro')).toBeNull();
  });

  it('shows a smaller image and a continuously bouncing pill gift button', async () => {
    render(<ChristmasGreetingBanner currentUserId="me" />);

    const intro = await screen.findByTestId('christmas-intro');
    expect(intro.querySelector('section')?.className).toContain('w-[min(88vw,640px)]');

    const giftButton = screen.getByTestId('christmas-gift-button');
    expect(giftButton.className).toContain('rounded-full');
    expect(giftButton.className).toContain('christmas-pill-bounce');
    // Nhỏ gọn, sang và hiện đủ chữ trên mọi thiết bị: nút không vượt bề ngang
    // cột/màn hình, chữ xuống dòng cân đối trong nút thay vì khóa một dòng bị cắt,
    // biểu tượng không bị che, vùng chạm vẫn đủ lớn.
    expect(giftButton.className).toContain('w-full');
    expect(giftButton.className).toContain('max-w-[340px]');
    expect(giftButton.className).not.toContain('whitespace-nowrap');
    expect(giftButton.className).toContain('mx-auto');
    expect(giftButton.className).toContain('min-h-[56px]');
    expect(giftButton.className).toContain('px-4');
    expect(giftButton.className).toContain('py-2');
    expect(giftButton.textContent).toContain('🎁');
    expect(giftButton.textContent).toContain('Trao quà yêu thương đến gia đình và bạn bè');
    expect(giftButton.className).toContain('border-amber-300/90');
    expect(giftButton.className).toContain('ring-amber-200/70');
    expect(giftButton.className).toContain('linear-gradient(135deg,#57a85c_0%,#357a41_38%,#276b36_72%,#1f6230_100%)'); // Ai Van 26/12 00:29: nut xanh giong gift ben duoi
    expect(giftButton.className).not.toContain('#92400e');
    expect(giftButton.querySelector('span[aria-hidden="true"]')).toBeTruthy();
    expect(giftButton.className).toContain('hover:[animation-play-state:paused]');
    expect(document.querySelector('style')?.textContent).toContain('@keyframes christmas-pill-bounce');
    expect(document.querySelector('style')?.textContent).toContain('prefers-reduced-motion: reduce');

    await vi.advanceTimersByTimeAsync(CHRISTMAS_INTRO_HOLD_MS + CHRISTMAS_FLY_MS + 200);
    expect(await screen.findByTestId('christmas-settled')).toBeTruthy();
    expect(screen.getByTestId('christmas-image-frame').className).toContain('w-[86%]');

    // Nút viên thuốc đang nhảy vẫn bấm mở danh sách bạn bè được,
    // và tạm dừng nhảy khi hộp danh sách đang mở.
    fireEvent.click(screen.getByTestId('christmas-gift-button'));
    expect(await screen.findByText('Bạn Một')).toBeTruthy();
    expect(screen.getByTestId('christmas-gift-button').className).toContain(
      '[animation-play-state:paused]',
    );
  });

  it('does not show outside the Christmas window', async () => {
    vi.setSystemTime(new Date(2027, 0, 2, 9, 0, 0));
    render(<ChristmasGreetingBanner currentUserId="me" />);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Trao quà yêu thương đến gia đình và bạn bè' })).toBeNull(),
    );
  });
});
