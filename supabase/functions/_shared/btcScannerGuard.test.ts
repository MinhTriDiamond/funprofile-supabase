/**
 * Regression tests for btcScannerGuard (round #29).
 *   bun test supabase/functions/_shared/btcScannerGuard.test.ts
 *
 * Exact incident shape: tx
 * d49fc5d4296d68f72c674b6dc1d3c6173b8c36b8313f8cc82dc6e61fae33def3,
 * 0.01085908 BTC, block time 2026-04-06, sender = angelthutrang's old
 * address bc1qkh8fpt90ls5l9cue2pn2m3uq59z08hw804h882 (present in her
 * donation history as a previous recipient_address), recipient = her
 * newly linked bc1qtzt48w8qsp68vjvtp4s58jytthsmcgkmrmdta5, detected by
 * the legacy scanner on 2026-12-23. Cleanup afterwards marked the
 * donation leaderboard_eligibility='self_transfer', inserted a
 * hidden_misrecorded_donations row, soft-deleted the post and deleted
 * the notification; nothing may recreate them.
 */
import { describe, expect, test } from "bun:test";
import {
  BTC_SCANNER_RECENT_WINDOW_MS,
  classifyBtcScannerOutput,
  extractBtcAddressesFromJsonb,
  isBtcDonationTombstoned,
  shouldSuppressBtcGiftEffects,
} from "./btcScannerGuard.ts";

const OLD_ADDR = "bc1qkh8fpt90ls5l9cue2pn2m3uq59z08hw804h882";
const NEW_ADDR = "bc1qtzt48w8qsp68vjvtp4s58jytthsmcgkmrmdta5";
const BLOCK_MS = Date.parse("2026-04-06T17:37:04Z");
const DETECT_MS = Date.parse("2026-12-23T16:58:00Z");
const PROFILE_CREATED_MS = Date.parse("2025-11-17T09:46:57Z");

describe("classifyBtcScannerOutput - incident case", () => {
  test("exact case: old own address in known set is a self-transfer skip", () => {
    const verdict = classifyBtcScannerOutput({
      nowMs: DETECT_MS,
      blockTimeMs: BLOCK_MS,
      senderAddresses: [OLD_ADDR],
      recipientKnownAddresses: new Set([NEW_ADDR, OLD_ADDR]),
      recipientProfileCreatedAtMs: PROFILE_CREATED_MS,
    });
    expect(verdict).toEqual({
      action: "skip_self_transfer",
      reason: "sender_in_recipient_known_addresses",
    });
  });

  test("exact case without known old address: April tx seen in December is silent history, never a gift", () => {
    const verdict = classifyBtcScannerOutput({
      nowMs: DETECT_MS,
      blockTimeMs: BLOCK_MS,
      senderAddresses: [OLD_ADDR],
      recipientKnownAddresses: new Set([NEW_ADDR]),
      recipientProfileCreatedAtMs: PROFILE_CREATED_MS,
    });
    expect(verdict).toEqual({
      action: "silent_history",
      reason: "older_than_recent_window",
    });
  });

  test("tombstoned tx is skipped even if it looks recent and external", () => {
    const verdict = classifyBtcScannerOutput({
      nowMs: DETECT_MS,
      blockTimeMs: DETECT_MS - 60_000,
      senderAddresses: ["bc1qsomeexternalwalletaddress000000000000"],
      recipientKnownAddresses: new Set([NEW_ADDR]),
      tombstoned: true,
    });
    expect(verdict.action).toBe("skip_tombstone");
  });
});

describe("classifyBtcScannerOutput - windows and link time", () => {
  const base = {
    nowMs: DETECT_MS,
    senderAddresses: ["bc1qexternalgiveraddress00000000000000000"],
    recipientKnownAddresses: new Set([NEW_ADDR]),
    recipientProfileCreatedAtMs: PROFILE_CREATED_MS,
  };

  test("recent external gift keeps gift verdict (round #28 effects preserved)", () => {
    expect(classifyBtcScannerOutput({ ...base, blockTimeMs: DETECT_MS - 5 * 60_000 }))
      .toEqual({ action: "gift" });
  });

  test("exactly at the 24h boundary is still a gift; 1ms older is silent", () => {
    expect(classifyBtcScannerOutput({
      ...base,
      blockTimeMs: DETECT_MS - BTC_SCANNER_RECENT_WINDOW_MS,
    }).action).toBe("gift");
    expect(classifyBtcScannerOutput({
      ...base,
      blockTimeMs: DETECT_MS - BTC_SCANNER_RECENT_WINDOW_MS - 1,
    }).action).toBe("silent_history");
  });

  test("tx before the address link time is silent even inside the window", () => {
    const verdict = classifyBtcScannerOutput({
      ...base,
      blockTimeMs: DETECT_MS - 60 * 60_000,
      recipientLinkedAtMs: DETECT_MS - 30 * 60_000,
    });
    expect(verdict).toEqual({ action: "silent_history", reason: "before_address_linked" });
  });

  test("tx after link time inside the window is a gift", () => {
    expect(classifyBtcScannerOutput({
      ...base,
      blockTimeMs: DETECT_MS - 30 * 60_000,
      recipientLinkedAtMs: DETECT_MS - 60 * 60_000,
    }).action).toBe("gift");
  });

  test("tx before the recipient profile existed is silent", () => {
    const verdict = classifyBtcScannerOutput({
      ...base,
      blockTimeMs: PROFILE_CREATED_MS - 1000,
      nowMs: PROFILE_CREATED_MS + 60_000,
    });
    expect(verdict).toEqual({ action: "silent_history", reason: "before_profile_created" });
  });

  test("self-transfer wins over recency: recent sweep from known old address is skipped", () => {
    const verdict = classifyBtcScannerOutput({
      nowMs: DETECT_MS,
      blockTimeMs: DETECT_MS - 60_000,
      senderAddresses: [OLD_ADDR.toUpperCase()],
      recipientKnownAddresses: new Set([NEW_ADDR, OLD_ADDR]),
    });
    expect(verdict.action).toBe("skip_self_transfer");
  });

  test("one known input among several still counts as self-transfer (fail closed)", () => {
    const verdict = classifyBtcScannerOutput({
      nowMs: DETECT_MS,
      blockTimeMs: DETECT_MS - 60_000,
      senderAddresses: ["bc1qexternalgiveraddress00000000000000000", OLD_ADDR],
      recipientKnownAddresses: new Set([NEW_ADDR, OLD_ADDR]),
    });
    expect(verdict.action).toBe("skip_self_transfer");
  });

  test("legacy base58 sender keeps case: different-case lookalike is not a match", () => {
    const legacy = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
    const verdict = classifyBtcScannerOutput({
      nowMs: DETECT_MS,
      blockTimeMs: DETECT_MS - 60_000,
      senderAddresses: [legacy.toLowerCase()],
      recipientKnownAddresses: new Set([NEW_ADDR, legacy]),
    });
    expect(verdict.action).toBe("gift");
  });
});

describe("extractBtcAddressesFromJsonb", () => {
  test("array of strings and {address} objects, normalized", () => {
    expect(extractBtcAddressesFromJsonb([OLD_ADDR.toUpperCase(), { address: NEW_ADDR }, 42, null, {}]))
      .toEqual([OLD_ADDR, NEW_ADDR]);
  });
  test("non-array yields empty (current production shape is [])", () => {
    expect(extractBtcAddressesFromJsonb([])).toEqual([]);
    expect(extractBtcAddressesFromJsonb(null)).toEqual([]);
    expect(extractBtcAddressesFromJsonb("bc1qwhatever")).toEqual([]);
  });
});

describe("shouldSuppressBtcGiftEffects - tombstone and backfill", () => {
  test("cleanup state of the incident donation suppresses everything incl. history sync", () => {
    expect(shouldSuppressBtcGiftEffects({
      leaderboardEligibility: "self_transfer",
      hiddenTombstone: true,
      metadataSource: "scan-btc-transactions",
      donationCreatedAtMs: BLOCK_MS,
      nowMs: DETECT_MS,
      hasPost: true, // post_id still set although soft-deleted
    })).toEqual({
      suppress: true,
      suppressHistorySync: true,
      reason: "self_transfer_eligibility",
    });
  });

  test("hidden_misrecorded row alone suppresses", () => {
    const v = shouldSuppressBtcGiftEffects({
      hiddenTombstone: true,
      metadataSource: "btc-gift-monitor",
      donationCreatedAtMs: DETECT_MS,
      nowMs: DETECT_MS,
    });
    expect(v.suppress).toBe(true);
    if (v.suppress) expect(v.reason).toBe("hidden_misrecorded");
  });

  test("stale scanner backfill without a post: no celebration, history still syncs", () => {
    expect(shouldSuppressBtcGiftEffects({
      metadataSource: "scan-btc-transactions",
      donationCreatedAtMs: BLOCK_MS,
      nowMs: DETECT_MS,
      hasPost: false,
    })).toEqual({
      suppress: true,
      suppressHistorySync: false,
      reason: "stale_scanner_backfill",
    });
  });

  test("recent scanner gift is not suppressed (round #28 preserved)", () => {
    expect(shouldSuppressBtcGiftEffects({
      metadataSource: "scan-btc-transactions",
      donationCreatedAtMs: DETECT_MS - 5 * 60_000,
      nowMs: DETECT_MS,
      hasPost: false,
    })).toEqual({ suppress: false });
  });

  test("scanner gift that already has a post keeps repair behavior past 24h", () => {
    expect(shouldSuppressBtcGiftEffects({
      metadataSource: "scan-btc-transactions",
      donationCreatedAtMs: DETECT_MS - 72 * 60 * 60_000,
      nowMs: DETECT_MS,
      hasPost: true,
    })).toEqual({ suppress: false });
  });

  test("record-donation and monitor gifts are never stale-suppressed", () => {
    for (const source of ["record-donation", "btc-gift-monitor"]) {
      expect(shouldSuppressBtcGiftEffects({
        metadataSource: source,
        donationCreatedAtMs: BLOCK_MS,
        nowMs: DETECT_MS,
        hasPost: false,
      })).toEqual({ suppress: false });
    }
  });
});

describe("isBtcDonationTombstoned", () => {
  const fake = (row: unknown, error: unknown = null) => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: row, error }) }),
      }),
    }),
  });

  test("eligibility flag short-circuits without a query", async () => {
    expect(await isBtcDonationTombstoned(fake(null), "id-1", "self_transfer")).toBe(true);
  });
  test("hidden row found", async () => {
    expect(await isBtcDonationTombstoned(fake({ donation_id: "id-1" }), "id-1", null)).toBe(true);
  });
  test("no tombstone", async () => {
    expect(await isBtcDonationTombstoned(fake(null), "id-1", "eligible")).toBe(false);
  });
  test("lookup error fails open on hidden table (eligibility already checked)", async () => {
    expect(await isBtcDonationTombstoned(fake(null, { message: "boom" }), "id-1", null)).toBe(false);
  });
});

import { ensureBtcGiftEffects } from "./btcGiftEffects.ts";

describe("ensureBtcGiftEffects tombstone regression (incident tx)", () => {
  test("cleaned-up self-transfer donation regains no post, message, notification or history", async () => {
    const writes: string[] = [];
    const donation = {
      id: "ac0abe9e-b1cb-46d3-b54f-2ed1bae77573",
      sender_id: null,
      recipient_id: "recipient-1",
      amount: "0.01085908",
      tx_hash: "d49fc5d4296d68f72c674b6dc1d3c6173b8c36b8313f8cc82dc6e61fae33def3",
      status: "confirmed",
      message: null,
      is_external: true,
      sender_address: OLD_ADDR,
      post_id: "6917ccc9-c21e-4c5d-af31-8d77739c2597", // soft-deleted post
      message_id: null,
      conversation_id: null,
      chain_id: 0,
      leaderboard_eligibility: "self_transfer",
      created_at: "2026-04-06T17:37:04Z",
      metadata: { source: "scan-btc-transactions", is_external: true },
    };
    const fakeDb = {
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: table === "donations"
                ? donation
                : { donation_id: donation.id },
              error: null,
            }),
          }),
        }),
        insert: () => { writes.push(`${table}:insert`); return { select: () => ({ single: async () => ({ data: null, error: null }) }) }; },
        update: () => { writes.push(`${table}:update`); return { eq: () => ({ eq: async () => ({ error: null }) }) }; },
      }),
      rpc: async () => { writes.push("rpc"); return { error: null }; },
    };
    const result = await ensureBtcGiftEffects(fakeDb, donation.id);
    expect(result.postId).toBeNull();
    expect(result.messageId).toBeNull();
    expect(result.notificationId).toBeNull();
    expect(result.created).toEqual({ post: false, message: false, notification: false });
    expect(result.errors).toContain("effects_suppressed:self_transfer_eligibility");
    expect(writes).toEqual([]);
  });
});

describe("Angel GPT final note: rerun paths never resurrect a removed post", () => {
  // Retry, rescan, wallet reconnect and worker rerun all re-enter the
  // same classify + effects gate with the same tombstoned donation.
  // Classification must stay self_transfer/tombstone on every pass and
  // ensureBtcGiftEffects must write nothing, however often it reruns.
  test("retry/rescan/reconnect/worker-rerun keep tombstone, zero writes", async () => {
    const donation = {
      id: "ac0abe9e-b1cb-46d3-b54f-2ed1bae77573",
      sender_id: null,
      recipient_id: "recipient-1",
      amount: "0.01085908",
      tx_hash: "d49fc5d4296d68f72c674b6dc1d3c6173b8c36b8313f8cc82dc6e61fae33def3",
      status: "confirmed",
      message: null,
      is_external: true,
      sender_address: OLD_ADDR,
      post_id: "6917ccc9-c21e-4c5d-af31-8d77739c2597",
      message_id: null,
      conversation_id: null,
      chain_id: 0,
      leaderboard_eligibility: "self_transfer",
      created_at: "2026-04-06T17:37:04Z",
      metadata: { source: "scan-btc-transactions", is_external: true },
    };
    for (const path of ["retry", "rescan", "wallet_reconnect", "worker_rerun"]) {
      const verdict = classifyBtcScannerOutput({
        nowMs: DETECT_MS,
        blockTimeMs: BLOCK_MS,
        senderAddresses: [OLD_ADDR],
        recipientKnownAddresses: new Set([NEW_ADDR, OLD_ADDR]),
        tombstoned: true,
      });
      expect(verdict.action, path).toBe("skip_tombstone");
      const writes: string[] = [];
      const fakeDb = {
        from: (table: string) => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: table === "donations" ? donation : { donation_id: donation.id },
                error: null,
              }),
            }),
          }),
          insert: () => { writes.push(`${table}:insert`); return { select: () => ({ single: async () => ({ data: null, error: null }) }) }; },
          update: () => { writes.push(`${table}:update`); return { eq: () => ({ eq: async () => ({ error: null }) }) }; },
        }),
        rpc: async () => { writes.push("rpc"); return { error: null }; },
      };
      const result = await ensureBtcGiftEffects(fakeDb, donation.id);
      expect(result.created, path).toEqual({ post: false, message: false, notification: false });
      expect(result.postId, path).toBeNull();
      expect(writes, path).toEqual([]);
    }
  });

  test("24h window is necessary, not sufficient, for effects", () => {
    const recentMs = DETECT_MS - 60 * 60 * 1000; // 1h old: inside window
    // Inside 24h but self-transfer: no gift.
    expect(classifyBtcScannerOutput({
      nowMs: DETECT_MS, blockTimeMs: recentMs,
      senderAddresses: [OLD_ADDR],
      recipientKnownAddresses: new Set([NEW_ADDR, OLD_ADDR]),
    }).action).toBe("skip_self_transfer");
    // Inside 24h but before address link: silent history.
    expect(classifyBtcScannerOutput({
      nowMs: DETECT_MS, blockTimeMs: recentMs,
      senderAddresses: ["bc1qexternalexternalexternalexternalexte"],
      recipientKnownAddresses: new Set([NEW_ADDR]),
      recipientLinkedAtMs: DETECT_MS - 30 * 60 * 1000,
    }).action).toBe("silent_history");
    // Inside 24h but tombstoned: skipped outright.
    expect(classifyBtcScannerOutput({
      nowMs: DETECT_MS, blockTimeMs: recentMs,
      senderAddresses: ["bc1qexternalexternalexternalexternalexte"],
      recipientKnownAddresses: new Set([NEW_ADDR]),
      tombstoned: true,
    }).action).toBe("skip_tombstone");
    // Effects gate: recent but self_transfer eligibility still suppressed.
    expect(shouldSuppressBtcGiftEffects({
      leaderboardEligibility: "self_transfer",
      metadataSource: "scan-btc-transactions",
      donationCreatedAtMs: recentMs,
      nowMs: DETECT_MS,
      hasPost: false,
    }).suppress).toBe(true);
  });
});
