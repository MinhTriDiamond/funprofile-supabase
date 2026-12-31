import { formatUnits, keccak256, parseUnits, stringToBytes } from 'viem';

export const LUCKY_ENVELOPE_CHAIN_ID = 56; // Escrow Trang chủ/LoveHUB trên BSC thật; vẫn khóa bằng cờ + địa chỉ bên dưới.
export const LUCKY_ENVELOPE_DIRECT_CHAIN_ID = 56; // Chọn người nhận: chuyển trực tiếp BSC thật.
export const LUCKY_ENVELOPE_TOKENS = {
  USDT: { symbol: 'USDT', decimals: 18, mainnet: '0x55d398326f99059fF775485246999027B3197955' as const, testnet: null },
  CAMLY: { symbol: 'CAMLY', decimals: 3, mainnet: '0x0910320181889feFDE0BB1Ca63962b0A8882e413' as const, testnet: null },
} as const;

/**
 * Cổng an toàn tiền thật: mặc định TẮT.
 * Chỉ bật sau khi contract escrow đã deploy testnet, test số tiền nhỏ,
 * audit/kiểm tra và bé Trí nghiệm thu duyệt. Địa chỉ lấy từ biến môi trường
 * công khai của bản dựng, không chứa secret.
 */
const configuredEscrow = import.meta.env.VITE_LUCKY_ENVELOPE_ESCROW_ADDRESS as string | undefined;
export const LUCKY_ENVELOPE_ESCROW_ADDRESS =
  import.meta.env.VITE_LUCKY_ENVELOPE_REAL_ENABLED === 'true' &&
  configuredEscrow && /^0x[a-fA-F0-9]{40}$/.test(configuredEscrow) && !/^0x0{40}$/i.test(configuredEscrow)
    ? (configuredEscrow as `0x${string}`)
    : null;

export const LUCKY_ENVELOPE_ESCROW_ABI = [
  { type:'function', name:'createRound', stateMutability:'nonpayable',
    inputs:[
      {name:'totalUsdt',type:'uint256'},{name:'totalCamly',type:'uint256'},
      {name:'envelopeCount',type:'uint32'},{name:'expiresAt',type:'uint64'},
      {name:'scope',type:'uint8'},{name:'metadataHash',type:'bytes32'},
      {name:'recipients',type:'address[]'},{name:'usdtAmounts',type:'uint256[]'},
      {name:'camlyAmounts',type:'uint256[]'}],
    outputs:[{name:'roundId',type:'uint256'}] },
  { type:'function', name:'claimPreselected', stateMutability:'nonpayable',
    inputs:[{name:'roundId',type:'uint256'}], outputs:[] },
  { type:'function', name:'claimWithVoucher', stateMutability:'nonpayable',
    inputs:[{name:'roundId',type:'uint256'},{name:'profileIdHash',type:'bytes32'},
      {name:'usdtAmount',type:'uint256'},{name:'camlyAmount',type:'uint256'},
      {name:'nonce',type:'uint256'},{name:'deadline',type:'uint64'},{name:'signature',type:'bytes'}], outputs:[] },
  { type:'function', name:'refundExpired', stateMutability:'nonpayable',
    inputs:[{name:'roundId',type:'uint256'}], outputs:[] },
  { type:'event', name:'RoundCreated', inputs:[
    {name:'roundId',type:'uint256',indexed:true},{name:'sender',type:'address',indexed:true},
    {name:'envelopeCount',type:'uint32',indexed:false},{name:'totalUsdt',type:'uint256',indexed:false},
    {name:'totalCamly',type:'uint256',indexed:false},{name:'expiresAt',type:'uint64',indexed:false}] },
  { type:'event', name:'Claimed', inputs:[
    {name:'roundId',type:'uint256',indexed:true},{name:'recipient',type:'address',indexed:true},
    {name:'usdtAmount',type:'uint256',indexed:false},{name:'camlyAmount',type:'uint256',indexed:false}] },
  { type:'event', name:'Refunded', inputs:[
    {name:'roundId',type:'uint256',indexed:true},{name:'sender',type:'address',indexed:true},
    {name:'usdtAmount',type:'uint256',indexed:false},{name:'camlyAmount',type:'uint256',indexed:false}] },
] as const;

export const ERC20_READ_ABI = [
  { type:'function', name:'allowance', stateMutability:'view',
    inputs:[{name:'owner',type:'address'},{name:'spender',type:'address'}],
    outputs:[{name:'',type:'uint256'}] },
  { type:'function', name:'balanceOf', stateMutability:'view',
    inputs:[{name:'account',type:'address'}], outputs:[{name:'',type:'uint256'}] },
] as const;

/** Scope trên contract: 0 Trang chủ, 1 LoveHUB, 2 Chọn người nhận (preselected). */
export const LUCKY_ENVELOPE_SCOPE = { homepage: 0, lovehub: 1, preselected: 2 } as const;
export type LuckyEnvelopeScopeKey = keyof typeof LUCKY_ENVELOPE_SCOPE;
export const LUCKY_ENVELOPE_MAX_ENVELOPES = 999;
export const LUCKY_ENVELOPE_LOVEHUB_MAX_ENVELOPES = 37;
export const maxEnvelopesForScope = (scope: LuckyEnvelopeScopeKey) =>
  scope === 'lovehub' ? LUCKY_ENVELOPE_LOVEHUB_MAX_ENVELOPES : LUCKY_ENVELOPE_MAX_ENVELOPES;
export const LUCKY_ENVELOPE_EXPIRY_DAYS = 7;
export type LuckyEnvelopeDeliveryMode = 'manual' | 'auto-escrow';
export const LUCKY_ENVELOPE_AUTO_ESCROW_READY = Boolean(LUCKY_ENVELOPE_ESCROW_ADDRESS);
export const LUCKY_ENVELOPE_AUTO_ESCROW_LOCKED_MESSAGE =
  'Tự động qua hộp giữ tiền chưa mở tiền thật: cần ví đội deploy hộp, chạy dữ liệu, đặt cấu hình và test khoản nhỏ trước. Chưa ký, chưa trừ tiền.';

/** Số bao: chỉ số nguyên 1..999, không nhận thập phân/dấu. */
export function parseEnvelopeCount(value: string): number {
  const clean = String(value).trim().replace(/\s/g, '');
  if (!/^\d+$/.test(clean)) return 0;
  const n = Number(clean);
  return Number.isSafeInteger(n) && n >= 1 && n <= LUCKY_ENVELOPE_MAX_ENVELOPES ? n : 0;
}

/**
 * Cam kết metadata ghi lên chain (metadataHash). Backend tính lại đúng chuỗi
 * này từ wish/split/seed/scope/sender để suy ra số tiền từng bao, nên client
 * không tự bịa được số tiền bao sau khi đã escrow.
 */
export function luckyEnvelopeMetadataPayload(input: {
  scope: LuckyEnvelopeScopeKey; splitMode: 'equal' | 'lucky'; wish: string; seed: number; senderId: string;
}): string {
  return JSON.stringify({ v: 1, scope: input.scope, split: input.splitMode, wish: input.wish, seed: input.seed >>> 0, senderId: input.senderId });
}
export function luckyEnvelopeMetadataHash(input: Parameters<typeof luckyEnvelopeMetadataPayload>[0]): `0x${string}` {
  return keccak256(stringToBytes(luckyEnvelopeMetadataPayload(input)));
}

/** Hiển thị raw BigInt (chuỗi) theo kiểu Việt Nam, không qua Number. */
export function formatRawAmount(raw: string | bigint, decimals: number): string {
  let value: bigint;
  try { value = typeof raw === 'bigint' ? raw : BigInt(raw || '0'); } catch { return '0'; }
  const text = formatUnits(value, decimals);
  const [whole, fraction = ''] = text.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const trimmed = fraction.replace(/0+$/, '');
  return trimmed ? `${grouped},${trimmed}` : grouped;
}

export const ERC20_APPROVE_ABI = [
  { type:'function', name:'approve', stateMutability:'nonpayable',
    inputs:[{name:'spender',type:'address'},{name:'amount',type:'uint256'}],
    outputs:[{name:'',type:'bool'}] },
] as const;

/**
 * Parse tiền kiểu Việt Nam về raw BigInt, không qua Number:
 * - Dấu chấm là phân cách nghìn: "10.000" = 10000, "1.000.000" = 1000000.
 * - Dấu phẩy là thập phân: "1,5" = 1.5, "0,001" = 0.001, "1.000,5" = 1000.5.
 * - Một dấu chấm không đúng nhóm nghìn thì hiểu là thập phân: "1.5" = 1.5.
 * - Phần thập phân dài hơn decimals của token, hoặc ký tự lạ: trả 0n (không đoán).
 */
export function parseTokenAmount(value: string, decimals: number): bigint {
  const clean = String(value).trim().replace(/\s/g, '');
  if (!clean || !/^[0-9.,]+$/.test(clean)) return 0n;
  let normalized: string;
  if (clean.includes(',')) {
    const parts = clean.split(',');
    if (parts.length !== 2) return 0n;
    const [whole, fraction] = parts;
    if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(whole) || !/^\d+$/.test(fraction)) return 0n;
    if (whole.includes('.') && !/^\d{1,3}(\.\d{3})+$/.test(whole)) return 0n;
    normalized = `${whole.replace(/\./g, '')}.${fraction}`;
  } else if (clean.includes('.')) {
    if (/^\d{1,3}(\.\d{3})+$/.test(clean)) normalized = clean.replace(/\./g, '');
    else if (/^\d+\.\d+$/.test(clean)) normalized = clean;
    else return 0n;
  } else {
    if (!/^\d+$/.test(clean)) return 0n;
    normalized = clean;
  }
  const fraction = normalized.split('.')[1] ?? '';
  if (fraction.length > decimals) return 0n;
  try { return parseUnits(normalized, decimals); } catch { return 0n; }
}

/** Chia nguyên tử chính xác: tổng các bao luôn bằng tổng escrow, không mất phần dư. */
export function splitExact(total: bigint, count: number, lucky = false, seed = 1): bigint[] {
  if (count <= 0 || total <= 0n) return Array.from({length: Math.max(0,count)}, () => 0n);
  if (!lucky) {
    const base = total / BigInt(count);
    const remainder = total % BigInt(count);
    return Array.from({length:count}, (_,i) => base + (BigInt(i) < remainder ? 1n : 0n));
  }
  // Ngẫu nhiên có giới hạn 50%–150% mức trung bình cho MỌI bao, kể cả bao cuối.
  let state = seed >>> 0 || 1;
  const rand = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  const avgFloor = total / BigInt(count);
  const low = avgFloor / 2n;
  const high = avgFloor + avgFloor / 2n + 1n;
  const out: bigint[] = [];
  let remaining = total;
  for (let i=0;i<count;i++) {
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

export const ERC20_TRANSFER_ABI = [
  { type:'function', name:'transfer', stateMutability:'nonpayable',
    inputs:[{name:'to',type:'address'},{name:'amount',type:'uint256'}],
    outputs:[{name:'',type:'bool'}] },
] as const;
