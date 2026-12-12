/** Stateless authenticated BTC send intent. No DB/history changes. */
export interface BtcSendIntentPayload {
  v: 1;
  userId: string;
  recipientId: string;
  senderAddress: string;
  recipientAddress: string;
  amount: string;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
  baseline: string[];
}
const encoder = new TextEncoder();
function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
function decode(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}
async function key(secret: string) {
  // Separate this purpose from every other use of the server credential.
  const seed = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const derived = await crypto.subtle.sign("HMAC", seed, encoder.encode("FUN:btc-send-intent:v1"));
  return crypto.subtle.importKey("raw", derived, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}
export async function signBtcSendIntent(
  payload: BtcSendIntentPayload,
  secret: string,
): Promise<string> {
  const data = encoder.encode(JSON.stringify(payload));
  return `${encode(data)}.${encode(new Uint8Array(await crypto.subtle.sign("HMAC", await key(secret), data)))}`;
}
export async function readBtcSendIntent(
  token: string,
  secret: string,
  now = Date.now(),
): Promise<BtcSendIntentPayload | null> {
  try {
    if (typeof token !== "string" || token.length > 60000) return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const data = decode(parts[0]);
    if (!(await crypto.subtle.verify("HMAC", await key(secret), decode(parts[1]), data)))
      return null;
    const p = JSON.parse(new TextDecoder().decode(data)) as BtcSendIntentPayload;
    if (
      p.v !== 1 ||
      !p.userId ||
      !p.recipientId ||
      !p.senderAddress ||
      !p.recipientAddress ||
      !p.nonce ||
      !/^\d+(\.\d{1,8})?$/.test(p.amount) ||
      !Number.isSafeInteger(p.issuedAt) ||
      !Number.isSafeInteger(p.expiresAt) ||
      p.issuedAt > now ||
      p.expiresAt <= now ||
      p.expiresAt - p.issuedAt > 86400000 ||
      !Array.isArray(p.baseline) ||
      p.baseline.length > 500 ||
      p.baseline.some((id: string) => !/^[0-9a-f]{64}$/.test(id))
    )
      return null;
    return p;
  } catch {
    return null;
  }
}
/** A baseline must be obtained before opening the wallet; failures block preparing. */
export async function btcSendBaseline(address: string): Promise<string[]> {
  for (const base of ["https://mempool.space/api", "https://blockstream.info/api"]) {
    try {
      const rows = await Promise.all(
        ["/txs", "/txs/mempool"].map(async (suffix) => {
          const r = await fetch(`${base}/address/${encodeURIComponent(address)}${suffix}`, {
            signal: AbortSignal.timeout(8000),
            cache: "no-store",
          });
          if (!r.ok) throw new Error("provider");
          const data = await r.json();
          if (!Array.isArray(data)) throw new Error("provider");
          return data;
        }),
      );
      const ids = [...new Set(rows.flat().map((tx: { txid: string }) => tx.txid))];
      if (ids.length > 500 || ids.some((id) => !/^[0-9a-f]{64}$/.test(id)))
        throw new Error("baseline");
      return ids;
    } catch {
      /* fallback */
    }
  }
  throw new Error("Không lấy được dữ liệu Bitcoin để chuẩn bị yêu cầu gửi. Vui lòng thử lại.");
}
