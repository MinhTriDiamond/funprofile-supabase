import { Address } from "@scure/btc-signer";
import { formatUnits, parseUnits } from "viem";
import { btcNormalizeAddress } from "./btcOwnershipResolver";
export function btcSats(value: string): bigint {
  if (!/^\d+(\.\d{1,8})?$/.test(value))
    throw new Error("Nhập BTC dạng thập phân, tối đa 8 chữ số sau dấu chấm.");
  const sats = parseUnits(value, 8);
  if (sats <= 0n || sats > 21000000n * 100000000n) throw new Error("Số lượng BTC không hợp lệ.");
  return sats;
}
export function canonicalBtc(value: string): string {
  return formatUnits(btcSats(value), 8);
}
export function btcPaymentUri(address: string, amount: string): string {
  // Validate original case before normalization: mixed-case Bech32 must fail.
  const original = address.trim();
  try {
    Address().decode(original);
  } catch {
    throw new Error("Địa chỉ Bitcoin mainnet hoặc checksum không hợp lệ.");
  }
  const addr = btcNormalizeAddress(original);
  return `bitcoin:${addr}?amount=${canonicalBtc(amount)}`;
}
export interface BtcSendIntent {
  candidateTxid?: string;
  message?: string;
  postId?: string;
  token: string;
  ownerId: string;
  recipientId: string;
  recipientAddress: string;
  senderAddress: string;
  amount: string;
  issuedAt: number;
  expiresAt: number;
  baseline: string[];
}
