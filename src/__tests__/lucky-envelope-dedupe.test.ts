import { describe, expect, it } from "vitest";
import { claimableLuckyRounds, dedupeLuckyRoundsForDisplay, filterLuckyRoundsForViewer, type LuckyRound } from "@/components/feed/LuckyEnvelopeRounds";
import { displayGiftMessage } from "@/components/donations/GiftMessageContent";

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

describe("sender identity in dedupe", () => {
  it("does not let a generic sender hide the real name, username and avatar", () => {
    const result = dedupeLuckyRoundsForDisplay([
      round({ id: "generic", senderName: "Người tặng yêu thương", senderUsername: undefined, senderAvatarUrl: null, remaining: 15, pendingRequests: [{} as never] }),
      round({ id: "real", senderName: "Hoàng Tỷ Đô", senderUsername: "angelhoangtydo", senderAvatarUrl: "https://example.com/avatar.jpg", remaining: 15 }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].senderName).toBe("Hoàng Tỷ Đô");
    expect(result[0].senderUsername).toBe("angelhoangtydo");
    expect(result[0].senderAvatarUrl).toBe("https://example.com/avatar.jpg");
  });
});

describe("filterLuckyRoundsForViewer", () => {
  it("hides rounds the viewer claimed, is waiting on, or already received", () => {
    const result = filterLuckyRoundsForViewer([
      round({ id: "available", remaining: 5 }),
      round({ id: "waiting", remaining: 5, myRequest: {} as never }),
      round({ id: "paid", remaining: 5, myPaid: true }),
      round({ id: "escrow-paid", remaining: 5, myClaimStatus: "claimed" }),
      round({ id: "own-pending", remaining: 0, isOwn: true, pendingRequests: [{} as never] }),
    ]);
    expect(result.map((r) => r.id)).toEqual(["available", "own-pending"]);
  });
});

describe("badge equals claimable list", () => {
  it("counts only rounds the viewer can still claim", () => {
    const visible = dedupeLuckyRoundsForDisplay(filterLuckyRoundsForViewer([
      round({ id: "claimable", remaining: 5 }),
      round({ id: "own", senderId: "me", isOwn: true, remaining: 5 }),
      round({ id: "direct", senderId: "user-2", direct: true, remaining: 0, requestRound: undefined }),
      round({ id: "empty", senderId: "user-3", remaining: 0 }),
      round({ id: "waiting", senderId: "user-4", remaining: 5, myRequest: {} as never }),
      round({ id: "paid", senderId: "user-5", remaining: 5, myPaid: true }),
    ]));
    expect(claimableLuckyRounds(visible).map((r) => r.id)).toEqual(["claimable"]);
  });
});

describe("displayGiftMessage", () => {
  it("hides round codes on every surface and keeps the blessing", () => {
    const uuid = "9745a643-df1b-49ca-bc16-7e7a1e894221";
    expect(displayGiftMessage(`🧧 Bao Lì Xì Yêu Thương · Yêu cầu mở bao · Đợt ${uuid}: Chúc bé hạnh phúc`))
      .toBe("🧧 Bao Lì Xì Yêu Thương: Chúc bé hạnh phúc");
    expect(displayGiftMessage(`"🧧 Bao Lì Xì Yêu Thương · Trang chủ · Đợt 9745a643: Chúc bé hạnh phúc"`))
      .toBe('"🧧 Bao Lì Xì Yêu Thương: Chúc bé hạnh phúc"');
    expect(displayGiftMessage("🧧 Bé bấm mở Bao Lì Xì Yêu Thương và chờ người tặng xác nhận ạ. [LE_REQ:0xabc]"))
      .toBe("🧧 Bé bấm mở Bao Lì Xì Yêu Thương và chờ người tặng xác nhận ạ.");
  });
});

describe("badge/list after claiming a deduplicated round", () => {
  it("hides duplicate copies so the displayed count decreases immediately", () => {
    const rounds = [
      round({ id: "claimed", remaining: 19 }),
      round({ id: "duplicate", remaining: 20 }),
      round({ id: "other", senderId: "user-2", remaining: 20 }),
    ];
    const visible = dedupeLuckyRoundsForDisplay(
      filterLuckyRoundsForViewer(rounds, ["claimed"]),
    );
    expect(visible.map((r) => r.id)).toEqual(["other"]);
  });
});

describe("LoveHUB per-round exclusion", () => {
  it("matches excluded people by id or username and keeps others eligible", async () => {
    const { isExcludedFromLuckyRound, parseLuckyExcludedPeople } = await import("@/lib/luckyEnvelopeRequests");
    const excluded = parseLuckyExcludedPeople([
      { id: "user-37", username: "@AngelHuuKiet" },
      "camlyd",
      { username: "camlyd" },
      { username: "" },
    ]);
    expect(excluded).toEqual([
      { username: "angelhuukiet", id: "user-37" },
      { username: "camlyd", id: undefined },
    ]);
    expect(isExcludedFromLuckyRound({ excluded }, "user-37", [])).toBe(true);
    expect(isExcludedFromLuckyRound({ excluded }, "other-id", ["@camlyd"])).toBe(true);
    expect(isExcludedFromLuckyRound({ excluded }, "other-id", ["father"])).toBe(false);
  });

  it("does not dedupe away a round with a different exclusion list", () => {
    const baseRequestRound = {
      id: "round-a",
      senderId: "user-1",
      scope: "lovehub",
      split: "equal",
      totalUsdtRaw: "2000000000000000000",
      totalCamlyRaw: "20000000",
      envelopeCount: 20,
      seed: 1,
      wish: "Chúc cả nhà hạnh phúc",
      preselected: [],
      excluded: [],
      createdAt: "2027-01-01T00:00:00.000Z",
      requests: [],
      requesterIds: [],
      paidRecipientIds: [],
    } as never;
    const result = dedupeLuckyRoundsForDisplay([
      round({ id: "all-37", scope: "lovehub", requestRound: baseRequestRound }),
      round({
        id: "exclude-one",
        scope: "lovehub",
        requestRound: { ...(baseRequestRound as object), id: "round-b", excluded: [{ username: "camlyd" }] } as never,
      }),
    ]);
    expect(result.map((r) => r.id)).toEqual(["all-37", "exclude-one"]);
  });
});
