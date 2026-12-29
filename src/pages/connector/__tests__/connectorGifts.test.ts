import { describe, expect, it } from "vitest";
import { aggregateGifts, countsAsUser, currentMonthConnections, formatGifts } from "../connectorGifts";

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
  it("excludes first gift under 3000 CAMLY", () => {
    expect(countsAsUser({ token_symbol: "CAMLY", amount: "1000" })).toBe(false);
    expect(countsAsUser({ token_symbol: "CAMLY", amount: "3000" })).toBe(true);
    expect(countsAsUser({ token_symbol: "BNB", amount: "0.002" })).toBe(true);
  });
  it("keeps current month chronological", () => {
    const now = new Date(2026, 11, 29);
    const items = [
      { matched_at: "2026-12-27T00:00:00", token_symbol: "CAMLY", amount: "300000" },
      { matched_at: "2026-11-30T00:00:00", token_symbol: "CAMLY", amount: "100000" },
      { matched_at: "2026-12-01T00:00:00", token_symbol: "CAMLY", amount: "1000" },
      { matched_at: "2026-12-02T00:00:00", token_symbol: "CAMLY", amount: "100000" },
    ];
    expect(currentMonthConnections(items, now).map((i) => i.matched_at.slice(0, 10)))
      .toEqual(["2026-12-02", "2026-12-27"]);
  });
});
