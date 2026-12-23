/**
 * Unit tests for btcGiftEffects (round #28): immediate post/message/
 * notification at detection, idempotent across writers and promotion,
 * no waiting-state wording in public content, retire on failure.
 *   bun test supabase/functions/_shared/btcGiftEffects.test.ts
 */
import { describe, expect, test } from "bun:test";
import {
  btcGiftEffectKey,
  buildGiftMessageContent,
  buildGiftPostContent,
  ensureBtcGiftEffects,
  retireBtcGiftEffects,
} from "./btcGiftEffects.ts";

type Row = Record<string, any>;

class Query {
  filters: Array<(r: Row) => boolean> = [];
  op: "select" | "insert" | "update" = "select";
  payload: Row | Row[] | null = null;
  limitN: number | null = null;
  constructor(private db: FakeDb, private table: string) {}
  select() { return this; }
  insert(payload: Row | Row[]) { this.op = "insert"; this.payload = payload; return this; }
  update(payload: Row) { this.op = "update"; this.payload = payload; return this; }
  eq(col: string, val: unknown) {
    this.filters.push((r) => getCol(r, col) === val);
    return this;
  }
  is(col: string, val: unknown) {
    this.filters.push((r) => (getCol(r, col) ?? null) === val);
    return this;
  }
  in(col: string, vals: unknown[]) {
    this.filters.push((r) => vals.includes(getCol(r, col)));
    return this;
  }
  order() { return this; }
  limit(n: number) { this.limitN = n; return this; }
  rows(): Row[] {
    let out = (this.db.tables[this.table] ?? []).filter((r) =>
      this.filters.every((f) => f(r))
    );
    if (this.limitN !== null) out = out.slice(0, this.limitN);
    return out;
  }
  exec(): { data: any; error: any } {
    const table = (this.db.tables[this.table] ??= []);
    if (this.op === "insert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload!];
      const inserted: Row[] = [];
      for (const item of items) {
        const key = item.metadata?.btc_gift_effect_key;
        if (
          key && table.some((r) =>
            r.metadata?.btc_gift_effect_key === key && !r.deleted_at
          )
        ) {
          return { data: null, error: { code: "23505", message: "duplicate key" } };
        }
        const row = { id: `${this.table}-${++this.db.seq}`, created_at: "2026-12-23T00:00:00Z", ...item };
        table.push(row);
        inserted.push(row);
      }
      return { data: inserted, error: null };
    }
    if (this.op === "update") {
      const hit = this.rows();
      for (const r of hit) Object.assign(r, this.payload);
      return { data: hit, error: null };
    }
    return { data: this.rows(), error: null };
  }
  async single() {
    const { data, error } = this.exec();
    if (error) return { data: null, error };
    return { data: Array.isArray(data) ? data[0] ?? null : data, error: null };
  }
  async maybeSingle() {
    const { data, error } = this.exec();
    if (error) return { data: null, error };
    return { data: Array.isArray(data) ? data[0] ?? null : data, error: null };
  }
  then(resolve: (v: { data: any; error: any }) => void) {
    resolve(this.exec());
  }
}

function getCol(row: Row, col: string): unknown {
  if (col.startsWith("metadata->>")) return row.metadata?.[col.slice(11)] ?? null;
  return row[col] ?? null;
}

class FakeDb {
  seq = 0;
  tables: Record<string, Row[]> = {};
  from(table: string) { return new Query(this, table); }
  async rpc(name: string, args: Row) {
    if (name !== "append_donation_to_snapshot") {
      return { data: null, error: { message: "unknown rpc" } };
    }
    const d = this.tables.donations.find((r) => r.id === args.p_donation_id);
    const snap = (this.tables.unified_transactions_snapshot ??= []);
    if (d?.recipient_id && !snap.some((r) => r.source_id === d.id && r.direction === "in")) {
      snap.push({
        id: `snap-${++this.seq}`, source_table: "donations", source_id: d.id,
        direction: "in", user_id: d.recipient_id, counterparty_user_id: d.sender_id,
        tx_hash: d.tx_hash, status: d.status,
      });
    }
    if (d?.sender_id && !snap.some((r) => r.source_id === d.id && r.direction === "out")) {
      snap.push({
        id: `snap-${++this.seq}`, source_table: "donations", source_id: d.id,
        direction: "out", user_id: d.sender_id, counterparty_user_id: d.recipient_id,
        tx_hash: d.tx_hash, status: d.status,
      });
    }
    return { data: null, error: null };
  }
}

const TX = "a".repeat(64);
function seed(status = "pending", sender: string | null = "sender-1") {
  const db = new FakeDb();
  db.tables.profiles = [
    { id: "sender-1", username: "senderone", display_name: "Sender One" },
    { id: "recipient-1", username: "recipientone", display_name: "Recipient One" },
  ];
  db.tables.donations = [{
    id: "donation-1", sender_id: sender, recipient_id: "recipient-1",
    amount: "0.00003", tx_hash: TX, status, message: "Chúc mừng bạn",
    is_external: sender === null, sender_address: "bc1qsender",
    post_id: null, message_id: null, conversation_id: null, chain_id: 0,
    light_score_earned: 0,
  }];
  db.tables.posts = [];
  db.tables.messages = [];
  db.tables.notifications = [];
  db.tables.conversations = [];
  db.tables.conversation_participants = [];
  db.tables.unified_transactions_snapshot = [];
  return db;
}

describe("btcGiftEffects wording", () => {
  test("public content carries no waiting-state wording", () => {
    const post = buildGiftPostContent("senderone", "Recipient One", "0.00003", "Hi", true);
    const msg = buildGiftMessageContent("senderone", "0.00003", TX, "Hi");
    for (const text of [post, msg]) {
      expect(text.toLowerCase()).not.toContain("pending");
      expect(text).not.toContain("đang chờ");
      expect(text).not.toContain("chờ xác nhận");
    }
    expect(post).toContain("0.00003 BTC");
  });
  test("effect key is tx plus recipient, lowercased", () => {
    expect(btcGiftEffectKey("AB".repeat(32), "r1")).toBe(`btc:${"ab".repeat(32)}:r1`);
  });
});

describe("ensureBtcGiftEffects", () => {
  test("pending gift gets post, message, notification and history at once", async () => {
    const db = seed("pending");
    const r = await ensureBtcGiftEffects(db, "donation-1");
    expect(r.errors).toEqual([]);
    expect(r.created).toEqual({ post: true, message: true, notification: true });
    expect(db.tables.posts).toHaveLength(1);
    expect(db.tables.posts[0].visibility).toBe("public");
    expect(db.tables.posts[0].content).not.toContain("pending");
    expect(db.tables.messages).toHaveLength(1);
    expect(db.tables.notifications).toHaveLength(1);
    expect(db.tables.unified_transactions_snapshot).toHaveLength(2);
    expect(db.tables.unified_transactions_snapshot.every((x) => x.status === "pending")).toBe(true);
    // Internal state untouched: still pending, zero light score.
    expect(db.tables.donations[0].status).toBe("pending");
    expect(db.tables.donations[0].light_score_earned).toBe(0);
    expect(db.tables.donations[0].post_id).toBe(r.postId);
    expect(db.tables.donations[0].message_id).toBe(r.messageId);
  });

  test("second writer and promotion create no duplicates", async () => {
    const db = seed("pending");
    await ensureBtcGiftEffects(db, "donation-1");
    const again = await ensureBtcGiftEffects(db, "donation-1");
    expect(again.created).toEqual({ post: false, message: false, notification: false });
    db.tables.donations[0].status = "confirmed";
    const promoted = await ensureBtcGiftEffects(db, "donation-1");
    expect(promoted.created).toEqual({ post: false, message: false, notification: false });
    expect(db.tables.posts).toHaveLength(1);
    expect(db.tables.messages).toHaveLength(1);
    expect(db.tables.notifications).toHaveLength(1);
    expect(db.tables.unified_transactions_snapshot.every((x) => x.status === "confirmed")).toBe(true);
  });

  test("notification is repaired even when the post already exists", async () => {
    const db = seed("confirmed");
    await ensureBtcGiftEffects(db, "donation-1");
    db.tables.notifications = [];
    db.tables.messages = [];
    db.tables.donations[0].message_id = null;
    const r = await ensureBtcGiftEffects(db, "donation-1");
    expect(r.created.post).toBe(false);
    expect(r.created.message).toBe(true);
    expect(r.created.notification).toBe(true);
    expect(db.tables.posts).toHaveLength(1);
  });

  test("external gift posts without a message, claim repairs sender", async () => {
    const db = seed("pending", null);
    const r = await ensureBtcGiftEffects(db, "donation-1");
    expect(r.created.post).toBe(true);
    expect(r.created.message).toBe(false);
    expect(r.created.notification).toBe(true);
    expect(db.tables.posts[0].content).toContain("Ví ngoài");
    db.tables.donations[0].sender_id = "sender-1";
    db.tables.donations[0].is_external = false;
    const claimed = await ensureBtcGiftEffects(db, "donation-1");
    expect(claimed.created.post).toBe(false);
    expect(claimed.created.message).toBe(true);
    expect(claimed.created.notification).toBe(false);
    expect(db.tables.posts).toHaveLength(1);
    expect(db.tables.posts[0].gift_sender_id).toBe("sender-1");
    expect(db.tables.posts[0].content).toContain("@senderone");
    expect(db.tables.notifications[0].actor_id).toBe("sender-1");
    expect(db.tables.unified_transactions_snapshot).toHaveLength(2);
  });

  test("retire soft-deletes the post and fails the history rows", async () => {
    const db = seed("pending");
    await ensureBtcGiftEffects(db, "donation-1");
    db.tables.donations[0].status = "failed";
    const r = await retireBtcGiftEffects(db, "donation-1");
    expect(r.errors).toEqual([]);
    expect(r.retiredPostId).toBe(db.tables.posts[0].id);
    expect(db.tables.posts[0].deleted_at).toBeTruthy();
    expect(db.tables.unified_transactions_snapshot.every((x) => x.status === "failed")).toBe(true);
    const again = await ensureBtcGiftEffects(db, "donation-1");
    expect(again.postId).toBeNull();
    expect(db.tables.posts).toHaveLength(1);
  });
});
