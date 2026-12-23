/**
 * BTC Gift Engine - pure logic (round #27, layer 2).
 *
 * No I/O, no Deno APIs, no provider calls: every function here is a pure
 * decision over plain data so it can be unit-tested with `bun test` and
 * reused by the btc-gift-intent / btc-gift-monitor Edge Functions.
 *
 * Source plan: bitcoin-layer2-ke-hoach-2026-12-22.md
 *   - section 4: intent lifecycle
 *   - section 5: provider quota arithmetic
 *   - section 6: sender evidence levels 0-3
 *   - section 7: RBF replacement classification
 *   - layer 1 confirmation policy (round #23): <0.01 BTC -> 1 confirmation,
 *     <0.1 -> 2, <1 -> 3, >=1 -> 6. No hard cap.
 *
 * Money rule: satoshis are integers. Inputs accept bigint | number | string
 * (PostgREST returns bigint columns as number; JSON bodies may carry string)
 * and are normalised to bigint before any comparison. Floats are rejected.
 */

import { btcNormalizeAddress } from "./btcAddress.ts";

// ---------------------------------------------------------------------------
// Constants and types
// ---------------------------------------------------------------------------

/** Current gift minimum, mirrors the btc_gift_intents.amount_sats check. */
export const MIN_GIFT_SATS = 1000n;

/** Default intent lifetime: 2 hours (plan section 3.1). */
export const INTENT_TTL_MS = 2 * 60 * 60 * 1000;

export type IntentStatus =
  | "created"
  | "awaiting"
  | "detected"
  | "pending"
  | "confirmed"
  | "credited"
  | "ambiguous"
  | "replaced"
  | "conflicted"
  | "expired"
  | "reorged";

export type TxStatus =
  | "mempool"
  | "confirmed"
  | "replaced"
  | "conflicted"
  | "dropped"
  | "reorged";

export type AllocationStatus =
  | "proposed"
  | "allocated"
  | "credited"
  | "ambiguous"
  | "revoked";

/** Plan section 6. 3 wallet returned txid, 2 linked/verified input address,
 *  1 intent match only, 0 no intent (external gift). */
export type EvidenceLevel = 0 | 1 | 2 | 3;

export type SendMethod =
  | "metamask_button"
  | "qr"
  | "copy_address"
  | "external_wallet";

export const SEND_METHODS: readonly SendMethod[] = [
  "metamask_button",
  "qr",
  "copy_address",
  "external_wallet",
];

export type SatsInput = bigint | number | string;

export interface CandidateIntent {
  id: string;
  senderId: string;
  recipientId: string;
  recipientBtcAddress: string;
  amountSats: SatsInput;
  expectedSenderAddresses?: readonly string[] | null;
  /** Current cryptographically verified ownership, loaded server-side. Never trust a client claim. */
  verifiedSenderAddresses?: readonly string[] | null;
  status: IntentStatus;
  /** ISO timestamp; intents past expiry never auto-match (plan section 4). */
  expiresAt?: string | null;
  createdAt?: string | null;
  /** Txid the connected wallet returned for this intent (level 3 claim). */
  walletTxidClaim?: string | null;
}

export interface ObservedOutput {
  txid: string;
  vout: number;
  address: string;
  amountSats: SatsInput;
  /** Persisted server observation, not client timestamp. */
  firstSeenAt?: string | null;
}

export interface ObservedTx {
  txid: string;
  inputAddresses?: readonly string[];
  /** Prevout references "txid:vout" - the only sound RBF identity. */
  inputOutpoints?: readonly string[];
  outputs?: readonly ObservedOutput[];
  rbfSignaled?: boolean;
}

// ---------------------------------------------------------------------------
// Satoshi parsing and confirmation policy
// ---------------------------------------------------------------------------

/**
 * Parse an integer satoshi amount. Returns null for floats, negatives,
 * empty/non-numeric strings and unsafe numbers - never rounds money.
 */
export function parseSats(input: SatsInput | null | undefined): bigint | null {
  if (typeof input === "bigint") return input >= 0n ? input : null;
  if (typeof input === "number") {
    if (!Number.isSafeInteger(input) || input < 0) return null;
    return BigInt(input);
  }
  if (typeof input === "string") {
    const s = input.trim();
    if (!/^\d+$/.test(s)) return null;
    return BigInt(s);
  }
  return null;
}

export function isValidGiftAmountSats(input: SatsInput | null | undefined): boolean {
  const sats = parseSats(input);
  return sats !== null && sats >= MIN_GIFT_SATS;
}

/**
 * Layer 1 value-based confirmation policy, in integer sats so boundaries
 * are exact: exactly 0.01 BTC (1,000,000 sats) already needs 2.
 */
export function requiredConfirmationsForSats(input: SatsInput): number {
  const sats = parseSats(input);
  if (sats === null) throw new Error(`requiredConfirmationsForSats: invalid sats ${String(input)}`);
  if (sats < 1_000_000n) return 1; // < 0.01 BTC
  if (sats < 10_000_000n) return 2; // < 0.1 BTC
  if (sats < 100_000_000n) return 3; // < 1 BTC
  return 6; // >= 1 BTC, no hard cap
}

/** Confirmations of a tx in block `blockHeight` given the chain tip. */
export function confirmationsFromHeights(
  tipHeight: number | null | undefined,
  blockHeight: number | null | undefined,
): number {
  if (
    typeof tipHeight !== "number" || typeof blockHeight !== "number" ||
    !Number.isInteger(tipHeight) || !Number.isInteger(blockHeight) ||
    blockHeight <= 0 || tipHeight < blockHeight
  ) {
    return 0;
  }
  return tipHeight - blockHeight + 1;
}

export interface ConfirmationProgress {
  required: number;
  confirmations: number;
  remaining: number;
  /** True once the value policy threshold is met (credit may proceed). */
  thresholdMet: boolean;
}

export function confirmationProgress(
  amountSats: SatsInput,
  confirmations: number,
): ConfirmationProgress {
  const required = requiredConfirmationsForSats(amountSats);
  const conf = Number.isInteger(confirmations) && confirmations > 0 ? confirmations : 0;
  return {
    required,
    confirmations: conf,
    remaining: Math.max(0, required - conf),
    thresholdMet: conf >= required,
  };
}

// ---------------------------------------------------------------------------
// Txid / address helpers
// ---------------------------------------------------------------------------

export function normalizeTxid(txid: string | null | undefined): string {
  return (txid ?? "").trim().toLowerCase();
}

export function isValidTxid(txid: string | null | undefined): boolean {
  return /^[0-9a-f]{64}$/.test(normalizeTxid(txid));
}

/** Normalised, de-duplicated address set (bech32 lowercased, legacy intact). */
export function normalizeAddressSet(
  addresses: readonly (string | null | undefined)[] | null | undefined,
): Set<string> {
  const out = new Set<string>();
  for (const a of addresses ?? []) {
    const n = btcNormalizeAddress(a);
    if (n) out.add(n);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Evidence level decision (plan section 6)
// ---------------------------------------------------------------------------

export interface EvidenceDecision {
  level: EvidenceLevel;
  /** Input addresses that belong to the sender's expected set. */
  matchedInputAddresses: string[];
  reason:
    | "wallet_txid_claim_verified"
    | "wallet_txid_claim_input_unverified"
    | "linked_input_address"
    | "intent_match_only"
    | "no_intent";
}

export function decideEvidenceLevel(opts: {
  txid: string;
  inputAddresses?: readonly string[] | null;
  expectedSenderAddresses?: readonly string[] | null;
  hasIntent: boolean;
  /** Txid returned by the connected wallet for this intent, if any. */
  walletTxidClaim?: string | null;
}): EvidenceDecision {
  const expected = normalizeAddressSet(opts.expectedSenderAddresses);
  const matched = [...normalizeAddressSet(opts.inputAddresses)]
    .filter((a) => expected.has(a));

  if (!opts.hasIntent) {
    return { level: 0, matchedInputAddresses: matched, reason: "no_intent" };
  }

  const claim = normalizeTxid(opts.walletTxidClaim);
  if (claim && claim === normalizeTxid(opts.txid)) {
    // Level 3 needs BOTH the wallet-returned txid AND an input belonging
    // to the connected/linked wallet (plan section 6). A claim whose
    // inputs are all foreign (e.g. pasted txid, exchange wallet) is
    // recorded honestly at level 1, never upgraded on the claim alone.
    if (matched.length > 0) {
      return { level: 3, matchedInputAddresses: matched, reason: "wallet_txid_claim_verified" };
    }
    return { level: 1, matchedInputAddresses: matched, reason: "wallet_txid_claim_input_unverified" };
  }

  if (matched.length > 0) {
    return { level: 2, matchedInputAddresses: matched, reason: "linked_input_address" };
  }
  return { level: 1, matchedInputAddresses: matched, reason: "intent_match_only" };
}

// ---------------------------------------------------------------------------
// Allocation matching: candidate intents vs one observed output
// ---------------------------------------------------------------------------

/** Statuses in which an intent may still claim an output. */
export const MATCHABLE_INTENT_STATUSES: readonly IntentStatus[] = [
  "awaiting",
  "detected",
  "ambiguous",
];

export interface ScoredCandidate {
  intentId: string;
  senderId: string;
  evidence: EvidenceDecision;
  /** Ranking key: evidence level first, claim presence breaks level ties
   *  only inside decideEvidenceLevel (claim+input = 3 > linked = 2). */
  score: number;
}

export type MatchOutcome = "allocated" | "ambiguous" | "no_match";

export interface MatchResult {
  outcome: MatchOutcome;
  /** Set only when outcome is "allocated". */
  intent?: CandidateIntent;
  evidence?: EvidenceDecision;
  /** All candidates that matched address + exact amount, best first. */
  candidates: ScoredCandidate[];
  /** Candidates tied at the top score when outcome is "ambiguous". */
  tiedIntentIds: string[];
  reason:
    | "unique_best_evidence"
    | "tied_evidence"
    | "no_candidate"
    | "invalid_output"
    | "insufficient_verified_evidence";
}

export function isIntentExpired(
  intent: Pick<CandidateIntent, "expiresAt">,
  now: Date = new Date(),
): boolean {
  if (!intent.expiresAt) return false;
  const t = Date.parse(intent.expiresAt);
  return Number.isFinite(t) && t <= now.getTime();
}

/**
 * Match one observed output against open intents for its recipient address.
 *
 * Rules (plan sections 4 and 6):
 *  - recipient address must equal the intent snapshot (normalised);
 *  - amount must equal the intent amount exactly in sats (tolerance is a
 *    caller opt-in, default 0 - layer 2 matching is exact by design);
 *  - expired intents never auto-match (late tx = external/manual review);
 *  - require live ownership, prior intent and all inputs attributable;
 *    a tie or insufficient proof remains ambiguous. Public TXIDs never rank.
 */
export function matchOutputToIntents(
  output: ObservedOutput,
  intents: readonly CandidateIntent[],
  opts: {
    inputAddresses?: readonly string[] | null;
    now?: Date;
    toleranceSats?: bigint;
  } = {},
): MatchResult {
  const outSats = parseSats(output.amountSats);
  const outAddr = btcNormalizeAddress(output.address);
  if (outSats === null || outSats <= 0n || !outAddr || !isValidTxid(output.txid)) {
    return { outcome: "no_match", candidates: [], tiedIntentIds: [], reason: "invalid_output" };
  }
  const now = opts.now ?? new Date();
  const tolerance = opts.toleranceSats ?? 0n;

  const scored: Array<{ intent: CandidateIntent; scored: ScoredCandidate }> = [];
  for (const intent of intents) {
    if (!MATCHABLE_INTENT_STATUSES.includes(intent.status)) continue;
    if (isIntentExpired(intent, now)) continue;
    if (btcNormalizeAddress(intent.recipientBtcAddress) !== outAddr) continue;
    const intentSats = parseSats(intent.amountSats);
    if (intentSats === null) continue;
    const diff = intentSats >= outSats ? intentSats - outSats : outSats - intentSats;
    if (diff > tolerance) continue;

    // A snapshot alone is not ownership. Require live proof AND the snapshot,
    // all observed inputs attributable to the same candidate (conservative
    // for CoinJoin, exchange batches and mixed inputs), and a prior intent.
    const verified = normalizeAddressSet(intent.verifiedSenderAddresses);
    const expected = [...normalizeAddressSet(intent.expectedSenderAddresses)]
      .filter((address) => verified.has(address));
    const inputs = [...normalizeAddressSet(opts.inputAddresses)];
    const created = Date.parse(intent.createdAt ?? "");
    const seen = Date.parse(output.firstSeenAt ?? "");
    const eligible = Number.isFinite(created) && Number.isFinite(seen)
      && created < seen && inputs.length > 0
      && inputs.every((address) => expected.includes(address));
    const evidence = decideEvidenceLevel({
      txid: output.txid,
      inputAddresses: opts.inputAddresses,
      expectedSenderAddresses: eligible ? expected : [],
      hasIntent: true,
      // A public TXID must never increase attribution priority.
      walletTxidClaim: null,
    });
    scored.push({
      intent,
      scored: {
        intentId: intent.id,
        senderId: intent.senderId,
        evidence,
        score: evidence.level,
      },
    });
  }

  if (scored.length === 0) {
    return { outcome: "no_match", candidates: [], tiedIntentIds: [], reason: "no_candidate" };
  }

  scored.sort((a, b) => b.scored.score - a.scored.score);
  const candidates = scored.map((s) => s.scored);
  const topScore = candidates[0].score;
  const tied = scored.filter((s) => s.scored.score === topScore);

  if (topScore < 2) {
    return {
      outcome: "ambiguous", candidates,
      tiedIntentIds: tied.map((s) => s.intent.id),
      reason: "insufficient_verified_evidence",
    };
  }
  if (tied.length > 1) {
    return {
      outcome: "ambiguous",
      candidates,
      tiedIntentIds: tied.map((s) => s.intent.id),
      reason: "tied_evidence",
    };
  }
  return {
    outcome: "allocated",
    intent: tied[0].intent,
    evidence: tied[0].scored.evidence,
    candidates,
    tiedIntentIds: [],
    reason: "unique_best_evidence",
  };
}

// ---------------------------------------------------------------------------
// Intent lifecycle transitions (plan section 4)
// ---------------------------------------------------------------------------

/** Main chain rank; forward jumps along it are allowed because a tx can
 *  already be confirmed when first observed (small gift, required = 1). */
const MAIN_CHAIN: Partial<Record<IntentStatus, number>> = {
  created: 0,
  awaiting: 1,
  detected: 2,
  pending: 3,
  confirmed: 4,
  credited: 5,
};

/** Side-branch transitions that are not simple forward moves. */
const SIDE_TRANSITIONS: Partial<Record<IntentStatus, readonly IntentStatus[]>> = {
  created: ["expired"],
  awaiting: ["ambiguous", "expired"],
  detected: ["ambiguous", "awaiting", "expired", "replaced", "conflicted"],
  pending: ["ambiguous", "awaiting", "replaced", "conflicted", "reorged"],
  confirmed: ["reorged", "pending"],
  credited: ["reorged"],
  // Ambiguity resolves when stronger evidence arrives or rivals expire.
  ambiguous: ["detected", "pending", "awaiting", "expired"],
  // Replacement/conflict frees the intent to be sent again while in date.
  replaced: ["awaiting", "expired"],
  conflicted: ["awaiting", "expired"],
  // A late tx against an expired intent goes to manual reconciliation,
  // never straight to credited.
  expired: ["ambiguous"],
  reorged: ["pending", "confirmed", "credited"],
};

export function canTransitionIntent(from: IntentStatus, to: IntentStatus): boolean {
  if (from === to) return true; // idempotent re-write of the same status
  const fromRank = MAIN_CHAIN[from];
  const toRank = MAIN_CHAIN[to];
  if (fromRank !== undefined && toRank !== undefined && toRank > fromRank) {
    // Expired/ambiguous are side states with no rank; main-chain forward
    // moves from them go through SIDE_TRANSITIONS below.
    return true;
  }
  return (SIDE_TRANSITIONS[from] ?? []).includes(to);
}

export interface TransitionResult {
  ok: boolean;
  from: IntentStatus;
  to: IntentStatus;
  reason?: "illegal_transition";
}

export function transitionIntent(from: IntentStatus, to: IntentStatus): TransitionResult {
  return canTransitionIntent(from, to)
    ? { ok: true, from, to }
    : { ok: false, from, to, reason: "illegal_transition" };
}

// ---------------------------------------------------------------------------
// RBF replacement classification (plan section 7)
// ---------------------------------------------------------------------------

/** BIP-125: any input sequence below 0xfffffffe signals replaceability. */
export function isRbfSignaled(sequences: readonly (number | null | undefined)[]): boolean {
  return sequences.some(
    (s) => typeof s === "number" && Number.isInteger(s) && s >= 0 && s < 0xfffffffe,
  );
}

export type ReplacementKind =
  | "not_replacement"
  | "possible_replacement_address_only"
  | "same_recipient_same_amount"
  | "changed_recipient_or_amount";

export interface ReplacementClassification {
  kind: ReplacementKind;
  sharedInputOutpoints: string[];
  sharedInputAddresses: string[];
  /** Output in the new tx that preserves the allocated gift, if any. */
  preservedOutput?: ObservedOutput;
}

/**
 * Classify newTx relative to oldTx. A true replacement/conflict spends at
 * least one identical prevout; shared input *addresses* alone are only a
 * hint (same wallet, different coins) and must not revoke an allocation.
 *
 * When `allocated` (the output previously allocated to a gift) is given:
 *  - same_recipient_same_amount: allocation moves to the new txid;
 *  - changed_recipient_or_amount: allocation is revoked, intent reopens.
 */
export function classifyReplacement(
  oldTx: ObservedTx,
  newTx: ObservedTx,
  allocated?: { address: string; amountSats: SatsInput } | null,
): ReplacementClassification {
  const oldOutpoints = new Set((oldTx.inputOutpoints ?? []).map((o) => o.trim().toLowerCase()));
  const sharedInputOutpoints = [...new Set((newTx.inputOutpoints ?? []).map((o) => o.trim().toLowerCase()))]
    .filter((o) => o && oldOutpoints.has(o));
  const oldAddrs = normalizeAddressSet(oldTx.inputAddresses);
  const sharedInputAddresses = [...normalizeAddressSet(newTx.inputAddresses)]
    .filter((a) => oldAddrs.has(a));

  if (normalizeTxid(oldTx.txid) === normalizeTxid(newTx.txid) || sharedInputOutpoints.length === 0) {
    return {
      kind: sharedInputAddresses.length > 0 && normalizeTxid(oldTx.txid) !== normalizeTxid(newTx.txid)
        ? "possible_replacement_address_only"
        : "not_replacement",
      sharedInputOutpoints,
      sharedInputAddresses,
    };
  }

  if (!allocated) {
    // Shared prevout but no allocated output to compare against: treat as
    // changed so callers revoke/reconcile rather than silently keep.
    return { kind: "changed_recipient_or_amount", sharedInputOutpoints, sharedInputAddresses };
  }

  const wantAddr = btcNormalizeAddress(allocated.address);
  const wantSats = parseSats(allocated.amountSats);
  const preservedOutput = (newTx.outputs ?? []).find((o) => {
    const sats = parseSats(o.amountSats);
    return btcNormalizeAddress(o.address) === wantAddr &&
      sats !== null && wantSats !== null && sats === wantSats;
  });

  return {
    kind: preservedOutput ? "same_recipient_same_amount" : "changed_recipient_or_amount",
    sharedInputOutpoints,
    sharedInputAddresses,
    preservedOutput,
  };
}

// ---------------------------------------------------------------------------
// Provider quota arithmetic (plan section 5)
// ---------------------------------------------------------------------------

export interface ProviderQuota {
  activeRecipientAddresses: number;
  intervalSeconds: number;
  providers: number;
  /** Total address-endpoint calls per hour across all providers. */
  requestsPerHourTotal: number;
  /** Calls per hour landing on each provider when alternating evenly. */
  requestsPerHourPerProvider: number;
  limitPerHourPerProvider: number;
  headroomPerProvider: number;
  withinLimit: boolean;
  /** Most distinct active recipient addresses the interval can sustain. */
  maxAddressesWithinLimit: number;
  /** Slowest interval (seconds) that keeps this load within the limit. */
  recommendedIntervalSeconds: number;
}

/**
 * Quota scales with distinct active recipient addresses, not senders:
 * one grouped call per address per interval, alternating providers.
 * Defaults mirror the plan: Blockstream ceiling 700 req/hour/IP.
 */
export function providerQuota(opts: {
  activeRecipientAddresses: number;
  intervalSeconds: number;
  providers?: number;
  limitPerHourPerProvider?: number;
}): ProviderQuota {
  const addresses = Math.max(0, Math.floor(opts.activeRecipientAddresses) || 0);
  const interval = Math.max(1, Math.floor(opts.intervalSeconds) || 1);
  const providers = Math.max(1, Math.floor(opts.providers ?? 2) || 1);
  const limit = Math.max(1, Math.floor(opts.limitPerHourPerProvider ?? 700) || 1);

  const perAddressPerHour = 3600 / interval;
  const total = addresses * perAddressPerHour;
  const perProvider = total / providers;
  const maxAddresses = Math.floor((limit * providers) / perAddressPerHour);
  // Interval needed so per-provider load == limit (never below current).
  const needed = addresses === 0
    ? interval
    : Math.ceil((addresses * 3600) / (limit * providers));

  return {
    activeRecipientAddresses: addresses,
    intervalSeconds: interval,
    providers,
    requestsPerHourTotal: Math.ceil(total),
    requestsPerHourPerProvider: Math.ceil(perProvider),
    limitPerHourPerProvider: limit,
    headroomPerProvider: limit - Math.ceil(perProvider),
    withinLimit: perProvider <= limit,
    maxAddressesWithinLimit: maxAddresses,
    recommendedIntervalSeconds: Math.max(interval, needed),
  };
}
