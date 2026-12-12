export const MIN_SEND_USD = 0.01;

/**
 * Minimum send amount per token, in the token's own units.
 * Tokens listed here use this amount instead of the USD-value rule,
 * so their minimum does not move with the token price.
 */
export const MIN_SEND_AMOUNT_BY_TOKEN: Record<string, number> = {
  CAMLY: 1,
  // Vòng #18 (11/12/2026): mức tối thiểu riêng cho BTC là 0,0001 BTC (10.000 sats),
  // khớp mức sàn BTCB và trên mức bỏ dust 0,00001 BTC của máy quét BTC.
  // Vòng #20 (12/12/2026): hạ xuống 0,00001 BTC (1.000 sats, trên ngưỡng dust 546 sats)
  // để Trí đủ tiền test gửi với 0,00030675 BTC trong ví.
  BTC: 0.00001,
};

export interface MinSendValidation {
  valid: boolean;
  message?: string;
}

/**
 * Validate that a send/donation amount meets the minimum threshold.
 * @param amount - The token amount being sent
 * @param priceUSD - The token's USD price, or null if unknown
 * @param tokenSymbol - The token symbol (e.g. 'CAMLY'); tokens with a
 *   per-token minimum use that amount instead of the USD rule.
 */
export function validateMinSendValue(
  amount: number,
  priceUSD: number | null,
  tokenSymbol?: string
): MinSendValidation {
  if (amount <= 0) {
    return { valid: false };
  }

  const tokenMin =
    tokenSymbol !== undefined
      ? MIN_SEND_AMOUNT_BY_TOKEN[tokenSymbol.toUpperCase()]
      : undefined;
  if (tokenMin !== undefined) {
    if (amount < tokenMin) {
      return {
        valid: false,
        message: `Số lượng gửi tối thiểu là ${tokenMin} ${tokenSymbol}`,
      };
    }
    return { valid: true };
  }

  if (priceUSD === null || priceUSD === undefined) {
    return {
      valid: false,
      message: 'Chưa xác định được giá trị USD của token này',
    };
  }

  const usdValue = amount * priceUSD;

  if (usdValue < MIN_SEND_USD) {
    return {
      valid: false,
      message: `Giá trị gửi tối thiểu là ${MIN_SEND_USD} USD`,
    };
  }

  return { valid: true };
}
