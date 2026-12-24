/**
 * btcScannerGuard - round #29 (2026-12-24) guards for the legacy BTC
 * scanner and for BTC gift effects.
 *
 * Incident: angelthutrang linked a new BTC address; the legacy scanner
 * then backfilled an April 2026 sweep from her own old address to the
 * new one as an external gift, and round #28 immediate effects created
 * a public Home celebration post for it on 2026-12-23. She confirmed
 * it was a self-transfer.
 *
 * Rules encoded here (pure, unit-tested):
 *  1. Tombstone wins: a donation marked leaderboard_eligibility =
 *     'self_transfer' or present in hidden_misrecorded_donations must
 *     never (re)gain a post, message or notification, and the scanner
 *     must never re-record its tx as a gift.
 *  2. Self-transfer: any input address that belongs to the recipient's
 *     known address set (current btc_address, profiles.btc_addresses,
 *     verified aux addresses, ownership history, and previous
 *     recipient_address values from that profile's donation history)
 *     is the recipient moving their own coins - not a gift, no
 *     donation row, no effects, no Honor.
 *  3. Historical backfill: a tx whose block time is older than the
 *     recent window (24h New Gift Effects Window, agreed with Angel GPT 2026-12-24; 24-72h is late reconciliation, silent; older is historical silent sync), or before the recipient address was linked
 *     (ownership valid_from, when known), or before the recipient
 *     profile existed, is recorded silently as wallet history only -
 *     no donation row (so no Honor / points), no post, message or
 *     notification. full_history only widens how far back the scanner
 *     fetches; it no longer grants gift effects to old txs.
 *  4. Everything else is a real new gift and keeps round #28
 *     immediate effects, including recent external gifts.
 *
 * The 24h window is deliberately generous next to the scanner's
 * 5-minute cron and the monitor's 15-second mempool watch: a genuine
 * gift is normally detected within minutes, so 24h only absorbs long
 * outages. A gift first seen after 24h still lands in the recipient's
 * private wallet history, it just is not celebrated or counted.
 */
import { btcNormalizeAddress } from "./btcAddress.ts";

export const BTC_SCANNER_RECENT_WINDOW_MS = 24 * 60 * 60 * 1000;

export type BtcScannerVerdict =
  | { action: "gift" }
  | { action: "silent_history"; reason: "older_than_recent_window" | "before_address_linked" | "before_profile_created" }
  | { action: "skip_self_transfer"; reason: "sender_in_recipient_known_addresses" }
  | { action: "skip_tombstone"; reason: "tombstoned_tx" };

export interface BtcScannerClassifyInput {
  nowMs: number;
  blockTimeMs: number;
  /** All input (vin) addresses of the tx, raw or normalized. */
  senderAddresses: readonly (string | null | undefined)[];
  /** Normalized known addresses of the recipient profile. */
  recipientKnownAddresses: ReadonlySet<string>;
  /** Ownership valid_from for the output address, when known. */
  recipientLinkedAtMs?: number | null;
  recipientProfileCreatedAtMs?: number | null;
  /** Tx already recorded as self_transfer / hidden misrecorded. */
  tombstoned?: boolean;
  recentWindowMs?: number;
}

export function classifyBtcScannerOutput(
  input: BtcScannerClassifyInput,
): BtcScannerVerdict {
  if (input.tombstoned) return { action: "skip_tombstone", reason: "tombstoned_tx" };

  for (const raw of input.senderAddresses) {
    const addr = btcNormalizeAddress(raw);
    if (addr && input.recipientKnownAddresses.has(addr)) {
      return { action: "skip_self_transfer", reason: "sender_in_recipient_known_addresses" };
    }
  }

  if (
    input.recipientLinkedAtMs != null
    && Number.isFinite(input.recipientLinkedAtMs)
    && input.blockTimeMs < input.recipientLinkedAtMs
  ) {
    return { action: "silent_history", reason: "before_address_linked" };
  }
  if (
    input.recipientProfileCreatedAtMs != null
    && Number.isFinite(input.recipientProfileCreatedAtMs)
    && input.blockTimeMs < input.recipientProfileCreatedAtMs
  ) {
    return { action: "silent_history", reason: "before_profile_created" };
  }
  const windowMs = input.recentWindowMs ?? BTC_SCANNER_RECENT_WINDOW_MS;
  if (input.blockTimeMs < input.nowMs - windowMs) {
    return { action: "silent_history", reason: "older_than_recent_window" };
  }
  return { action: "gift" };
}

/**
 * Extract normalized BTC addresses from profiles.btc_addresses jsonb.
 * Tolerates an array of strings and an array of { address } objects;
 * anything else yields no addresses.
 */
export function extractBtcAddressesFromJsonb(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    let raw: string | null = null;
    if (typeof item === "string") raw = item;
    else if (item && typeof item === "object" && typeof (item as { address?: unknown }).address === "string") {
      raw = (item as { address: string }).address;
    }
    const addr = btcNormalizeAddress(raw);
    if (addr) out.push(addr);
  }
  return out;
}

export interface BtcGiftEffectsSuppressInput {
  leaderboardEligibility?: string | null;
  /** Row exists in hidden_misrecorded_donations. */
  hiddenTombstone?: boolean;
  metadataSource?: string | null;
  metadataSilent?: boolean;
  donationCreatedAtMs?: number | null;
  nowMs: number;
  hasPost?: boolean;
  recentWindowMs?: number;
}

export type BtcGiftEffectsSuppressVerdict =
  | { suppress: false }
  | {
      suppress: true;
      /** true: not even history snapshot sync (tombstone). false: silent history still syncs. */
      suppressHistorySync: boolean;
      reason: "self_transfer_eligibility" | "hidden_misrecorded" | "metadata_silent" | "stale_scanner_backfill";
    };

/**
 * Defense in depth at the effects chokepoint shared by
 * record-donation, btc-gift-monitor and scan-btc-transactions:
 * tombstoned donations never regain celebration effects, and a
 * scanner-sourced donation whose created_at (block time for
 * confirmed scanner rows) is already older than the recent window
 * and which has no post yet is a backfill, not a new gift - sync
 * its history silently, create no post/message/notification.
 * A donation that already has a post keeps repair behavior, so a
 * partially-created recent gift can still be completed.
 */
export function shouldSuppressBtcGiftEffects(
  input: BtcGiftEffectsSuppressInput,
): BtcGiftEffectsSuppressVerdict {
  if (input.leaderboardEligibility === "self_transfer") {
    return { suppress: true, suppressHistorySync: true, reason: "self_transfer_eligibility" };
  }
  if (input.hiddenTombstone) {
    return { suppress: true, suppressHistorySync: true, reason: "hidden_misrecorded" };
  }
  if (input.metadataSilent) {
    return { suppress: true, suppressHistorySync: false, reason: "metadata_silent" };
  }
  const windowMs = input.recentWindowMs ?? BTC_SCANNER_RECENT_WINDOW_MS;
  if (
    input.metadataSource === "scan-btc-transactions"
    && !input.hasPost
    && input.donationCreatedAtMs != null
    && Number.isFinite(input.donationCreatedAtMs)
    && input.donationCreatedAtMs < input.nowMs - windowMs
  ) {
    return { suppress: true, suppressHistorySync: false, reason: "stale_scanner_backfill" };
  }
  return { suppress: false };
}

// deno-lint-ignore no-explicit-any
type SupabaseAdmin = any;

/**
 * Tombstone lookup shared by the writers: eligibility flag on the
 * donation row itself, or a hidden_misrecorded_donations row keyed
 * by donation_id. A lookup error fails open on the hidden table only
 * (the eligibility flag is already in hand); callers log the error.
 */
export async function isBtcDonationTombstoned(
  supabase: SupabaseAdmin,
  donationId: string,
  leaderboardEligibility?: string | null,
): Promise<boolean> {
  if (leaderboardEligibility === "self_transfer") return true;
  const { data, error } = await supabase
    .from("hidden_misrecorded_donations")
    .select("donation_id")
    .eq("donation_id", donationId)
    .maybeSingle();
  if (error) {
    console.error(`[btcScannerGuard] hidden_misrecorded_donations lookup failed donation=${donationId}:`, error);
    return false;
  }
  return !!data;
}
