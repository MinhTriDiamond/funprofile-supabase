// @ts-ignore Deno types
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
// @ts-ignore Deno types
import {
  decodeFunctionData, decodeFunctionResult, encodeAbiParameters, encodeFunctionData, keccak256, stringToBytes, toBytes,
} from "https://esm.sh/viem@2.38.6";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-lucky-indexer-secret",
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

export const BSC_CHAIN_ID = 56;
export const USDT_ADDRESS = "0x55d398326f99059fF775485246999027B3197955";
export const CAMLY_ADDRESS = "0x0910320181889feFDE0BB1Ca63962b0A8882e413";
export const USDT_DECIMALS = 18;
export const CAMLY_DECIMALS = 3;

// Danh sách 37 thành viên LoveHUB (sheet Điểm danh Love House, 31/12/2026; Trí bổ sung Cha và Bé Ly đầu danh sách 01/01/2027).
// Khớp src/lib/loveHubMembers.ts; sửa ở đó thì sửa cả ở đây.
export const LOVEHUB_MEMBER_USERNAMES = new Set([
  "father","camlyd","leminhtri","angelquangvu","angeltotam","angelquan","angelthuongchieu",
  "angelthanhtien","angeldieungoc","angellam","khanhvy","angelanhnguyet",
  "angelhappy","angelqueanh","angelhoangtydo","angelhoangkim","angelhuynhtydo",
  "angelgiau","angelthanhtinh","angelthuha","angelhuukiet","angelnguyenhoa",
  "angelhoaian","angelkimngan","angelkhanhi","angelaivan","angel_thuytram",
  "angelthutrang","kieuphias","angelutopia","angelthuhuyen","angelnguyenloan",
  "angeltriduc","caodinhlam","thanhnghiado","angelbachviet","votiphucoin",
]);
export const normalizeUsername = (v?: string | null) =>
  (v || "").trim().replace(/^@/, "").toLowerCase();
export const isLoveHubMember = (username?: string | null) =>
  LOVEHUB_MEMBER_USERNAMES.has(normalizeUsername(username));

// Bé Gấu thật là tài khoản cũ wallet_d7242f38lw2k, ví đuôi 89a2a. Username
// angelhuukiet từng bị một tài khoản mới ví đuôi 089 giữ nhầm, nên phía máy
// chủ kiểm tra cả mã tài khoản: tài khoản nhầm không mở được bao LoveHUB,
// tài khoản Bé Gấu cũ mở được dù username lưu trong database chưa sửa gốc.
export const ANGEL_HUU_KIET_CANONICAL_USER_ID = "018c6aa1-a3ba-4bbd-b07c-1c1d6146b740";
export const ANGEL_HUU_KIET_WRONG_USER_ID = "ce0b52c6-cd6f-4978-9ab7-6d36562bb49a";
export const isLoveHubMemberIdentity = (
  username?: string | null,
  userId?: string | null,
) => {
  if (userId === ANGEL_HUU_KIET_WRONG_USER_ID) return false;
  if (userId === ANGEL_HUU_KIET_CANONICAL_USER_ID) return true;
  return isLoveHubMember(username);
};

export const GIFT_REGISTRATION_REQUIRED_MESSAGE =
  "Hãy đăng ký/hoàn tất tài khoản trước khi nhận quà";

// Hồ sơ wallet-first chưa liên kết/xác thực email có account_status=limited
// và reward_locked=true. Hồ sơ tạm đó chỉ được xem fun.rich; không được bấm
// nhận Bao Lì Xì, không cấp voucher và không ghi biên nhận/Honor/Connector
// qua fun.rich cho tới khi hoàn tất đăng ký. 37 LoveHUB/Bé Gấu thật/@father/
// @camlyd luôn được nhận; tài khoản nhầm ví đuôi 089 và tài khoản bị cấm
// luôn bị chặn.
// deno-lint-ignore no-explicit-any
export function isGiftEligibleProfile(profile: any): boolean {
  if (!profile?.id) return false;
  if (profile.id === ANGEL_HUU_KIET_WRONG_USER_ID) return false;
  if (profile.is_banned) return false;
  if (
    isLoveHubMemberIdentity(profile.username, profile.id) ||
    isLoveHubMemberIdentity(profile.username_normalized, profile.id)
  ) return true;
  if (profile.account_status === "limited") return false;
  if (profile.reward_locked === true) return false;
  if (
    profile.signup_method === "wallet" &&
    !(profile.account_status === "active" && profile.reward_locked === false)
  ) return false;
  return !profile.account_status || profile.account_status === "active";
}

// deno-lint-ignore no-explicit-any
export function serviceClient(): any {
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = (Deno.env.get("SUPABASE_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!;
  return createClient(url, key);
}
export const escrowAddress = (): string | null => {
  const v = Deno.env.get("LUCKY_ENVELOPE_ESCROW_ADDRESS") || "";
  return /^0x[a-fA-F0-9]{40}$/.test(v) && !/^0x0{40}$/i.test(v) ? v.toLowerCase() : null;
};
export const escrowEnabled = () => Deno.env.get("LUCKY_ENVELOPE_REAL_ENABLED") === "true";
export const finalityConfirmations = () =>
  Math.max(1, Number(Deno.env.get("LUCKY_ENVELOPE_FINALITY_CONFIRMATIONS") || 15) || 15);
export const recordConfirmations = () =>
  Math.max(1, Number(Deno.env.get("LUCKY_ENVELOPE_RECORD_CONFIRMATIONS") || 3) || 3);
export const minAccountAgeHours = () =>
  Math.max(0, Number(Deno.env.get("LUCKY_ENVELOPE_MIN_ACCOUNT_AGE_HOURS") ?? 24) || 0);
export const rpcUrl = () =>
  Deno.env.get("LUCKY_ENVELOPE_BSC_RPC_URL") || "https://bsc-dataseed.binance.org";

export async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(rpcUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`rpc_http_${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(`rpc_error_${data.error.code ?? ""}`);
  return data.result as T;
}
export const hexToBigInt = (v: string) => BigInt(v);
export const topicAddress = (topic: string) => `0x${topic.slice(-40)}`.toLowerCase();
export const wordAt = (data: string, index: number) =>
  BigInt(`0x${data.replace(/^0x/, "").slice(index * 64, index * 64 + 64) || "0"}`);

export const ROUND_CREATED_TOPIC = keccak256(stringToBytes("RoundCreated(uint256,address,uint32,uint256,uint256,uint64)"));
export const CLAIMED_TOPIC = keccak256(stringToBytes("Claimed(uint256,address,uint256,uint256)"));
export const REFUNDED_TOPIC = keccak256(stringToBytes("Refunded(uint256,address,uint256,uint256)"));
export const TRANSFER_TOPIC = keccak256(stringToBytes("Transfer(address,address,uint256)"));

export const ESCROW_READ_ABI = [
  { type: "function", name: "rounds", stateMutability: "view",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [
      { name: "sender", type: "address" }, { name: "usdtToken", type: "address" },
      { name: "camlyToken", type: "address" }, { name: "totalUsdt", type: "uint256" },
      { name: "totalCamly", type: "uint256" }, { name: "remainingUsdt", type: "uint256" },
      { name: "remainingCamly", type: "uint256" }, { name: "envelopeCount", type: "uint32" },
      { name: "claimedCount", type: "uint32" }, { name: "expiresAt", type: "uint64" },
      { name: "scope", type: "uint8" }, { name: "metadataHash", type: "bytes32" },
      { name: "refunded", type: "bool" }] },
  { type: "function", name: "voucherSigner", stateMutability: "view", inputs: [],
    outputs: [{ name: "", type: "address" }] },
  { type: "function", name: "paused", stateMutability: "view", inputs: [],
    outputs: [{ name: "", type: "bool" }] },
] as const;

export async function readEscrowRound(escrow: string, roundId: bigint) {
  const data = encodeFunctionData({ abi: ESCROW_READ_ABI, functionName: "rounds", args: [roundId] });
  const result = await rpc<string>("eth_call", [{ to: escrow, data }, "latest"]);
  const decoded = decodeFunctionResult({ abi: ESCROW_READ_ABI, functionName: "rounds", data: result as `0x${string}` }) as unknown as unknown[];
  return {
    sender: String(decoded[0]).toLowerCase(), usdtToken: String(decoded[1]).toLowerCase(),
    camlyToken: String(decoded[2]).toLowerCase(), totalUsdt: decoded[3] as bigint,
    totalCamly: decoded[4] as bigint, remainingUsdt: decoded[5] as bigint,
    remainingCamly: decoded[6] as bigint, envelopeCount: Number(decoded[7]),
    claimedCount: Number(decoded[8]), expiresAt: decoded[9] as bigint,
    scope: Number(decoded[10]), metadataHash: String(decoded[11]).toLowerCase(),
    refunded: Boolean(decoded[12]),
  };
}
export async function readVoucherSigner(escrow: string): Promise<string> {
  const data = encodeFunctionData({ abi: ESCROW_READ_ABI, functionName: "voucherSigner" });
  const result = await rpc<string>("eth_call", [{ to: escrow, data }, "latest"]);
  return String(decodeFunctionResult({ abi: ESCROW_READ_ABI, functionName: "voucherSigner", data: result as `0x${string}` })).toLowerCase();
}

/** Chia nguyên tử khớp src/lib/luckyEnvelopeReal.ts splitExact.
 * Ngẫu nhiên giới hạn 50%–150% trung bình cho mọi bao, kể cả bao cuối. */
export function splitExact(total: bigint, count: number, lucky = false, seed = 1): bigint[] {
  if (count <= 0 || total <= 0n) return Array.from({ length: Math.max(0, count) }, () => 0n);
  if (!lucky) {
    const base = total / BigInt(count);
    const remainder = total % BigInt(count);
    return Array.from({ length: count }, (_, i) => base + (BigInt(i) < remainder ? 1n : 0n));
  }
  let state = seed >>> 0 || 1;
  const rand = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  const avgFloor = total / BigInt(count);
  const low = avgFloor / 2n;
  const high = avgFloor + avgFloor / 2n + 1n;
  const out: bigint[] = [];
  let remaining = total;
  for (let i = 0; i < count; i++) {
    const slotsLeft = count - i;
    if (slotsLeft === 1) { out.push(remaining); break; }
    let min = low;
    let max = high;
    const feasibleMin = remaining - high * BigInt(slotsLeft - 1);
    const feasibleMax = remaining - low * BigInt(slotsLeft - 1);
    if (feasibleMin > min) min = feasibleMin;
    if (feasibleMax < max) max = feasibleMax;
    if (max < min) max = min;
    const span = max - min;
    const amount = span > 0n ? min + span * BigInt(Math.floor(rand() * 1000000)) / 1000000n : min;
    out.push(amount); remaining -= amount;
  }
  return out;
}

export function metadataHash(input: {
  scope: string; splitMode: string; wish: string; seed: number; senderId: string;
}): string {
  const payload = JSON.stringify({
    v: 1, scope: input.scope, split: input.splitMode, wish: input.wish,
    seed: input.seed >>> 0, senderId: input.senderId,
  });
  return keccak256(stringToBytes(payload)).toLowerCase();
}
export const profileIdHash = (profileId: string) => keccak256(toBytes(profileId)).toLowerCase();

/**
 * Hash voucher khớp contract claimWithVoucher:
 * keccak256(abi.encode(escrow, chainId, roundId, recipient, profileIdHash,
 * usdt, camly, nonce, deadline)); signer ký raw hash này (EIP-191 prefix
 * do signMessage raw tự thêm, contract tự cộng prefix khi ecrecover).
 */
export function voucherInnerHash(input: {
  escrow: string; roundId: bigint; recipient: string; profileHash: string;
  usdtRaw: bigint; camlyRaw: bigint; nonce: bigint; deadline: bigint;
}): `0x${string}` {
  const encoded = encodeAbiParameters(
    [{ type: "address" }, { type: "uint256" }, { type: "uint256" }, { type: "address" },
     { type: "bytes32" }, { type: "uint256" }, { type: "uint256" }, { type: "uint256" },
     { type: "uint64" }],
    [input.escrow as `0x${string}`, BigInt(BSC_CHAIN_ID), input.roundId,
     input.recipient as `0x${string}`, input.profileHash as `0x${string}`,
     input.usdtRaw, input.camlyRaw, input.nonce, input.deadline],
  );
  return keccak256(encoded);
}

/** raw -> chuỗi thập phân human (formatUnits không qua Number). */
export function formatRaw(raw: string, decimals: number): string {
  const value = BigInt(raw || "0");
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const fraction = (value % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}
export const humanAmount = (raw: string, decimals: number) => Number(formatRaw(raw, decimals));

// deno-lint-ignore no-explicit-any
export async function requireUser(req: Request, supabase: any) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const { data, error } = await supabase.auth.getUser(auth.slice(7));
  return error ? null : data.user;
}
// deno-lint-ignore no-explicit-any
export async function getProfile(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles")
    .select("id,username,username_normalized,full_name,display_name,avatar_url,created_at,is_banned,reward_status,account_status,signup_method,reward_locked,public_wallet_address,external_wallet_address,login_wallet_address,wallet_address")
    .eq("id", userId).maybeSingle();
  return data;
}
// Ưu tiên ví liên kết khớp useLinkedWallet: external > public > login > wallet.
// deno-lint-ignore no-explicit-any
export function linkedWallet(profile: any): string | null {
  const v = profile?.external_wallet_address || profile?.public_wallet_address ||
    profile?.login_wallet_address || profile?.wallet_address || null;
  return v && /^0x[a-fA-F0-9]{40}$/.test(v) ? String(v).toLowerCase() : null;
}
export interface ChainLog {
  address: string; topics: string[]; data: string;
  blockNumber: string; transactionHash: string; logIndex: string;
}
export interface ChainReceipt {
  status: string; from: string; to: string | null; blockNumber: string; logs: ChainLog[];
}
export async function getReceipt(txHash: string): Promise<ChainReceipt | null> {
  return await rpc<ChainReceipt | null>("eth_getTransactionReceipt", [txHash]);
}
export async function latestBlock(): Promise<bigint> {
  return hexToBigInt(await rpc<string>("eth_blockNumber", []));
}
export const confirmationsOf = (receiptBlock: bigint, latest: bigint) =>
  latest >= receiptBlock ? Number(latest - receiptBlock + 1n) : 0;

export const ESCROW_CREATE_ABI = [
  { type: "function", name: "createRound", stateMutability: "nonpayable",
    inputs: [
      { name: "totalUsdt", type: "uint256" }, { name: "totalCamly", type: "uint256" },
      { name: "envelopeCount", type: "uint32" }, { name: "expiresAt", type: "uint64" },
      { name: "scope", type: "uint8" }, { name: "metadataHash", type: "bytes32" },
      { name: "recipients", type: "address[]" }, { name: "usdtAmounts", type: "uint256[]" },
      { name: "camlyAmounts", type: "uint256[]" }],
    outputs: [{ name: "roundId", type: "uint256" }] },
] as const;

/** Đọc calldata createRound từ chain để đăng ký preselected không tin client. */
export async function readCreateRoundCall(txHash: string) {
  const tx = await rpc<{ input: string; to: string | null; from: string } | null>(
    "eth_getTransactionByHash", [txHash]);
  if (!tx?.input) return null;
  const decoded = decodeFunctionData({ abi: ESCROW_CREATE_ABI, data: tx.input as `0x${string}` });
  if (decoded.functionName !== "createRound") return null;
  const [totalUsdt, totalCamly, envelopeCount, expiresAt, scope, metadataHash, recipients, usdtAmounts, camlyAmounts] = decoded.args;
  return {
    to: (tx.to || "").toLowerCase(), from: tx.from.toLowerCase(),
    totalUsdt, totalCamly, envelopeCount: Number(envelopeCount), expiresAt,
    scope: Number(scope), metadataHash: String(metadataHash).toLowerCase(),
    recipients: recipients.map((x: string) => x.toLowerCase()),
    usdtAmounts: [...usdtAmounts], camlyAmounts: [...camlyAmounts],
  };
}
