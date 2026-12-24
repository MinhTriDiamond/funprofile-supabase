/**
 * Responsive font size for the big gift amount ("100.000 CAMLY").
 *
 * The amount must always fit on ONE line next to the coin logo, even on a
 * ~360px phone, and must never break mid-token ("CAM / LY"). The size scales
 * with viewport width and shrinks as the amount text gets longer, capped at
 * the desktop size so large screens keep the luxurious look.
 */
export function giftAmountFontSize(amountText: string, maxPx = 42): string {
  const length = Math.max(amountText.trim().length, 1);
  const vw = Math.min(11, 112 / length);
  return `clamp(16px, ${vw.toFixed(2)}vw, ${maxPx}px)`;
}
