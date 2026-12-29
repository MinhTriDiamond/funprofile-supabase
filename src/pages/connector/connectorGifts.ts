export interface GiftRow {
  recipient_id: string;
  token_symbol: string;
  amount: string | number;
}

const TOKEN_ORDER = ["CAMLY", "USDT", "BNB", "FUN"];

/** Aggregate all gifts per recipient, summed per token. */
export function aggregateGifts(rows: GiftRow[]): Map<string, Map<string, number>> {
  const byRecipient = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const token = (row.token_symbol ?? "").toUpperCase();
    const amount = Number(row.amount);
    if (!row.recipient_id || !token || !Number.isFinite(amount) || amount <= 0) continue;
    const tokens = byRecipient.get(row.recipient_id) ?? new Map<string, number>();
    tokens.set(token, (tokens.get(token) ?? 0) + amount);
    byRecipient.set(row.recipient_id, tokens);
  }
  return byRecipient;
}

export function formatGiftAmount(amount: number): string {
  return amount.toLocaleString("vi-VN", { maximumFractionDigits: 8 });
}

/** e.g. "300.000 CAMLY, 30 USDT, 0,003 BNB" */
export function formatGifts(tokens?: Map<string, number>): string {
  if (!tokens || tokens.size === 0) return "";
  const sorted = [...tokens.entries()].sort(([a], [b]) => {
    const ia = TOKEN_ORDER.indexOf(a);
    const ib = TOKEN_ORDER.indexOf(b);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return a.localeCompare(b);
  });
  return sorted.map(([token, amount]) => `${formatGiftAmount(amount)} ${token}`).join(", ");
}

/** Connections whose first gift was under 3.000 CAMLY do not count as users. */
export function countsAsUser(item: { token_symbol?: string; amount?: string | number }): boolean {
  if ((item.token_symbol ?? "").toUpperCase() !== "CAMLY") return true;
  return Number(item.amount) >= 3000;
}

/** Current-month connections, chronological, for numbering 1..N. */
export function currentMonthConnections<T extends { matched_at: string; token_symbol?: string; amount?: string | number }>(
  items: T[],
  now = new Date()
): T[] {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return items
    .filter((it) => new Date(it.matched_at).getTime() >= start && countsAsUser(it))
    .sort((a, b) => new Date(a.matched_at).getTime() - new Date(b.matched_at).getTime());
}
