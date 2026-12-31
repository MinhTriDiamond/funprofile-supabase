import { describe, expect, it } from "vitest";
import { dedupeLuckyRoundsForDisplay, type LuckyRound } from "@/components/feed/LuckyEnvelopeRounds";

const round = (patch: Partial<LuckyRound>): LuckyRound => ({
  id: "r1",
  senderId: "user-1",
  senderName: "Bé Một",
  senderUsername: "be-mot",
  totalUsdtRaw: "2000000000000000000",
  totalCamlyRaw: "20000000",
  totalUsdt: 0,
  totalCamly: 0,
  recipients: 20,
  remaining: 20,
  wish: "Chúc cả nhà hạnh phúc",
  scope: "homepage",
  split: "Chia đều",
  requestRound: {} as LuckyRound["requestRound"],
  ...patch,
});

describe("dedupeLuckyRoundsForDisplay", () => {
  it("shows one round for same sender, amount, scope and wish", () => {
    const result = dedupeLuckyRoundsForDisplay([
      round({ id: "a" }),
      round({ id: "b", wish: "  chúc   cả nhà hạnh phúc " }),
      round({ id: "c", totalUsdtRaw: undefined, totalCamlyRaw: undefined, totalUsdt: 2, totalCamly: 20000 }),
    ]);
    expect(result).toHaveLength(1);
  });

  it("keeps rounds that differ by wish, scope, amount or sender", () => {
    const result = dedupeLuckyRoundsForDisplay([
      round({ id: "a" }),
      round({ id: "b", wish: "Lời chúc khác" }),
      round({ id: "c", scope: "lovehub" }),
      round({ id: "d", totalCamlyRaw: "21000000" }),
      round({ id: "e", senderId: "user-2" }),
    ]);
    expect(result.map((r) => r.id)).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("keeps the representative with envelopes or pending requests", () => {
    const result = dedupeLuckyRoundsForDisplay([
      round({ id: "empty", remaining: 0 }),
      round({ id: "active", remaining: 3, pendingRequests: [{} as never] }),
    ]);
    expect(result.map((r) => r.id)).toEqual(["active"]);
  });
});
