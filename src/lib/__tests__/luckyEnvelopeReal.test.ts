import { describe, expect, it } from 'vitest';
import { parseTokenAmount, splitExact } from '../luckyEnvelopeReal';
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
  it('parse CAMLY 3 decimals và USDT 18 decimals', () => {
    expect(parseTokenAmount('1.5',3)).toBe(1500n);
    expect(parseTokenAmount('1.5',18)).toBe(1500000000000000000n);
    expect(parseTokenAmount('abc',18)).toBe(0n);
  });
});
