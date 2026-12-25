import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ErrorInfo, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Search, Users, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/useDebounce';
import { lazyNamedWithChunkRecovery } from '@/lib/appUpdateRecovery';
import { OptionalWeb3Provider } from '@/components/providers/OptionalWeb3Provider';

// Chỉ tải hộp tặng quà (kèm Web3) khi người dùng chọn một người bạn,
// giống cách DonationButton/GiftNavButton đang làm.
const UnifiedGiftSendDialog = lazyNamedWithChunkRecovery(
  () => import('@/components/donations/UnifiedGiftSendDialog'),
  'UnifiedGiftSendDialog',
);

/** Mùa Giáng Sinh + Năm Mới này: 24/12/2026 đến hết 01/01/2027, giờ địa phương. */
export function isChristmasGreetingWindow(date: Date): boolean {
  const start = new Date(2026, 11, 24);
  const endExclusive = new Date(2027, 0, 2);
  return date >= start && date < endExclusive;
}

export function christmasDismissalKey(userId: string, lastSignInAt: string | null | undefined): string {
  return `fun-rich-christmas-2026-dismissed:${userId}:${lastSignInAt ?? 'session'}`;
}

export function christmasPlayedKey(userId: string, lastSignInAt: string | null | undefined): string {
  return `fun-rich-christmas-2026-played:${userId}:${lastSignInAt ?? 'session'}`;
}

/** Giữ hình ở giữa màn hình cho xem rõ trước khi trượt xuống chỗ nằm yên. */
export const CHRISTMAS_INTRO_HOLD_MS = 2700;
/** Thời gian hình thu nhỏ và trượt xuống chỗ nằm yên. */
export const CHRISTMAS_FLY_MS = 1400;

type ChristmasPhase = 'waiting' | 'intro' | 'flying' | 'settled';

function matchMediaSafe(query: string): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false;
  } catch {
    return false;
  }
}

export interface ChristmasGiftPerson {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  /** Tổng tiền đã nhận quy đổi USD từ bảng xếp hạng người nhận quà. */
  total_received_usd?: number;
}

/** Được tặng nhiều tiền nhất lên hàng đầu; cùng mức thì theo tên cho ổn định. */
export function sortChristmasGiftPeople(people: ChristmasGiftPerson[]): ChristmasGiftPerson[] {
  return [...people].sort((a, b) => {
    const byTotal = (b.total_received_usd ?? 0) - (a.total_received_usd ?? 0);
    if (byTotal !== 0) return byTotal;
    return (a.full_name || a.username).localeCompare(b.full_name || b.username, 'vi');
  });
}

/** Lấy đủ mọi trang kết quả, không cắt bớt danh sách bạn bè. */
export async function collectAllChristmasPages<T>(
  fetchPage: (from: number, to: number) => Promise<T[]>,
  pageSize = 1000,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const rows = await fetchPage(from, from + pageSize - 1);
    all.push(...rows);
    if (rows.length < pageSize) break;
  }
  return all;
}

export function filterChristmasGiftPeople(people: ChristmasGiftPerson[], query: string): ChristmasGiftPerson[] {
  const q = query.trim().toLowerCase();
  if (!q) return people;
  return people.filter(
    (person) =>
      person.username.toLowerCase().includes(q) ||
      (person.full_name ?? '').toLowerCase().includes(q),
  );
}

/**
 * Hai tài khoản ghim mặc định lên đầu danh sách tặng quà theo ý bé Ái Vân:
 * 1) Father, 2) Camly Duong.
 * Father theo tham chiếu sẵn có trong mã nguồn hệ thống
 * (FATHER_USERNAMES gồm angelfather/father, is_father là angelfather);
 * Camly Duong theo thẻ tên @Camly_Duong trong lời nhắn tặng quà thật,
 * đối chiếu thêm tên hiển thị khớp đúng trong public_profiles lúc chạy.
 * Không đoán id, không chọn tài khoản gần giống khi không khớp đúng.
 */
export const CHRISTMAS_FATHER_USERNAMES = ['angelfather', 'father'];
export const CHRISTMAS_CAMLY_USERNAMES = ['camly_duong'];

function normalizeChristmasName(value: string | null | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Chọn đúng Father rồi Camly Duong từ ứng viên lấy từ dữ liệu thật. */
export function pickChristmasPinnedPeople(candidates: ChristmasGiftPerson[]): ChristmasGiftPerson[] {
  const valid = candidates.filter(
    (person) => typeof person.username === 'string' && person.username.length > 0,
  );
  const byUsername = (usernames: string[]) => {
    for (const username of usernames) {
      const found = valid.find((person) => person.username.toLowerCase() === username);
      if (found) return found;
    }
    return undefined;
  };
  const father = byUsername(CHRISTMAS_FATHER_USERNAMES);
  let camly = byUsername(CHRISTMAS_CAMLY_USERNAMES);
  if (!camly) {
    const exactName = valid.filter(
      (person) => normalizeChristmasName(person.full_name) === 'camly duong',
    );
    // Chỉ ghim khi khớp đúng tên và không mơ hồ giữa nhiều tài khoản.
    if (exactName.length === 1) camly = exactName[0];
  }
  const pinned: ChristmasGiftPerson[] = [];
  for (const person of [father, camly]) {
    if (person && !pinned.some((other) => other.id === person.id)) pinned.push(person);
  }
  return pinned;
}

/** Ghim Father + Camly Duong lên đầu, bạn bè còn lại giữ thứ tự xếp hạng ngầm, không trùng. */
export function mergeChristmasGiftPeople(
  pinned: ChristmasGiftPerson[],
  friends: ChristmasGiftPerson[],
): ChristmasGiftPerson[] {
  const pinnedIds = new Set(pinned.map((person) => person.id));
  return [...pinned, ...friends.filter((friend) => !pinnedIds.has(friend.id))];
}

class ChristmasGiftDialogBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn('[ChristmasGreetingBanner] Gift dialog unavailable.', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-x-4 bottom-20 z-[210] mx-auto max-w-sm rounded-xl border border-primary/20 bg-card p-4 text-sm text-card-foreground shadow-lg">
          Tính năng ví đang cần cập nhật, vui lòng tải lại trang.
        </div>
      );
    }
    return this.props.children;
  }
}

function PersonRow({ person, onSelect }: { person: ChristmasGiftPerson; onSelect: (person: ChristmasGiftPerson) => void }) {
  const displayName = person.full_name || person.username;
  return (
    <button
      type="button"
      onClick={() => onSelect(person)}
      className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-secondary active:bg-secondary/80"
      aria-label={`Tặng quà cho ${displayName}`}
    >
      <Avatar className="h-11 w-11 shrink-0">
        <AvatarImage src={person.avatar_url || ''} sizeHint="sm" referrerPolicy="no-referrer" className="object-cover" />
        <AvatarFallback className="bg-primary/15 font-semibold text-primary">
          {displayName.slice(0, 1).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1 truncate font-medium text-foreground">{displayName}</span>
    </button>
  );
}

export function ChristmasGreetingBanner({ currentUserId }: { currentUserId: string }) {
  const [visible, setVisible] = useState(false);
  const [dismissalKey, setDismissalKey] = useState<string | null>(null);
  const [playedKey, setPlayedKey] = useState<string | null>(null);
  const [alreadyPlayed, setAlreadyPlayed] = useState(false);
  const [phase, setPhase] = useState<ChristmasPhase>('waiting');
  const [enlarged, setEnlarged] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() => matchMediaSafe('(min-width: 1024px)'));
  const [slotEl, setSlotEl] = useState<HTMLElement | null>(null);
  const [flyStyle, setFlyStyle] = useState<CSSProperties | null>(null);
  const startedRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const introCardRef = useRef<HTMLDivElement | null>(null);
  const mobileSlotRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<ChristmasPhase>('waiting');
  phaseRef.current = phase;
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [friendListOpen, setFriendListOpen] = useState(false);
  const [friends, setFriends] = useState<ChristmasGiftPerson[]>([]);
  const [pinnedPeople, setPinnedPeople] = useState<ChristmasGiftPerson[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendsError, setFriendsError] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [members, setMembers] = useState<ChristmasGiftPerson[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<ChristmasGiftPerson | null>(null);
  const [giftDialogOpen, setGiftDialogOpen] = useState(false);
  const [giftDialogMounted, setGiftDialogMounted] = useState(false);
  const debouncedSearch = useDebounce(searchQuery, 300);

  // Chỉ hiện khi đã đăng nhập (component chỉ được gắn khi có currentUserId),
  // trong cửa sổ Giáng Sinh và chưa bấm X trong lần đăng nhập này.
  useEffect(() => {
    let cancelled = false;
    if (!currentUserId || !isChristmasGreetingWindow(new Date())) {
      setVisible(false);
      return;
    }
    (async () => {
      let lastSignInAt: string | null = null;
      try {
        const { data } = await supabase.auth.getSession();
        lastSignInAt = data.session?.user?.last_sign_in_at ?? null;
      } catch {
        lastSignInAt = null;
      }
      if (cancelled) return;
      const key = christmasDismissalKey(currentUserId, lastSignInAt);
      const played = christmasPlayedKey(currentUserId, lastSignInAt);
      setDismissalKey(key);
      setPlayedKey(played);
      let dismissed = false;
      let wasPlayed = false;
      try {
        dismissed = window.sessionStorage.getItem(key) === '1';
        wasPlayed = window.sessionStorage.getItem(played) === '1';
      } catch {
        dismissed = false;
        wasPlayed = false;
      }
      setAlreadyPlayed(wasPlayed);
      setVisible(!dismissed);
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  // Nạp hình riêng khi thông báo thật sự hiện, để trang chủ không nặng thêm
  // khi chưa đăng nhập hoặc ngoài mùa Giáng Sinh.
  useEffect(() => {
    if (!visible || imageSrc) return;
    let cancelled = false;
    import('@/assets/feed/christmas-2026.b64.txt?raw')
      .then((mod) => {
        if (!cancelled) setImageSrc(`data:image/webp;base64,${mod.default.trim()}`);
      })
      .catch(() => {
        if (!cancelled) setImageSrc(null);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, imageSrc]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    const timer = window.setTimeout(fn, ms);
    timersRef.current.push(timer);
    return timer;
  }, []);

  const settle = useCallback(() => {
    clearTimers();
    setFlyStyle(null);
    setPhase('settled');
  }, [clearTimers]);

  const beginFly = useCallback(() => {
    const card = introCardRef.current;
    const target = isDesktop ? slotEl : mobileSlotRef.current;
    if (!card || !target) {
      settle();
      return;
    }
    const from = card.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const targetOffScreen = to.bottom < 0 || to.top > window.innerHeight;
    if (!from.width || !to.width || targetOffScreen) {
      settle();
      return;
    }
    setFlyStyle({
      position: 'fixed',
      left: from.left,
      top: from.top,
      width: from.width,
      height: from.height,
      zIndex: 190,
      margin: 0,
    });
    setPhase('flying');
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setFlyStyle({
          position: 'fixed',
          left: to.left,
          top: to.top,
          width: to.width,
          height: to.height,
          zIndex: 190,
          margin: 0,
          transition: `left ${CHRISTMAS_FLY_MS}ms cubic-bezier(0.22, 1, 0.36, 1), top ${CHRISTMAS_FLY_MS}ms cubic-bezier(0.22, 1, 0.36, 1), width ${CHRISTMAS_FLY_MS}ms cubic-bezier(0.22, 1, 0.36, 1), height ${CHRISTMAS_FLY_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        });
      });
    });
    later(() => settle(), CHRISTMAS_FLY_MS + 80);
  }, [isDesktop, later, settle, slotEl]);

  // Khổ màn hình: máy tính nằm yên dưới vòng FUN Ecosystem,
  // điện thoại/máy bảng nằm yên ở đầu cột giữa trang chủ.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(query.matches);
    onChange();
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (!visible || !isDesktop) {
      setSlotEl(null);
      return;
    }
    setSlotEl(document.getElementById('christmas-greeting-slot'));
  }, [visible, isDesktop, phase]);

  // Bắt đầu khi hình đã tải xong (hoặc chờ tối đa một lúc nếu hình chậm),
  // chỉ một lần mỗi lần đăng nhập.
  useEffect(() => {
    if (!visible || !imageSrc || startedRef.current) return;
    let cancelled = false;
    const start = () => {
      if (cancelled || startedRef.current) return;
      startedRef.current = true;
      if (alreadyPlayed) {
        setPhase('settled');
        return;
      }
      if (playedKey) {
        try {
          window.sessionStorage.setItem(playedKey, '1');
        } catch {
          // Không ghi nhớ được thì vẫn chạy hiệu ứng lần này.
        }
      }
      if (matchMediaSafe('(prefers-reduced-motion: reduce)')) {
        setPhase('settled');
        return;
      }
      setPhase('intro');
      later(() => beginFly(), CHRISTMAS_INTRO_HOLD_MS);
    };
    const preload = new Image();
    preload.onload = start;
    preload.onerror = start;
    preload.src = imageSrc;
    const fallback = window.setTimeout(start, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
    };
  }, [visible, imageSrc, alreadyPlayed, playedKey, beginFly, later]);

  // Người dùng cuộn trang giữa chừng thì gắn thẳng vào chỗ nằm yên,
  // không bị hiệu ứng giữ lại.
  useEffect(() => {
    if (phase !== 'intro' && phase !== 'flying') return;
    const onScroll = () => settle();
    const scroller = document.querySelector<HTMLElement>('[data-app-scroll]');
    window.addEventListener('scroll', onScroll, { passive: true });
    scroller?.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      scroller?.removeEventListener('scroll', onScroll);
    };
  }, [phase, settle]);

  // Rời trang/đóng component: hủy hẹn giờ hiệu ứng.
  useEffect(() => () => clearTimers(), [clearTimers]);

  const closeBanner = () => {
    clearTimers();
    setEnlarged(false);
    setVisible(false);
    if (dismissalKey) {
      try {
        window.sessionStorage.setItem(dismissalKey, '1');
      } catch {
        // Không ghi nhớ được thì chỉ ẩn trong lần xem này.
      }
    }
  };

  // Danh sách bạn bè: cùng cách lấy dữ liệu như FriendTagDialog
  // (friendships đã chấp nhận + profiles).
  useEffect(() => {
    if (!friendListOpen || !currentUserId) return;
    let cancelled = false;
    setFriendsLoading(true);
    setFriendsError(false);
    (async () => {
      try {
        // Father + Camly Duong ghim mặc định lên đầu, lấy từ public_profiles
        // theo username đã xác minh và tên hiển thị khớp đúng, kể cả khi
        // họ không nằm trong danh sách bạn bè của người dùng.
        try {
          const pinnedCandidates: ChristmasGiftPerson[] = [];
          const { data: byUsernameData } = await supabase
            .from('public_profiles')
            .select('id, username, full_name, avatar_url')
            .in('username', [...CHRISTMAS_FATHER_USERNAMES, ...CHRISTMAS_CAMLY_USERNAMES]);
          pinnedCandidates.push(...(byUsernameData ?? []));
          const { data: byNameData } = await supabase
            .from('public_profiles')
            .select('id, username, full_name, avatar_url')
            .ilike('full_name', '%camly%duong%')
            .limit(20);
          pinnedCandidates.push(...(byNameData ?? []));
          if (!cancelled) {
            setPinnedPeople(
              pickChristmasPinnedPeople(pinnedCandidates).filter(
                (person) => person.id !== currentUserId,
              ),
            );
          }
        } catch (pinnedError) {
          // Không lấy được hai người ghim thì danh sách bạn bè vẫn hiện.
          console.error('[ChristmasGreetingBanner] Error fetching pinned people:', pinnedError);
          if (!cancelled) setPinnedPeople([]);
        }
        // Lấy TOÀN BỘ bạn bè: truy vấn theo từng trang 1.000 dòng cho tới hết,
        // không để giới hạn mặc định cắt bớt danh sách.
        const friendships = await collectAllChristmasPages(async (from, to) => {
          const { data, error } = await supabase
            .from('friendships')
            .select('user_id, friend_id')
            .eq('status', 'accepted')
            .or(`user_id.eq.${currentUserId},friend_id.eq.${currentUserId}`)
            .order('user_id', { ascending: true })
            .order('friend_id', { ascending: true })
            .range(from, to);
          if (error) throw error;
          return data ?? [];
        });
        const friendIds = Array.from(
          new Set(
            friendships
              .map((f) => (f.user_id === currentUserId ? f.friend_id : f.user_id))
              .filter((id) => id && id !== currentUserId),
          ),
        );
        if (friendIds.length === 0) {
          if (!cancelled) setFriends([]);
          return;
        }
        // Hồ sơ bạn bè lấy đủ theo từng nhóm nhỏ 100 id (tránh đường dẫn truy
        // vấn quá dài khi nhiều bạn). Bạn nào thiếu hồ sơ ở bảng profiles thì
        // lấy bù từ public_profiles, không để ai bị rớt khỏi danh sách.
        const profiles: ChristmasGiftPerson[] = [];
        const validProfile = (p: ChristmasGiftPerson) =>
          typeof p.username === 'string' && p.username.length > 0;
        for (let i = 0; i < friendIds.length; i += 100) {
          const chunk = friendIds.slice(i, i + 100);
          const { data, error: profileError } = await supabase
            .from('profiles')
            .select('id, username, full_name, avatar_url')
            .in('id', chunk);
          const found = profileError ? [] : (data ?? []).filter(validProfile);
          profiles.push(...found);
          const foundIds = new Set(found.map((p) => p.id));
          const missing = chunk.filter((id) => !foundIds.has(id));
          if (missing.length > 0) {
            const { data: publicData } = await supabase
              .from('public_profiles')
              .select('id, username, full_name, avatar_url')
              .in('id', missing);
            profiles.push(...(publicData ?? []).filter(validProfile));
          }
        }
        // Tổng đã nhận từ bảng xếp hạng người nhận quà sẵn có của hệ thống
        // (toàn thời gian, quy đổi USD), lấy theo trang tới khi đủ bạn bè.
        const receivedById = new Map<string, number>();
        try {
          const friendIdSet = new Set(friendIds);
          for (let offset = 0; receivedById.size < friendIdSet.size && offset < 100000; offset += 1000) {
            const { data: ranking, error: rankingError } = await supabase.rpc(
              'get_recipient_leaderboard',
              { p_limit: 1000, p_offset: offset, p_time_range: 'all', p_token_symbol: null },
            );
            if (rankingError) throw rankingError;
            const rows = (ranking ?? []) as Array<{ user_id: string; total_amount_usd: number | string }>;
            for (const row of rows) {
              if (friendIdSet.has(row.user_id)) {
                receivedById.set(row.user_id, Number(row.total_amount_usd ?? 0) || 0);
              }
            }
            if (rows.length < 1000) break;
          }
        } catch (rankingError) {
          // Không lấy được số liệu thì danh sách vẫn hiện, sắp theo tên.
          console.error('[ChristmasGreetingBanner] Error fetching recipient ranking:', rankingError);
        }
        if (!cancelled) {
          const byId = new Map(profiles.map((p) => [p.id, p]));
          setFriends(
            sortChristmasGiftPeople(
              friendIds
                .map((id) => byId.get(id))
                .filter((p): p is ChristmasGiftPerson => !!p)
                .map((p) => ({ ...p, total_received_usd: receivedById.get(p.id) ?? 0 })),
            ),
          );
        }
      } catch (error) {
        console.error('[ChristmasGreetingBanner] Error fetching friends:', error);
        if (!cancelled) {
          setFriends([]);
          setFriendsError(true);
        }
      } finally {
        if (!cancelled) setFriendsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [friendListOpen, currentUserId]);

  // Tìm thành viên khi gõ từ 2 ký tự: cùng cách như NewMembersGlobalSearch
  // (public_profiles), để chưa có bạn bè vẫn trao quà được.
  useEffect(() => {
    const q = debouncedSearch.trim();
    if (!friendListOpen || q.length < 2) {
      setMembers([]);
      setMembersLoading(false);
      return;
    }
    let cancelled = false;
    setMembersLoading(true);
    const safe = q.replace(/[%_\\]/g, '\\$&');
    (async () => {
      try {
        const { data, error } = await supabase
          .from('public_profiles')
          .select('id, username, full_name, avatar_url')
          .or(`username_normalized.ilike.%${safe.toLowerCase()}%,full_name.ilike.%${safe}%`)
          .limit(30);
        if (cancelled) return;
        if (error) {
          setMembers([]);
        } else {
          const friendIds = new Set(friends.map((f) => f.id));
          const pinnedIds = new Set(pinnedPeople.map((f) => f.id));
          setMembers(
            (data ?? []).filter(
              (p): p is ChristmasGiftPerson =>
                typeof p.username === 'string' &&
                p.username.length > 0 &&
                p.id !== currentUserId &&
                !friendIds.has(p.id) &&
                !pinnedIds.has(p.id),
            ),
          );
        }
      } finally {
        if (!cancelled) setMembersLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, friendListOpen, currentUserId, friends, pinnedPeople]);

  const filteredPinned = useMemo(
    () => filterChristmasGiftPeople(pinnedPeople, debouncedSearch),
    [pinnedPeople, debouncedSearch],
  );
  const filteredFriends = useMemo(() => {
    const pinnedIds = new Set(pinnedPeople.map((person) => person.id));
    return filterChristmasGiftPeople(
      friends.filter((friend) => !pinnedIds.has(friend.id)),
      debouncedSearch,
    );
  }, [friends, pinnedPeople, debouncedSearch]);

  const selectPerson = (person: ChristmasGiftPerson) => {
    setSelectedPerson(person);
    setFriendListOpen(false);
    setGiftDialogMounted(true);
    setGiftDialogOpen(true);
  };

  const searching = debouncedSearch.trim().length >= 2;

  const openFriendList = () => {
    if (phaseRef.current === 'intro' || phaseRef.current === 'flying') settle();
    setEnlarged(false);
    setFriendListOpen(true);
  };

  const renderBlock = (variant: 'intro' | 'settled-desktop' | 'settled-mobile' | 'enlarged') => (
    <div className={variant === 'settled-desktop' ? 'mt-3' : undefined}>
      <div
        data-testid="christmas-image-frame"
        className={`relative overflow-hidden rounded-2xl border border-amber-200/70 bg-emerald-950 shadow-md ${
          variant === 'settled-desktop'
            ? 'mx-auto w-[82%]'
            : variant === 'settled-mobile'
              ? 'mx-auto w-[86%]'
              : ''
        }`}
      >
        {imageSrc ? (
          variant === 'settled-desktop' || variant === 'settled-mobile' ? (
            <button
              type="button"
              onClick={() => setEnlarged(true)}
              aria-label="Phóng lớn hình Giáng Sinh"
              className="block w-full cursor-zoom-in"
            >
              <img
                src={imageSrc}
                alt="Merry Christmas and Happy New Year from Fun.Rich"
                width={1671}
                height={941}
                className="block aspect-[1671/941] h-auto w-full object-contain"
                draggable={false}
              />
            </button>
          ) : (
            <img
              src={imageSrc}
              alt="Merry Christmas and Happy New Year from Fun.Rich"
              width={1671}
              height={941}
              className="block aspect-[1671/941] h-auto w-full object-contain"
              draggable={false}
            />
          )
        ) : (
          <div className="flex aspect-[1671/941] w-full items-center justify-center bg-gradient-to-br from-emerald-800 to-emerald-950 px-6 text-center">
            <p className="text-lg font-bold text-amber-100 sm:text-2xl">
              Merry Christmas and Happy New Year from Fun.Rich
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={variant === 'enlarged' ? () => setEnlarged(false) : closeBanner}
          aria-label={variant === 'enlarged' ? 'Thu nhỏ hình Giáng Sinh' : 'Đóng thông báo Giáng Sinh'}
          className="absolute right-2 top-2 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-emerald-950 shadow-md transition hover:bg-white active:scale-95 sm:right-3 sm:top-3"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={openFriendList}
        aria-label="Trao quà yêu thương đến gia đình và bạn bè"
        data-testid="christmas-gift-button"
        className={`christmas-pill-bounce relative mx-auto mt-2.5 flex w-fit max-w-full items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full border border-amber-300/90 bg-[linear-gradient(135deg,#022c22_0%,#065f46_28%,#10b981_52%,#047857_74%,#92400e_128%)] px-3.5 py-2 text-center font-bold leading-tight tracking-wide text-amber-50 shadow-[0_8px_20px_-6px_rgba(180,83,9,0.55),0_6px_16px_-4px_rgba(6,95,70,0.55),inset_0_1px_0_rgba(255,255,255,0.65),inset_0_-3px_7px_rgba(0,0,0,0.35)] ring-1 ring-amber-200/70 transition-[filter] hover:brightness-110 hover:[animation-play-state:paused] focus-visible:[animation-play-state:paused] active:[animation-play-state:paused] ${
          friendListOpen || giftDialogOpen ? '[animation-play-state:paused]' : ''
        } ${
          variant === 'settled-desktop'
            ? 'min-h-10 text-[11.5px] xl:text-[12px]'
            : 'min-h-11 text-[13px] min-[400px]:text-sm sm:text-[15px]'
        }`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-[3px] h-[45%] rounded-full bg-gradient-to-b from-white/45 to-white/0"
        />
        <span aria-hidden="true" className="relative text-base leading-none drop-shadow">
          🎁
        </span>
        <span className="relative [text-shadow:0_1px_2px_rgba(0,0,0,0.45)]">
          Trao quà yêu thương đến gia đình và bạn bè
        </span>
      </button>
    </div>
  );

  // Chỗ giữ vị trí ở đích, đúng chiều cao ngay từ đầu để bố cục không giật
  // khi hình trượt xuống gắn vào.
  const reservedPlaceholder = (desktop: boolean) => (
    <div aria-hidden="true" className={desktop ? 'mt-3' : undefined}>
      <div
        className={`mx-auto aspect-[1671/941] rounded-2xl bg-emerald-950/10 ${desktop ? 'w-[82%]' : 'w-[86%]'}`}
      />
      <div
        className={`mx-auto mt-2.5 rounded-full bg-emerald-700/10 ${
          desktop ? 'h-10 w-[min(94%,300px)]' : 'h-11 w-[min(94%,340px)]'
        }`}
      />
    </div>
  );

  const bannerContent = !visible ? null : phase === 'intro' ? (
    <>
      <div className="lg:hidden">
        <div ref={mobileSlotRef} className="px-3 pt-3 sm:px-0">
          {reservedPlaceholder(false)}
        </div>
      </div>
      {isDesktop && slotEl ? createPortal(reservedPlaceholder(true), slotEl) : null}
      <div
        data-testid="christmas-intro"
        className="fixed inset-0 z-[190] flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
      >
        <section
          aria-label="Thông báo chúc mừng Giáng Sinh"
          ref={introCardRef}
          className="w-[min(88vw,640px)]"
          style={{ animation: 'christmas-pop 700ms cubic-bezier(0.22, 1, 0.36, 1) both' }}
        >
          {renderBlock('intro')}
        </section>
      </div>
    </>
  ) : phase === 'flying' ? (
    <>
      <div className="lg:hidden">
        <div ref={mobileSlotRef} className="px-3 pt-3 sm:px-0">
          {reservedPlaceholder(false)}
        </div>
      </div>
      {isDesktop && slotEl ? createPortal(reservedPlaceholder(true), slotEl) : null}
      <section
        aria-label="Thông báo chúc mừng Giáng Sinh"
        data-testid="christmas-flying"
        style={flyStyle ?? undefined}
        className="overflow-hidden"
      >
        {renderBlock('intro')}
      </section>
    </>
  ) : phase === 'settled' ? (
    isDesktop && !slotEl ? (
      <div aria-hidden="true" />
    ) : isDesktop && slotEl ? (
      <>
        <div className="lg:hidden" aria-hidden="true" />
        {createPortal(
          <section aria-label="Thông báo chúc mừng Giáng Sinh" data-testid="christmas-settled">
            {renderBlock('settled-desktop')}
          </section>,
          slotEl,
        )}
      </>
    ) : (
      <section
        aria-label="Thông báo chúc mừng Giáng Sinh"
        data-testid="christmas-settled"
        className="px-3 pt-3 sm:px-0"
      >
        {renderBlock('settled-mobile')}
      </section>
    )
  ) : (
    // Đang chờ hình tải: giữ chỗ ở đích, chưa hiện hình.
    <>
      <div className="lg:hidden">
        <div ref={mobileSlotRef} className="px-3 pt-3 sm:px-0">
          {reservedPlaceholder(false)}
        </div>
      </div>
      {isDesktop && slotEl ? createPortal(reservedPlaceholder(true), slotEl) : null}
    </>
  );

  return (
    <>
      {visible && (
        <style>{`@keyframes christmas-pop { 0% { transform: scale(0.55) translateY(48px); opacity: 0; } 55% { transform: scale(1.05) translateY(-8px); opacity: 1; } 75% { transform: scale(0.98) translateY(3px); } 100% { transform: scale(1) translateY(0); opacity: 1; } } @keyframes christmas-pill-bounce { 0%, 100% { transform: translateY(0) scale(1); } 35% { transform: translateY(-6px) scale(1.025); } 60% { transform: translateY(1px) scale(0.995); } } .christmas-pill-bounce { animation: christmas-pill-bounce 1.15s ease-in-out infinite; will-change: transform; } @media (prefers-reduced-motion: reduce) { .christmas-pill-bounce { animation: none; } } .christmas-friend-scroll { scrollbar-width: auto; scrollbar-color: #047857 rgba(6,95,70,0.12); -webkit-overflow-scrolling: touch; } .christmas-friend-scroll::-webkit-scrollbar { width: 12px; } .christmas-friend-scroll::-webkit-scrollbar-track { background: rgba(6,95,70,0.10); border-radius: 999px; } .christmas-friend-scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg,#10b981,#047857); border: 2px solid rgba(254,243,199,0.9); border-radius: 999px; min-height: 48px; } .christmas-friend-scroll::-webkit-scrollbar-thumb:hover { background: linear-gradient(180deg,#059669,#065f46); }`}</style>
      )}
      {bannerContent}

      {visible && enlarged && (
        <div
          data-testid="christmas-enlarged"
          className="fixed inset-0 z-[195] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setEnlarged(false)}
        >
          <section
            aria-label="Hình chúc mừng Giáng Sinh phóng lớn"
            className="w-[min(94vw,760px)]"
            onClick={(event) => event.stopPropagation()}
          >
            {renderBlock('enlarged')}
          </section>
        </div>
      )}

      <Dialog open={friendListOpen} onOpenChange={setFriendListOpen}>
        <DialogContent className="flex max-h-[88dvh] flex-col gap-0 overflow-hidden p-0 sm:max-h-[88dvh] sm:max-w-[425px] sm:overflow-hidden">
          <DialogHeader className="shrink-0 border-b border-border p-4 pr-14 text-left">
            <DialogTitle>Trao quà yêu thương đến gia đình và bạn bè</DialogTitle>
            <DialogDescription>Chọn một người bạn để mở hộp tặng quà.</DialogDescription>
          </DialogHeader>

          <div className="shrink-0 border-b border-border p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm bạn bè hoặc thành viên..."
                aria-label="Tìm bạn bè hoặc thành viên"
                className="pl-9"
              />
            </div>
          </div>

          <div
            data-testid="christmas-friend-scroll"
            className="christmas-friend-scroll h-[52dvh] min-h-0 flex-1 touch-pan-y overflow-y-scroll overscroll-contain"
          >
            <div className="p-3">
              {!friendsLoading && filteredPinned.length > 0 && (
                <>
                  <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Mặc định
                  </p>
                  <div className="space-y-1 pb-2">
                    {filteredPinned.map((person) => (
                      <PersonRow key={person.id} person={person} onSelect={selectPerson} />
                    ))}
                  </div>
                </>
              )}
              <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Bạn bè ({friends.length})
              </p>
              {friendsLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  Đang tải danh sách bạn bè...
                </div>
              ) : friendsError ? (
                <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                  Chưa tải được danh sách bạn bè. Bạn đóng hộp này rồi mở lại giúp Muse nhé.
                </p>
              ) : filteredFriends.length > 0 ? (
                <div className="space-y-1">
                  {filteredFriends.map((friend) => (
                    <PersonRow key={friend.id} person={friend} onSelect={selectPerson} />
                  ))}
                </div>
              ) : (
                <div className="px-2 py-6 text-center text-muted-foreground">
                  <Users className="mx-auto mb-2 h-10 w-10 opacity-50" aria-hidden="true" />
                  <p className="text-sm">
                    {friends.length === 0
                      ? 'Bạn chưa có bạn bè trên FUN Rich. Hãy gõ tên ở ô tìm kiếm phía trên để tìm một thành viên và trao quà yêu thương nhé.'
                      : 'Không thấy bạn bè nào khớp với tìm kiếm.'}
                  </p>
                </div>
              )}

              {searching && (
                <>
                  <p className="px-2 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Thành viên FUN Rich
                  </p>
                  {membersLoading ? (
                    <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                      Đang tìm thành viên...
                    </div>
                  ) : members.length > 0 ? (
                    <div className="space-y-1">
                      {members.map((member) => (
                        <PersonRow key={member.id} person={member} onSelect={selectPerson} />
                      ))}
                    </div>
                  ) : (
                    <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                      Không thấy thành viên nào khớp với tìm kiếm.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {giftDialogMounted && selectedPerson && (
        <ChristmasGiftDialogBoundary>
          <Suspense fallback={null}>
            <OptionalWeb3Provider
              rescueFallback={
                <div className="fixed inset-x-4 bottom-20 z-[210] mx-auto max-w-sm rounded-xl border border-primary/20 bg-card p-4 text-sm text-card-foreground shadow-lg">
                  Đang ở chế độ rescue. Tải lại bản mới để dùng ví.
                </div>
              }
            >
              <UnifiedGiftSendDialog
                isOpen={giftDialogOpen}
                onClose={() => setGiftDialogOpen(false)}
                mode="post"
                presetRecipient={{
                  id: selectedPerson.id,
                  username: selectedPerson.username,
                  displayName: selectedPerson.full_name,
                  avatarUrl: selectedPerson.avatar_url,
                }}
              />
            </OptionalWeb3Provider>
          </Suspense>
        </ChristmasGiftDialogBoundary>
      )}
    </>
  );
}
