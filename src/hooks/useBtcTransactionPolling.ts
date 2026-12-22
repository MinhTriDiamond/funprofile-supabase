import { useState, useEffect, useRef, useCallback } from 'react';
import { fetchBtcManualConfirmEnabled } from './useBtcManualConfirmFlag';

/**
 * Vòng #23 lớp 1 (C+ Secure Bitcoin Gift Engine) — ghi nhận nhanh an toàn.
 *
 * Bài học sự cố 21/12/2026: bản cũ gọi 4 endpoint mỗi 5 giây
 * (1.440 yêu cầu/giờ/nhà cung cấp) vượt trần 700/giờ/IP của Blockstream,
 * lỗi bị nuốt lặng thành danh sách rỗng và giao diện vẫn hiện "Đang chờ".
 *
 * Bản này:
 * - Mỗi tick chỉ gọi MỘT endpoint /txs/mempool của MỘT nhà cung cấp,
 *   luân phiên mempool.space và blockstream.info, chu kỳ 10 giây
 *   (180 yêu cầu/giờ/nhà cung cấp, dưới trần với biên rộng).
 * - Khóa chống chồng tick; lỗi/429 giãn cách lũy tiến 10-20-40-60 giây.
 * - Lỗi phát hiện hiện lên giao diện (status 'error') kèm nút quét lại,
 *   không còn dòng "Đang chờ" giả.
 * - Baseline đúng nghĩa: giao dịch đã thấy ở lần quét đầu KHÔNG BAO GIỜ
 *   khớp; chỉ giao dịch xuất hiện sau khi mở hộp thoại mới khớp.
 * - Khi biết địa chỉ BTC của người tặng, giao dịch phải có input từ
 *   địa chỉ đó mới khớp (chống khớp nhầm quà người khác cùng số tiền).
 * - Số tiền kỳ vọng tính bằng satoshi nguyên, không qua float.
 */

export interface BtcPollingResult {
  status: 'idle' | 'polling' | 'found' | 'timeout' | 'error';
  txid: string | null;
  confirmed: boolean;
}

const POLL_INTERVAL = 10_000; // 10 giây
const BACKOFF_STEPS = [10_000, 20_000, 40_000, 60_000];
const TIMEOUT = 20 * 60_000; // 20 phút
const ERROR_TICKS_TO_SURFACE = 3; // 3 tick lỗi liên tiếp thì hiện lỗi thật

interface VinLike {
  prevout?: { scriptpubkey_address?: string };
}
interface VoutLike {
  scriptpubkey_address?: string;
  value?: number;
}
interface TxLike {
  txid: string;
  vin?: VinLike[];
  vout?: VoutLike[];
  status?: { confirmed?: boolean; block_time?: number };
}

export const BTC_POLL_PROVIDERS = [
  (addr: string, confirmed: boolean) =>
    `https://mempool.space/api/address/${addr}/txs${confirmed ? '' : '/mempool'}`,
  (addr: string, confirmed: boolean) =>
    `https://blockstream.info/api/address/${addr}/txs${confirmed ? '' : '/mempool'}`,
];

/** Chuẩn hóa địa chỉ bech32 về chữ thường để so khớp; base58 giữ nguyên. */
function normalizeAddress(addr: string): string {
  const a = addr.trim();
  return /^(bc1|tb1)/i.test(a) ? a.toLowerCase() : a;
}

type FetchOutcome =
  | { ok: true; txs: TxLike[] }
  | { ok: false; rateLimited: boolean };

async function fetchMempoolOnce(url: string): Promise<FetchOutcome> {
  try {
    const signal =
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(8_000)
        : undefined;
    const r = await fetch(url, { cache: 'no-store', signal });
    if (r.status === 429) return { ok: false, rateLimited: true };
    if (!r.ok) return { ok: false, rateLimited: false };
    const data = await r.json();
    return { ok: true, txs: Array.isArray(data) ? data : [] };
  } catch {
    return { ok: false, rateLimited: false };
  }
}

/** Logic khớp quà thuần, tách ra để kiểm thử độc lập. */
export function btcTxMatchesGift(
  tx: TxLike,
  opts: {
    recipientAddress: string;
    expectedSats: number;
    baselineTxids: Set<string>;
    senderAddresses?: string[] | null;
    startTimeMs: number;
  },
): boolean {
  if (opts.baselineTxids.has(tx.txid)) return false;
  const recipientNorm = normalizeAddress(opts.recipientAddress);
  let totalSat = 0;
  for (const o of tx.vout || []) {
    if (o.scriptpubkey_address && normalizeAddress(o.scriptpubkey_address) === recipientNorm) {
      totalSat += o.value || 0;
    }
  }
  if (totalSat <= 0) return false;
  if (opts.expectedSats > 0 && Math.abs(totalSat - opts.expectedSats) > 2) return false;
  if (tx.status?.confirmed) {
    const bt = tx.status.block_time || 0;
    if (bt < Math.floor(opts.startTimeMs / 1000) - 120) return false;
  }
  const senderSet = new Set((opts.senderAddresses || []).map(normalizeAddress));
  if (senderSet.size > 0) {
    const fromSender = (tx.vin || []).some(
      (v) => v.prevout?.scriptpubkey_address
        && senderSet.has(normalizeAddress(v.prevout.scriptpubkey_address)),
    );
    if (!fromSender) return false;
  }
  return true;
}

export function useBtcTransactionPolling(
  recipientBtcAddress: string | null | undefined,
  expectedAmountSats: number,
  enabled: boolean,
  senderBtcAddresses?: string[] | null,
) {
  const [result, setResult] = useState<BtcPollingResult>({ status: 'idle', txid: null, confirmed: false });
  const [retryNonce, setRetryNonce] = useState(0);

  /** Quét lại ngay: đặt lại đồng hồ 20 phút và baseline, quét từ đầu. */
  const retry = useCallback(() => {
    setRetryNonce((n) => n + 1);
  }, []);

  const stopRef = useRef<() => void>(() => {});
  const stop = useCallback(() => stopRef.current(), []);

  /**
   * markManualSend — ĐANG TẠM KHOÁ (P0).
   * Chỉ chạy khi `app_settings.btc_manual_confirm_enabled = true`.
   */
  const markManualSend = useCallback(async (): Promise<boolean> => {
    const allowed = await fetchBtcManualConfirmEnabled();
    if (!allowed) {
      console.warn('[useBtcTransactionPolling] manual confirm bị khoá bởi feature flag');
      return false;
    }
    stop();
    const manualHash = `btc-manual-${Date.now()}`;
    setResult({ status: 'found', txid: manualHash, confirmed: false });
    return true;
  }, [stop]);

  const senderKey = (senderBtcAddresses || []).map(normalizeAddress).sort().join(',');

  useEffect(() => {
    if (!enabled || !recipientBtcAddress) {
      setResult({ status: 'idle', txid: null, confirmed: false });
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tickInFlight = false;
    let providerIndex = 0;
    let consecutiveErrors = 0;
    let baselineDone = false;
    const baselineTxids = new Set<string>();
    const startTime = Date.now();
    const recipientNorm = normalizeAddress(recipientBtcAddress);
    const senderSet = new Set(senderKey ? senderKey.split(',') : []);

    const matchTx = (tx: TxLike): boolean => btcTxMatchesGift(tx, {
      recipientAddress: recipientBtcAddress,
      expectedSats: expectedAmountSats,
      baselineTxids,
      senderAddresses: senderKey ? senderKey.split(',') : null,
      startTimeMs: startTime,
    });

    const schedule = (delay: number) => {
      if (cancelled) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void tick(); }, delay);
    };

    const tick = async () => {
      if (cancelled || tickInFlight) return;
      if (Date.now() - startTime > TIMEOUT) {
        setResult((prev) => (prev.status === 'found' ? prev : { status: 'timeout', txid: null, confirmed: false }));
        return;
      }
      tickInFlight = true;
      try {
        // Mỗi tick một endpoint duy nhất; mỗi tick thứ 6 dùng /txs gộp để
        // bắt giao dịch xác nhận quá nhanh rời mempool trước lượt quét.
        const useConfirmedList = providerIndex % 6 === 5;
        const url = BTC_POLL_PROVIDERS[providerIndex % BTC_POLL_PROVIDERS.length](recipientBtcAddress, useConfirmedList);
        providerIndex += 1;
        const outcome = await fetchMempoolOnce(url);
        if (cancelled) return;

        if (!outcome.ok) {
          consecutiveErrors += 1;
          if (consecutiveErrors >= ERROR_TICKS_TO_SURFACE) {
            // Hiện lỗi thật lên giao diện, vẫn tiếp tục thử với giãn cách.
            setResult((prev) => (prev.status === 'found' ? prev : { status: 'error', txid: null, confirmed: false }));
          }
          const step = BACKOFF_STEPS[Math.min(consecutiveErrors - 1, BACKOFF_STEPS.length - 1)];
          schedule(step);
          return;
        }

        consecutiveErrors = 0;
        const txs = outcome.txs;

        if (!baselineDone) {
          // Lần quét đầu chỉ ghi baseline, không khớp bất kỳ giao dịch nào.
          for (const tx of txs) baselineTxids.add(tx.txid);
          baselineDone = true;
          setResult({ status: 'polling', txid: null, confirmed: false });
          schedule(POLL_INTERVAL);
          return;
        }

        const candidate = txs.find(matchTx);
        if (candidate) {
          setResult({
            status: 'found',
            txid: candidate.txid,
            confirmed: !!candidate.status?.confirmed,
          });
          return;
        }

        setResult((prev) => (prev.status === 'found' ? prev : { status: 'polling', txid: null, confirmed: false }));
        schedule(POLL_INTERVAL);
      } finally {
        tickInFlight = false;
      }
    };

    stopRef.current = () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };

    setResult({ status: 'polling', txid: null, confirmed: false });
    void tick();

    // Tab hiện lại sau khi user chuyển sang ví: quét ngay một lần,
    // khóa chống chồng tick giữ tần suất trong trần.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void tick();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, recipientBtcAddress, expectedAmountSats, senderKey, retryNonce]);

  return { ...result, stop, retry, markManualSend };
}
