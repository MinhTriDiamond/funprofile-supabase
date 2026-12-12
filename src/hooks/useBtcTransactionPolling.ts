import { useState, useEffect, useRef, useCallback } from 'react';
import { fetchBtcManualConfirmEnabled } from './useBtcManualConfirmFlag';


export interface BtcPollingResult {
  status: 'idle' | 'polling' | 'found' | 'timeout';
  txid: string | null;
  confirmed: boolean;
}

const POLL_INTERVAL = 5_000;       // 5s
const TIMEOUT = 20 * 60_000;        // 20 minutes
const TIME_WINDOW_BEFORE = 30 * 60; // chấp nhận tx có block_time trong vòng 30' trước khi bật polling

interface VoutLike {
  scriptpubkey_address?: string;
  value?: number;
}
interface TxLike {
  txid: string;
  vout?: VoutLike[];
  status?: { confirmed?: boolean; block_time?: number };
  firstSeen?: number;
}

async function fetchJsonList(url: string): Promise<TxLike[]> {
  try {
    // Vòng #22: chặn một provider treo làm kẹt cả tick — giới hạn mỗi fetch 8 giây,
    // và buộc trình duyệt không trả danh sách tx đã cache (cache: 'no-store').
    // Nếu fetch lỗi, trả [] như trước (caller vẫn chạy tiếp bằng provider còn lại).
    const signal =
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(8_000)
        : undefined;
    const r = await fetch(url, { cache: 'no-store', signal });
    if (!r.ok) return [];
    const data = await r.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function fetchMempool(addr: string): Promise<TxLike[]> {
  // Vòng #21: lấy thêm endpoint /txs/mempool chuyên biệt để giao dịch chưa
  // xác nhận được thấy chắc chắn, không chỉ trông chờ danh sách /txs gộp có
  // chứa nó (danh sách này có thể trễ hoặc bị cắt ở 50 giao dịch gần nhất).
  const [txs, mempoolTxs] = await Promise.all([
    fetchJsonList(`https://mempool.space/api/address/${addr}/txs`),
    fetchJsonList(`https://mempool.space/api/address/${addr}/txs/mempool`),
  ]);
  return [...txs, ...mempoolTxs];
}

async function fetchBlockstream(addr: string): Promise<TxLike[]> {
  // Vòng #21: như trên, lấy thêm /txs/mempool của blockstream.info.
  const [txs, mempoolTxs] = await Promise.all([
    fetchJsonList(`https://blockstream.info/api/address/${addr}/txs`),
    fetchJsonList(`https://blockstream.info/api/address/${addr}/txs/mempool`),
  ]);
  return [...txs, ...mempoolTxs];
}

export async function fetchAllTxs(addr: string): Promise<TxLike[]> {
  const [a, b] = await Promise.all([fetchMempool(addr), fetchBlockstream(addr)]);
  const map = new Map<string, TxLike>();
  for (const tx of [...a, ...b]) {
    if (!map.has(tx.txid)) map.set(tx.txid, tx);
  }
  return Array.from(map.values());
}

export function useBtcTransactionPolling(
  recipientBtcAddress: string | null | undefined,
  expectedAmountBtc: number,
  enabled: boolean,
) {
  const [result, setResult] = useState<BtcPollingResult>({ status: 'idle', txid: null, confirmed: false });
  const baselineTxidsRef = useRef<Set<string>>(new Set());
  const startTimeRef = useRef<number>(0);
  const startTimeSecRef = useRef<number>(0);
  const intervalRef = useRef<ReturnType<typeof setInterval>>();
  // Vòng #22: đếm số tick liên tiếp mà discovery trả về 0 giao dịch.
  // Nếu fetch tới mempool.space/blockstream.info lỗi trong trình duyệt,
  // fetchAllTxs trả [] lặng lẽ và tick không bao giờ khớp — cần báo ra console
  // để lần test sau nhìn thấy ngay, thay vì chờ hết 20 phút không có tín hiệu.
  const emptyTicksRef = useRef<number>(0);

  const stop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = undefined;
    }
  }, []);

  /**
   * markManualSend — ĐANG TẠM KHOÁ (P0).
   * Chỉ chạy khi `app_settings.btc_manual_confirm_enabled = true`
   * (đọc qua RPC `btc_manual_confirm_enabled`). Không xoá hàm để dễ mở lại.
   * Trả về true nếu ghi nhận thủ công được cho phép, false nếu bị chặn.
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


  useEffect(() => {
    if (!enabled || !recipientBtcAddress) {
      setResult({ status: 'idle', txid: null, confirmed: false });
      return;
    }

    let cancelled = false;
    startTimeRef.current = Date.now();
    startTimeSecRef.current = Math.floor(Date.now() / 1000);
    // Reset baseline mỗi lần bật để tránh kẹt giữa các lần gửi
    baselineTxidsRef.current = new Set<string>();
    emptyTicksRef.current = 0;

    const expectedSat = Math.round((expectedAmountBtc || 0) * 1e8);

    const matchTx = (tx: TxLike): boolean => {
      const outs = tx.vout || [];
      // Tổng giá trị output gửi tới recipient (1 tx có thể có nhiều vout cùng addr)
      let totalSat = 0;
      for (const o of outs) {
        if (o.scriptpubkey_address === recipientBtcAddress) totalSat += o.value || 0;
      }
      if (totalSat <= 0) return false;
      // Nếu biết amount mong đợi → so khớp tuyệt đối (sai số 2 sat cho phép phí round)
      if (expectedSat > 0 && Math.abs(totalSat - expectedSat) > 2) return false;

      // Tx phải "mới" — chưa confirmed (mempool) HOẶC block_time >= startTime - 30'
      const confirmed = !!tx.status?.confirmed;
      if (!confirmed) return true;
      const bt = tx.status?.block_time || 0;
      return bt >= startTimeSecRef.current - TIME_WINDOW_BEFORE;
    };

    const tick = async () => {
      if (cancelled) return;

      if (Date.now() - startTimeRef.current > TIMEOUT) {
        stop();
        setResult((prev) => (prev.status === 'found' ? prev : { status: 'timeout', txid: null, confirmed: false }));
        return;
      }

      // Vòng #22: bọc fetch để một lỗi bất ngờ không làm chết lặng tick.
      let txs: TxLike[] = [];
      try {
        txs = await fetchAllTxs(recipientBtcAddress);
      } catch (err) {
        console.warn('[useBtcTransactionPolling] fetchAllTxs threw:', err);
        txs = [];
      }

      // Vòng #22: nếu discovery trả 0 giao dịch liên tiếp, báo ra console.
      // Địa chỉ nhận thường đã có lịch sử giao dịch, nên 0 tx liên tiếp trong
      // 30 giây (6 tick) là dấu hiệu fetch tới các provider đang lỗi, không
      // phải "chưa có giao dịch". Cảnh báo mỗi 30 giây, không spam từng tick.
      if (txs.length === 0) {
        emptyTicksRef.current += 1;
        if (emptyTicksRef.current >= 6) {
          console.warn(
            '[useBtcTransactionPolling] discovery returned 0 txs for 6 consecutive ticks — mempool.space/blockstream.info may be unreachable from this browser',
            recipientBtcAddress,
          );
          emptyTicksRef.current = 0;
        }
      } else {
        emptyTicksRef.current = 0;
      }

      // Lần đầu chạy: ghi nhận txid đã có nhưng KHÔNG match (cũ) — chỉ dùng làm tie-breaker phụ
      const isFirstScan = baselineTxidsRef.current.size === 0;

      let candidate: TxLike | null = null;
      for (const tx of txs) {
        if (matchTx(tx)) {
          // Ưu tiên tx chưa từng thấy trong baseline → tránh nhầm tx cũ giống amount
          if (!baselineTxidsRef.current.has(tx.txid) || isFirstScan === false) {
            candidate = tx;
            break;
          }
        }
      }

      if (isFirstScan) {
        // Sau lần đầu: lưu mọi txid cũ vào baseline cho lần sau (nhưng vẫn cho phép match nếu thấy đúng amount + time window)
        for (const tx of txs) baselineTxidsRef.current.add(tx.txid);
      }

      if (candidate) {
        stop();
        setResult({
          status: 'found',
          txid: candidate.txid,
          confirmed: !!candidate.status?.confirmed,
        });
      }
    };

    setResult({ status: 'polling', txid: null, confirmed: false });
    // Quét ngay 1 lần, rồi đặt interval
    tick();
    intervalRef.current = setInterval(tick, POLL_INTERVAL);

    // Vòng #21: trình duyệt hay giảm tốc setInterval ở tab nền trong lúc user
    // mở ví để gửi. Khi tab hiện lại (hoặc được focus), quét ngay 1 lần thay
    // vì chờ tới lượt interval sau, để giao dịch mempool được thấy sớm nhất.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void tick();
    };
    const onFocus = () => {
      void tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      stop();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
    };
  }, [enabled, recipientBtcAddress, expectedAmountBtc, stop]);

  return { ...result, stop, markManualSend };
}
