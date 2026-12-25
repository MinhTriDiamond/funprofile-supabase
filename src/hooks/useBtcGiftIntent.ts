import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import logger from '@/lib/logger';

/**
 * Vòng #27 lớp 2 (Secure Bitcoin Gift Engine) — phiếu ý định tặng quà
 * phía trình duyệt.
 *
 * - Tạo phiếu qua Edge Function `btc-gift-intent` TRƯỚC khi hiện QR /
 *   nút sao chép / nút MetaMask, để máy chủ bắt đầu quan sát địa chỉ
 *   nhận và giữ lời nhắn kể cả khi user đóng hộp thoại.
 * - Sau khi có phiếu, trình duyệt chỉ hỏi bảng `btc_gift_intents` của
 *   chính mình mỗi 5 giây (RLS: authenticated chỉ select phiếu của
 *   mình). Không gọi nhà cung cấp Bitcoin công khai ở đường này;
 *   polling lớp 1 (`useBtcTransactionPolling`) vẫn chạy song song làm
 *   dự phòng trong vòng chuyển tiếp.
 * - Đóng hộp thoại KHÔNG hủy phiếu: phiếu sống phía máy chủ tới
 *   `expires_at` (mặc định 2 giờ). Mở lại hộp thoại cùng người nhận +
 *   cùng số satoshi, `createIntent` tìm phiếu đang mở gần nhất và nối
 *   tiếp đúng phiếu đó thay vì tạo phiếu mới, nên tiến trình và lời
 *   nhắn không mất khi chuyển sang ví điện thoại rồi quay lại.
 * - Mọi lỗi ở đường lớp 2 (chưa đăng nhập, Edge Function chưa triển
 *   khai, mạng chập) chỉ chuyển trạng thái sang 'unavailable' và
 *   KHÔNG BAO GIỜ chặn món quà: hộp thoại tiếp tục đúng đường lớp 1.
 */

/**
 * Công tắc lớp 2. Tắt cờ này là quay về nguyên đường lớp 1 vòng #23:
 * không tạo phiếu, không hỏi bảng phiếu, QR / sao chép / MetaMask và
 * polling trình duyệt hoạt động như trước.
 */
export const BTC_GIFT_ENGINE_LAYER2 = true;

/** Trạng thái phiếu phía máy chủ, khớp CHECK trong migration vòng #27. */
export type BtcGiftIntentServerStatus =
  | 'created' | 'awaiting' | 'detected' | 'pending' | 'confirmed'
  | 'credited' | 'ambiguous' | 'replaced' | 'conflicted' | 'expired'
  | 'reorged';

/**
 * Trạng thái giao diện rút gọn từ trạng thái máy chủ:
 * - created -> awaiting (phiếu vừa tạo, máy chủ sắp quan sát)
 * - replaced / conflicted -> awaiting (phiếu quay lại chờ gửi lại nếu
 *   còn hạn, theo kế hoạch mục 4; trạng thái thô vẫn ở `serverStatus`)
 * - reorged -> pending (hạ về chờ xác nhận lại)
 * - 'creating' và 'unavailable' là trạng thái riêng của trình duyệt,
 *   không có phía máy chủ.
 */
export type BtcGiftIntentUiState =
  | 'idle' | 'creating' | 'awaiting' | 'detected' | 'pending'
  | 'confirmed' | 'credited' | 'ambiguous' | 'expired' | 'unavailable';

export interface BtcGiftIntent {
  id: string;
  status: BtcGiftIntentServerStatus;
  recipientId: string;
  recipientBtcAddress: string;
  amountSats: number;
  donationId: string | null;
  expiresAt: string | null;
  message: string;
}

export interface ResumableBtcGiftIntent extends BtcGiftIntent {
  uiState: BtcGiftIntentUiState;
  recipientUsername: string | null;
  recipientDisplayName: string | null;
  recipientAvatarUrl: string | null;
  recipientWalletAddress: string | null;
}

export interface CreateBtcGiftIntentParams {
  recipientId: string;
  recipientBtcAddress: string;
  amountSats: number;
  message?: string;
  messageTemplate?: string;
  cardTheme?: string;
  sendMethod?: 'metamask_button' | 'qr' | 'copy_address' | 'external_wallet';
}

const INTENT_POLL_INTERVAL_MS = 5_000;
// Vòng #31 sửa lỗi thiệp giả 25/12: phiếu 'confirmed'/'credited' hoặc
// đã có donation_id là món quà ĐÃ gửi xong, tuyệt đối không nối tiếp
// cho một món quà mới cùng người nhận + cùng số tiền. Trước đây
// 'confirmed' nằm trong danh sách nối tiếp nên quà lần hai cùng số
// tiền bị gắn vào phiếu lần một và hiện thiệp bằng txid cũ mà không
// hề mở ví phê duyệt. Chỉ phiếu chưa phân bổ donation mới nối tiếp.
export const BTC_RESUMABLE_INTENT_STATUSES: BtcGiftIntentServerStatus[] = [
  'created', 'awaiting', 'detected', 'pending', 'ambiguous', 'reorged',
];
const TERMINAL_STATUSES: BtcGiftIntentServerStatus[] = ['credited', 'expired'];

/** Phiếu chỉ nối tiếp khi chưa phân bổ donation và chưa confirmed. */
export function isResumableBtcIntent(
  status: BtcGiftIntentServerStatus,
  donationId: string | null,
): boolean {
  return !donationId && BTC_RESUMABLE_INTENT_STATUSES.includes(status);
}

const INTENT_COLUMNS =
  'id, status, recipient_id, recipient_btc_address, amount_sats, donation_id, expires_at, message';

/**
 * Kiểu Supabase tự sinh chưa có bảng `btc_gift_intents` (types regen
 * pending sau migration vòng #27), nên chỉ hỏi bảng này qua cast hẹp
 * dưới đây cho tới khi kiểu được sinh lại. Dòng trả về vẫn được chuẩn
 * hóa qua IntentRowLike / normalizeIntent như cũ.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fromBtcGiftIntents = (): any => (supabase.from as any)('btc_gift_intents');

interface IntentRowLike {
  id?: unknown;
  status?: unknown;
  recipient_id?: unknown;
  recipient_btc_address?: unknown;
  amount_sats?: unknown;
  donation_id?: unknown;
  expires_at?: unknown;
  message?: unknown;
}

function mapServerStatusToUi(status: BtcGiftIntentServerStatus): BtcGiftIntentUiState {
  switch (status) {
    case 'created':
    case 'awaiting':
    case 'replaced':
    case 'conflicted':
      return 'awaiting';
    case 'detected': return 'detected';
    case 'pending':
    case 'reorged':
      return 'pending';
    case 'confirmed': return 'confirmed';
    case 'credited': return 'credited';
    case 'ambiguous': return 'ambiguous';
    case 'expired': return 'expired';
    default: return 'awaiting';
  }
}

/** Chuẩn hóa một dòng phiếu từ PostgREST / Edge Function; null nếu thiếu id. */
function normalizeIntent(row: IntentRowLike | null | undefined): BtcGiftIntent | null {
  if (!row || typeof row.id !== 'string' || !row.id) return null;
  const status = (typeof row.status === 'string' ? row.status : 'awaiting') as BtcGiftIntentServerStatus;
  return {
    id: row.id,
    status,
    recipientId: typeof row.recipient_id === 'string' ? row.recipient_id : '',
    recipientBtcAddress: typeof row.recipient_btc_address === 'string' ? row.recipient_btc_address : '',
    // bigint qua PostgREST có thể về dạng number hoặc string tùy cấu hình.
    amountSats: Number(row.amount_sats ?? 0) || 0,
    donationId: typeof row.donation_id === 'string' ? row.donation_id : null,
    expiresAt: typeof row.expires_at === 'string' ? row.expires_at : null,
    message: typeof row.message === 'string' ? row.message : '',
  };
}

/** Bóc phiếu khỏi các dạng đáp ứng Edge Function có thể trả. */
function extractIntent(data: unknown): BtcGiftIntent | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  return normalizeIntent(obj as IntentRowLike)
    ?? normalizeIntent(obj.intent as IntentRowLike | undefined)
    ?? normalizeIntent(obj.data as IntentRowLike | undefined);
}

/**
 * Khóa chống trùng phía client, duy nhất theo người tặng ở máy chủ
 * (unique sender_id + client_nonce): bấm hai lần hoặc mạng chập thử
 * lại cùng một nonce sẽ nhận lại đúng một phiếu.
 */
function generateClientNonce(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `btc-intent-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function useBtcGiftIntent() {
  const [intent, setIntent] = useState<BtcGiftIntent | null>(null);
  const [uiState, setUiState] = useState<BtcGiftIntentUiState>('idle');
  const [donationTxid, setDonationTxid] = useState<string | null>(null);

  // Nonce gắn với một phiên tặng (người nhận + số satoshi): thử lại
  // cùng phiên dùng lại nonce, đổi phiên mới sinh nonce mới.
  const nonceRef = useRef<{ key: string; nonce: string } | null>(null);
  const intentIdRef = useRef<string | null>(null);
  const creatingRef = useRef<Promise<BtcGiftIntent | null> | null>(null);
  // txid MetaMask tới trước khi phiếu tạo xong: giữ lại, gắn ngay khi
  // phiếu về, không để mất bằng chứng cấp 3.
  const pendingTxidRef = useRef<string | null>(null);
  // donation_id của phiếu hiện tại: đổi phiếu / đổi phân bổ thì xóa
  // txid cũ để thẻ thành công không bao giờ dùng txid món quà trước.
  const donationIdRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const applyIntent = useCallback((next: BtcGiftIntent) => {
    intentIdRef.current = next.id;
    if (next.donationId !== donationIdRef.current) {
      donationIdRef.current = next.donationId;
      if (mountedRef.current) setDonationTxid(null);
    }
    if (!mountedRef.current) return;
    setIntent(next);
    setUiState(mapServerStatusToUi(next.status));
  }, []);

  /**
   * Gắn txid ví kết nối trả về (MetaMask) vào phiếu: bằng chứng người
   * tặng cấp 3 phía máy chủ. Không bao giờ ném lỗi ra hộp thoại; gắn
   * thất bại thì máy chủ vẫn tự phát hiện giao dịch qua bộ quét và
   * đường ghi nhận lớp 1 vẫn chạy như cũ.
   */
  const attachTxid = useCallback(async (txid: string): Promise<boolean> => {
    if (!BTC_GIFT_ENGINE_LAYER2 || !txid) return false;
    const intentId = intentIdRef.current;
    if (!intentId) {
      pendingTxidRef.current = txid;
      return false;
    }
    try {
      const { error } = await supabase.functions.invoke('btc-gift-intent', {
        body: { action: 'attach_txid', intent_id: intentId, txid },
      });
      if (error) throw error;
      if (pendingTxidRef.current === txid) pendingTxidRef.current = null;
      return true;
    } catch (err) {
      logger.warn('[BTC-INTENT] attach txid failed, layer 1 path continues', (err as Error)?.message);
      return false;
    }
  }, []);

  /**
   * Tạo phiếu, hoặc nối tiếp phiếu đang mở gần nhất cùng người nhận +
   * cùng số satoshi (mở lại hộp thoại sau khi đóng / chuyển ví).
   * Trả null khi lớp 2 không khả dụng; hộp thoại cứ đi đường lớp 1.
   */
  const createIntent = useCallback((params: CreateBtcGiftIntentParams): Promise<BtcGiftIntent | null> => {
    if (!BTC_GIFT_ENGINE_LAYER2) return Promise.resolve(null);
    if (creatingRef.current) return creatingRef.current;

    const run = (async (): Promise<BtcGiftIntent | null> => {
      if (mountedRef.current) setUiState('creating');
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('no session');

        // Nối tiếp phiếu đang mở: RLS cho đọc cả phiếu mình là người
        // nhận nên lọc rõ sender_id = mình, chưa hết hạn, mới nhất.
        const { data: openRows, error: openError } = await fromBtcGiftIntents()
          .select(INTENT_COLUMNS)
          .eq('sender_id', session.user.id)
          .eq('recipient_id', params.recipientId)
          .eq('amount_sats', params.amountSats)
          .in('status', BTC_RESUMABLE_INTENT_STATUSES)
          .is('donation_id', null)
          .gt('expires_at', new Date().toISOString())
          .order('created_at', { ascending: false })
          .limit(1);
        if (!openError && Array.isArray(openRows) && openRows.length > 0) {
          const resumed = normalizeIntent(openRows[0] as IntentRowLike);
          if (resumed && isResumableBtcIntent(resumed.status, resumed.donationId)) {
            applyIntent(resumed);
            if (pendingTxidRef.current) void attachTxid(pendingTxidRef.current);
            return resumed;
          }
        }

        const sessionKey = `${params.recipientId}|${params.amountSats}`;
        if (!nonceRef.current || nonceRef.current.key !== sessionKey) {
          nonceRef.current = { key: sessionKey, nonce: generateClientNonce() };
        }

        const { data, error } = await supabase.functions.invoke('btc-gift-intent', {
          body: {
            action: 'create',
            recipient_id: params.recipientId,
            recipient_btc_address: params.recipientBtcAddress,
            amount_sats: params.amountSats,
            message: params.message ?? '',
            message_template: params.messageTemplate ?? null,
            card_theme: params.cardTheme ?? 'celebration',
            send_method: params.sendMethod ?? 'qr',
            client_nonce: nonceRef.current.nonce,
          },
        });
        if (error) throw error;
        const created = extractIntent(data);
        if (!created) throw new Error('intent response missing id');
        applyIntent(created);
        if (pendingTxidRef.current) void attachTxid(pendingTxidRef.current);
        return created;
      } catch (err) {
        // Không chặn món quà: ghi log, hiện trạng thái không khả dụng
        // (panel ẩn dòng máy chủ), lớp 1 tiếp tục nguyên vẹn.
        logger.warn('[BTC-INTENT] create failed, falling back to layer 1', (err as Error)?.message);
        if (mountedRef.current) setUiState('unavailable');
        return null;
      } finally {
        creatingRef.current = null;
      }
    })();

    creatingRef.current = run;
    return run;
  }, [applyIntent, attachTxid]);

  // Hỏi phiếu của mình mỗi 5 giây tới khi credited / expired. Đây là
  // hỏi cơ sở dữ liệu nhà mình qua RLS, rẻ và không chạm quota nhà
  // cung cấp Bitcoin. (Realtime là đường ưu tiên về sau; hỏi 5 giây
  // là dự phòng theo kế hoạch mục 8 và đủ cho vòng này.)
  const intentId = intent?.id ?? null;
  const intentStatus = intent?.status ?? null;
  useEffect(() => {
    if (!BTC_GIFT_ENGINE_LAYER2 || !intentId) return;
    if (intentStatus && TERMINAL_STATUSES.includes(intentStatus)) return;
    let cancelled = false;
    let inFlight = false;

    const poll = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const { data, error } = await fromBtcGiftIntents()
          .select(INTENT_COLUMNS)
          .eq('id', intentId)
          .maybeSingle();
        if (cancelled || error || !data) return;
        const next = normalizeIntent(data as IntentRowLike);
        if (next) applyIntent(next);
      } catch {
        // Mất mạng tạm thời: giữ trạng thái cũ, nhịp sau hỏi lại.
      } finally {
        inFlight = false;
      }
    };

    const timer = setInterval(() => { void poll(); }, INTENT_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [intentId, intentStatus, applyIntent]);

  // Phiếu đã phân bổ vào một donations: lấy tx_hash để hộp thoại hiện
  // thẻ thành công bằng đúng txid thật khi máy chủ báo confirmed /
  // credited mà polling lớp 1 không bắt được (ví dụ mở lại hộp thoại).
  const donationId = intent?.donationId ?? null;
  useEffect(() => {
    if (!donationId || donationTxid) return;
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('donations')
          .select('tx_hash')
          .eq('id', donationId)
          .maybeSingle();
        if (cancelled || error) return;
        const txHash = (data as { tx_hash?: unknown } | null)?.tx_hash;
        if (typeof txHash === 'string' && txHash) setDonationTxid(txHash);
      } catch {
        // Không lấy được txid thì lớp 1 vẫn là đường hiện thẻ như cũ.
      }
    })();
    return () => { cancelled = true; };
  }, [donationId, donationTxid]);


  /**
   * Tra phiếu đang mở / vừa hoàn tất gần nhất cho một người nhận khi
   * mở lại hộp thoại (không cần user chọn lại đúng số tiền trước).
   * Đây là đường nối tiếp trường hợp đóng hộp thoại sau khi gửi:
   * createIntent chỉ chạy ở bước QR nên mở lại hộp thoại ở bước form
   * phải tra ở đây để hiện băng tiến trình + lời nhắn ngay.
   */
  const lookupResumableAll = useCallback(async (): Promise<ResumableBtcGiftIntent[]> => {
    if (!BTC_GIFT_ENGINE_LAYER2) return [];
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return [];
      const { data: rows, error } = await fromBtcGiftIntents()
        .select(INTENT_COLUMNS)
        .eq('sender_id', session.user.id)
        // Chỉ phiếu đang mở mới hiện băng tiến trình: credited là hoàn
        // tất, băng tự ẩn. confirmed chưa credited vẫn hiện tới khi
        // bộ quét nền hoàn tất hiệu ứng cộng đồng.
        .in('status', BTC_RESUMABLE_INTENT_STATUSES)
        .is('donation_id', null)
        .gt('expires_at', new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false })
        .limit(10);
      if (error || !Array.isArray(rows) || rows.length === 0) return [];
      const intents = (rows.map((r: IntentRowLike) => normalizeIntent(r)).filter(Boolean) as BtcGiftIntent[]).filter((i) => isResumableBtcIntent(i.status, i.donationId));
      const recipientIds = [...new Set(intents.map((i) => i.recipientId).filter(Boolean))];
      const profiles = new Map<string, Record<string, unknown>>();
      if (recipientIds.length) {
        const { data: profs } = await supabase.from('profiles')
          .select('id, username, display_name, avatar_url, public_wallet_address, wallet_address')
          .in('id', recipientIds);
        for (const p of (profs ?? []) as Record<string, unknown>[]) profiles.set(String(p.id), p);
      }
      const enriched = intents.map((i) => {
        const p = profiles.get(i.recipientId);
        return { ...i, uiState: mapServerStatusToUi(i.status),
          recipientUsername: typeof p?.username === 'string' ? p.username : null,
          recipientDisplayName: typeof p?.display_name === 'string' ? p.display_name : null,
          recipientAvatarUrl: typeof p?.avatar_url === 'string' ? p.avatar_url : null,
          recipientWalletAddress: (typeof p?.public_wallet_address === 'string' ? p.public_wallet_address : null)
            ?? (typeof p?.wallet_address === 'string' ? p.wallet_address : null) };
      });
      if (enriched[0]) applyIntent(enriched[0]);
      return enriched;
    } catch (err) {
      logger.warn('[BTC-INTENT] resume lookup failed', (err as Error)?.message);
      return [];
    }
  }, [applyIntent]);

  const lookupResumable = useCallback(async (recipientId: string): Promise<BtcGiftIntent | null> => {
    const all = await lookupResumableAll();
    return all.find((i) => i.recipientId === recipientId) ?? null;
  }, [lookupResumableAll]);

  /**
   * Xóa trạng thái phía trình duyệt khi hủy / đóng hộp thoại. Phiếu
   * phía máy chủ KHÔNG bị hủy: nó sống tới expires_at và lần mở lại
   * cùng người nhận + số tiền sẽ nối tiếp qua createIntent.
   */
  const reset = useCallback(() => {
    intentIdRef.current = null;
    donationIdRef.current = null;
    nonceRef.current = null;
    pendingTxidRef.current = null;
    if (!mountedRef.current) return;
    setIntent(null);
    setUiState('idle');
    setDonationTxid(null);
  }, []);

  return {
    intent,
    uiState,
    serverStatus: intent?.status ?? null,
    donationTxid,
    createIntent,
    lookupResumable,
    lookupResumableAll,
    attachTxid,
    reset,
  };
}
