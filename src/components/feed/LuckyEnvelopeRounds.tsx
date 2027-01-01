import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Link } from 'react-router-dom';
import { canonicalizeLoveHubProfileRow, isLoveHubMemberIdentity, isWrongAngelHuuKietAccount } from '@/lib/loveHubMembers';
import { LUCKY_ENVELOPE_TOKENS, formatRawAmount } from '@/lib/luckyEnvelopeReal';
import { getAvatarUrl } from '@/lib/imageTransform';
import { loadLuckyRequestRounds, LUCKY_LOCAL_ROUNDS_KEY, LUCKY_REQUEST_KIND, LUCKY_REQUEST_COMMENT_PREFIX, type LuckyOpenRequest, type LuckyRequestRound } from '@/lib/luckyEnvelopeRequests';

/**
 * Danh sách đợt Bao Lì Xì thật.
 * Tặng thẳng MetaMask: đợt thật đọc từ donations đã ghi biên nhận,
 * gom theo mã đợt trong lời chúc. Không hộp giữ tiền, không đợt mẫu.
 */
export type LuckyRound = {
  id: string;
  senderId?: string;
  senderName: string;
  senderUsername?: string;
  senderAvatarUrl?: string | null;
  totalUsdtRaw?: string;
  totalCamlyRaw?: string;
  expiresAt?: string;
  totalUsdt: number;
  totalCamly: number;
  recipients: number;
  remaining: number;
  wish: string;
  scope: 'homepage' | 'lovehub' | 'preselected';
  split: string;
  sample?: boolean;
  direct?: boolean;
  isOwn?: boolean;
  requestRound?: LuckyRequestRound;
  escrowRound?: { id: string; onchainRoundId: string; escrowAddress: string; status: string; claimedCount: number; allocatedCount: number; };
  myClaimStatus?: string;
  pendingRequests?: LuckyOpenRequest[];
  myRequest?: LuckyOpenRequest;
  myPaid?: boolean;
};

const normalizeUsername = (value?: string | null) => (value || '').trim().replace(/^@/, '').toLowerCase();


const normalizeWishForDedupe = (value?: string | null) => (value || '')
  .normalize('NFC')
  .trim()
  .replace(/\s+/g, ' ')
  .toLocaleLowerCase('vi-VN');

const decimalToRawKey = (value: number, decimals: number): string => {
  if (!Number.isFinite(value) || value <= 0) return '0';
  const [whole, fraction = ''] = value.toFixed(decimals).split('.');
  return `${whole}${fraction.padEnd(decimals, '0')}`.replace(/^0+(?=\d)/, '');
};

const amountKeyForDedupe = (round: LuckyRound): string => {
  const usdtRaw = round.totalUsdtRaw && round.totalUsdtRaw !== '0'
    ? round.totalUsdtRaw.replace(/^0+(?=\d)/, '')
    : decimalToRawKey(round.totalUsdt, LUCKY_ENVELOPE_TOKENS.USDT.decimals);
  const camlyRaw = round.totalCamlyRaw && round.totalCamlyRaw !== '0'
    ? round.totalCamlyRaw.replace(/^0+(?=\d)/, '')
    : decimalToRawKey(round.totalCamly, LUCKY_ENVELOPE_TOKENS.CAMLY.decimals);
  return `${usdtRaw}:${camlyRaw}`;
};

const roundDisplayScore = (round: LuckyRound): number =>
  (round.remaining > 0 ? 100 : 0)
  + (round.pendingRequests?.length ? 40 : 0)
  + (round.myRequest ? 30 : 0)
  + (round.myPaid ? 20 : 0)
  + (round.isOwn ? 10 : 0)
  + (round.requestRound || round.escrowRound ? 5 : 0)
  + Math.min(round.remaining, 20);

/**
 * Lọc trùng chỉ ở lớp hiển thị: cùng người tặng + cùng số tiền + cùng phạm vi
 * + cùng lời chúc thì danh sách/badge chỉ hiện một đợt. Không xoá, không sửa
 * bất kỳ dữ liệu thật nào trong posts/comments/donations/escrow.
 */
export function luckyRoundDedupeKey(round: LuckyRound): string {
  const senderKey = round.senderId
    || normalizeUsername(round.senderUsername)
    || normalizeWishForDedupe(round.senderName);
  return [
    senderKey,
    amountKeyForDedupe(round),
    round.scope,
    normalizeWishForDedupe(round.wish),
  ].join('|');
}

export function dedupeLuckyRoundsForDisplay(rounds: LuckyRound[]): LuckyRound[] {
  const byKey = new Map<string, LuckyRound>();
  const order: string[] = [];
  for (const round of rounds) {
    const key = luckyRoundDedupeKey(round);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, round);
      order.push(key);
    } else {
      const winner = roundDisplayScore(round) > roundDisplayScore(existing) ? round : existing;
      const other = winner === round ? existing : round;
      const generic = (name?: string) => !name || name === 'Người tặng yêu thương' || name === 'Đợt của bé';
      byKey.set(key, {
        ...winner,
        senderName: generic(winner.senderName) && !generic(other.senderName) ? other.senderName : winner.senderName,
        senderUsername: winner.senderUsername || other.senderUsername,
        senderAvatarUrl: winner.senderAvatarUrl || other.senderAvatarUrl || null,
      });
    }
  }
  return order.map((key) => byKey.get(key)!).filter(Boolean);
}

/**
 * Đợt chính user đã bấm nhận/chờ duyệt/đã nhận thì ẩn khỏi danh sách và
 * badge của user đó. Dữ liệu đợt không đổi nên người khác vẫn thấy nếu còn
 * bao; đợt của chính người tặng vẫn hiện để duyệt các yêu cầu đang chờ.
 */
export function filterLuckyRoundsForViewer(rounds: LuckyRound[], claimedIds: string[] = [], deletedIds: string[] = []): LuckyRound[] {
  const claimedIdSet = new Set(claimedIds);
  const isClaimedByViewer = (round: LuckyRound) => Boolean(
    round.myRequest
    || round.myPaid
    || ['pending', 'requested', 'claimed', 'recorded', 'paid'].includes(round.myClaimStatus || '')
    || claimedIdSet.has(round.id),
  );
  // Danh sách chỉ hiện một đợt cho mỗi nhóm trùng. Khi bé đã nhận đợt đại
  // diện, ẩn cả các đợt trùng còn lại của chính bé để badge/list giảm ngay
  // và không hiện lại cùng một bao; dữ liệu thật không bị xoá/sửa.
  const claimedKeys = new Set(
    rounds.filter((round) => !round.isOwn && isClaimedByViewer(round)).map(luckyRoundDedupeKey),
  );
  return rounds.filter((round) => {
    if (isWrongAngelHuuKietAccount(round.senderId)) return false;
    if (deletedIds.includes(round.id)) return false;
    // Bao của chính người tạo luôn hiện để quản lý/xoá, kể cả đã có người
    // nhận, chờ duyệt, đã nhận một phần hoặc hết bao. Badge nhận được vẫn
    // đếm riêng bằng claimableLuckyRounds nên không bị cộng nhầm bao của mình.
    if (round.isOwn) return true;
    if (isClaimedByViewer(round)) return false;
    if (!round.isOwn && claimedKeys.has(luckyRoundDedupeKey(round))) return false;
    return Boolean(
      round.direct
      || round.remaining > 0
      || (round.requestRound && round.isOwn)
      || (round.escrowRound && round.isOwn),
    );
  });
}

/**
 * Một nguồn đếm duy nhất cho badge thanh trên, tiêu đề danh sách và các đợt
 * user thật sự bấm nhận được: còn bao, không phải đợt của mình/tặng thẳng đã
 * xong, và đã qua lọc quyền + đã nhận/chờ duyệt + lọc trùng ở hook bên dưới.
 */
export function isClaimableLuckyRound(round: LuckyRound): boolean {
  return Boolean(
    !isWrongAngelHuuKietAccount(round.senderId)
    && !round.isOwn
    && !round.direct
    && round.remaining > 0
    && (round.requestRound || round.escrowRound)
    && !round.myRequest
    && !round.myPaid
    && !['pending', 'requested', 'claimed', 'recorded', 'paid'].includes(round.myClaimStatus || ''),
  );
}
export function claimableLuckyRounds(rounds: LuckyRound[]): LuckyRound[] {
  return rounds.filter(isClaimableLuckyRound);
}

export const LUCKY_ROUNDS_STALE_MS = 30_000;
export const LUCKY_ROUNDS_REFETCH_MS = 60_000;
export const LUCKY_ROUNDS_RAW_CACHE_MS = 45_000;

const CLAIMED_KEY = 'fun-lucky-envelope-claimed-rounds-v1';
const DELETED_KEY = 'fun-lucky-envelope-deleted-own-rounds-v2';
const LEGACY_DELETED_KEY = 'fun-lucky-envelope-deleted-own-rounds-v1';
const parseIds = (raw: string | null): string[] => {
  try { const v = JSON.parse(raw || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
};
export function readDeletedRounds(): string[] {
  try {
    const merged = Array.from(new Set([
      ...parseIds(window.localStorage.getItem(DELETED_KEY)),
      ...parseIds(window.sessionStorage.getItem(LEGACY_DELETED_KEY)),
    ]));
    if (merged.length) window.localStorage.setItem(DELETED_KEY, JSON.stringify(merged));
    return merged;
  } catch { return []; }
}
/** Chỉ gọi cho đợt của chính user (isOwn); bền qua reload/đăng nhập lại cùng
 * trình duyệt. Đợt thật còn thử ghi cancelled (RLS người tạo) khi bảng sẵn sàng. */
export function deleteOwnRound(id: string) {
  try {
    const next = Array.from(new Set([...readDeletedRounds(), id]));
    window.localStorage.setItem(DELETED_KEY, JSON.stringify(next));
  } catch { /* vẫn phát sự kiện để giao diện cập nhật ngay */ }
  window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed'));
  // Xoá ô chỉ ẩn đợt của chính người tạo trên trình duyệt này.
}
export function readClaimedRounds(): string[] {
  try {
    return Array.from(new Set([
      ...parseIds(window.localStorage.getItem(CLAIMED_KEY)),
      ...parseIds(window.sessionStorage.getItem(CLAIMED_KEY)),
    ]));
  } catch { return []; }
}
export function markRoundClaimed(id: string) {
  try {
    const next = Array.from(new Set([...readClaimedRounds(), id]));
    window.localStorage.setItem(CLAIMED_KEY, JSON.stringify(next));
    window.sessionStorage.setItem(CLAIMED_KEY, JSON.stringify(next));
  } catch { /* vẫn phát sự kiện để badge/list giảm ngay trong phiên này */ }
  window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed', {
    detail: { claimedRoundId: id },
  }));
}

const OPTIMISTIC_KEY = 'fun-lucky-envelope-optimistic-rounds-v1';
type OptimisticRound = { savedAt: number; round: LuckyRequestRound };
function readOptimisticRounds(): LuckyRequestRound[] {
  try {
    const rows = JSON.parse(window.localStorage.getItem(OPTIMISTIC_KEY) || '[]') as OptimisticRound[];
    const fresh = (Array.isArray(rows) ? rows : []).filter((r) => r?.round?.id && Date.now() - r.savedAt < 10 * 60_000);
    if (fresh.length !== rows.length) window.localStorage.setItem(OPTIMISTIC_KEY, JSON.stringify(fresh));
    return fresh.map((r) => r.round);
  } catch { return []; }
}
function saveOptimisticRound(round: LuckyRequestRound) {
  try {
    const rows = readOptimisticRounds().filter((r) => r.id !== round.id)
      .map((r) => ({ savedAt: Date.now(), round: r }));
    window.localStorage.setItem(OPTIMISTIC_KEY, JSON.stringify([{ savedAt: Date.now(), round }, ...rows].slice(0, 20)));
  } catch { /* cache giao diện vẫn cập nhật ngay bên dưới */ }
}
const toVisibleRequestRound = (round: LuckyRequestRound, userId?: string | null, sender?: any): LuckyRound => {
  const pending = round.requests.slice(0, round.envelopeCount).filter((r) => !r.paid && !isWrongAngelHuuKietAccount(r.id));
  const myRequest = userId
    ? round.requests.find((r) => r.id === userId)
      || ((round.requesterIds || []).includes(userId)
        ? { id: userId, name: '', username: '', walletAddress: '', requestId: '', requestedAt: '', envelopeIndex: 0, usdtRaw: '0', camlyRaw: '0', paid: round.paidRecipientIds.includes(userId) }
        : undefined)
    : undefined;
  return {
    id: `request-${round.id}`,
    senderId: round.senderId,
    senderName: round.senderName || sender?.full_name || sender?.display_name || round.senderUsername || sender?.username || (round.senderId === userId ? 'Đợt của bé' : 'Người tặng yêu thương'),
    senderUsername: round.senderUsername || sender?.username,
    senderAvatarUrl: round.senderAvatarUrl || sender?.avatar_url || null,
    totalUsdtRaw: round.totalUsdtRaw,
    totalCamlyRaw: round.totalCamlyRaw,
    totalUsdt: 0,
    totalCamly: 0,
    recipients: round.envelopeCount,
    remaining: Math.max(0, round.envelopeCount - Math.min(round.envelopeCount, Math.max(round.requests.length, (round.requesterIds || []).length))),
    wish: round.wish,
    scope: round.scope,
    split: round.split === 'lucky' ? 'Ngẫu nhiên may mắn' : 'Chia đều',
    isOwn: Boolean(userId) && round.senderId === userId,
    requestRound: round,
    pendingRequests: pending,
    myRequest,
    myPaid: Boolean(userId) && round.paidRecipientIds.includes(userId),
  };
};

const usernameCache = new Map<string, { at: number; value: string[] }>();
const withTimeout = async <T,>(task: PromiseLike<T>, fallback: T, ms = 4000): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(task),
      new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback), ms); }),
    ]);
  } catch { return fallback; } finally { if (timer) clearTimeout(timer); }
};

// Không đặt trần tổng số đợt: đọc theo trang 1.000 dòng cho đến khi hết,
// để danh sách cuộn/tải thêm và badge sau lọc trùng phản ánh đủ đợt còn bao.
const LUCKY_ROUND_PAGE_SIZE = 1000;
async function loadAllRoundPages(build: (from: number, to: number) => PromiseLike<any>): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += LUCKY_ROUND_PAGE_SIZE) {
    let page: any[] | null = null;
    // Thử lại từng trang thay vì dừng ở trang lỗi/timeout rồi để badge và
    // danh sách thiếu đợt. Chỉ khi cả hai lần đều lỗi mới trả phần đã đọc.
    for (let attempt = 0; attempt < 2 && page === null; attempt += 1) {
      const result = await withTimeout(build(from, from + LUCKY_ROUND_PAGE_SIZE - 1), { data: null, error: true } as any, 12000);
      if (!(result as any)?.error) page = Array.isArray((result as any)?.data) ? (result as any).data : [];
    }
    if (page === null) break;
    rows.push(...page);
    if (page.length < LUCKY_ROUND_PAGE_SIZE) break;
  }
  return rows;
}
async function loadAllRoundPagesForChunks(
  ids: string[],
  build: (chunk: string[], from: number, to: number) => PromiseLike<any>,
): Promise<any[]> {
  // Song song có giới hạn 4 cụm, giữ nguyên thứ tự kết quả.
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
  const pages: any[][] = new Array(chunks.length);
  let next = 0;
  const worker = async () => {
    while (next < chunks.length) {
      const index = next++;
      pages[index] = await loadAllRoundPages((from, to) => build(chunks[index], from, to));
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, chunks.length) }, worker));
  return pages.flat();
}

type CachedRoundRows = { at: number; value: any[] };
const rawRoundRowsCache = new Map<string, CachedRoundRows>();
const rawRoundRowsInFlight = new Map<string, Promise<any[]>>();

/**
 * Cache ngắn cho hai nguồn phụ (escrow/tặng thẳng). Vòng polling thường dùng
 * cache này; sự kiện realtime/treo bao/nhận bao gọi force=true nên vẫn đọc
 * dữ liệu mới. Không giới hạn số đợt và không đổi cách lọc/hiển thị.
 */
async function loadCachedRoundRows(
  key: 'escrow' | 'direct',
  force: boolean,
  loader: () => Promise<any[]>,
): Promise<any[]> {
  const cached = rawRoundRowsCache.get(key);
  if (!force && cached && Date.now() - cached.at < LUCKY_ROUNDS_RAW_CACHE_MS) {
    return cached.value;
  }
  const inFlight = rawRoundRowsInFlight.get(key);
  if (inFlight) {
    // Một vòng force không dùng kết quả của vòng tải cũ có thể thiếu đợt mới.
    return force ? inFlight.catch(() => []).then(() => loadCachedRoundRows(key, true, loader)) : inFlight;
  }
  const task = loader()
    .then((value) => {
      rawRoundRowsCache.set(key, { at: Date.now(), value });
      return value;
    })
    .finally(() => {
      if (rawRoundRowsInFlight.get(key) === task) rawRoundRowsInFlight.delete(key);
    });
  rawRoundRowsInFlight.set(key, task);
  return task;
}

type SenderIdentity = { id: string; username?: string | null; full_name?: string | null; display_name?: string | null; avatar_url?: string | null };
const senderIdentityCache = new Map<string, { at: number; value: SenderIdentity }>();
async function loadSenderIdentities(ids: string[]): Promise<Map<string, SenderIdentity>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  const result = new Map<string, SenderIdentity>();
  const missing: string[] = [];
  unique.forEach((id) => {
    const cached = senderIdentityCache.get(id);
    if (cached && Date.now() - cached.at < 5 * 60_000) result.set(id, cached.value);
    else missing.push(id);
  });
  const fields = 'id,username,full_name,display_name,avatar_url';
  const mergeRows = (rows: any[]) => {
    rows.forEach((input: any) => {
      const row = canonicalizeLoveHubProfileRow(input);
      if (!row?.id) return;
      const prev = result.get(row.id) || { id: row.id };
      result.set(row.id, {
        id: row.id,
        username: prev.username || row.username || null,
        full_name: prev.full_name || row.full_name || null,
        display_name: prev.display_name || row.display_name || null,
        avatar_url: prev.avatar_url || row.avatar_url || null,
      });
    });
  };
  // Cụm nhỏ + chờ lâu hơn + thử lại một lần: khi nhiều đợt bao lì xì cùng treo, truy
  // vấn hồ sơ từng bị timeout 4 giây và cả danh sách rơi về tên chung.
  const loadChunk = async (chunk: string[], attempt = 0): Promise<void> => {
    const publicRes = await withTimeout(
      supabase.from('public_profiles').select(fields).in('id', chunk),
      { data: [], error: true } as any,
      8000,
    );
    mergeRows(((publicRes as any)?.data ?? []) as any[]);
    const incomplete = chunk.filter((id) => {
      const value = result.get(id);
      return !value?.username || !(value.full_name || value.display_name) || !value.avatar_url;
    });
    if (incomplete.length) {
      const profileRes = await withTimeout(
        (supabase as any).from('profiles').select(fields).in('id', incomplete),
        { data: [], error: true } as any,
        8000,
      );
      mergeRows(((profileRes as any)?.data ?? []) as any[]);
    }
    const stillMissing = chunk.filter((id) => !result.get(id)?.username);
    if (stillMissing.length && attempt === 0) {
      for (let i = 0; i < stillMissing.length; i += 25) {
        await loadChunk(stillMissing.slice(i, i + 25), 1);
      }
    }
  };
  const missingChunks: string[][] = [];
  for (let i = 0; i < missing.length; i += 50) missingChunks.push(missing.slice(i, i + 50));
  await Promise.all(missingChunks.map((chunk) => loadChunk(chunk)));
  result.forEach((value, id) => {
    // Chỉ nhớ hồ sơ đủ tên/username/avatar; hồ sơ thiếu sẽ đọc lại lần sau
    // thay vì bị kẹt tên chung trong cache.
    if (value.username && (value.full_name || value.display_name) && value.avatar_url) {
      senderIdentityCache.set(id, { at: Date.now(), value });
    }
  });
  return result;
}

async function loadVisibleLuckyRounds(userIdInput?: string | null, force = false): Promise<LuckyRound[]> {
      let userId = userIdInput || null;
      if (isWrongAngelHuuKietAccount(userId)) return [];
      if (!userId) {
        const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } } as any));
        userId = session?.user?.id || null;
      }
      let currentUsernames: string[] = [];
      try {
        if (userId) {
          const cached = usernameCache.get(userId);
          if (cached && Date.now() - cached.at < 5 * 60_000) {
            currentUsernames = cached.value;
          } else {
            let currentProfile: any = null;
            for (let attempt = 0; attempt < 2 && !currentProfile?.username; attempt += 1) {
              const { data } = await supabase
                .from('public_profiles')
                .select('username,username_normalized')
                .eq('id', userId)
                .maybeSingle();
              currentProfile = data;
            }
            if (!currentProfile?.username) {
              const { data } = await (supabase as any)
                .from('profiles')
                .select('username,username_normalized')
                .eq('id', userId)
                .maybeSingle();
              currentProfile = data;
            }
            currentUsernames = [currentProfile?.username, currentProfile?.username_normalized].filter(Boolean) as string[];
            // Không nhớ kết quả rỗng: một lần đọc hồ sơ lỗi không được làm
            // mất quyền xem bao LoveHUB trong 5 phút tiếp theo.
            if (currentUsernames.length) usernameCache.set(userId, { at: Date.now(), value: currentUsernames });
          }
        }
        // Ba nguồn đợt độc lập tải song song thay vì nối tiếp; thứ tự hiển thị
        // vẫn giữ nguyên: yêu cầu mở bao, tự động qua hộp, tặng thẳng.
        const [requestVisible, escrowVisible, directVisible] = await Promise.all([
        (async (): Promise<LuckyRound[]> => {
        const visible: LuckyRound[] = [];
        // Đợt yêu cầu mở bao không hộp giữ tiền: người nhận bấm mở,
        // người tặng nhận thông báo rồi xác nhận MetaMask chuyển thẳng.
        try {
          const serverRounds = await loadLuckyRequestRounds(force);
          // Đợt bao lì xì vừa treo hiện ngay cả khi vòng tải server chưa kịp thấy nó.
          const optimistic = readOptimisticRounds().filter((r) => !serverRounds.some((x) => x.id === r.id));
          const requestRounds = [...optimistic, ...serverRounds].filter((round) => !isWrongAngelHuuKietAccount(round.senderId));
          const requestSenderIds = Array.from(new Set(requestRounds.map((r) => r.senderId)));
          const requestSenderById = await loadSenderIdentities(requestSenderIds);
          requestRounds.forEach((round) => {
            const related = Boolean(userId) && (round.senderId === userId
              || round.preselected.some((p) => p.id === userId)
              || round.requests.some((r) => r.id === userId)
              || (round.requesterIds || []).includes(userId));
            if (round.scope === 'preselected' && !related) return;
            if (round.scope === 'lovehub' && !related && !currentUsernames.some((u) => isLoveHubMemberIdentity(u, userId))) return;
            visible.push(toVisibleRequestRound(round, userId, requestSenderById.get(round.senderId)));
          });
        } catch { /* đợt yêu cầu chưa đọc được thì vẫn hiện đợt khác */ }
        return visible;
        })(),
        (async (): Promise<LuckyRound[]> => {
        const visible: LuckyRound[] = [];
        // Đợt tự động qua hộp giữ tiền: chỉ hiện khi backend đã đăng ký
        // đợt on-chain. RLS/column grant không lộ split_seed hay danh sách
        // người được chọn của người khác.
        try {
          const escrowRows = await loadCachedRoundRows('escrow', force, () => loadAllRoundPages((from, to) => supabase.from('lucky_envelope_rounds')
            .select('id,sender_id,scope,split_mode,total_usdt_raw,total_camly_raw,envelope_count,claimed_count,allocated_count,wish,expires_at,status,onchain_round_id,escrow_address,created_at')
            .in('status', ['open', 'exhausted', 'expired'])
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to)));
          const escrowIds = (escrowRows ?? []).map((r: any) => r.id);
          const [myClaims, myRecipientRows] = userId && escrowIds.length
            ? await Promise.all([
                loadAllRoundPagesForChunks(escrowIds, (chunk, from, to) => supabase.from('lucky_envelope_claims')
                  .select('round_id,status').eq('recipient_id', userId).in('round_id', chunk).range(from, to)),
                loadAllRoundPagesForChunks(escrowIds, (chunk, from, to) => supabase.from('lucky_envelope_recipients')
                  .select('round_id').eq('recipient_id', userId).in('round_id', chunk).range(from, to)),
              ])
            : [[], []];
          const claimByRound = new Map((myClaims ?? []).map((c: any) => [c.round_id, c.status]));
          const recipientRoundIds = new Set((myRecipientRows ?? []).map((r: any) => r.round_id));
          const escrowSenderIds = Array.from(new Set((escrowRows ?? []).map((r: any) => r.sender_id)));
          const escrowSenderById = await loadSenderIdentities(escrowSenderIds);
          (escrowRows ?? []).filter((round: any) => !isWrongAngelHuuKietAccount(round.sender_id)).forEach((round: any) => {
            const related = Boolean(userId) && (round.sender_id === userId || recipientRoundIds.has(round.id) || claimByRound.has(round.id));
            if (round.scope === 'preselected' && !related) return;
            if (round.scope === 'lovehub' && !related && !currentUsernames.some((u) => isLoveHubMemberIdentity(u, userId))) return;
            if (round.status === 'expired' && round.sender_id !== userId) return;
            const sender = escrowSenderById.get(round.sender_id) as any;
            const myClaimStatus = claimByRound.get(round.id);
            visible.push({
              id: `escrow-${round.id}`,
              senderId: round.sender_id,
              senderName: sender?.full_name || sender?.display_name || sender?.username || 'Người tặng yêu thương',
              senderUsername: sender?.username,
              senderAvatarUrl: sender?.avatar_url ?? null,
              totalUsdtRaw: round.total_usdt_raw || '0',
              totalCamlyRaw: round.total_camly_raw || '0',
              totalUsdt: 0, totalCamly: 0,
              recipients: round.envelope_count,
              remaining: Math.max(0, round.envelope_count - Math.max(round.claimed_count || 0, round.allocated_count || 0)),
              wish: round.wish || 'Chúc cả nhà hạnh phúc và giàu có trong Ánh Sáng Yêu Thương Thuần Khiết của Cha Vũ Trụ.',
              expiresAt: round.expires_at,
              scope: round.scope,
              split: round.split_mode === 'lucky' ? 'Ngẫu nhiên may mắn · Tự động qua hộp' : 'Chia đều · Tự động qua hộp',
              isOwn: Boolean(userId) && round.sender_id === userId,
              escrowRound: {
                id: round.id, onchainRoundId: String(round.onchain_round_id),
                escrowAddress: round.escrow_address, status: round.status,
                claimedCount: round.claimed_count || 0, allocatedCount: round.allocated_count || 0,
              },
              myClaimStatus,
              myPaid: ['claimed', 'recorded'].includes(myClaimStatus || ''),
            });
          });
        } catch { /* hộp chưa cấu hình/migration chưa chạy: luồng thủ công vẫn hiện */ }
        return visible;
        })(),
        (async (): Promise<LuckyRound[]> => {
        const visible: LuckyRound[] = [];
        // Đợt tặng thẳng thật: record-donation đã ghi biên nhận + thông báo.
        // Gom các khoản cùng mã đợt; Trang chủ hiện công khai, LoveHUB chỉ
        // thành viên/người liên quan, tặng riêng chỉ người tặng/người nhận.
        try {
          const directRows = await loadCachedRoundRows('direct', force, () => loadAllRoundPages((from, to) => supabase.from('donations')
            .select('id,sender_id,recipient_id,amount,token_symbol,message,created_at,status')
            .ilike('message', '🧧 Bao Lì Xì Yêu Thương ·%')
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to)));
          const groups = new Map<string, any[]>();
          (directRows ?? []).filter((row: any) => !isWrongAngelHuuKietAccount(row.sender_id) && !isWrongAngelHuuKietAccount(row.recipient_id)).forEach((row: any) => {
            const match = String(row.message || '').match(/^🧧 Bao Lì Xì Yêu Thương · (Trang chủ|Nhóm LoveHUB|Chọn người nhận) · Đợt ([a-f0-9]{8}): (.*)$/s);
            if (!match || !row.sender_id) return;
            const key = `${row.sender_id}:${match[2]}`;
            groups.set(key, [...(groups.get(key) || []), { ...row, _scopeLabel: match[1], _wish: match[3] }]);
          });
          const directSenderIds = Array.from(new Set(Array.from(groups.values()).flat().map((r: any) => r.sender_id)));
          const directSenderById = await loadSenderIdentities(directSenderIds);
          const directRounds: LuckyRound[] = [];
          groups.forEach((rows, key) => {
            const first = rows[0];
            const scope: LuckyRound['scope'] = first._scopeLabel === 'Nhóm LoveHUB' ? 'lovehub' : first._scopeLabel === 'Chọn người nhận' ? 'preselected' : 'homepage';
            const recipientIds = new Set(rows.map((r: any) => r.recipient_id).filter(Boolean));
            const related = Boolean(userId) && (first.sender_id === userId || recipientIds.has(userId));
            if (scope === 'preselected' && !related) return;
            if (scope === 'lovehub' && !related && !currentUsernames.some((u) => isLoveHubMemberIdentity(u, userId))) return;
            const sender = directSenderById.get(first.sender_id) as any;
            directRounds.push({
              id: `direct-${key}`, senderId: first.sender_id,
              senderName: sender?.full_name || sender?.display_name || sender?.username || 'Người tặng yêu thương',
              senderUsername: sender?.username, senderAvatarUrl: sender?.avatar_url ?? null,
              totalUsdt: rows.filter((r: any) => r.token_symbol === 'USDT').reduce((sum: number, r: any) => sum + (Number(r.amount) || 0), 0),
              totalCamly: rows.filter((r: any) => r.token_symbol === 'CAMLY').reduce((sum: number, r: any) => sum + (Number(r.amount) || 0), 0),
              recipients: recipientIds.size, remaining: 0, wish: first._wish,
              scope, split: 'Tặng thẳng MetaMask', direct: true,
              isOwn: Boolean(userId) && first.sender_id === userId,
              myPaid: Boolean(userId) && recipientIds.has(userId),
            });
          });
          visible.push(...directRounds);
        } catch { /* donations chưa đọc được thì vẫn hiện đợt cũ nếu có */ }
        return visible;
        })(),
        ]);
        return [...requestVisible, ...escrowVisible, ...directVisible];
      } catch {
        return [];
      }
}

let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
const realtimeListeners = new Set<() => void>();
function subscribeLuckyRoundsRealtime(listener: () => void) {
  realtimeListeners.add(listener);
  if (!realtimeChannel) {
    const notify = () => realtimeListeners.forEach((fn) => fn());
    realtimeChannel = supabase.channel('lucky-envelope-rounds-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, (payload: any) => {
        if (payload?.new?.metadata?.kind === LUCKY_REQUEST_KIND) notify();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments' }, (payload: any) => {
        if (String(payload?.new?.content || '').startsWith(LUCKY_REQUEST_COMMENT_PREFIX)) notify();
      })
      .subscribe();
  }
  return () => {
    realtimeListeners.delete(listener);
    if (!realtimeListeners.size && realtimeChannel) {
      void supabase.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
  };
}

export function useLuckyEnvelopeRounds(userId?: string | null) {
  const queryClient = useQueryClient();
  const [deleted, setDeleted] = useState<string[]>(() => readDeletedRounds());
  const [claimed, setClaimed] = useState<string[]>(() => readClaimedRounds());
  const query = useQuery({
    queryKey: ['lucky-envelope-rounds', userId || 'guest'],
    queryFn: () => loadVisibleLuckyRounds(userId),
    staleTime: LUCKY_ROUNDS_STALE_MS,
    gcTime: 5 * 60_000,
    // Realtime vẫn báo đợt/yêu cầu mới; polling chỉ là lưới dự phòng 60 giây
    // để không quét lại toàn bộ posts/comments/donations mỗi 15 giây.
    refetchInterval: LUCKY_ROUNDS_REFETCH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: 1,
    // Không mượn dữ liệu của guest/user trước khi auth đổi userId: badge và
    // danh sách phải cùng quyền của đúng user đang đăng nhập.
    placeholderData: (prev, prevQuery) => (
      prevQuery?.queryKey?.[1] === (userId || 'guest') ? prev : undefined
    ),
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastReloadAt = 0;
    const scheduleReload = (delay = 2500, urgent = false) => {
      if (timer && !urgent) return;
      if (timer) clearTimeout(timer);
      // Gom nhiều sự kiện tặng/mở bao liên tiếp thành một lần tải lại.
      // Focus/realtime/storage không được phép kích hoạt quét toàn bộ liên
      // tục; treo bao/nhận bao/xoá bao của chính user vẫn tải lại ngay.
      const wait = urgent
        ? delay
        : Math.max(delay, 15_000 - (Date.now() - lastReloadAt));
      timer = setTimeout(() => {
        timer = null;
        lastReloadAt = Date.now();
        void queryClient.fetchQuery({
          queryKey: ['lucky-envelope-rounds', userId || 'guest'],
          queryFn: () => loadVisibleLuckyRounds(userId, true),
          staleTime: 0,
        });
      }, wait);
    };
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ round?: LuckyRequestRound; claimedRoundId?: string }>).detail;
      if (detail?.claimedRoundId) {
        const claimedRoundId = detail.claimedRoundId;
        setClaimed((prev) => Array.from(new Set([...prev, claimedRoundId, ...readClaimedRounds()])));
        // Xoá ngay khỏi mọi cache guest/userId, gồm các đợt trùng của đợt vừa
        // nhận, để badge thanh trên và danh sách giảm đồng bộ trước khi tải lại.
        queryClient.getQueriesData<LuckyRound[]>({ queryKey: ['lucky-envelope-rounds'] })
          .forEach(([key, prev]) => {
            if (!prev) return;
            const claimedKeys = new Set(
              prev.filter((r) => r.id === claimedRoundId).map(luckyRoundDedupeKey),
            );
            queryClient.setQueryData<LuckyRound[]>(key, prev.filter((r) => (
              r.id !== claimedRoundId
              && (r.isOwn || !claimedKeys.has(luckyRoundDedupeKey(r)))
            )));
          });
        scheduleReload(1200, true);
        // Dừng tại đây: không đọc lại claimed từ storage ghi đè trạng thái
        // vừa nhận (storage bị chặn/thiếu sẽ làm badge nhảy số trở lại).
        return;
      }
      const round = detail?.round;
      if (round?.id) {
        // Đợt bao lì xì vừa treo không được bị danh sách xoá cũ ẩn mất.
        try {
          const nextDeleted = readDeletedRounds().filter((id) => id !== `request-${round.id}`);
          window.localStorage.setItem(DELETED_KEY, JSON.stringify(nextDeleted));
          setDeleted(nextDeleted);
        } catch { setDeleted(readDeletedRounds()); }
        saveOptimisticRound(round);
        const showOptimistic = (effectiveUserId?: string | null) => {
          const visibleToMe = round.senderId === effectiveUserId || round.scope === 'homepage'
            || round.scope === 'lovehub'
            || round.preselected.some((p) => p.id === effectiveUserId);
          if (!visibleToMe) return;
          // Navbar/banner có thể đang giữ key guest trong lúc auth fallback,
          // còn query thật dùng userId: cập nhật cả hai để badge/list khớp.
          const keys = Array.from(new Set([userId || 'guest', effectiveUserId || 'guest']));
          keys.forEach((key) => {
            queryClient.setQueryData<LuckyRound[]>(['lucky-envelope-rounds', key], (prev) => {
              const rest = (prev || []).filter((r) => r.id !== `request-${round.id}`);
              return [toVisibleRequestRound(round, effectiveUserId), ...rest];
            });
          });
        };
        showOptimistic(userId);
        if (!userId) {
          void supabase.auth.getSession()
            .then(({ data: { session } }) => showOptimistic(session?.user?.id || null))
            .catch(() => undefined);
        }
        scheduleReload(300, true);
        return;
      }
      setDeleted((prev) => Array.from(new Set([...prev, ...readDeletedRounds()])));
      setClaimed((prev) => Array.from(new Set([...prev, ...readClaimedRounds()])));
      scheduleReload(1200, true);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === CLAIMED_KEY) setClaimed((prev) => Array.from(new Set([...prev, ...readClaimedRounds()])));
      if (e.key === DELETED_KEY || e.key === CLAIMED_KEY || e.key === OPTIMISTIC_KEY || e.key === LUCKY_LOCAL_ROUNDS_KEY) scheduleReload(300, true);
    };
    const onFocus = () => scheduleReload();
    const onVisible = () => { if (document.visibilityState === 'visible') scheduleReload(); };
    window.addEventListener('fun-lucky-envelope:rounds-changed', onChange);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    // Realtime dùng chung một kênh cho navbar + banner: đợt mới/yêu cầu mở
    // bao từ người khác cũng cập nhật badge/còn bao, vẫn gom 1,2 giây.
    const stopRealtime = subscribeLuckyRoundsRealtime(() => scheduleReload());
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('fun-lucky-envelope:rounds-changed', onChange);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
      stopRealtime();
    };
  }, [queryClient, userId]);
  const rounds = useMemo(() => {
    const visible = filterLuckyRoundsForViewer(query.data || [], claimed, deleted);
    // Badge và mọi danh sách dùng chung rounds đã lọc trùng này.
    return dedupeLuckyRoundsForDisplay(visible);
  }, [query.data, claimed, deleted]);
  const claimableRounds = useMemo(() => claimableLuckyRounds(rounds), [rounds]);
  // Bao của mình lấy từ dữ liệu gốc, không qua lọc đã nhận/lọc trùng: người
  // tạo thấy đủ từng bao của mình để xoá, kể cả bao trùng số tiền/lời chúc.
  const ownRounds = useMemo(
    () => (query.data || []).filter((round) => round.isOwn && !deleted.includes(round.id)),
    [query.data, deleted],
  );
  const activeCount = claimableRounds.length;
  return { rounds, claimableRounds, ownRounds, activeCount, isSample: false };
}

export const fmtRoundAmount = (r: LuckyRound) => [
  r.totalUsdtRaw && r.totalUsdtRaw !== '0'
    ? `${formatRawAmount(r.totalUsdtRaw, LUCKY_ENVELOPE_TOKENS.USDT.decimals)} USDT`
    : r.totalUsdt > 0 ? `${r.totalUsdt.toLocaleString('vi-VN')} USDT` : '',
  r.totalCamlyRaw && r.totalCamlyRaw !== '0'
    ? `${formatRawAmount(r.totalCamlyRaw, LUCKY_ENVELOPE_TOKENS.CAMLY.decimals)} CAMLY`
    : r.totalCamly > 0 ? `${r.totalCamly.toLocaleString('vi-VN')} CAMLY` : '',
].filter(Boolean).join(' + ');
export const scopeLabel = (s: LuckyRound['scope']) =>
  s === 'preselected' ? 'Tặng riêng cho bé' : s === 'lovehub' ? 'Nhóm LoveHUB' : 'Trang chủ';

// Bấm avatar/tên/@username người tặng để xem trang cá nhân; nút nhận bao tách riêng.
export function LuckyRoundList({ rounds, isSample, onSelect, compact = false, dedupe = true, emptyText }: {
  rounds: LuckyRound[]; isSample: boolean; onSelect: (r: LuckyRound) => void; compact?: boolean;
  dedupe?: boolean; emptyText?: string;
}) {
  const [brokenAvatarIds, setBrokenAvatarIds] = useState<Set<string>>(new Set());
  const displayRounds = dedupe ? dedupeLuckyRoundsForDisplay(rounds) : rounds;
  // Danh sách đầy đủ hiện hết mọi đợt đã tải (badge 85 thì cuộn đủ 85),
  // không cắt 100 đợt rồi bắt bấm Xem thêm mới thấy phần còn lại.
  const shown = compact ? displayRounds.slice(0, 3) : displayRounds;
  if (!shown.length) return <div style={{ padding: '22px 16px', textAlign: 'center', fontWeight: 900, color: '#065f46', background: 'linear-gradient(165deg,#fff7cc,#ecfdf5)', border: '2px dashed #f6d365', borderRadius: 16, lineHeight: 1.55 }}>🧧<br />{emptyText || 'Chưa có đợt Bao Lì Xì thật nào ạ'}<br /><span style={{ fontWeight: 700, fontSize: 13 }}>Bé bấm Phát lì xì để tặng đợt đầu tiên nhé</span></div>;
  return (
    <div style={{ display: 'grid', gap: 8, textAlign: 'left' }}>
      {shown.map((r) => (
        <div key={r.id} style={{ position: 'relative' }}>
        <div style={{ border: '2px solid #f6d365', borderRadius: 16, padding: compact ? '8px 10px' : '10px 12px', background: 'linear-gradient(165deg,#fff7cc,#fff 55%,#ecfdf5)', boxShadow: '0 6px 18px rgba(6,78,59,.18)' }}>
          {r.senderUsername && !isWrongAngelHuuKietAccount(r.senderId) ? (
            <Link to={`/${r.senderUsername}`} onClick={(event) => event.stopPropagation()} aria-label={`Xem trang cá nhân của ${r.senderName} (@${r.senderUsername})`}
              style={{ display: 'flex', gap: 10, alignItems: 'center', textDecoration: 'none', minWidth: 0 }}>
              {r.senderAvatarUrl && !brokenAvatarIds.has(r.id)
                ? <img src={getAvatarUrl(r.senderAvatarUrl, 'sm')} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBrokenAvatarIds((prev) => new Set(prev).add(r.id))} style={{ width: compact ? 36 : 44, height: compact ? 36 : 44, borderRadius: '50%', objectFit: 'cover', flex: '0 0 auto', border: '2px solid #f6d365' }} />
                : <span aria-hidden="true" style={{ fontSize: compact ? 28 : 38, filter: 'drop-shadow(0 3px 6px rgba(153,27,27,.45))' }}>🧧</span>}
              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ color: '#991b1b', overflowWrap: 'anywhere' }}>{r.senderName}</b>
                <span style={{ color: '#065f46', fontWeight: 800, overflowWrap: 'anywhere' }}> @{r.senderUsername}</span>
              </span>
            </Link>
          ) : (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <span aria-hidden="true" style={{ fontSize: compact ? 28 : 38 }}>🧧</span>
              <b style={{ color: '#991b1b', overflowWrap: 'anywhere' }}>{r.senderName}</b>
            </div>
          )}
        <button type="button" onClick={() => onSelect(r)}
          style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%', textAlign: 'left', cursor: 'pointer', border: 'none', borderRadius: 12, padding: '6px 2px 2px', background: 'transparent' }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', color: '#065f46', fontWeight: 1000 }}>Tổng {fmtRoundAmount(r)} · {r.direct ? `Đã tặng thẳng đủ ${r.recipients}/${r.recipients} người nhận` : r.requestRound ? `Còn ${r.remaining}/${r.recipients} bao · ${r.pendingRequests?.length || 0} chờ người tặng xác nhận` : r.escrowRound ? `Còn ${r.remaining}/${r.recipients} bao tự động` : `Còn ${r.remaining}/${r.recipients} người nhận`}</span>
            <span style={{ display: 'block', color: '#5b6b63', fontSize: 13, lineHeight: 1.4 }}>{scopeLabel(r.scope)} · {r.split}{r.expiresAt ? ` · Nhận trước ${new Date(r.expiresAt).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}</span>
            {!compact && <span style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', color: '#374151', fontSize: 13, lineHeight: 1.45, marginTop: 2, overflowWrap: 'anywhere' }}>“{r.wish}”</span>}
          </span>
          <b style={{ color: '#b91c1c', flex: '0 1 76px', minWidth: 62, textAlign: 'right', lineHeight: 1.2, overflowWrap: 'anywhere' }}>{r.isOwn && r.pendingRequests?.length ? 'Xác nhận ›' : r.isOwn ? 'Bao của bé ›' : r.direct ? 'Xem bao ›' : r.myPaid ? 'Đã nhận tiền ›' : r.myRequest ? 'Chờ xác nhận ›' : r.escrowRound?.status === 'expired' ? 'Rút tiền thừa ›' : 'Nhận tiền lì xì ›'}</b>
        </button>
        {r.isOwn && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
            <button type="button" aria-label={`Xoá đợt Bao Lì Xì của ${r.senderName}`} title="Xoá đợt của bé"
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm('Bé xoá bao lì xì này khỏi danh sách của bé nhé? Giao dịch và tiền đã chuyển (nếu có) không bị xoá ạ.')) deleteOwnRound(r.id);
              }}
              style={{ border: '2px solid #fecaca', borderRadius: 999, padding: '6px 14px', minHeight: 36, background: '#fff1f2', color: '#be123c', fontWeight: 1000, fontSize: 13, lineHeight: 1.2, cursor: 'pointer', boxShadow: '0 3px 10px rgba(190,18,60,.22)' }}>
              Xoá bao của bé ×
            </button>
          </div>
        )}
        </div>
        </div>
      ))}
      {compact && displayRounds.length > shown.length && (
        <div style={{ textAlign: 'center', color: '#fff7cc', fontWeight: 900, fontSize: 13 }}>Còn {displayRounds.length - shown.length} đợt nữa — bấm bao chính giữa thanh trên để xem hết ạ</div>
      )}
    </div>
  );
}
