import { supabase } from '@/integrations/supabase/client';
import { canonicalizeLoveHubProfileRow, isCanonicalAngelHuuKietAccount, isLoveHubMemberIdentity, isWrongAngelHuuKietAccount } from '@/lib/loveHubMembers';
import { splitExact } from '@/lib/luckyEnvelopeReal';
import { GIFT_REGISTRATION_REQUIRED_MESSAGE, isGiftEligibleProfile, selectPublicProfilesWithGiftEligibility } from '@/lib/giftEligibility';
import { profileDisplayName } from '@/lib/profileSearch';

/**
 * Luồng không hộp giữ tiền (chốt 31/12/2026):
 * người tặng treo đợt bao lì xì -> người nhận bấm mở bao -> thông báo cho người tặng
 * -> người tặng bấm xác nhận -> MetaMask chuyển thẳng -> biên nhận.
 *
 * Dữ liệu đợt/yêu cầu dùng bảng production sẵn có:
 * - posts.metadata: đợt bao lì xì đang treo (đọc công khai để hiện số bao còn lại).
 * - comments: dấu yêu cầu mở bao theo thứ tự thời gian, chống trùng theo user.
 * - notifications: thông báo thật cho người tặng/người nhận (best effort theo RLS).
 * - donations: khoản đã chuyển + biên nhận, chống xác nhận trùng.
 */
export const LUCKY_REQUEST_KIND = 'lucky_envelope_open_request_round_v1';
export const LUCKY_REQUEST_COMMENT_PREFIX = '🧧 Bé bấm mở Bao Lì Xì Yêu Thương và chờ người tặng xác nhận ạ.';
export const LUCKY_REQUEST_PAYMENT_PREFIX = '🧧 Bao Lì Xì Yêu Thương · Yêu cầu mở bao · Đợt ';
export const LUCKY_REQUEST_CANCEL_PREFIX = '🧧 Người tặng đã xoá yêu cầu mở Bao Lì Xì chờ duyệt ạ.';

export type LuckyRequestScope = 'homepage' | 'lovehub' | 'preselected';
export type LuckyRequestPerson = {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string | null;
  walletAddress: string;
};
export type LuckyExcludedPerson = {
  id?: string;
  username: string;
};
export type LuckyOpenRequest = LuckyRequestPerson & {
  requestId: string;
  requestedAt: string;
  envelopeIndex: number;
  usdtRaw: string;
  camlyRaw: string;
  paid: boolean;
};
export type LuckyRequestRound = {
  id: string;
  senderId: string;
  senderName?: string;
  senderUsername?: string;
  senderAvatarUrl?: string | null;
  scope: LuckyRequestScope;
  split: 'equal' | 'lucky';
  totalUsdtRaw: string;
  totalCamlyRaw: string;
  envelopeCount: number;
  seed: number;
  wish: string;
  preselected: LuckyRequestPerson[];
  // Chỉ loại khỏi đúng đợt này; không xoá tài khoản/LoveHUB vĩnh viễn.
  excluded?: LuckyExcludedPerson[];
  createdAt: string;
  requests: LuckyOpenRequest[];
  // Mọi user đã bấm nhận (kể cả khi hồ sơ đọc thiếu ví/tên): để badge/danh
  // sách của chính user đó ẩn đợt đã nhận trên mọi thiết bị, không phụ
  // thuộc việc dựng được thẻ người nhận cho danh sách chờ duyệt.
  requesterIds?: string[];
  paidRecipientIds: string[];
};

const walletOk = (value?: string | null) => /^0x[a-fA-F0-9]{40}$/.test(value || '');
export const normalizeLuckyUsername = (value?: string | null) => (value || '').trim().replace(/^@/, '').toLowerCase();
export function parseLuckyExcludedPeople(value: unknown): LuckyExcludedPerson[] {
  if (!Array.isArray(value)) return [];
  const byUsername = new Map<string, LuckyExcludedPerson>();
  value.forEach((item: any) => {
    const username = normalizeLuckyUsername(typeof item === 'string' ? item : item?.username);
    if (!username) return;
    const id = typeof item?.id === 'string' && item.id ? item.id : undefined;
    const previous = byUsername.get(username);
    byUsername.set(username, { username, id: previous?.id || id });
  });
  return Array.from(byUsername.values());
}
export function isExcludedFromLuckyRound(
  round: Pick<LuckyRequestRound, 'excluded'>,
  userId?: string | null,
  usernames: Array<string | null | undefined> = [],
): boolean {
  const normalized = new Set(usernames.map(normalizeLuckyUsername).filter(Boolean));
  return (round.excluded || []).some((person) => (
    Boolean(userId && person.id && person.id === userId)
    || normalized.has(normalizeLuckyUsername(person.username))
  ));
}
export function parseLuckyRequestCancellation(content?: string | null): { requestId: string; recipientId: string } | null {
  const match = String(content || '').match(/\[LE_CANCEL:([^:\]]+):([^:\]]+)\]/);
  return match ? { requestId: match[1], recipientId: match[2] } : null;
}
export const LUCKY_LOCAL_ROUNDS_KEY = 'fun-lucky-envelope-local-rounds-v1';
type LocalRoundPost = { id: string; user_id: string; metadata: any; created_at: string };
function readLocalRoundPosts(): LocalRoundPost[] {
  try {
    const rows = JSON.parse(window.localStorage.getItem(LUCKY_LOCAL_ROUNDS_KEY) || '[]');
    if (!Array.isArray(rows)) return [];
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return rows.filter((r: any) => r?.id && r?.user_id && r?.metadata?.kind === LUCKY_REQUEST_KIND
      && new Date(r.created_at || 0).getTime() >= cutoff).slice(0, 500);
  } catch { return []; }
}
function rememberLocalRoundPost(post: LocalRoundPost) {
  try {
    const next = [post, ...readLocalRoundPosts().filter((r) => r.id !== post.id)].slice(0, 500);
    window.localStorage.setItem(LUCKY_LOCAL_ROUNDS_KEY, JSON.stringify(next));
  } catch { /* query DB vẫn là nguồn chính */ }
}
const asPerson = (input: any): LuckyRequestPerson | null => {
  if (isWrongAngelHuuKietAccount(input?.id)) return null;
  const row = isCanonicalAngelHuuKietAccount(input?.id) ? canonicalizeLoveHubProfileRow(input) : input;
  if (!row?.id || !row?.username || !walletOk(row.public_wallet_address || row.walletAddress)) return null;
  if (!isGiftEligibleProfile(row)) return null;
  return {
    id: row.id,
    name: profileDisplayName(row),
    username: row.username,
    avatarUrl: row.avatar_url || row.avatarUrl || null,
    walletAddress: row.public_wallet_address || row.walletAddress,
  };
};

const splitCache = new Map<string, { usdt: bigint[]; camly: bigint[] }>();
export function luckyRequestAmounts(round: Pick<LuckyRequestRound, 'totalUsdtRaw' | 'totalCamlyRaw' | 'envelopeCount' | 'split' | 'seed'>, index: number) {
  const key = [round.totalUsdtRaw, round.totalCamlyRaw, round.envelopeCount, round.split, round.seed].join(':');
  let cached = splitCache.get(key);
  if (!cached) {
    const lucky = round.split === 'lucky';
    cached = {
      usdt: splitExact(/^\d+$/.test(round.totalUsdtRaw || '') ? BigInt(round.totalUsdtRaw as string) : 0n, round.envelopeCount, lucky, round.seed),
      camly: splitExact(/^\d+$/.test(round.totalCamlyRaw || '') ? BigInt(round.totalCamlyRaw as string) : 0n, round.envelopeCount, lucky, round.seed + 1),
    };
    if (splitCache.size >= 100) splitCache.delete(splitCache.keys().next().value as string);
    splitCache.set(key, cached);
  }
  return { usdtRaw: cached.usdt[index] ?? 0n, camlyRaw: cached.camly[index] ?? 0n };
}

export async function createLuckyRequestRound(input: {
  senderId: string;
  scope: LuckyRequestScope;
  split: 'equal' | 'lucky';
  totalUsdtRaw: bigint;
  totalCamlyRaw: bigint;
  envelopeCount: number;
  seed: number;
  wish: string;
  preselected: LuckyRequestPerson[];
  excluded?: LuckyExcludedPerson[];
  scopeLabel: string;
  totalLabel: string;
}) {
  if (isWrongAngelHuuKietAccount(input.senderId)) throw new Error('Tài khoản này đã bị chặn tặng/nhận Bao Lì Xì ạ.');
  input = {
    ...input,
    preselected: input.preselected.filter((person) => !isWrongAngelHuuKietAccount(person.id)),
    excluded: parseLuckyExcludedPeople(input.excluded || []),
  };
  const metadata = {
    kind: LUCKY_REQUEST_KIND,
    version: 1,
    scope: input.scope,
    split: input.split,
    total_usdt_raw: input.totalUsdtRaw.toString(),
    total_camly_raw: input.totalCamlyRaw.toString(),
    envelope_count: input.envelopeCount,
    seed: input.seed >>> 0,
    wish: input.wish,
    preselected: input.preselected,
    excluded: input.excluded,
  };
  const { data, error } = await (supabase as any).from('posts').insert({
    user_id: input.senderId,
    content: `🧧 Bao Lì Xì Yêu Thương đang treo ở ${input.scopeLabel}: tổng ${input.totalLabel}, ${input.envelopeCount} bao. Bé bấm mở bao, người tặng sẽ nhận thông báo và xác nhận chuyển thẳng qua MetaMask. ${input.wish}`,
    post_type: 'lucky_envelope',
    visibility: 'public',
    metadata,
  }).select('id,created_at').single();
  if (error || !data?.id) throw error || new Error('Chưa treo được đợt Bao Lì Xì.');
  // Hiện badge/danh sách ngay trên cùng trình duyệt kể cả khi query posts
  // bị RLS/cache chậm; DB vẫn là nguồn chính và bản local được dedupe theo id.
  rememberLocalRoundPost({
    id: data.id,
    user_id: input.senderId,
    metadata,
    created_at: data.created_at || new Date().toISOString(),
  });
  // Thông báo cho người được chọn/LoveHUB là best effort: đợt vẫn treo và
  // hiện trong danh sách Bao Lì Xì kể cả khi RLS notifications chặn insert.
  const notifyIds = Array.from(new Set(input.preselected.map((p) => p.id).filter((id) => id !== input.senderId)));
  if (notifyIds.length) {
    await (supabase as any).from('notifications').insert(notifyIds.map((userId) => ({
      user_id: userId,
      actor_id: input.senderId,
      post_id: data.id,
      type: 'lucky_envelope_available',
      metadata: { kind: LUCKY_REQUEST_KIND, round_id: data.id, scope: input.scope, wish: input.wish },
    }))).then(() => undefined, () => undefined);
  }
  const createdRound: LuckyRequestRound = {
    id: data.id, senderId: input.senderId, scope: input.scope, split: input.split,
    totalUsdtRaw: input.totalUsdtRaw.toString(), totalCamlyRaw: input.totalCamlyRaw.toString(),
    envelopeCount: input.envelopeCount, seed: input.seed >>> 0, wish: input.wish,
    preselected: input.preselected, excluded: input.excluded, createdAt: data.created_at || new Date().toISOString(),
    requests: [], requesterIds: [], paidRecipientIds: [],
  };
  roundsCache = { at: Date.now(), value: [createdRound, ...(roundsCache?.value || []).filter((r) => r.id !== createdRound.id)] };
  window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed', { detail: { round: createdRound, roundId: data.id } }));
  return data.id as string;
}

let roundsCache: { at: number; value: LuckyRequestRound[] } | null = null;
let roundsInFlight: Promise<LuckyRequestRound[]> | null = null;

// Không đặt trần tổng số đợt: đọc theo trang 1.000 dòng cho đến khi hết.
// Trước đây chỉ đọc 40 đợt mới nhất nên sau lọc trùng danh sách/badge có
// thể dừng quanh 25 dù vẫn còn nhiều đợt bao lì xì thật đang treo.
const LUCKY_PAGE_SIZE = 1000;
async function loadAllLuckyPages(build: (from: number, to: number) => PromiseLike<any>): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += LUCKY_PAGE_SIZE) {
    const result = await Promise.resolve(build(from, from + LUCKY_PAGE_SIZE - 1))
      .then((r: any) => r, () => ({ data: null, error: true }));
    if (result?.error) throw result.error;
    const page = Array.isArray(result?.data) ? result.data : [];
    rows.push(...page);
    if (page.length < LUCKY_PAGE_SIZE) return rows;
  }
}
async function loadAllLuckyForChunks(
  ids: string[],
  build: (chunk: string[], from: number, to: number) => PromiseLike<any>,
): Promise<any[]> {
  // Các cụm độc lập chạy song song có giới hạn (tối đa 4) thay vì nối tiếp:
  // danh sách bao hiện nhanh hơn khi nhiều đợt, vẫn giữ nguyên thứ tự kết quả
  // và không dồn quá nhiều truy vấn cùng lúc lên Supabase.
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
  const pages: any[][] = new Array(chunks.length);
  let next = 0;
  const worker = async () => {
    while (next < chunks.length) {
      const index = next++;
      try {
        pages[index] = await loadAllLuckyPages((from, to) => build(chunks[index], from, to));
      } catch {
        // Thử lại một lần cho cụm lỗi để không thiếu yêu cầu mở bao/biên
        // nhận, tránh badge đếm đợt đã hết hoặc đã nhận là còn nhận được.
        // Cụm vẫn lỗi thì chỉ mất cụm đó, không kéo mất mọi cụm còn lại
        // (mất hết comments sẽ làm đợt đã nhận hiện lại trên badge).
        pages[index] = await loadAllLuckyPages((from, to) => build(chunks[index], from, to)).catch(() => []);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, chunks.length) }, worker));
  return pages.flat();
}
async function loadLuckyRequestRoundsOnce(): Promise<LuckyRequestRound[]> {
  // Một query chính duy nhất để không quét posts ba lần khi nhiều bé treo
  // bao cùng lúc; chỉ khi query chính lỗi mới thử đường dự phòng.
  let rows: any[] = [];
  try {
    rows = await loadAllLuckyPages((from, to) => (supabase as any).from('posts')
      .select('id,user_id,metadata,created_at')
      .eq('metadata->>kind', LUCKY_REQUEST_KIND)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to));
  } catch { rows = []; }
  if (!rows.length) {
    rows = await loadAllLuckyPages((from, to) => (supabase as any).from('posts')
      .select('id,user_id,metadata,created_at')
      .eq('post_type', 'lucky_envelope')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to)).catch(() => []);
  }
  const byId = new Map<string, any>();
  [...readLocalRoundPosts(), ...rows].forEach((p: any) => {
    if (p?.id && p?.user_id && p?.metadata?.kind === LUCKY_REQUEST_KIND && !byId.has(p.id)) byId.set(p.id, p);
  });
  const roundPosts = Array.from(byId.values()).filter((p: any) => !isWrongAngelHuuKietAccount(p.user_id))
    .sort((a: any, b: any) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  if (!roundPosts.length) return [];
  const ids = roundPosts.map((p: any) => p.id);
  const senderIds = Array.from(new Set(roundPosts.map((p: any) => p.user_id).filter(Boolean)));
  const [requestComments, cancelComments, donations] = await Promise.all([
    loadAllLuckyForChunks(ids, (chunk, from, to) => (supabase as any).from('comments')
      .select('id,post_id,user_id,content,created_at')
      .in('post_id', chunk)
      .ilike('content', `${LUCKY_REQUEST_COMMENT_PREFIX}%`)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)).catch(() => []),
    loadAllLuckyForChunks(ids, (chunk, from, to) => (supabase as any).from('comments')
      .select('id,post_id,user_id,content,created_at')
      .in('post_id', chunk)
      .ilike('content', `${LUCKY_REQUEST_CANCEL_PREFIX}%`)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)).catch(() => []),
    loadAllLuckyForChunks(senderIds, (chunk, from, to) => (supabase as any).from('donations')
      .select('id,sender_id,recipient_id,message')
      .in('sender_id', chunk)
      .ilike('message', `${LUCKY_REQUEST_PAYMENT_PREFIX}%`)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to)).catch(() => []),
  ]);
  const comments = [...(requestComments ?? []), ...(cancelComments ?? [])].sort((a: any, b: any) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime() || String(a.id).localeCompare(String(b.id)));
  const requesterIds = Array.from(new Set([...senderIds, ...(comments ?? []).map((c: any) => c.user_id).filter(Boolean)]));
  const profiles = requesterIds.length
    ? await loadAllLuckyForChunks(requesterIds, (chunk, from, to) => selectPublicProfilesWithGiftEligibility(
      (fields) => (supabase as any).from('public_profiles')
        .select(fields)
        .in('id', chunk)
        .range(from, to),
      'id,username,username_normalized,full_name,display_name,avatar_url,public_wallet_address,is_banned',
    )).catch(() => [])
    : [];
  const profileById = new Map((profiles ?? []).map((p: any) => [p.id, p]));
  const commentsByRound = new Map<string, any[]>();
  (comments ?? []).forEach((c: any) => { const rows = commentsByRound.get(c.post_id) || []; rows.push(c); commentsByRound.set(c.post_id, rows); });
  const paidByRound = new Map<string, Set<string>>();
  (donations ?? []).forEach((d: any) => {
    const message = String(d.message || '');
    if (!d.recipient_id || !message.startsWith(LUCKY_REQUEST_PAYMENT_PREFIX)) return;
    const roundId = message.slice(LUCKY_REQUEST_PAYMENT_PREFIX.length).split(':')[0];
    const paid = paidByRound.get(roundId) || new Set<string>(); paid.add(d.recipient_id); paidByRound.set(roundId, paid);
  });

  return roundPosts.map((post: any) => {
    const m = post.metadata;
    const base: LuckyRequestRound = {
      id: post.id,
      senderId: post.user_id,
      senderName: (() => { const sp = canonicalizeLoveHubProfileRow(profileById.get(post.user_id)); return profileDisplayName(sp) || undefined; })(),
      senderUsername: canonicalizeLoveHubProfileRow(profileById.get(post.user_id))?.username || undefined,
      senderAvatarUrl: canonicalizeLoveHubProfileRow(profileById.get(post.user_id))?.avatar_url || null,
      scope: m.scope,
      split: m.split === 'lucky' ? 'lucky' : 'equal',
      totalUsdtRaw: String(m.total_usdt_raw || '0'),
      totalCamlyRaw: String(m.total_camly_raw || '0'),
      envelopeCount: Math.max(1, Number(m.envelope_count) || 1),
      seed: Number(m.seed) >>> 0,
      wish: String(m.wish || 'Trao tặng bằng yêu thương, đón nhận bằng lòng biết ơn.'),
      preselected: Array.isArray(m.preselected) ? m.preselected.filter((p: any) => p?.id && !isWrongAngelHuuKietAccount(p.id) && walletOk(p.walletAddress)).map((p: any) => ({ ...p, name: profileDisplayName(p) })) : [],
      excluded: parseLuckyExcludedPeople(m.excluded),
      createdAt: post.created_at,
      requests: [],
      requesterIds: [],
      paidRecipientIds: [],
    };
    const paid = paidByRound.get(base.id) || new Set<string>();
    base.paidRecipientIds = Array.from(paid);
    const seen = new Set<string>();
    (commentsByRound.get(base.id) || []).forEach((c: any) => {
      const cancellation = parseLuckyRequestCancellation(c.content);
      if (cancellation) {
        // Chỉ người tặng mới xoá được yêu cầu chờ; yêu cầu đã chuyển tiền
        // không bị marker này chạm tới, giao dịch/biên nhận giữ nguyên.
        if ((c.user_id !== base.senderId && !isWrongAngelHuuKietAccount(cancellation.recipientId)) || paid.has(cancellation.recipientId)) return;
        const index = base.requests.findIndex((r) => r.requestId === cancellation.requestId && r.id === cancellation.recipientId && !r.paid);
        if (index >= 0) base.requests.splice(index, 1);
        seen.delete(cancellation.recipientId);
        base.requesterIds = (base.requesterIds || []).filter((id) => id !== cancellation.recipientId);
        return;
      }
      if (c.user_id === base.senderId || seen.has(c.user_id)) return;
      // Tài khoản ví đuôi 089 không phải Bé Gấu: lệnh chờ chưa trả tiền bị
      // loại khỏi bảng chờ duyệt và không chiếm bao nữa. Nếu đã trả tiền,
      // vẫn giữ dấu đã nhận để không mở lại bao đã chi và không xoá lịch sử.
      if (isWrongAngelHuuKietAccount(c.user_id) && !paid.has(c.user_id)) return;
      const requestProfile = profileById.get(c.user_id);
      if (!paid.has(c.user_id) && isExcludedFromLuckyRound(base, c.user_id, [requestProfile?.username, requestProfile?.username_normalized])) return;
      const profile = profileById.get(c.user_id);
      // Hồ sơ tạm chỉ đăng nhập bằng ví, chưa hoàn tất đăng ký: yêu cầu chờ
      // chưa trả tiền không hiện cho người tặng và không chiếm bao. Khoản đã
      // trả tiền vẫn giữ dấu đã nhận để không mở lại bao đã chi.
      if (!paid.has(c.user_id) && profile && !isGiftEligibleProfile(profile)) return;
      seen.add(c.user_id);
      base.requesterIds = [...(base.requesterIds || []), c.user_id];
      const person = isWrongAngelHuuKietAccount(c.user_id)
        ? { id: c.user_id, name: '', username: '', avatarUrl: null, walletAddress: profile?.public_wallet_address || '' }
        : asPerson(profile);
      if (!person || profile?.is_banned) return;
      if (base.scope === 'preselected' && !base.preselected.some((p) => p.id === person.id)) return;
      if (base.scope === 'lovehub' && !isLoveHubMemberIdentity(person.username, person.id)
        && !isLoveHubMemberIdentity(profile?.username_normalized, profile?.id)) return;
      const usedIndexes = new Set(base.requests.map((r) => r.envelopeIndex));
      let envelopeIndex = 0;
      while (usedIndexes.has(envelopeIndex)) envelopeIndex += 1;
      const amounts = luckyRequestAmounts(base, envelopeIndex);
      base.requests.push({
        ...person,
        requestId: c.id,
        requestedAt: c.created_at,
        envelopeIndex,
        usdtRaw: amounts.usdtRaw.toString(),
        camlyRaw: amounts.camlyRaw.toString(),
        paid: paid.has(person.id),
      });
    });
    return base;
  });
}

export function loadLuckyRequestRounds(force = false): Promise<LuckyRequestRound[]> {
  if (!force && roundsCache && Date.now() - roundsCache.at < 10_000) return Promise.resolve(roundsCache.value);
  if (roundsInFlight) {
    // Vòng tải bắt đầu trước lúc treo bao lì xì có thể thiếu đợt mới: force chờ xong tải lại.
    return force ? roundsInFlight.catch(() => [] as LuckyRequestRound[]).then(() => loadLuckyRequestRounds(true)) : roundsInFlight;
  }
  roundsInFlight = loadLuckyRequestRoundsOnce()
    .then((value) => { roundsCache = { at: Date.now(), value }; return value; })
    .finally(() => { roundsInFlight = null; });
  return roundsInFlight;
}

const openRequestInFlight = new Map<string, Promise<{ alreadyPaid: boolean; alreadyRequested: boolean; notificationSent: boolean }>>();

async function requestOpenLuckyEnvelopeOnce(round: LuckyRequestRound, recipientId: string) {
  if (isWrongAngelHuuKietAccount(recipientId) || isWrongAngelHuuKietAccount(round.senderId)) throw new Error('Tài khoản này đã bị chặn nhận/tặng Bao Lì Xì ạ.');
  if (recipientId === round.senderId) throw new Error('Bao của chính bé tặng thì bé không tự mở nhận được ạ.');
  if (isExcludedFromLuckyRound(round, recipientId)) throw new Error('Đợt Bao Lì Xì này người tặng đã loại bé khỏi danh sách nhận của riêng đợt này ạ.');
  const [{ data: profile, error: profileError }, { data: ownProfile }] = await Promise.all([
    selectPublicProfilesWithGiftEligibility(
      (fields) => (supabase as any).from('public_profiles')
        .select(fields)
        .eq('id', recipientId).maybeSingle(),
      'id,username,username_normalized,full_name,display_name,avatar_url,public_wallet_address,is_banned',
    ),
    (supabase as any).from('profiles')
      .select('id,username,username_normalized,full_name,display_name,avatar_url,is_banned,account_status,signup_method,reward_locked')
      .eq('id', recipientId).maybeSingle(),
  ]);
  if (profileError || !profile) throw new Error('Chưa đọc được hồ sơ của bé, bé thử lại giúp Muse nhé.');
  if (!isGiftEligibleProfile(ownProfile || profile)) {
    throw new Error(GIFT_REGISTRATION_REQUIRED_MESSAGE);
  }
  const person = asPerson(profile);
  if (!person || profile.is_banned) throw new Error('Hồ sơ của bé chưa liên kết ví BSC hợp lệ nên chưa mở bao được ạ.');
  if (isExcludedFromLuckyRound(round, recipientId, [person.username, profile.username, profile.username_normalized, ownProfile?.username, ownProfile?.username_normalized])) {
    throw new Error('Đợt Bao Lì Xì này người tặng đã loại bé khỏi danh sách nhận của riêng đợt này ạ.');
  }
  if (round.scope === 'preselected' && !round.preselected.some((p) => p.id === recipientId)) {
    throw new Error('Bao này chỉ dành cho người được chọn ạ.');
  }
  if (round.scope === 'lovehub' && !isLoveHubMemberIdentity(person.username, person.id)
    && !isLoveHubMemberIdentity(profile.username_normalized, profile.id)) {
    throw new Error('Bao này chỉ dành cho 37 thành viên LoveHUB ạ.');
  }
  if (round.paidRecipientIds.includes(recipientId)) return { alreadyPaid: true, alreadyRequested: true, notificationSent: false };
  if (round.requests.some((r) => r.id === recipientId)) return { alreadyPaid: false, alreadyRequested: true, notificationSent: false };

  // Kiểm tra tươi ngay trước khi tạo yêu cầu: snapshot danh sách có thể cũ,
  // user có thể đã bấm ở tab/thiết bị khác hoặc đã được trả tiền. Mỗi user
  // chỉ có tối đa một yêu cầu và một lần nhận cho mỗi đợt.
  const [{ data: freshRequests, error: freshError }, { data: freshCancellations }, { data: paidRows }] = await Promise.all([
    (supabase as any).from('comments')
      .select('id,user_id,content,created_at')
      .eq('post_id', round.id)
      .ilike('content', `${LUCKY_REQUEST_COMMENT_PREFIX}%`)
      .order('created_at', { ascending: true })
      .limit(Math.min(2000, Math.max(200, round.envelopeCount + 50))),
    (supabase as any).from('comments')
      .select('id,user_id,content,created_at')
      .eq('post_id', round.id)
      .ilike('content', `${LUCKY_REQUEST_CANCEL_PREFIX}%`)
      .order('created_at', { ascending: true })
      .limit(Math.min(2000, Math.max(200, round.envelopeCount + 50))),
    (supabase as any).from('donations')
      .select('id')
      .eq('sender_id', round.senderId)
      .eq('recipient_id', recipientId)
      .ilike('message', `${LUCKY_REQUEST_PAYMENT_PREFIX}${round.id}:%`)
      .limit(1),
  ]);
  if (paidRows?.length) return { alreadyPaid: true, alreadyRequested: true, notificationSent: false };
  if (!freshError) {
    const excludedIds = new Set((round.excluded || []).map((person) => person.id).filter(Boolean) as string[]);
    const excludedUsernames = new Set((round.excluded || []).map((person) => normalizeLuckyUsername(person.username)).filter(Boolean));
    if (excludedUsernames.size) {
      const freshRequesterIds = Array.from(new Set((freshRequests ?? []).map((row: any) => row.user_id).filter(Boolean)));
      if (freshRequesterIds.length) {
        const { data: freshProfiles } = await (supabase as any).from('public_profiles')
          .select('id,username,username_normalized')
          .in('id', freshRequesterIds);
        (freshProfiles ?? []).forEach((row: any) => {
          if (excludedUsernames.has(normalizeLuckyUsername(row.username)) || excludedUsernames.has(normalizeLuckyUsername(row.username_normalized))) {
            excludedIds.add(row.id);
          }
        });
      }
    }
    const activeRequestById = new Map<string, string>();
    [...(freshRequests ?? []), ...(freshCancellations ?? [])]
      .sort((a: any, b: any) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime() || String(a.id).localeCompare(String(b.id)))
      .forEach((row: any) => {
        const cancellation = parseLuckyRequestCancellation(row.content);
        if (cancellation) {
          if (row.user_id === round.senderId || isWrongAngelHuuKietAccount(cancellation.recipientId)) activeRequestById.delete(cancellation.requestId);
        } else if (row.user_id && row.user_id !== round.senderId && !excludedIds.has(row.user_id) && (!isWrongAngelHuuKietAccount(row.user_id) || round.paidRecipientIds.includes(row.user_id)) && ![...activeRequestById.values()].includes(row.user_id)) {
          activeRequestById.set(row.id, row.user_id);
        }
      });
    const requesterIds = Array.from(new Set(activeRequestById.values()));
    if (requesterIds.includes(recipientId)) return { alreadyPaid: false, alreadyRequested: true, notificationSent: false };
    if (requesterIds.length >= round.envelopeCount) throw new Error('Đợt Bao Lì Xì này đã hết bao rồi ạ.');
  } else if (round.requests.length >= round.envelopeCount) {
    throw new Error('Đợt Bao Lì Xì này đã hết bao rồi ạ.');
  }

  const { error } = await (supabase as any).from('comments').insert({
    post_id: round.id,
    user_id: recipientId,
    content: `${LUCKY_REQUEST_COMMENT_PREFIX} [LE_REQ:${person.walletAddress}]`,
  });
  if (error) {
    // Unique index production (khi migration được chạy) chặn hai tab cùng
    // insert; coi như đã yêu cầu, không tạo thêm và không báo lỗi cho user.
    if ((error as any)?.code === '23505') return { alreadyPaid: false, alreadyRequested: true, notificationSent: false };
    if (/registration_incomplete|Hãy đăng ký\/hoàn tất tài khoản trước khi nhận quà/i.test(String((error as any)?.message || ''))) {
      throw new Error(GIFT_REGISTRATION_REQUIRED_MESSAGE);
    }
    throw error;
  }
  // Thông báo thật cho người tặng và kiểm chứng insert đã vào bảng
  // notifications. Nếu RLS chặn, yêu cầu vẫn hiện trong danh sách chờ duyệt
  // nhờ dấu comments ở trên, nhưng giao diện không được nói dối là đã báo.
  const requestIndex = Math.max(0, (freshRequests ?? []).filter((row: any) => row.user_id && row.user_id !== round.senderId && (!isWrongAngelHuuKietAccount(row.user_id) || round.paidRecipientIds.includes(row.user_id))).length);
  const amounts = luckyRequestAmounts(round, Math.min(requestIndex, Math.max(0, round.envelopeCount - 1)));
  const { data: notification, error: notificationError } = await (supabase as any).from('notifications').insert({
    user_id: round.senderId,
    actor_id: recipientId,
    post_id: round.id,
    type: 'lucky_envelope_open_request',
    metadata: {
      kind: LUCKY_REQUEST_KIND,
      round_id: round.id,
      recipient_id: recipientId,
      requester_id: recipientId,
      requester_name: person.name,
      requester_username: person.username,
      scope: round.scope,
      wish: round.wish,
      usdt_raw: amounts.usdtRaw.toString(),
      camly_raw: amounts.camlyRaw.toString(),
    },
  }).select('id').single();
  const notificationSent = Boolean(notification?.id) && !notificationError;
  if (!notificationSent) {
    console.warn('[LuckyEnvelope] Sender notification was not stored; pending request remains in approval list.', notificationError);
  }
  roundsCache = null;
  window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed'));
  return { alreadyPaid: false, alreadyRequested: false, notificationSent };
}


export function requestOpenLuckyEnvelope(round: LuckyRequestRound, recipientId: string) {
  const key = `${round.id}:${recipientId}`;
  const existing = openRequestInFlight.get(key);
  if (existing) return existing;
  const task = requestOpenLuckyEnvelopeOnce(round, recipientId)
    .finally(() => { openRequestInFlight.delete(key); });
  openRequestInFlight.set(key, task);
  return task;
}


/**
 * Người tặng xoá một yêu cầu đang chờ duyệt bằng dấu huỷ trên chính đợt.
 * Không xoá comment gốc, không xoá donations/biên nhận và không chạm tiền
 * đã chuyển: nếu đã có khoản trả cho người này, hàm từ chối ngay.
 */
export async function cancelLuckyOpenRequest(round: LuckyRequestRound, request: LuckyOpenRequest, senderId: string) {
  if (!senderId || senderId !== round.senderId) throw new Error('Chỉ người tặng mới xoá được yêu cầu chờ duyệt của đợt này ạ.');
  if (request.paid || round.paidRecipientIds.includes(request.id)) {
    throw new Error('Yêu cầu này đã chuyển tiền rồi nên không xoá được ạ. Giao dịch và biên nhận vẫn giữ nguyên.');
  }
  const { data: paidRows, error: paidError } = await (supabase as any).from('donations')
    .select('id')
    .eq('sender_id', round.senderId)
    .eq('recipient_id', request.id)
    .ilike('message', `${LUCKY_REQUEST_PAYMENT_PREFIX}${round.id}:%`)
    .limit(1);
  if (paidError) throw new Error('Chưa kiểm tra được trạng thái chuyển tiền, bé thử lại giúp Muse nhé.');
  if (paidRows?.length) throw new Error('Yêu cầu này đã chuyển tiền rồi nên không xoá được ạ. Giao dịch và biên nhận vẫn giữ nguyên.');
  const { error } = await (supabase as any).from('comments').insert({
    post_id: round.id,
    user_id: senderId,
    content: `${LUCKY_REQUEST_CANCEL_PREFIX} [LE_CANCEL:${request.requestId}:${request.id}]`,
  });
  if (error) throw error;
  roundsCache = null;
  window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed'));
}
