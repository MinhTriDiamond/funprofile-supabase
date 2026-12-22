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
 *   Mọi tick (kể cả khi tab hiện lại và khi bấm quét lại) đều cách lần
 *   gọi mạng trước ít nhất 10 giây.
 * - Lỗi phát hiện hiện lên giao diện (status 'error') kèm nút quét lại,
 *   không còn dòng "Đang chờ" giả.
 * - Baseline đúng nghĩa: giao dịch đã thấy ở lần quét đầu KHÔNG BAO GIỜ
 *   khớp; chỉ giao dịch xuất hiện sau khi mở hộp thoại mới khớp.
 *   Baseline thuộc về phiên tặng (người nhận + số tiền đã khóa) và được
 *   GIỮ NGUYÊN qua các lần quét lại: quét lại chỉ đặt lại đồng hồ và
 *   bộ đếm lỗi, không bao giờ chụp baseline mới (nếu chụp lại, giao dịch
 *   user đã gửi và đang nằm trong mempool sẽ thành baseline và không
 *   bao giờ khớp nữa). Phiên chỉ kết thúc khi tắt polling (hủy, đã tìm
 *   thấy, đóng hộp thoại) hoặc đổi người nhận/số tiền đã khóa.
 * - Nếu các lần quét đầu bị lỗi nên baseline bị chụp muộn, lúc đó user
 *   có thể đã gửi xong: giao dịch khớp đúng người nhận + đúng từng
 *   satoshi trong lần quét thành công đầu tiên được coi là ứng viên
 *   thay vì bị nuốt vào baseline (máy chủ vẫn kiểm chứng lại, xem dưới).
 * - Số tiền kỳ vọng tính bằng satoshi nguyên và phải khớp TUYỆT ĐỐI
 *   từng satoshi, không dung sai; expectedSats = 0 không bao giờ khớp.
 * - Input người tặng KHÔNG còn là điều kiện cứng ở client: user có địa
 *   chỉ BTC đã đăng ký nhưng trả từ ví ngoài (Bitget/Trust...) sẽ có
 *   input không thuộc địa chỉ đã đăng ký, chặn cứng sẽ không bao giờ
 *   phát hiện được món quà thật. Client chỉ cần người nhận + đúng từng
 *   satoshi + không thuộc baseline; input khớp địa chỉ đã đăng ký chỉ
 *   nâng độ tin cậy (ưu tiên chọn trước). Ứng viên input ngoài vẫn được
 *   đưa lên máy chủ kiểm chứng: máy chủ áp quy tắc trung gian — input
 *   thuộc hồ sơ người khác thì chặn, input ngoài thật thì ghi với
 *   sender_verified = false.
 */

export interface BtcPollingResult {
  status: 'idle' | 'polling' | 'found' | 'timeout' | 'error';
  txid: string | null;
  confirmed: boolean;
}

const POLL_INTERVAL = 10_000; // 10 giây — cũng là khoảng cách tối thiểu giữa hai lần gọi mạng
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

/**
 * Phân loại khớp quà thuần, tách ra để kiểm thử độc lập.
 * - 'sender': đúng người nhận + đúng từng satoshi + input thuộc địa chỉ
 *   BTC đã đăng ký của người tặng (tin cậy cao).
 * - 'external': đúng người nhận + đúng từng satoshi nhưng input không
 *   thuộc địa chỉ đã đăng ký (ví ngoài Bitget/Trust... hoặc chưa biết
 *   địa chỉ người tặng). Vẫn là ứng viên: máy chủ kiểm chứng lại và áp
 *   quy tắc trung gian (input thuộc hồ sơ khác thì chặn, ngoài thật thì
 *   sender_verified = false). Khớp tuyệt đối từng satoshi là hàng rào
 *   chống khớp nhầm chính cho đường này.
 * - null: không khớp.
 */
export type BtcTxMatchKind = 'sender' | 'external';

export function classifyBtcTxMatch(
  tx: TxLike,
  opts: {
    recipientAddress: string;
    expectedSats: number;
    baselineTxids: Set<string>;
    senderAddresses?: string[] | null;
    startTimeMs: number;
  },
): BtcTxMatchKind | null {
  if (opts.baselineTxids.has(tx.txid)) return null;
  if (opts.expectedSats <= 0) return null;
  const recipientNorm = normalizeAddress(opts.recipientAddress);
  let totalSat = 0;
  for (const o of tx.vout || []) {
    if (o.scriptpubkey_address && normalizeAddress(o.scriptpubkey_address) === recipientNorm) {
      totalSat += o.value || 0;
    }
  }
  if (totalSat !== opts.expectedSats) return null;
  if (tx.status?.confirmed) {
    const bt = tx.status.block_time || 0;
    if (bt < Math.floor(opts.startTimeMs / 1000) - 120) return null;
  }
  const senderSet = new Set((opts.senderAddresses || []).map(normalizeAddress));
  if (senderSet.size > 0) {
    const fromSender = (tx.vin || []).some(
      (v) => v.prevout?.scriptpubkey_address
        && senderSet.has(normalizeAddress(v.prevout.scriptpubkey_address)),
    );
    if (fromSender) return 'sender';
  }
  return 'external';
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
  return classifyBtcTxMatch(tx, opts) !== null;
}

/** Chọn ứng viên: ưu tiên input khớp người tặng, sau đó mới tới ví ngoài. */
function pickCandidate(
  txs: TxLike[],
  classify: (tx: TxLike) => BtcTxMatchKind | null,
): TxLike | undefined {
  return txs.find((tx) => classify(tx) === 'sender')
    ?? txs.find((tx) => classify(tx) === 'external');
}

interface BtcPollingSession {
  /** Khóa phiên: người nhận + số satoshi đã khóa. */
  key: string;
  baselineTxids: Set<string>;
  baselineDone: boolean;
  /** Số lần quét lỗi trước khi chụp được baseline (baseline bị muộn). */
  errorsBeforeBaseline: number;
  /** Mốc mở phiên, giữ nguyên qua quét lại để lọc giao dịch confirmed cũ. */
  startTimeMs: number;
}

export function useBtcTransactionPolling(
  recipientBtcAddress: string | null | undefined,
  expectedAmountSats: number,
  enabled: boolean,
  senderBtcAddresses?: string[] | null,
) {
  const [result, setResult] = useState<BtcPollingResult>({ status: 'idle', txid: null, confirmed: false });
  const [retryNonce, setRetryNonce] = useState(0);

  // Trạng thái dùng chung mọi lượt effect của cùng một phiên: baseline,
  // khóa chống chồng tick và mốc gọi mạng gần nhất phải sống qua quét
  // lại / đổi danh sách địa chỉ người tặng, nếu không quét lại sẽ chụp
  // baseline mới nuốt mất giao dịch đã gửi và hai lượt tick chồng nhau.
  const sessionRef = useRef<BtcPollingSession | null>(null);
  const tickInFlightRef = useRef(false);
  const lastFetchAtRef = useRef(0);
  const providerIndexRef = useRef(0);
  const foundRef = useRef(false);

  /**
   * Quét lại ngay: chỉ đặt lại đồng hồ 20 phút và bộ đếm lỗi.
   * Baseline của phiên được giữ nguyên, giao dịch đã gửi vẫn khớp.
   */
  const retry = useCallback(() => {
    if (foundRef.current) return;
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
    foundRef.current = true;
    setResult({ status: 'found', txid: manualHash, confirmed: false });
    return true;
  }, [stop]);

  const senderKey = (senderBtcAddresses || []).map(normalizeAddress).sort().join(',');

  useEffect(() => {
    if (!enabled || !recipientBtcAddress) {
      // Tắt polling = kết thúc phiên (hủy, đã tìm thấy, đóng hộp thoại).
      // Lần bật sau là phiên tặng mới, chụp baseline mới để giao dịch
      // của món quà trước không khớp lại.
      sessionRef.current = null;
      foundRef.current = false;
      setResult({ status: 'idle', txid: null, confirmed: false });
      return;
    }

    const recipientNorm = normalizeAddress(recipientBtcAddress);
    const sessionKey = `${recipientNorm}|${expectedAmountSats}`;
    if (!sessionRef.current || sessionRef.current.key !== sessionKey) {
      sessionRef.current = {
        key: sessionKey,
        baselineTxids: new Set<string>(),
        baselineDone: false,
        errorsBeforeBaseline: 0,
        startTimeMs: Date.now(),
      };
      foundRef.current = false;
    }
    const session = sessionRef.current;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let consecutiveErrors = 0;
    // Đồng hồ hết hạn của lượt quét này; quét lại đặt lại đồng hồ này,
    // còn mốc mở phiên (lọc confirmed cũ) nằm trong session.
    const windowStart = Date.now();

    const classify = (tx: TxLike): BtcTxMatchKind | null => classifyBtcTxMatch(tx, {
      recipientAddress: recipientBtcAddress,
      expectedSats: expectedAmountSats,
      baselineTxids: session.baselineTxids,
      senderAddresses: senderKey ? senderKey.split(',') : null,
      startTimeMs: session.startTimeMs,
    });

    const schedule = (delay: number) => {
      if (cancelled) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void tick(); }, delay);
    };

    const tick = async () => {
      if (cancelled) return;
      if (Date.now() - windowStart > TIMEOUT) {
        setResult((prev) => (prev.status === 'found' ? prev : { status: 'timeout', txid: null, confirmed: false }));
        return;
      }
      // Chống chồng tick kể cả khi quét lại giữa lúc tick cũ đang gọi
      // mạng: chờ tick cũ xong rồi mới xét tiếp, không gọi song song.
      if (tickInFlightRef.current) {
        schedule(500);
        return;
      }
      // Khoảng cách tối thiểu 10 giây từ lần gọi mạng trước, áp cho mọi
      // đường vào tick: hẹn giờ, tab hiện lại, quét lại, effect chạy lại.
      const sinceLastFetch = Date.now() - lastFetchAtRef.current;
      if (lastFetchAtRef.current > 0 && sinceLastFetch < POLL_INTERVAL) {
        schedule(POLL_INTERVAL - sinceLastFetch);
        return;
      }
      tickInFlightRef.current = true;
      lastFetchAtRef.current = Date.now();
      try {
        // Mỗi tick một endpoint duy nhất; mỗi tick thứ 6 dùng /txs gộp để
        // bắt giao dịch xác nhận quá nhanh rời mempool trước lượt quét.
        const providerIndex = providerIndexRef.current;
        providerIndexRef.current += 1;
        const useConfirmedList = providerIndex % 6 === 5;
        const url = BTC_POLL_PROVIDERS[providerIndex % BTC_POLL_PROVIDERS.length](recipientBtcAddress, useConfirmedList);
        const outcome = await fetchMempoolOnce(url);
        if (cancelled) return;

        if (!outcome.ok) {
          consecutiveErrors += 1;
          if (!session.baselineDone) session.errorsBeforeBaseline += 1;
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

        if (!session.baselineDone) {
          session.baselineDone = true;
          if (session.errorsBeforeBaseline > 0) {
            // Baseline bị chụp muộn vì các lần quét đầu lỗi: user có thể
            // đã gửi xong trong lúc chờ. Giao dịch khớp đúng người nhận
            // + đúng từng satoshi là ứng viên, không nuốt vào baseline;
            // phần còn lại mới là baseline. Máy chủ kiểm chứng ứng viên
            // (input thuộc hồ sơ khác bị chặn, ví ngoài sender_verified
            // = false) nên khớp nhầm quà cũ cùng số tiền không tự ghi.
            const candidate = pickCandidate(txs, classify);
            for (const tx of txs) {
              if (!candidate || tx.txid !== candidate.txid) session.baselineTxids.add(tx.txid);
            }
            if (candidate) {
              foundRef.current = true;
              setResult({
                status: 'found',
                txid: candidate.txid,
                confirmed: !!candidate.status?.confirmed,
              });
              return;
            }
          } else {
            // Lần quét đầu chỉ ghi baseline, không khớp bất kỳ giao dịch nào.
            for (const tx of txs) session.baselineTxids.add(tx.txid);
          }
          setResult({ status: 'polling', txid: null, confirmed: false });
          schedule(POLL_INTERVAL);
          return;
        }

        const candidate = pickCandidate(txs, classify);
        if (candidate) {
          foundRef.current = true;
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
        tickInFlightRef.current = false;
      }
    };

    stopRef.current = () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };

    setResult((prev) => (prev.status === 'found' ? prev : { status: 'polling', txid: null, confirmed: false }));
    void tick();

    // Tab hiện lại sau khi user chuyển sang ví: quét ngay một lần, nhưng
    // vẫn qua cổng khoảng cách tối thiểu 10 giây từ lần gọi mạng trước
    // và khóa chống chồng tick trong tick().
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
