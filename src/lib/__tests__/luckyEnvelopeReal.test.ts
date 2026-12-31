import { describe, expect, it } from 'vitest';
import { LUCKY_ENVELOPE_ESCROW_ABI, LUCKY_ENVELOPE_ESCROW_ADDRESS, LUCKY_ENVELOPE_AUTO_ESCROW_READY, formatRawAmount, luckyEnvelopeMetadataHash, maxEnvelopesForScope, parseEnvelopeCount, parseTokenAmount, splitExact } from '../luckyEnvelopeReal';
describe('luckyEnvelopeReal', () => {
  it('chia đều giữ đúng tổng và phần dư', () => {
    expect(splitExact(100n,3)).toEqual([34n,33n,33n]);
  });
  it('chia may mắn giữ đúng tổng', () => {
    const xs=splitExact(1000000n,20,true,20261231);
    expect(xs).toHaveLength(20);
    expect(xs.reduce((a,b)=>a+b,0n)).toBe(1000000n);
    expect(xs.every(x=>x>0n)).toBe(true);
  });
  it('ngẫu nhiên 10.000 CAMLY cho 4 người cộng đúng tuyệt đối mọi seed', () => {
    for (let seed=1; seed<=200; seed++) {
      const xs=splitExact(10000000n,4,true,seed);
      expect(xs.reduce((a,b)=>a+b,0n)).toBe(10000000n);
      expect(xs.every(x=>x>0n)).toBe(true);
    }
  });
  it('parse CAMLY 3 decimals và USDT 18 decimals', () => {
    expect(parseTokenAmount('1.5',3)).toBe(1500n);
    expect(parseTokenAmount('1.5',18)).toBe(1500000000000000000n);
    expect(parseTokenAmount('abc',18)).toBe(0n);
  });
  it('parse tiền Việt Nam: chấm nghìn, phẩy thập phân', () => {
    expect(parseTokenAmount('10.000',3)).toBe(10000000n);
    expect(parseTokenAmount('1.000.000',3)).toBe(1000000000n);
    expect(parseTokenAmount('1,5',18)).toBe(1500000000000000000n);
    expect(parseTokenAmount('0,001',3)).toBe(1n);
    expect(parseTokenAmount('1.000,5',3)).toBe(1000500n);
    expect(parseTokenAmount('100',18)).toBe(100000000000000000000n);
    expect(parseTokenAmount('1,2345',3)).toBe(0n); // quá 3 decimals CAMLY: không đoán
    expect(parseTokenAmount('1.00.000',3)).toBe(0n);
    expect(parseTokenAmount('-5',18)).toBe(0n);
    expect(parseTokenAmount('',18)).toBe(0n);
  });
  it('số bao chỉ nguyên 1..999', () => {
    expect(parseEnvelopeCount('20')).toBe(20);
    expect(parseEnvelopeCount('999')).toBe(999);
    expect(parseEnvelopeCount('1000')).toBe(0);
    expect(parseEnvelopeCount('0')).toBe(0);
    expect(parseEnvelopeCount('2.5')).toBe(0);
    expect(parseEnvelopeCount('abc')).toBe(0);
  });
  it('ngẫu nhiên mọi bao trong 50%-150% trung bình', () => {
    for (let seed=1; seed<200; seed++) {
      const out=splitExact(10000n,4,true,seed);
      expect(out.reduce((a,b)=>a+b,0n)).toBe(10000n);
      out.forEach(v=>{expect(v).toBeGreaterThanOrEqual(1250n);expect(v).toBeLessThanOrEqual(3751n);});
    }
  });
  it('LoveHUB tối đa 35 bao, Trang chủ tối đa 999', () => {
    expect(maxEnvelopesForScope('lovehub')).toBe(35);
    expect(maxEnvelopesForScope('homepage')).toBe(999);
  });
  it('hiển thị raw không qua Number và metadata hash ổn định', () => {
    expect(formatRawAmount('1000000000',3)).toBe('1.000.000');
    expect(formatRawAmount('1500000000000000000',18)).toBe('1,5');
    const h = luckyEnvelopeMetadataHash({scope:'homepage',splitMode:'equal',wish:'x',seed:7,senderId:'u1'});
    expect(h).toMatch(/^0x[0-9a-f]{64}$/);
    expect(h).toBe(luckyEnvelopeMetadataHash({scope:'homepage',splitMode:'equal',wish:'x',seed:7,senderId:'u1'}));
    expect(h).not.toBe(luckyEnvelopeMetadataHash({scope:'lovehub',splitMode:'equal',wish:'x',seed:7,senderId:'u1'}));
  });
  it('tự động qua hộp khóa tiền thật khi chưa có cấu hình deploy/test', () => {
    expect(LUCKY_ENVELOPE_ESCROW_ADDRESS).toBeNull();
    expect(LUCKY_ENVELOPE_AUTO_ESCROW_READY).toBe(false);
  });
  it('ABI createRound khớp contract token cố định, không nhận token từ client', () => {
    const create = LUCKY_ENVELOPE_ESCROW_ABI.find((x) => x.type === 'function' && x.name === 'createRound');
    expect(create && 'inputs' in create ? create.inputs.map((x) => x.name) : []).toEqual([
      'totalUsdt','totalCamly','envelopeCount','expiresAt','scope','metadataHash',
      'recipients','usdtAmounts','camlyAmounts',
    ]);
  });
});
