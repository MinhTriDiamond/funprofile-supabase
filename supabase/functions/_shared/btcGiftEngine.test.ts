/**
 * Unit tests for btcGiftEngine pure logic (round #27).
 * No existing test style in this repo copy, so this uses bun:test:
 *   bun test supabase/functions/_shared/btcGiftEngine.test.ts
 * The engine itself has no bun/Deno imports and stays Edge-Function safe;
 * only this test file is bun-specific.
 */
import { describe, expect, test } from "bun:test";
import {
  canTransitionIntent,
  classifyReplacement,
  confirmationProgress,
  confirmationsFromHeights,
  decideEvidenceLevel,
  isIntentExpired,
  isRbfSignaled,
  isValidGiftAmountSats,
  matchOutputToIntents,
  parseSats,
  providerQuota,
  requiredConfirmationsForSats,
  type CandidateIntent,
} from "./btcGiftEngine.ts";

const RECIPIENT = "bc1qrecipient000000000000000000000000000";
const SENDER_A = "bc1qsendera00000000000000000000000000000";
const SENDER_B = "bc1qsenderb00000000000000000000000000000";
const EXCHANGE = "bc1qexchange0000000000000000000000000000";
const TXID = "a".repeat(64);
const TXID2 = "b".repeat(64);
const NOW = new Date("2026-12-22T10:00:00.000Z");

function intent(over: Partial<CandidateIntent> = {}): CandidateIntent {
  return {
    id: "intent-1",
    senderId: "sender-1",
    recipientId: "recipient-1",
    recipientBtcAddress: RECIPIENT,
    amountSats: 2500,
    expectedSenderAddresses: [SENDER_A],
    verifiedSenderAddresses: over.expectedSenderAddresses ?? [SENDER_A],
    createdAt: "2026-12-22T09:00:00.000Z",
    status: "awaiting",
    expiresAt: "2026-12-22T12:00:00.000Z",
    ...over,
  };
}

describe("parseSats / gift minimum", () => {
  test("accepts bigint, integer number and digit string", () => {
    expect(parseSats(2500n)).toBe(2500n);
    expect(parseSats(2500)).toBe(2500n);
    expect(parseSats(" 2500 ")).toBe(2500n);
  });
  test("rejects floats, negatives and junk instead of rounding money", () => {
    expect(parseSats(2.5)).toBeNull();
    expect(parseSats(-1)).toBeNull();
    expect(parseSats("0.001")).toBeNull();
    expect(parseSats("")).toBeNull();
    expect(parseSats(null)).toBeNull();
  });
  test("minimum is 1000 sats", () => {
    expect(isValidGiftAmountSats(999)).toBe(false);
    expect(isValidGiftAmountSats(1000)).toBe(true);
  });
});

describe("confirmation policy (layer 1, exact sat boundaries)", () => {
  test("tiers", () => {
    expect(requiredConfirmationsForSats(1000)).toBe(1);
    expect(requiredConfirmationsForSats(999_999)).toBe(1);
    expect(requiredConfirmationsForSats(1_000_000)).toBe(2); // exactly 0.01 BTC
    expect(requiredConfirmationsForSats(9_999_999)).toBe(2);
    expect(requiredConfirmationsForSats(10_000_000)).toBe(3); // exactly 0.1 BTC
    expect(requiredConfirmationsForSats(99_999_999)).toBe(3);
    expect(requiredConfirmationsForSats(100_000_000)).toBe(6); // exactly 1 BTC
    expect(requiredConfirmationsForSats(500_000_000n)).toBe(6); // no hard cap
  });
  test("confirmations from heights", () => {
    expect(confirmationsFromHeights(100, 100)).toBe(1);
    expect(confirmationsFromHeights(105, 100)).toBe(6);
    expect(confirmationsFromHeights(99, 100)).toBe(0);
    expect(confirmationsFromHeights(null, 100)).toBe(0);
    expect(confirmationsFromHeights(100, undefined)).toBe(0);
  });
  test("progress", () => {
    expect(confirmationProgress(2_000_000, 1)).toEqual({
      required: 2, confirmations: 1, remaining: 1, thresholdMet: false,
    });
    expect(confirmationProgress(2_000_000, 2).thresholdMet).toBe(true);
  });
});

describe("evidence levels", () => {
  test("level 3: wallet claim plus linked input", () => {
    const d = decideEvidenceLevel({
      txid: TXID, inputAddresses: [SENDER_A],
      expectedSenderAddresses: [SENDER_A], hasIntent: true, walletTxidClaim: TXID,
    });
    expect(d.level).toBe(3);
  });
  test("claim with foreign inputs is honestly level 1, never upgraded", () => {
    const d = decideEvidenceLevel({
      txid: TXID, inputAddresses: [EXCHANGE],
      expectedSenderAddresses: [SENDER_A], hasIntent: true, walletTxidClaim: TXID,
    });
    expect(d.level).toBe(1);
    expect(d.reason).toBe("wallet_txid_claim_input_unverified");
  });
  test("level 2: linked input, no claim", () => {
    expect(decideEvidenceLevel({
      txid: TXID, inputAddresses: [SENDER_A],
      expectedSenderAddresses: [SENDER_A], hasIntent: true,
    }).level).toBe(2);
  });
  test("level 1: intent only, exchange input; level 0: no intent", () => {
    expect(decideEvidenceLevel({
      txid: TXID, inputAddresses: [EXCHANGE],
      expectedSenderAddresses: [SENDER_A], hasIntent: true,
    }).level).toBe(1);
    expect(decideEvidenceLevel({
      txid: TXID, inputAddresses: [SENDER_A],
      expectedSenderAddresses: [SENDER_A], hasIntent: false,
    }).level).toBe(0);
  });
  test("bech32 case differences still match", () => {
    expect(decideEvidenceLevel({
      txid: TXID, inputAddresses: [SENDER_A.toUpperCase()],
      expectedSenderAddresses: [SENDER_A], hasIntent: true,
    }).level).toBe(2);
  });
});

describe("allocation matching", () => {
  const output = { txid: TXID, vout: 0, address: RECIPIENT, amountSats: 2500, firstSeenAt: "2026-12-22T09:30:00.000Z" };

  test("unique intent allocates with its evidence level", () => {
    const r = matchOutputToIntents(output, [intent()], { inputAddresses: [SENDER_A], now: NOW });
    expect(r.outcome).toBe("allocated");
    expect(r.intent?.id).toBe("intent-1");
    expect(r.evidence?.level).toBe(2);
  });
  test("two same-amount intents, no distinguishing evidence: ambiguous", () => {
    const r = matchOutputToIntents(output, [
      intent({ id: "i1", senderId: "s1" }),
      intent({ id: "i2", senderId: "s2", expectedSenderAddresses: [SENDER_B] }),
    ], { inputAddresses: [EXCHANGE], now: NOW });
    expect(r.outcome).toBe("ambiguous");
    expect(r.tiedIntentIds.sort()).toEqual(["i1", "i2"]);
    expect(r.intent).toBeUndefined();
  });
  test("level 2 beats level 1 for the same amount", () => {
    const r = matchOutputToIntents(output, [
      intent({ id: "i1", senderId: "s1" }),
      intent({ id: "i2", senderId: "s2", expectedSenderAddresses: [SENDER_B] }),
    ], { inputAddresses: [SENDER_B], now: NOW });
    expect(r.outcome).toBe("allocated");
    expect(r.intent?.id).toBe("i2");
  });
  test("public txid cannot resolve mixed inputs", () => {
    const r = matchOutputToIntents(output, [
      intent({ id: "i1", senderId: "s1", walletTxidClaim: TXID }),
      intent({ id: "i2", senderId: "s2", expectedSenderAddresses: [SENDER_B] }),
    ], { inputAddresses: [SENDER_A, SENDER_B], now: NOW });
    expect(r.outcome).toBe("ambiguous");
    expect(r.intent).toBeUndefined();
  });
  test("unique unverified intent cannot claim public transfer", () => {
    const r = matchOutputToIntents(output, [intent({ walletTxidClaim: TXID })], { inputAddresses: [EXCHANGE], now: NOW });
    expect(r.outcome).toBe("ambiguous");
    expect(r.intent).toBeUndefined();
  });
  test("EVM-only or revoked ownership cannot use old snapshot", () => {
    const r = matchOutputToIntents(output, [intent({ verifiedSenderAddresses: [] })], { inputAddresses: [SENDER_A], now: NOW });
    expect(r.outcome).toBe("ambiguous");
  });
  test("intent created after observation cannot claim", () => {
    const r = matchOutputToIntents(output, [intent({ createdAt: NOW.toISOString() })], { inputAddresses: [SENDER_A], now: NOW });
    expect(r.outcome).toBe("ambiguous");
  });
  test("missing observation is not proof", () => {
    const r = matchOutputToIntents({ ...output, firstSeenAt: null }, [intent()], { inputAddresses: [SENDER_A], now: NOW });
    expect(r.outcome).toBe("ambiguous");
  });
  test("exact amount only: 1 sat off does not match by default", () => {
    const r = matchOutputToIntents({ ...output, amountSats: 2501 }, [intent()], { now: NOW });
    expect(r.outcome).toBe("no_match");
  });
  test("expired and non-open intents never auto-match", () => {
    expect(isIntentExpired(intent({ expiresAt: "2026-12-22T09:00:00.000Z" }), NOW)).toBe(true);
    const r = matchOutputToIntents(output, [
      intent({ id: "old", expiresAt: "2026-12-22T09:00:00.000Z" }),
      intent({ id: "done", status: "credited" }),
    ], { inputAddresses: [SENDER_A], now: NOW });
    expect(r.outcome).toBe("no_match");
  });
  test("wrong recipient address does not match", () => {
    const r = matchOutputToIntents({ ...output, address: SENDER_B }, [intent()], { now: NOW });
    expect(r.outcome).toBe("no_match");
  });
});

describe("lifecycle transitions", () => {
  test("main chain forward, including confirmed-on-first-sight jumps", () => {
    expect(canTransitionIntent("created", "awaiting")).toBe(true);
    expect(canTransitionIntent("awaiting", "detected")).toBe(true);
    expect(canTransitionIntent("detected", "pending")).toBe(true);
    expect(canTransitionIntent("pending", "confirmed")).toBe(true);
    expect(canTransitionIntent("confirmed", "credited")).toBe(true);
    expect(canTransitionIntent("awaiting", "pending")).toBe(true);
  });
  test("side branches", () => {
    expect(canTransitionIntent("awaiting", "ambiguous")).toBe(true);
    expect(canTransitionIntent("ambiguous", "pending")).toBe(true);
    expect(canTransitionIntent("pending", "awaiting")).toBe(true); // revoked allocation
    expect(canTransitionIntent("credited", "reorged")).toBe(true);
    expect(canTransitionIntent("reorged", "credited")).toBe(true);
    expect(canTransitionIntent("awaiting", "expired")).toBe(true);
    expect(canTransitionIntent("expired", "ambiguous")).toBe(true); // late tx, manual
  });
  test("illegal moves are refused", () => {
    expect(canTransitionIntent("credited", "pending")).toBe(false);
    expect(canTransitionIntent("credited", "awaiting")).toBe(false);
    expect(canTransitionIntent("expired", "credited")).toBe(false);
    expect(canTransitionIntent("pending", "expired")).toBe(false);
  });
});

describe("RBF replacement classification", () => {
  const allocated = { address: RECIPIENT, amountSats: 2500 };
  const oldTx = {
    txid: TXID, inputOutpoints: [`${"c".repeat(64)}:0`], inputAddresses: [SENDER_A],
    outputs: [{ txid: TXID, vout: 0, address: RECIPIENT, amountSats: 2500 }],
  };

  test("sequence signalling", () => {
    expect(isRbfSignaled([0xfffffffd])).toBe(true);
    expect(isRbfSignaled([0xfffffffe])).toBe(false);
    expect(isRbfSignaled([null, undefined])).toBe(false);
  });
  test("same prevout, same recipient and amount: allocation moves", () => {
    const r = classifyReplacement(oldTx, {
      txid: TXID2, inputOutpoints: oldTx.inputOutpoints, inputAddresses: [SENDER_A],
      outputs: [{ txid: TXID2, vout: 1, address: RECIPIENT, amountSats: 2500 }],
    }, allocated);
    expect(r.kind).toBe("same_recipient_same_amount");
    expect(r.preservedOutput?.vout).toBe(1);
  });
  test("same prevout, reduced amount: allocation revoked", () => {
    const r = classifyReplacement(oldTx, {
      txid: TXID2, inputOutpoints: oldTx.inputOutpoints, inputAddresses: [SENDER_A],
      outputs: [{ txid: TXID2, vout: 0, address: RECIPIENT, amountSats: 2000 }],
    }, allocated);
    expect(r.kind).toBe("changed_recipient_or_amount");
  });
  test("shared address but different coins is not a replacement", () => {
    const r = classifyReplacement(oldTx, {
      txid: TXID2, inputOutpoints: [`${"d".repeat(64)}:1`], inputAddresses: [SENDER_A],
      outputs: [{ txid: TXID2, vout: 0, address: RECIPIENT, amountSats: 2500 }],
    }, allocated);
    expect(r.kind).toBe("possible_replacement_address_only");
  });
});

describe("provider quota arithmetic (plan section 5)", () => {
  test("one address every 15s alternating two providers: 120/hour each", () => {
    const q = providerQuota({ activeRecipientAddresses: 1, intervalSeconds: 15 });
    expect(q.requestsPerHourTotal).toBe(240);
    expect(q.requestsPerHourPerProvider).toBe(120);
    expect(q.withinLimit).toBe(true);
  });
  test("ten addresses every 15s exceeds the 700/hour ceiling", () => {
    const q = providerQuota({ activeRecipientAddresses: 10, intervalSeconds: 15 });
    expect(q.requestsPerHourPerProvider).toBe(1200);
    expect(q.withinLimit).toBe(false);
    expect(q.maxAddressesWithinLimit).toBe(5);
    expect(q.recommendedIntervalSeconds).toBe(26);
  });
  test("zero addresses is free", () => {
    const q = providerQuota({ activeRecipientAddresses: 0, intervalSeconds: 15 });
    expect(q.requestsPerHourTotal).toBe(0);
    expect(q.withinLimit).toBe(true);
  });
});
