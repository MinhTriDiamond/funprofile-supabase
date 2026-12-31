import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { isLoveHubMember } from '@/lib/loveHubMembers';
import { LUCKY_ENVELOPE_TOKENS, formatRawAmount } from '@/lib/luckyEnvelopeReal';
import { loadLuckyRequestRounds, LUCKY_LOCAL_ROUNDS_KEY, type LuckyOpenRequest, type LuckyRequestRound } from '@/lib/luckyEnvelopeRequests';

/**
 * Danh sách đợt Bao Lì Xì thật.
 * Hai luồng thật: thủ công (yêu cầu mở bao + người tặng xác nhận) và
 * tự động qua hộp giữ tiền (đọc lucky_envelope_rounds đã đăng ký on-chain).
 * Không đợt mẫu.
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
  escrowRound?: {
    id: string; onchainRoundId: string; escrowAddress: string; status: string;
    claimedCount: number; allocatedCount: number;
  };
  myClaimStatus?: string;
  pendingRequests?: LuckyOpenRequest[];
  myRequest?: LuckyOpenRequest;
  myPaid?: boolean;
};

const normalizeUsername = (value?: string | null) => (value || '').trim().replace(/^@/, '').toLowerCase();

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
  try { return JSON.parse(window.sessionStorage.getItem(CLAIMED_KEY) || '[]') as string[]; } catch { return []; }
}
export function markRoundClaimed(id: string) {
  try {
    const next = Array.from(new Set([...readClaimedRounds(), id]));
    window.sessionStorage.setItem(CLAIMED_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed'));
  } catch { /* bỏ qua nếu không lưu được */ }
}

export function useLuckyEnvelopeRounds(userId?: string | null) {
  const [rounds, setRounds] = useState<LuckyRound[]>([]);
  const [isSample, setIsSample] = useState(false);
  const [deleted, setDeleted] = useState<string[]>(() => readDeletedRounds());
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      let currentUsernames: string[] = [];
      try {
        let effectiveUserId = userId || null;
        if (!effectiveUserId) {
          const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } } as any));
          effectiveUserId = session?.user?.id || null;
        }
        if (effectiveUserId) {
          const { data: currentProfile } = await supabase
            .from('public_profiles')
            .select('username,username_normalized')
            .eq('id', effectiveUserId)
            .maybeSingle();
          currentUsernames = [currentProfile?.username, currentProfile?.username_normalized].filter(Boolean) as string[];
        }
        const visible: LuckyRound[] = [];
        // Đợt yêu cầu mở bao không hộp giữ tiền: người nhận bấm mở,
        // người tặng nhận thông báo rồi xác nhận MetaMask chuyển thẳng.
        try {
          const requestRounds = await loadLuckyRequestRounds();
          const requestSenderIds = Array.from(new Set(requestRounds.map((r) => r.senderId)));
          const { data: requestSenders } = requestSenderIds.length ? await supabase.from('public_profiles')
            .select('id,username,full_name,display_name,avatar_url').in('id', requestSenderIds) : { data: [] };
          const requestSenderById = new Map((requestSenders ?? []).map((x: any) => [x.id, x]));
          requestRounds.forEach((round) => {
            const related = Boolean(effectiveUserId) && (round.senderId === effectiveUserId
              || round.preselected.some((p) => p.id === effectiveUserId)
              || round.requests.some((r) => r.id === effectiveUserId));
            if (round.scope === 'preselected' && !related) return;
            if (round.scope === 'lovehub' && !related && !currentUsernames.some((u) => isLoveHubMember(u))) return;
            const sender = requestSenderById.get(round.senderId) as any;
            const pending = round.requests.slice(0, round.envelopeCount).filter((r) => !r.paid);
            const myRequest = effectiveUserId ? round.requests.find((r) => r.id === effectiveUserId) : undefined;
            visible.unshift({
              id: `request-${round.id}`,
              senderId: round.senderId,
              senderName: sender?.full_name || sender?.display_name || sender?.username || 'Người tặng yêu thương',
              senderUsername: sender?.username,
              senderAvatarUrl: sender?.avatar_url ?? null,
              totalUsdtRaw: round.totalUsdtRaw,
              totalCamlyRaw: round.totalCamlyRaw,
              totalUsdt: 0,
              totalCamly: 0,
              recipients: round.envelopeCount,
              remaining: Math.max(0, round.envelopeCount - Math.min(round.envelopeCount, round.requests.length)),
              wish: round.wish,
              scope: round.scope,
              split: round.split === 'lucky' ? 'Ngẫu nhiên may mắn' : 'Chia đều',
              isOwn: Boolean(effectiveUserId) && round.senderId === effectiveUserId,
              requestRound: round,
              pendingRequests: pending,
              myRequest,
              myPaid: Boolean(effectiveUserId) && round.paidRecipientIds.includes(effectiveUserId),
            });
          });
        } catch { /* đợt yêu cầu chưa đọc được thì vẫn hiện đợt khác */ }
        // Đợt tự động qua hộp giữ tiền: chỉ hiện khi backend đã đăng ký
        // đợt on-chain. RLS/column grant không lộ split_seed hay danh sách
        // người được chọn của người khác.
        try {
          const { data: escrowRows } = await supabase.from('lucky_envelope_rounds')
            .select('id,sender_id,scope,split_mode,total_usdt_raw,total_camly_raw,envelope_count,claimed_count,allocated_count,wish,expires_at,status,onchain_round_id,escrow_address,created_at')
            .in('status', ['open', 'exhausted', 'expired'])
            .order('created_at', { ascending: false }).limit(150);
          const escrowIds = (escrowRows ?? []).map((r: any) => r.id);
          const [{ data: myClaims }, { data: myRecipientRows }] = effectiveUserId && escrowIds.length
            ? await Promise.all([
                supabase.from('lucky_envelope_claims')
                  .select('round_id,status').eq('recipient_id', effectiveUserId).in('round_id', escrowIds),
                supabase.from('lucky_envelope_recipients')
                  .select('round_id').eq('recipient_id', effectiveUserId).in('round_id', escrowIds),
              ])
            : [{ data: [] }, { data: [] }];
          const claimByRound = new Map((myClaims ?? []).map((c: any) => [c.round_id, c.status]));
          const recipientRoundIds = new Set((myRecipientRows ?? []).map((r: any) => r.round_id));
          const escrowSenderIds = Array.from(new Set((escrowRows ?? []).map((r: any) => r.sender_id)));
          const { data: escrowSenders } = escrowSenderIds.length ? await supabase.from('public_profiles')
            .select('id,username,full_name,display_name,avatar_url').in('id', escrowSenderIds) : { data: [] };
          const escrowSenderById = new Map((escrowSenders ?? []).map((x: any) => [x.id, x]));
          (escrowRows ?? []).forEach((round: any) => {
            const related = Boolean(effectiveUserId) && (round.sender_id === effectiveUserId || recipientRoundIds.has(round.id) || claimByRound.has(round.id));
            if (round.scope === 'preselected' && !related) return;
            if (round.scope === 'lovehub' && !related && !currentUsernames.some((u) => isLoveHubMember(u))) return;
            if (round.status === 'expired' && round.sender_id !== effectiveUserId) return;
            const sender = escrowSenderById.get(round.sender_id) as any;
            const myClaimStatus = claimByRound.get(round.id);
            visible.unshift({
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
              isOwn: Boolean(effectiveUserId) && round.sender_id === effectiveUserId,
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
        // Đợt tặng thẳng thật: record-donation đã ghi biên nhận + thông báo.
        // Gom các khoản cùng mã đợt; Trang chủ hiện công khai, LoveHUB chỉ
        // thành viên/người liên quan, tặng riêng chỉ người tặng/người nhận.
        try {
          const { data: directRows } = await supabase.from('donations')
            .select('sender_id,recipient_id,amount,token_symbol,message,created_at,status')
            .ilike('message', '🧧 Bao Lì Xì Yêu Thương ·%')
            .order('created_at', { ascending: false }).limit(500);
          const groups = new Map<string, any[]>();
          (directRows ?? []).forEach((row: any) => {
            const match = String(row.message || '').match(/^🧧 Bao Lì Xì Yêu Thương · (Trang chủ|Nhóm LoveHUB|Chọn người nhận) · Đợt ([a-f0-9]{8}): (.*)$/s);
            if (!match || !row.sender_id) return;
            const key = `${row.sender_id}:${match[2]}`;
            groups.set(key, [...(groups.get(key) || []), { ...row, _scopeLabel: match[1], _wish: match[3] }]);
          });
          const directSenderIds = Array.from(new Set(Array.from(groups.values()).flat().map((r: any) => r.sender_id)));
          const { data: directSenders } = directSenderIds.length ? await supabase.from('public_profiles')
            .select('id,username,full_name,display_name,avatar_url').in('id', directSenderIds) : { data: [] };
          const directSenderById = new Map((directSenders ?? []).map((x: any) => [x.id, x]));
          const directRounds: LuckyRound[] = [];
          groups.forEach((rows, key) => {
            const first = rows[0];
            const scope: LuckyRound['scope'] = first._scopeLabel === 'Nhóm LoveHUB' ? 'lovehub' : first._scopeLabel === 'Chọn người nhận' ? 'preselected' : 'homepage';
            const recipientIds = new Set(rows.map((r: any) => r.recipient_id).filter(Boolean));
            const related = Boolean(effectiveUserId) && (first.sender_id === effectiveUserId || recipientIds.has(effectiveUserId));
            if (scope === 'preselected' && !related) return;
            if (scope === 'lovehub' && !related && !currentUsernames.some((u) => isLoveHubMember(u))) return;
            const sender = directSenderById.get(first.sender_id) as any;
            directRounds.push({
              id: `direct-${key}`, senderId: first.sender_id,
              senderName: sender?.full_name || sender?.display_name || sender?.username || 'Người tặng yêu thương',
              senderUsername: sender?.username, senderAvatarUrl: sender?.avatar_url ?? null,
              totalUsdt: rows.filter((r: any) => r.token_symbol === 'USDT').reduce((sum: number, r: any) => sum + (Number(r.amount) || 0), 0),
              totalCamly: rows.filter((r: any) => r.token_symbol === 'CAMLY').reduce((sum: number, r: any) => sum + (Number(r.amount) || 0), 0),
              recipients: recipientIds.size, remaining: 0, wish: first._wish,
              scope, split: 'Tặng thẳng MetaMask', direct: true,
              isOwn: Boolean(effectiveUserId) && first.sender_id === effectiveUserId,
            });
          });
          visible.push(...directRounds);
        } catch { /* donations chưa đọc được thì vẫn hiện đợt cũ nếu có */ }
        if (!cancelled) { setRounds(visible); setIsSample(false); }
      } catch {
        // Chưa có đợt thật/migration chưa sẵn sàng: danh sách trống, không hiện mẫu.
        if (!cancelled) { setRounds([]); setIsSample(false); }
      }
    };
    load();
    const retryTimers: number[] = [];
    const onChange = () => {
      setDeleted(readDeletedRounds());
      load();
      [800, 2500].forEach((ms) => retryTimers.push(window.setTimeout(load, ms)));
    };
    const onVisible = () => { if (document.visibilityState === 'visible') onChange(); };
    window.addEventListener('fun-lucky-envelope:rounds-changed', onChange);
    window.addEventListener('focus', onChange);
    document.addEventListener('visibilitychange', onVisible);
    const onStorage = (e: StorageEvent) => { if (e.key === DELETED_KEY || e.key === LUCKY_LOCAL_ROUNDS_KEY) onChange(); };
    window.addEventListener('storage', onStorage);
    const poll = window.setInterval(load, 10000);
    return () => { cancelled = true; window.clearInterval(poll); retryTimers.forEach((t) => window.clearTimeout(t)); window.removeEventListener('fun-lucky-envelope:rounds-changed', onChange); window.removeEventListener('focus', onChange); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('storage', onStorage); };
  }, [userId]);
  const claimed = readClaimedRounds();
  return { rounds: rounds.filter((r) => (r.direct || r.remaining > 0 || Boolean(r.requestRound && (r.isOwn || r.myRequest || r.myPaid)) || Boolean(r.escrowRound && (r.isOwn || r.myPaid || r.myClaimStatus))) && !claimed.includes(r.id) && !deleted.includes(r.id)), isSample };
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

export function LuckyRoundList({ rounds, isSample, onSelect, compact = false }: {
  rounds: LuckyRound[]; isSample: boolean; onSelect: (r: LuckyRound) => void; compact?: boolean;
}) {
  const [brokenAvatarIds, setBrokenAvatarIds] = useState<Set<string>>(new Set());
  const shown = compact ? rounds.slice(0, 3) : rounds;
  if (!shown.length) return <div style={{ padding: '22px 16px', textAlign: 'center', fontWeight: 900, color: '#065f46', background: 'linear-gradient(165deg,#fff7cc,#ecfdf5)', border: '2px dashed #f6d365', borderRadius: 16, lineHeight: 1.55 }}>🧧<br />Chưa có đợt Bao Lì Xì thật nào ạ<br /><span style={{ fontWeight: 700, fontSize: 13 }}>Bé bấm Phát lì xì để tặng đợt đầu tiên nhé</span></div>;
  return (
    <div style={{ display: 'grid', gap: 8, textAlign: 'left' }}>
      {shown.map((r) => (
        <div key={r.id} style={{ position: 'relative' }}>
        <button type="button" onClick={() => onSelect(r)}
          style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%', textAlign: 'left', cursor: 'pointer', border: '2px solid #f6d365', borderRadius: 16, padding: compact ? '8px 92px 8px 10px' : '12px 96px 12px 14px', background: 'linear-gradient(165deg,#fff7cc,#fff 55%,#ecfdf5)', boxShadow: '0 6px 18px rgba(6,78,59,.18)' }}>
          {r.senderAvatarUrl && !brokenAvatarIds.has(r.id)
            ? <img src={r.senderAvatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setBrokenAvatarIds((prev) => new Set(prev).add(r.id))} style={{ width: compact ? 36 : 44, height: compact ? 36 : 44, borderRadius: '50%', objectFit: 'cover', flex: '0 0 auto', border: '2px solid #f6d365' }} />
            : <span aria-hidden="true" style={{ fontSize: compact ? 28 : 38, filter: 'drop-shadow(0 3px 6px rgba(153,27,27,.45))' }}>🧧</span>}
          <span style={{ flex: 1, minWidth: 0 }}>
            <b style={{ color: '#991b1b' }}>{r.senderName}</b>
            {r.senderUsername ? <span style={{ color: '#065f46', fontWeight: 800 }}> @{r.senderUsername}</span> : null}
            <span style={{ display: 'block', color: '#065f46', fontWeight: 1000 }}>Tổng {fmtRoundAmount(r)} · {r.direct ? `Đã tặng thẳng đủ ${r.recipients}/${r.recipients} người nhận` : r.requestRound ? `Còn ${r.remaining}/${r.recipients} bao · ${r.pendingRequests?.length || 0} chờ người tặng xác nhận` : r.escrowRound ? `Còn ${r.remaining}/${r.recipients} bao tự động` : `Còn ${r.remaining}/${r.recipients} người nhận`}</span>
            <span style={{ display: 'block', color: '#5b6b63', fontSize: 13, lineHeight: 1.4 }}>{scopeLabel(r.scope)} · {r.split}{r.expiresAt ? ` · Nhận trước ${new Date(r.expiresAt).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}</span>
            {!compact && <span style={{ display: 'block', color: '#374151', fontSize: 13, lineHeight: 1.45, marginTop: 2 }}>“{r.wish}”</span>}
          </span>
          <b style={{ color: '#b91c1c', whiteSpace: 'nowrap', position: 'absolute', right: 14, bottom: compact ? 10 : 14 }}>{r.direct ? 'Xem bao ›' : r.isOwn && r.pendingRequests?.length ? 'Xác nhận ›' : r.myPaid ? 'Đã nhận ›' : r.myRequest ? 'Đang chờ ›' : r.escrowRound?.status === 'expired' && r.isOwn ? 'Rút tiền thừa ›' : 'Mở bao ›'}</b>
        </button>
        {r.isOwn && (
          <button type="button" aria-label={`Xoá đợt Bao Lì Xì của ${r.senderName}`} title="Xoá đợt của bé"
            onClick={(e) => { e.stopPropagation(); deleteOwnRound(r.id); }}
            style={{ position: 'absolute', top: 8, right: 8, zIndex: 2, border: '2px solid #fecaca', borderRadius: 999, padding: '4px 10px', background: '#fff1f2', color: '#be123c', fontWeight: 1000, fontSize: 13, lineHeight: 1.2, cursor: 'pointer', boxShadow: '0 3px 10px rgba(190,18,60,.22)' }}>
            Xoá ×
          </button>
        )}
        </div>
      ))}
      {compact && rounds.length > shown.length && (
        <div style={{ textAlign: 'center', color: '#fff7cc', fontWeight: 900, fontSize: 13 }}>Còn {rounds.length - shown.length} đợt nữa — bấm bao nhỏ cạnh nút nhạc để xem hết ạ</div>
      )}
    </div>
  );
}
