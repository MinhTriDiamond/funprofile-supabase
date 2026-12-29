import { describe, expect, it } from "vitest";
import { aggregateGifts, aggregateGiftMemos, countsAsUser, visibleConnections, formatGifts, normalizeGifts, mergeGiftsMax } from "../connectorGifts";

describe("connectorGifts", () => {
  it("aggregates all gifts per recipient and token", () => {
    const m = aggregateGifts([
      { recipient_id: "u1", token_symbol: "CAMLY", amount: "300000" },
      { recipient_id: "u1", token_symbol: "USDT", amount: "30" },
      { recipient_id: "u1", token_symbol: "BNB", amount: "0.003" },
      { recipient_id: "u1", token_symbol: "CAMLY", amount: "100000" },
    ]);
    expect(formatGifts(m.get("u1"))).toBe("400.000 CAMLY, 30 USDT, 0,003 BNB");
  });
  it("aggregates gifts within 48h of matched, incl. just after midnight", () => {
    const matched = new Map([["u1", "2026-12-27T15:21:00+08:00"]]);
    const m = aggregateGifts(
      [
        { recipient_id: "u1", token_symbol: "CAMLY", amount: "300000", confirmed_at: "2026-12-27T07:21:00Z" },
        { recipient_id: "u1", token_symbol: "USDT", amount: "30", confirmed_at: "2026-12-27T07:25:00Z" },
        { recipient_id: "u1", token_symbol: "BNB", amount: "0.003", confirmed_at: "2026-12-27T07:24:00Z" },
        // Later gifts do not count toward the "Tặng:" line.
        { recipient_id: "u1", token_symbol: "CAMLY", amount: "200000", confirmed_at: "2027-01-06T07:00:00Z" },
        { recipient_id: "u1", token_symbol: "USDT", amount: "4", confirmed_at: "2026-12-20T07:00:00Z" },
      ],
      matched
    );
    expect(formatGifts(m.get("u1"))).toBe("300.000 CAMLY, 30 USDT, 0,003 BNB");
  });
  it("excludes no CAMLY or only CAMLY under 10000 alone", () => {
    const u = { username: "realuser" };
    expect(countsAsUser({ token_symbol: "USDT", amount: "50", gifts: { USDT: 50 }, new_user: u })).toBe(false);
    expect(countsAsUser({ token_symbol: "CAMLY", amount: "9999", gifts: { CAMLY: 9999 }, new_user: u })).toBe(false);
    expect(countsAsUser({ token_symbol: "CAMLY", amount: "10000", gifts: { CAMLY: 10000 }, new_user: u })).toBe(true);
    expect(countsAsUser({ token_symbol: "CAMLY", amount: "99999", gifts: { CAMLY: 99999 }, new_user: u })).toBe(true);
    expect(countsAsUser({ token_symbol: "CAMLY", amount: "9999", gifts: { CAMLY: 9999, USDT: 2 }, new_user: u })).toBe(true);
    expect(countsAsUser({ token_symbol: "CAMLY", amount: "9999", gifts: { CAMLY: 9999, BNB: 0.004 }, new_user: u })).toBe(true);
    expect(countsAsUser({ token_symbol: "LOVE", amount: "0", new_user: u })).toBe(true);
  });
  it("keeps real users with missing username, excludes LoveHUB/house/wallet accounts", () => {
    const base = { token_symbol: "CAMLY", amount: "100000", gifts: { CAMLY: 100000, USDT: 4 } };
    expect(countsAsUser({ ...base, new_user: null })).toBe(true);
    expect(countsAsUser({ ...base, new_user: { username: null } })).toBe(true);
    expect(countsAsUser({ ...base, new_user: { username: "sinhhoatlovehouseycha", display_name: "SINH HOẠT LOVE HOUSE Ý CHA" } })).toBe(false);
    expect(countsAsUser({ ...base, new_user: { username: "lovehub_haoquangbachviet" } })).toBe(false);
    expect(countsAsUser({ ...base, new_user: { username: "vitonglovehubthinhvuong" } })).toBe(false);
    expect(countsAsUser({ ...base, new_user: { username: "vitieudunglovehubflow" } })).toBe(false);
    expect(countsAsUser({ ...base, new_user: { username: "viquy_lovehubtrungkien" } })).toBe(false);
    expect(countsAsUser({ ...base, new_user: { username: "visinhhoat_lovehub_happy" } })).toBe(false);
    expect(countsAsUser({ ...base, new_user: { username: "nguyenductung" } })).toBe(true);
  });
  it("keeps visible connections newest first, real users only", () => {
    const items = [
      { matched_at: "2026-12-02T00:00:00", token_symbol: "CAMLY", amount: "100000", gifts: { CAMLY: 100000, USDT: 4 }, new_user: { username: "a" } },
      { matched_at: "2026-11-30T00:00:00", token_symbol: "CAMLY", amount: "100000", gifts: { CAMLY: 100000, BNB: 0.004 }, new_user: { username: "b" } },
      { matched_at: "2026-12-01T00:00:00", token_symbol: "CAMLY", amount: "1000", new_user: { username: "c" } },
      { matched_at: "2026-12-27T00:00:00", token_symbol: "CAMLY", amount: "300000", gifts: { CAMLY: 300000, USDT: 30 }, new_user: { username: "d" } },
      { matched_at: "2026-12-26T00:00:00", token_symbol: "USDT", amount: "50", new_user: { username: "sinhhoatlovehouseycha" } },
      { matched_at: "2026-12-25T00:00:00", token_symbol: "CAMLY", amount: "100000", gifts: { CAMLY: 100000, USDT: 4 }, new_user: null },
    ];
    expect(visibleConnections(items).map((i) => i.matched_at.slice(0, 10)))
      .toEqual(["2026-12-27", "2026-12-25", "2026-12-02", "2026-11-30"]);
  });
  it("normalizes RPC gifts array and object, never NaN", () => {
    expect(formatGifts(normalizeGifts([
      { token_symbol: "CAMLY", total: 300000 },
      { token_symbol: "USDT", total: "30" },
      { token_symbol: "BNB", total: 0.003 },
    ]))).toBe("300.000 CAMLY, 30 USDT, 0,003 BNB");
    expect(formatGifts(normalizeGifts({ CAMLY: 100000, USDT: 4 }))).toBe("100.000 CAMLY, 4 USDT");
    expect(formatGifts(normalizeGifts([{ token_symbol: "CAMLY", total: "x" }]))).toBe("");
    expect(formatGifts(normalizeGifts(null))).toBe("");
  });
  it("collects distinct gift memos within 48h of matched", () => {
    const matched = new Map([["u1", "2026-12-27T15:21:00+08:00"]]);
    const m = aggregateGiftMemos([
      { recipient_id: "u1", message: "Chúc bé hạnh phúc!", confirmed_at: "2026-12-27T07:21:00Z" },
      { recipient_id: "u1", message: "Chúc bé hạnh phúc!", confirmed_at: "2026-12-27T07:25:00Z" },
      { recipient_id: "u1", message: "  ", confirmed_at: "2026-12-27T07:24:00Z" },
      { recipient_id: "u1", message: "Quà sau này", confirmed_at: "2027-01-06T07:00:00Z" },
    ], matched);
    expect(m.get("u1")).toBe("Chúc bé hạnh phúc!");
  });
});

describe("mergeGiftsMax", () => {
  it("supplements missing USDT/BNB without double counting CAMLY", () => {
    const rpc = new Map([["CAMLY", 300000]]);
    const fb = new Map([["CAMLY", 300000], ["USDT", 30], ["BNB", 0.003]]);
    expect(formatGifts(mergeGiftsMax(rpc, fb))).toBe("300.000 CAMLY, 30 USDT, 0,003 BNB");
  });
});
