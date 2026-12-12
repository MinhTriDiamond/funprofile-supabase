/** Verify a real Bitcoin transaction using exact satoshi and normalized addresses.
 * Confirmation is required by default. The normal gift endpoint additionally
 * supplies the signed intent's address, time window, exact amount and verified
 * sender. Administrative reconciliation remains explicit, never a client receipt.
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
  | "no_recipient_output"
  | "unconfirmed"
  | "stale_transaction"
  | "sender_mismatch";

export interface BtcVerifyResult {
  ok: boolean;
  reason?: BtcVerifyReason;
  /** Tổng vout tới địa chỉ người nhận (sats, dạng chuỗi để JSON-safe). */
  matchedSats?: string;
  /** Số tiền mong đợi (sats, dạng chuỗi). */
  expectedSats?: string;
  txid?: string;
  confirmed?: boolean;
  blockTime?: number;
}

export async function verifyBtcDonationTx(opts: {
  txid: string;
  /** Số tiền mong đợi, chuỗi BTC thập phân (VD "0.001"). */
  expectedAmountBtc: string;
  /** Địa chỉ BTC của người nhận (chính + phụ); helper tự chuẩn hoá. */
  expectedAddresses: string[];
  toleranceSats?: bigint;
  requireConfirmed?: boolean;
  notBefore?: number;
  expectedSenderAddress?: string;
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

  if (opts.requireConfirmed !== false && !tx.status?.confirmed) return { ok: false, reason: "unconfirmed" };
  if (opts.notBefore && (!tx.status?.block_time || tx.status.block_time < opts.notBefore))
    return { ok: false, reason: "stale_transaction" };
  if (opts.expectedSenderAddress) {
    const expected = btcNormalizeAddress(opts.expectedSenderAddress);
    // Strict single-owner QR flow: do not attribute CoinJoin/mixed-owner inputs.
    if (
      !tx.vin?.length ||
      tx.vin.some((input) => btcNormalizeAddress(input.prevout?.scriptpubkey_address) !== expected)
    )
      return { ok: false, reason: "sender_mismatch" };
  }
  let matched = 0n;
  for (const vout of tx.vout ?? []) {
    const addr = btcNormalizeAddress(vout?.scriptpubkey_address);
    if (!addr || !expectedSet.has(addr)) continue;
    const v = vout?.value;
    if (typeof v === "number" && Number.isInteger(v) && v >= 0) matched += BigInt(v);
  }

  const diff = matched >= expectedSats ? matched - expectedSats : expectedSats - matched;
  const base = {
    matchedSats: matched.toString(),
    expectedSats: expectedSats.toString(),
    txid,
    confirmed: tx.status?.confirmed ?? false,
    blockTime: tx.status?.block_time,
  };
  if (diff <= tolerance) return { ok: true, ...base };
  return { ok: false, reason: "amount_mismatch", ...base };
}
