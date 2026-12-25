/**
 * BTC server-side transaction verification — vòng #18 (11/12/2026).
 *
 * Vấn đề: record-donation trước đây tin hoàn toàn tx_hash + amount do client gửi
 * rồi ghi donation `status = 'confirmed'` ngay — client độc hại có thể gọi trực
 * tiếp với txid giả và ghi quà BTC không có thật.
 *
 * Helper này tự kiểm tra on-chain qua btcProviderManager (mempool.space rồi
 * blockstream.info, cache-first): tx phải tồn tại và tổng vout tới địa chỉ BTC
 * của người nhận phải đúng số tiền mong đợi (±2 sat, khớp luồng polling phía
 * client). Không tính tiền thừa (change): chỉ cộng vout tới địa chỉ người nhận.
 * Chấp nhận cả tx trong mempool (chưa confirmed) như luồng client hiện tại.
 *
 * Vòng #23 lớp 1: tx chỉ ở mempool được ghi trạng thái pending, chưa tính
 * bảng vinh danh và điểm sáng; đủ xác nhận theo chính sách giá trị mới
 * chuyển confirmed. Rủi ro RBF được chứa trong trạng thái pending.
 */
import { BtcProviderManager } from "./btcProviderManager.ts";
import { btcNormalizeAddress } from "./btcAddress.ts";
import { btcToSats } from "./btcAmount.ts";

/** Sai số cho phép khi so khớp số tiền (khớp luồng polling phía client). */
export const BTC_VERIFY_TOLERANCE_SATS = 2n;

export type BtcVerifyReason =
  | "invalid_txid"
  | "invalid_amount"
  | "tx_not_found"
  | "provider_unavailable"
  | "amount_mismatch"
  | "no_recipient_output";

export interface BtcVerifyResult {
  ok: boolean;
  reason?: BtcVerifyReason;
  /** Tổng vout tới địa chỉ người nhận (sats, dạng chuỗi để JSON-safe). */
  matchedSats?: string;
  /** Số tiền mong đợi (sats, dạng chuỗi). */
  expectedSats?: string;
  txid?: string;
  confirmed?: boolean;
  /** Địa chỉ input của giao dịch (người gửi thật trên chuỗi). */
  vinAddresses?: string[];
  /** Every input has a provider-resolved prevout address. */
  completeInputs?: boolean;
  /** Địa chỉ người nhận khớp đầu tiên. */
  recipientAddress?: string;
  blockHeight?: number;
  blockTime?: number;
}

export async function verifyBtcDonationTx(opts: {
  txid: string;
  /** Số tiền mong đợi, chuỗi BTC thập phân (VD "0.001"). */
  expectedAmountBtc: string;
  /** Địa chỉ BTC của người nhận (chính + phụ); helper tự chuẩn hoá. */
  expectedAddresses: string[];
  toleranceSats?: bigint;
  manager?: BtcProviderManager;
}): Promise<BtcVerifyResult> {
  const txid = (opts.txid ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(txid)) {
    return { ok: false, reason: "invalid_txid" };
  }

  let expectedSats: bigint;
  try {
    expectedSats = btcToSats(opts.expectedAmountBtc);
  } catch {
    return { ok: false, reason: "invalid_amount" };
  }
  if (expectedSats <= 0n) return { ok: false, reason: "invalid_amount" };

  const expectedSet = new Set(
    (opts.expectedAddresses ?? [])
      .map((a) => btcNormalizeAddress(a))
      .filter((a) => a.length > 0),
  );
  if (expectedSet.size === 0) return { ok: false, reason: "no_recipient_output" };

  const tolerance = opts.toleranceSats ?? BTC_VERIFY_TOLERANCE_SATS;
  const manager = opts.manager ?? new BtcProviderManager();

  let tx;
  try {
    tx = await manager.getTransaction(txid);
  } catch (e) {
    const msg = (e as Error)?.message ?? "";
    if (msg === "tx_not_found") return { ok: false, reason: "tx_not_found" };
    return { ok: false, reason: "provider_unavailable" };
  }

  let matched = 0n;
  let recipientAddress: string | undefined;
  for (const vout of tx.vout ?? []) {
    const addr = btcNormalizeAddress(vout?.scriptpubkey_address);
    if (!addr || !expectedSet.has(addr)) continue;
    if (!recipientAddress) recipientAddress = vout?.scriptpubkey_address;
    const v = vout?.value;
    if (typeof v === "number" && Number.isInteger(v) && v >= 0) matched += BigInt(v);
  }
  const vinAddresses = (tx.vin ?? [])
    .map((v) => v?.prevout?.scriptpubkey_address)
    .filter((a): a is string => typeof a === "string" && a.length > 0);

  const diff = matched >= expectedSats ? matched - expectedSats : expectedSats - matched;
  const base = {
    matchedSats: matched.toString(),
    expectedSats: expectedSats.toString(),
    txid,
    confirmed: tx.status?.confirmed ?? false,
    vinAddresses,
    completeInputs: (tx.vin?.length ?? 0) > 0 && (tx.vin ?? []).every((vin) => !!btcNormalizeAddress(vin?.prevout?.scriptpubkey_address)),
    recipientAddress,
    blockHeight: tx.status?.block_height,
    blockTime: tx.status?.block_time,
  };
  if (diff <= tolerance) return { ok: true, ...base };
  return { ok: false, reason: "amount_mismatch", ...base };
}
