export interface GiftRow {
  recipient_id: string;
  token_symbol: string;
  amount: string | number;
  created_at?: string | null;
  confirmed_at?: string | null;
}

/** Calendar date in Asia/Kuala_Lumpur, e.g. "2026-12-27". */
export function klDate(value: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

const TOKEN_ORDER = ["CAMLY", "USDT", "BNB", "FUN"];

/**
 * Aggregate gifts per recipient, summed per token.
 * Ái Vân 29/12/2026: the "Tặng:" line is only the gifts given on the day
 * the user registered / the connection matched (Asia/Kuala_Lumpur date),
 * not all-time gifts. Pass matchedAtByRecipient to apply that filter.
 */
export function aggregateGifts(
  rows: GiftRow[],
  matchedAtByRecipient?: Map<string, string>
): Map<string, Map<string, number>> {
  const byRecipient = new Map<string, Map<string, number>>();
  for (const row of rows) {
    if (matchedAtByRecipient) {
      const matchedAt = matchedAtByRecipient.get(row.recipient_id);
      const giftAt = row.confirmed_at ?? row.created_at;
      // 48h window around registration/matched (duyenle USDT 00:01 next
      // day counts; alexluong FUN 10 days later does not).
      if (!matchedAt || !giftAt || Math.abs(new Date(giftAt).getTime() - new Date(matchedAt).getTime()) > 48 * 3600 * 1000) continue;
    }
    const token = (row.token_symbol ?? "").toUpperCase();
    const amount = Number(row.amount);
    if (!row.recipient_id || !token || !Number.isFinite(amount) || amount <= 0) continue;
    const tokens = byRecipient.get(row.recipient_id) ?? new Map<string, number>();
    tokens.set(token, (tokens.get(token) ?? 0) + amount);
    byRecipient.set(row.recipient_id, tokens);
  }
  return byRecipient;
}

/** RPC gifts may be object {CAMLY:300000} or array [{token_symbol,total}]. */
export function normalizeGifts(gifts: unknown): Map<string, number> {
  const out = new Map<string, number>();
  const add = (token: unknown, amount: unknown) => {
    const t = String(token ?? "").toUpperCase();
    const n = Number(amount);
    if (t && Number.isFinite(n) && n > 0) out.set(t, (out.get(t) ?? 0) + n);
  };
  if (Array.isArray(gifts)) {
    for (const g of gifts as any[]) add(g?.token_symbol ?? g?.token, g?.total ?? g?.amount);
  } else if (gifts && typeof gifts === "object") {
    for (const [t, v] of Object.entries(gifts as Record<string, unknown>)) add(t, v);
  }
  return out;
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
  return sorted.filter(([, amount]) => Number.isFinite(amount) && amount > 0).map(([token, amount]) => `${formatGiftAmount(amount)} ${token}`).join(", ");
}

export interface ConnectionUserIdentity {
  username?: string | null;
  display_name?: string | null;
  full_name?: string | null;
}

/**
 * House/wallet accounts are not real users and never count as Connections
 * (Ái Vân 29/12/2026): LoveHUB / Love House / Sinh Hoạt / ví tổng /
 * ví tiêu dùng / ví quỹ accounts, e.g. @sinhhoatlovehouseycha.
 */
const NON_USER_PATTERNS = [
  "lovehub",
  "lovehouse",
  "sinhhoat",
  "vitong",
  "vitieudung",
  "viquy",
  "visinhhoat",
];

function normalizeIdentity(value?: string | null): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function isNonUserAccount(user?: ConnectionUserIdentity | null): boolean {
  // Missing identity is a data bug (e.g. duyenle), not a non-user account:
  // such connections stay visible; RPC backfills username from
  // migration_gap_signups.
  if (!user) return false;
  const fields = [user.username, user.display_name, user.full_name].map(normalizeIdentity);
  return fields.some((f) => NON_USER_PATTERNS.some((p) => f.includes(p)));
}

/**
 * Ái Vân 30/12/2026: no CAMLY in the first gift set does not count;
 * only CAMLY under 10.000 alone does not count. CAMLY from 10.000
 * alone counts; CAMLY under 10.000 with another token counts.
 * Self-chosen Connector (LOVE) has no gift set and still counts.
 * Missing username is a data bug and does not exclude a real user.
 */
export function countsAsUser(item: {
  token_symbol?: string;
  amount?: string | number;
  gifts?: Map<string, number> | Record<string, string | number> | null;
  new_user?: ConnectionUserIdentity | null;
}): boolean {
  if (isNonUserAccount(item.new_user)) return false;
  if ((item.token_symbol ?? "").toUpperCase() === "LOVE") return true;
  const get = (token: string) => {
    const v = item.gifts instanceof Map ? item.gifts.get(token) : item.gifts?.[token];
    return Number(v ?? 0);
  };
  const camly = get("CAMLY") || ((item.token_symbol ?? "").toUpperCase() === "CAMLY" ? Number(item.amount) : 0);
  if (!(camly > 0)) return false;
  if (camly >= 10000) return true;
  const entries = item.gifts instanceof Map ? [...item.gifts.entries()] : Object.entries(item.gifts ?? {});
  const hasOther = entries.some(([t, v]) => t.toUpperCase() !== "CAMLY" && Number(v) > 0)
    || ((item.token_symbol ?? "").toUpperCase() !== "CAMLY" && Number(item.amount) > 0);
  return hasOther;
}

/** Visible connections, newest first (same order as live), real users only. */
export function visibleConnections<
  T extends {
    matched_at: string;
    token_symbol?: string;
    amount?: string | number;
    gifts?: Map<string, number> | Record<string, string | number> | null;
    new_user?: ConnectionUserIdentity | null;
  }
>(items: T[]): T[] {
  return items
    .filter((it) => countsAsUser(it))
    .sort((a, b) => new Date(b.matched_at).getTime() - new Date(a.matched_at).getTime());
}

export interface GiftMemoRow {
  recipient_id: string;
  message?: string | null;
  created_at?: string | null;
  confirmed_at?: string | null;
}

/** Distinct gift messages per recipient within ±48h of matched. */
export function aggregateGiftMemos(
  rows: GiftMemoRow[],
  matchedAtByRecipient?: Map<string, string>
): Map<string, string> {
  const byRecipient = new Map<string, string[]>();
  for (const row of rows) {
    const message = (row.message ?? "").trim();
    if (!row.recipient_id || !message) continue;
    if (matchedAtByRecipient) {
      const matchedAt = matchedAtByRecipient.get(row.recipient_id);
      const giftAt = row.confirmed_at ?? row.created_at;
      if (!matchedAt || !giftAt || Math.abs(new Date(giftAt).getTime() - new Date(matchedAt).getTime()) > 48 * 3600 * 1000) continue;
    }
    const arr = byRecipient.get(row.recipient_id) ?? [];
    if (!arr.includes(message)) arr.push(message);
    byRecipient.set(row.recipient_id, arr);
  }
  return new Map([...byRecipient.entries()].map(([k, v]) => [k, v.join(" • ")]));
}

/** Merge gift maps taking max per token (same gift in RPC + fallback, no double count). */
export function mergeGiftsMax(a?: Map<string, number> | null, b?: Map<string, number> | null): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of [a, b]) if (m) for (const [t, v] of m) {
    const token = t.toUpperCase(); const n = Number(v);
    if (token && Number.isFinite(n) && n > 0) out.set(token, Math.max(out.get(token) ?? 0, n));
  }
  return out;
}
