import { parseUnits } from 'viem';

export const LUCKY_ENVELOPE_CHAIN_ID = 56; // BSC mainnet; vẫn khóa bằng cờ + địa chỉ escrow đã test.
export const LUCKY_ENVELOPE_TOKENS = {
  USDT: { symbol: 'USDT', decimals: 18, mainnet: '0x55d398326f99059fF775485246999027B3197955' as const, address: '0x55d398326f99059fF775485246999027B3197955' as const },
  CAMLY: { symbol: 'CAMLY', decimals: 3, mainnet: '0x0910320181889feFDE0BB1Ca63962b0A8882e413' as const, address: '0x0910320181889feFDE0BB1Ca63962b0A8882e413' as const },
} as const;

/**
 * Cổng an toàn tiền thật: mặc định TẮT.
 * Chỉ bật sau khi contract escrow đã deploy, test số tiền nhỏ,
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
] as const;

export const ERC20_APPROVE_ABI = [
  { type:'function', name:'approve', stateMutability:'nonpayable',
    inputs:[{name:'spender',type:'address'},{name:'amount',type:'uint256'}],
    outputs:[{name:'',type:'bool'}] },
] as const;

export function parseTokenAmount(value: string, decimals: number): bigint {
  const clean = value.trim().replace(/\s/g,'').replace(',','.');
  if (!/^\d+(\.\d+)?$/.test(clean)) return 0n;
  try { return parseUnits(clean, decimals); } catch { return 0n; }
}

/** Chia nguyên tử chính xác: tổng các bao luôn bằng tổng escrow, không mất phần dư. */
export function splitExact(total: bigint, count: number, lucky = false, seed = 1): bigint[] {
  if (count <= 0 || total <= 0n) return Array.from({length: Math.max(0,count)}, () => 0n);
  if (!lucky) {
    const base = total / BigInt(count);
    const remainder = total % BigInt(count);
    return Array.from({length:count}, (_,i) => base + (BigInt(i) < remainder ? 1n : 0n));
  }
  // Ngẫu nhiên có giới hạn 50%–150% mức trung bình; bao cuối nhận phần còn lại.
  // Seed chỉ dùng cho bản thử; bản thật phải chốt seed/cam kết trước escrow và công bố để kiểm chứng.
  let state = seed >>> 0 || 1;
  const rand = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  const out: bigint[] = [];
  let remaining = total;
  for (let i=0;i<count;i++) {
    if (i === count-1) { out.push(remaining); break; }
    const slotsLeft = BigInt(count-i);
    const avg = remaining / slotsLeft;
    const min = avg / 2n;
    const max = avg + avg / 2n;
    const span = max > min ? Number(max-min > 1000000n ? 1000000n : max-min) : 0;
    let amount = min + (span ? (max-min) * BigInt(Math.floor(rand()*1000000)) / 1000000n : 0n);
    const reserve = min * (slotsLeft-1n);
    if (amount > remaining-reserve) amount = remaining-reserve;
    if (amount < 0n) amount = 0n;
    out.push(amount); remaining -= amount;
  }
  return out;
}
