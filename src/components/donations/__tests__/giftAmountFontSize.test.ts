import { describe, expect, it } from 'vitest';
import { giftAmountFontSize } from '../giftAmountFontSize';

const vwOf = (css: string) => Number(css.match(/([\d.]+)vw/)?.[1]);

describe('giftAmountFontSize', () => {
  it('scales down as the amount text grows so it stays on one line', () => {
    const a = vwOf(giftAmountFontSize('100.000 CAMLY'));
    const b = vwOf(giftAmountFontSize('999.999 CAMLY'));
    const c = vwOf(giftAmountFontSize('1.000.000 CAMLY'));
    expect(a).toBe(b);
    expect(c).toBeLessThan(a);
    // At a 360px phone the 13-char amount renders ~31px, the 15-char ~27px:
    // both fit beside the coin logo inside the ~322px card content width.
    expect((a / 100) * 360).toBeLessThanOrEqual(29);
    expect((c / 100) * 360).toBeLessThanOrEqual(29);
  });

  it('caps at the desktop size and never exceeds the vw ceiling', () => {
    expect(giftAmountFontSize('5 USDT')).toContain('42px');
    expect(giftAmountFontSize('5 USDT', 38)).toContain('38px');
    expect(vwOf(giftAmountFontSize('5 USDT'))).toBeLessThanOrEqual(11);
  });
});
