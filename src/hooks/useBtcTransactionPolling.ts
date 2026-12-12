import { useState, useEffect, useRef, useCallback } from 'react';
import { btcSats } from "@/lib/btc/send";
import { btcNormalizeAddress } from "@/lib/btc/btcOwnershipResolver";


export interface BtcPollingResult {
  status: 'idle' | 'polling' | 'found' | 'timeout';
  txid: string | null;
  confirmed: boolean;
}

interface VoutLike {
  scriptpubkey_address?: string;
  value?: number;
}
interface TxLike {
  txid: string;
  vout?: VoutLike[];
  vin?: { prevout?: { scriptpubkey_address?: string } }[];
  status?: { confirmed?: boolean; block_time?: number };
  firstSeen?: number;
}

async function fetchJsonList(url: string, parent?: AbortSignal): Promise<TxLike[]> {
  try {
    // Vòng #22: chặn một provider treo làm kẹt cả tick — giới hạn mỗi fetch 8 giây,
    // và buộc trình duyệt không trả danh sách tx đã cache (cache: 'no-store').
    // Nếu fetch lỗi, trả [] như trước (caller vẫn chạy tiếp bằng provider còn lại).
    const signal =
      parent && typeof AbortSignal.any === 'function'
        ? AbortSignal.any([parent, AbortSignal.timeout(8000)])
        : parent || AbortSignal.timeout(8000);
    const r = await fetch(url, { cache: 'no-store', signal });
    if (!r.ok) return [];
    const data = await r.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function fetchMempool(addr: string, signal?: AbortSignal): Promise<TxLike[]> {
  // Vòng #21: lấy thêm endpoint /txs/mempool chuyên biệt để giao dịch chưa
  // xác nhận được thấy chắc chắn, không chỉ trông chờ danh sách /txs gộp có
  // chứa nó (danh sách này có thể trễ hoặc bị cắt ở 50 giao dịch gần nhất).
  const [txs, mempoolTxs] = await Promise.all([
    fetchJsonList(`https://mempool.space/api/address/${addr}/txs`, signal),
    fetchJsonList(`https://mempool.space/api/address/${addr}/txs/mempool`, signal),
  ]);
  return [...txs, ...mempoolTxs];
}

async function fetchBlockstream(addr: string, signal?: AbortSignal): Promise<TxLike[]> {
  // Vòng #21: như trên, lấy thêm /txs/mempool của blockstream.info.
  const [txs, mempoolTxs] = await Promise.all([
    fetchJsonList(`https://blockstream.info/api/address/${addr}/txs`, signal),
    fetchJsonList(`https://blockstream.info/api/address/${addr}/txs/mempool`, signal),
  ]);
  return [...txs, ...mempoolTxs];
}

export async function fetchAllTxs(addr: string, signal?: AbortSignal): Promise<TxLike[]> {
  const a = await fetchMempool(addr, signal);
  const b = a.length ? [] : await fetchBlockstream(addr, signal);
  const map = new Map<string, TxLike>();
  for (const tx of [...a, ...b]) {
    if (!map.has(tx.txid)) map.set(tx.txid, tx);
  }
  return Array.from(map.values());
}

async function fetchTransaction(txid: string, parent: AbortSignal): Promise<TxLike[]> {
  for (const base of ["https://mempool.space/api", "https://blockstream.info/api"]) {
    try {
      const response = await fetch(`${base}/tx/${txid}`, {
        cache: "no-store",
        signal:
          typeof AbortSignal.any === "function"
            ? AbortSignal.any([parent, AbortSignal.timeout(8000)])
            : parent,
      });
      if (response.ok) return [(await response.json()) as TxLike];
    } catch {
      /* fallback */
    }
  }
  return [];
}

export function useBtcTransactionPolling(
  recipientBtcAddress: string | null | undefined,
  expectedAmountBtc: string,
  enabled: boolean,
  intent?: { baseline: string[]; issuedAt: number; expiresAt: number; senderAddress?: string; candidateTxid?: string },
) {
  const [result, setResult] = useState<BtcPollingResult>({ status: 'idle', txid: null, confirmed: false });
  const generation = useRef(0);
  const stopRef = useRef<() => void>(() => {});
  const stop = useCallback(() => {
    ++generation.current;
    stopRef.current();
  }, []);
  // Synthetic hashes must never be interpreted as a Bitcoin payment.
  const markManualSend = useCallback(async () => false, []);
  useEffect(() => {
    stop();
    setResult({ status: enabled ? "polling" : "idle", txid: null, confirmed: false });
    if (!enabled || !recipientBtcAddress || !intent) return;
    const run = generation.current;
    const abort = new AbortController();
    stopRef.current = () => abort.abort();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let inFlight = false;
    let candidate: string | null = intent.candidateTxid && /^[0-9a-f]{64}$/.test(intent.candidateTxid) ? intent.candidateTxid : null;
    let scans=0;
    const baseline = new Set(intent.baseline);
    let expected: bigint;
    try {
      expected = btcSats(expectedAmountBtc);
    } catch {
      return;
    }
    const active = () => generation.current === run;
    const tick = async () => {
      if (!active() || inFlight) return;
      if (Date.now() > intent.expiresAt || (!candidate && scans>0 && Date.now()-intent.issuedAt>20*60000)) {
        stop();
        setResult({ status: "timeout", txid: candidate, confirmed: false });
        return;
      }
      if (document.hidden) {
        schedule();
        return;
      }
      inFlight = true;
      try {
        const txs = candidate
          ? await fetchTransaction(candidate, abort.signal)
          : await fetchAllTxs(recipientBtcAddress, abort.signal);
        if (!active()) return;
        scans++;
        if (candidate && txs.length === 0) {
          candidate = null;
          setResult({ status: 'polling', txid: null, confirmed: false });
          return;
        }
        const matching = txs.filter((tx) => {
          if (
            intent.senderAddress &&
            (!tx.vin?.length ||
              tx.vin.some(
                (input) =>
                  btcNormalizeAddress(input.prevout?.scriptpubkey_address || "") !==
                  btcNormalizeAddress(intent.senderAddress!),
              ))
          )
            return false;
          if (baseline.has(tx.txid) || !/^[0-9a-f]{64}$/.test(tx.txid)) return false;
          let sats = 0n;
          for (const out of tx.vout || []) {
            if (
              btcNormalizeAddress(out.scriptpubkey_address || "") ===
                btcNormalizeAddress(recipientBtcAddress) &&
              Number.isSafeInteger(out.value) &&
              out.value! >= 0
            )
              sats += BigInt(out.value!);
          }
          return (
            sats === expected &&
            (!tx.status?.confirmed || (tx.status.block_time || 0) >= intent.issuedAt / 1000 - 120)
          );
        });
        // Ambiguous equal-value payments require an explicit txid, never guess.
        if (matching.length !== 1) {
          if(candidate && txs.length) {stop();setResult({status:'timeout',txid:candidate,confirmed:false});}
          return;
        }
        const tx = matching[0];
        candidate = tx.txid;
        if (!tx.status?.confirmed) {
          setResult({ status: "polling", txid: tx.txid, confirmed: false });
          return;
        }
        stop();
        setResult({ status: "found", txid: tx.txid, confirmed: true });
      } catch {
        /* A provider failure is not payment success. Retry with backoff. */
      } finally {
        inFlight = false;
        if (active()) schedule();
      }
    };
    function schedule() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void tick(), candidate ? 30000 : 15000);
    }
    const resume = () => {
      if (!document.hidden) {
        if (timer) clearTimeout(timer);
        void tick();
      }
    };
    stopRef.current = () => {
      if (timer) clearTimeout(timer);
      abort.abort();
    };
    void tick();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
    };
  }, [enabled, recipientBtcAddress, expectedAmountBtc, intent, stop]);
  return { ...result, stop, markManualSend };
}
