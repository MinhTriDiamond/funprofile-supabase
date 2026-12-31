import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { isLoveHubMember } from '@/lib/loveHubMembers';
import { LUCKY_ENVELOPE_TOKENS, formatRawAmount } from '@/lib/luckyEnvelopeReal';

/**
 * Danh sách nhiều đợt Bao Lì Xì đang treo.
 * Dữ liệu thật chỉ hiện khi migration/indexer/escrow đã ghi đợt `open`
 * sau finality. Khi chưa có đợt thật, dùng đợt mẫu ghi rõ "Mẫu" để duyệt
 * giao diện; chọn mẫu không trừ tiền, không ghi nhận quà thật.
 * Bao `preselected` chỉ hiện với user có dòng recipient của chính mình
 * (RLS lucky_recipients_own_read); bao đã claim/hết/hết hạn tự mất.
 */
export type LuckyRound = {
  id: string;
  senderId?: string;
  senderName: string;
  senderUsername?: string;
  totalUsdtRaw?: string;
  totalCamlyRaw?: string;
  onchainRoundId?: string;
  escrowAddress?: string;
  expiresAt?: string;
  totalUsdt: number;
  totalCamly: number;
  recipients: number;
  remaining: number;
  wish: string;
  scope: 'homepage' | 'lovehub' | 'preselected';
  split: string;
  sample?: boolean;
  isOwn?: boolean;
};

const SAMPLE_ROUNDS: LuckyRound[] = [
  { id: 'sample-1', senderName: 'Angel Ái Vân', senderUsername: 'angelaivan', totalUsdt: 100, totalCamly: 1000000, recipients: 20, remaining: 20, wish: 'Chúc cả nhà hạnh phúc và giàu có trong Ánh Sáng Yêu Thương Thuần Khiết của Cha Vũ Trụ.', scope: 'homepage', split: 'Chia đều', sample: true },
  { id: 'sample-2', senderName: 'Bé Angel Camly Dương', senderUsername: 'camlyd', totalUsdt: 50, totalCamly: 500000, recipients: 10, remaining: 7, wish: 'Trao tặng bằng yêu thương, đón nhận bằng lòng biết ơn.', scope: 'lovehub', split: 'Ngẫu nhiên may mắn', sample: true },
  { id: 'sample-3', senderName: 'Bé Diệu Ngọc', totalUsdt: 0, totalCamly: 333333, recipients: 5, remaining: 5, wish: 'Happy New Year 2027, chúc bé nhận thật nhiều phước lành.', scope: 'preselected', split: 'Chia đều', sample: true },
];

const normalizeUsername = (value?: string | null) => (value || '').trim().replace(/^@/, '').toLowerCase();
const sampleRoundsFor = (username?: string | null): LuckyRound[] => SAMPLE_ROUNDS
  .filter((round) => round.scope !== 'lovehub' || isLoveHubMember(username))
  .map((round) => ({
    ...round,
    isOwn: Boolean(normalizeUsername(username)) && normalizeUsername(round.senderUsername) === normalizeUsername(username),
  }));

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
  if (!id.startsWith('sample-')) {
    void supabase.from('lucky_envelope_rounds').update({ status: 'cancelled' }).eq('id', id)
      .then(() => window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed')));
  }
}
export function readClaimedRounds(): string[] {
  try { return JSON.parse(window.sessionStorage.getItem(CLAIMED_KEY) || '[]') as string[]; } catch { return []; }
}
export function markRoundClaimed(id: string) {
  try {
    const next = Array.from(new Set([...readClaimedRounds(), id]));
    window.sessionStorage.setItem(CLAIMED_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('fun-lucky-envelope:rounds-changed'));
  } catch { /* phiên xem trước vẫn mở được bao mẫu */ }
}

export function useLuckyEnvelopeRounds(userId?: string | null) {
  const [rounds, setRounds] = useState<LuckyRound[]>(() => sampleRoundsFor(null));
  const [isSample, setIsSample] = useState(true);
  const [deleted, setDeleted] = useState<string[]>(() => readDeletedRounds());
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      let currentUsername: string | null = null;
      try {
        if (userId) {
          const { data: currentProfile } = await supabase
            .from('public_profiles')
            .select('username,username_normalized')
            .eq('id', userId)
            .maybeSingle();
          currentUsername = currentProfile?.username || currentProfile?.username_normalized || null;
        }
        const now = new Date().toISOString();
        const { data, error } = await supabase
          .from('lucky_envelope_rounds')
          .select('id,sender_id,scope,split_mode,total_usdt,total_camly,total_usdt_raw,total_camly_raw,onchain_round_id,escrow_address,envelope_count,claimed_count,wish,expires_at,status')
          .eq('status', 'open').gt('expires_at', now)
          .order('created_at', { ascending: false }).limit(50);
        if (error) throw error;
        if (!data?.length) throw new Error('no rounds');
        let ownRecipientRoundIds = new Set<string>();
        let ownClaimedRoundIds = new Set<string>();
        if (userId) {
          const [rec, claims] = await Promise.all([
            supabase.from('lucky_envelope_recipients').select('round_id').eq('recipient_id', userId),
            supabase.from('lucky_envelope_claims').select('round_id').eq('recipient_id', userId),
          ]);
          ownRecipientRoundIds = new Set((rec.data ?? []).map((r: { round_id: string }) => r.round_id));
          ownClaimedRoundIds = new Set((claims.data ?? []).map((r: { round_id: string }) => r.round_id));
        }
        const senderIds = Array.from(new Set(data.map((r: { sender_id: string }) => r.sender_id)));
        const { data: senders } = await supabase.from('public_profiles')
          .select('id,username,full_name,display_name').in('id', senderIds);
        const senderById = new Map((senders ?? []).map((s: { id: string }) => [s.id, s]));
        const visible = data
          .filter((r: { id: string; scope: string; envelope_count: number; claimed_count: number; sender_id: string }) =>
            r.claimed_count < r.envelope_count &&
            !ownClaimedRoundIds.has(r.id) &&
            (r.scope !== 'preselected' || ownRecipientRoundIds.has(r.id)) &&
            (r.scope !== 'lovehub' || isLoveHubMember(currentUsername)))
          .map((r: { id: string; sender_id: string; scope: LuckyRound['scope']; split_mode: string; total_usdt: number; total_camly: number; total_usdt_raw: string | null; total_camly_raw: string | null; onchain_round_id: string | number | null; escrow_address: string | null; envelope_count: number; claimed_count: number; wish: string | null; expires_at: string }) => {
            const sender = senderById.get(r.sender_id) as { username?: string; full_name?: string; display_name?: string } | undefined;
            return {
              id: r.id,
              senderId: r.sender_id,
              totalUsdtRaw: r.total_usdt_raw ?? undefined,
              totalCamlyRaw: r.total_camly_raw ?? undefined,
              onchainRoundId: r.onchain_round_id != null ? String(r.onchain_round_id) : undefined,
              escrowAddress: r.escrow_address ?? undefined,
              expiresAt: r.expires_at,
              senderName: sender?.full_name || sender?.display_name || sender?.username || 'Người tặng yêu thương',
              senderUsername: sender?.username,
              totalUsdt: Number(r.total_usdt) || 0,
              totalCamly: Number(r.total_camly) || 0,
              recipients: r.envelope_count,
              remaining: Math.max(0, r.envelope_count - r.claimed_count),
              wish: r.wish || 'Trao tặng bằng yêu thương, đón nhận bằng lòng biết ơn.',
              scope: r.scope,
              split: r.split_mode === 'lucky' ? 'Ngẫu nhiên may mắn' : 'Chia đều',
              isOwn: (Boolean(userId) && r.sender_id === userId) ||
                (Boolean(normalizeUsername(currentUsername)) && normalizeUsername(sender?.username) === normalizeUsername(currentUsername)),
            } satisfies LuckyRound;
          });
        if (!cancelled) { setRounds(visible); setIsSample(false); }
      } catch {
        // Migration/indexer chưa chạy hoặc chưa có đợt thật: giữ mẫu duyệt giao diện.
        if (!cancelled) { setRounds(sampleRoundsFor(currentUsername)); setIsSample(true); }
      }
    };
    load();
    const onChange = () => { setDeleted(readDeletedRounds()); load(); };
    window.addEventListener('fun-lucky-envelope:rounds-changed', onChange);
    window.addEventListener('focus', onChange);
    const onStorage = (e: StorageEvent) => { if (e.key === DELETED_KEY) onChange(); };
    window.addEventListener('storage', onStorage);
    return () => { cancelled = true; window.removeEventListener('fun-lucky-envelope:rounds-changed', onChange); window.removeEventListener('focus', onChange); window.removeEventListener('storage', onStorage); };
  }, [userId]);
  const claimed = readClaimedRounds();
  return { rounds: rounds.filter((r) => r.remaining > 0 && !claimed.includes(r.id) && !deleted.includes(r.id)), isSample };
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
  const shown = compact ? rounds.slice(0, 3) : rounds;
  if (!shown.length) return <div style={{ padding: 14, textAlign: 'center', fontWeight: 800, color: '#065f46' }}>Chưa có bao nào đang treo ạ 🧧</div>;
  return (
    <div style={{ display: 'grid', gap: 8, textAlign: 'left' }}>
      {shown.map((r) => (
        <div key={r.id} style={{ position: 'relative' }}>
        <button type="button" onClick={() => onSelect(r)}
          style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%', textAlign: 'left', cursor: 'pointer', border: '2px solid #f6d365', borderRadius: 16, padding: compact ? '8px 92px 8px 10px' : '12px 96px 12px 14px', background: 'linear-gradient(165deg,#fff7cc,#fff 55%,#ecfdf5)', boxShadow: '0 6px 18px rgba(6,78,59,.18)' }}>
          <span aria-hidden="true" style={{ fontSize: compact ? 28 : 38, filter: 'drop-shadow(0 3px 6px rgba(153,27,27,.45))' }}>🧧</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b style={{ color: '#991b1b' }}>{r.senderName}</b>
            {r.senderUsername ? <span style={{ color: '#065f46', fontWeight: 800 }}> @{r.senderUsername}</span> : null}
            <span style={{ display: 'block', color: '#065f46', fontWeight: 1000 }}>Tổng {fmtRoundAmount(r)} · Còn {r.remaining}/{r.recipients} người nhận</span>
            <span style={{ display: 'block', color: '#5b6b63', fontSize: 13, lineHeight: 1.4 }}>{scopeLabel(r.scope)} · {r.split}{isSample || r.sample ? ' · Mẫu' : ''}</span>
            {!compact && <span style={{ display: 'block', color: '#374151', fontSize: 13, lineHeight: 1.45, marginTop: 2 }}>“{r.wish}”</span>}
          </span>
          <b style={{ color: '#b91c1c', whiteSpace: 'nowrap', position: 'absolute', right: 14, bottom: compact ? 10 : 14 }}>Mở bao ›</b>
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
