/**
 * btc-gift-monitor - server-side mempool observer and allocator for the
 * Bitcoin Gift Engine (round #27, layer 2). Cron-invoked, never public.
 *
 * Auth (fail closed): header `x-cron-secret` must equal env
 * BTC_GIFT_CRON_SECRET, or Authorization Bearer must equal the Supabase
 * service key (SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY). If the
 * cron secret env is missing and no service bearer is presented, every
 * request is rejected. No secret is hardcoded.
 *
 * Mode (env BTC_GIFT_ENGINE_MODE):
 *   observe  (default) - upsert btc_transactions / btc_transaction_outputs
 *             and audit events only; never allocates, never touches
 *             donations. Intent expiry housekeeping still runs.
 *   allocate - additionally matches outputs to intents (evidence levels,
 *             ambiguous on ties), records pending donations idempotently,
 *             tracks confirmations, marks intents confirmed at the value
 *             policy threshold (without flipping the donation, see below),
 *             credits intent/allocation once the donation itself is
 *             confirmed, and reconciles RBF replacements.
 *
 * Provider discipline (plan section 5): one endpoint per distinct
 * recipient address per run - GET /address/:addr/txs/mempool - grouped
 * across all open intents for that address, alternating mempool.space and
 * blockstream.info per address and per run. 429/5xx backs off and tries
 * the other provider once; 429 from both stops the address loop for this
 * run (quota protection). Confirmation checks use GET /tx/:txid/status
 * plus one /blocks/tip/height per run, capped per run.
 *
 * Anti-overlap: an in-process flag guards a warm instance, and the
 * single-row btc_gift_monitor_lease table (migration section 3.6) guards
 * across instances. A run claims the lease with one conditional UPDATE
 * (id = 1 and locked_until < now()) and releases it by holder when done.
 * No RPC: a plain pg_try_advisory_xact_lock RPC does NOT work through
 * PostgREST because the RPC transaction ends before the monitor body
 * runs. Fail closed: if the lease row cannot be claimed because the
 * table/row is missing or the update errors, the run is skipped instead
 * of falling back to unguarded execution.
 *
 * Community effects (round #28): the gift post, message and
 * notification are ensured idempotently at detection time through the
 * shared btcGiftEffects helper, with normal congratulation wording;
 * confirmation stays internal (pending status, zero light score,
 * Honor Board only after confirmation). This monitor still NEVER
 * flips donations.status to confirmed: scan-btc-transactions owns
 * that flip and re-ensures the same effects as repair. When the
 * confirmation threshold is met while the donation is still pending, the
 * monitor only marks the intent confirmed and refreshes the donation
 * confirmations/block_height counters; the scanner then promotes the
 * donation (with its community effects) on its own cadence, and a later
 * monitor run credits the intent/allocation once it sees the donation
 * confirmed. Trade-off, accepted: final credited state waits for the
 * scanner, and if the scanner stalls the intent stays confirmed (never
 * silently credited) until it recovers.
 *
 * Reorg safety follows the same ownership line: because the monitor never
 * flipped the donation, it also never reverts donations.status. A reorg
 * below threshold only reverts the intent to reorged and the allocation
 * back to allocated, logs a reorged event, and - when the donation is
 * already confirmed, meaning community effects may already have run -
 * flags a manual_review event for the scanner/manual path to unwind.
 */

import { handleCors } from "../_shared/cors.ts";
import { jsonError, jsonOk } from "../_shared/response.ts";
import { createAdminClient } from "../_shared/supabase.ts";
import { btcNormalizeAddress } from "../_shared/btcAddress.ts";
import { satsToBtc } from "../_shared/btcAmount.ts";
import { ensureBtcGiftEffects, retireBtcGiftEffects } from "../_shared/btcGiftEffects.ts";
import { isBtcDonationTombstoned } from "../_shared/btcScannerGuard.ts";
import {
  canTransitionIntent,
  classifyReplacement,
  confirmationProgress,
  confirmationsFromHeights,
  isRbfSignaled,
  matchOutputToIntents,
  normalizeTxid,
  parseSats,
  requiredConfirmationsForSats,
  type CandidateIntent,
  type IntentStatus,
  type ObservedTx,
} from "../_shared/btcGiftEngine.ts";

// deno-lint-ignore no-explicit-any
type SupabaseAdmin = any;

const PROVIDERS = [
  { name: "mempool", base: "https://mempool.space/api" },
  { name: "blockstream", base: "https://blockstream.info/api" },
] as const;

const FETCH_TIMEOUT_MS = 8_000;
const PENDING_TX_MISSING_FAIL_MS = 72 * 60 * 60 * 1000; // matches scan-btc
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface EsploraTx {
  txid: string;
  version?: number;
  locktime?: number;
  weight?: number;
  fee?: number;
  status?: { confirmed?: boolean; block_height?: number; block_hash?: string; block_time?: number };
  vin?: Array<{
    txid?: string;
    vout?: number;
    sequence?: number;
    prevout?: { scriptpubkey_address?: string; value?: number } | null;
  }>;
  vout?: Array<{ scriptpubkey_address?: string; value?: number }>;
}

interface IntentRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  recipient_btc_address: string;
  amount_sats: number | string;
  message: string | null;
  message_template: string | null;
  card_theme: string | null;
  send_method: string;
  expected_sender_addresses: string[] | null;
  status: IntentStatus;
  expires_at: string;
  donation_id: string | null;
  created_at: string;
  detected_at: string | null;
  credited_at: string | null;
}

interface Summary {
  mode: string;
  lock: string;
  addresses_scanned: number;
  provider_calls: number;
  provider_errors: number;
  txs_upserted: number;
  outputs_upserted: number;
  intents_expired: number;
  allocated: number;
  ambiguous: number;
  donations_created: number;
  donations_claimed: number;
  // Intents newly marked confirmed at threshold while their donation is
  // still pending, i.e. waiting for the scanner to promote the donation.
  intents_confirmed: number;
  credited: number;
  reorged: number;
  rbf_moved: number;
  rbf_revoked: number;
  confirmation_checks: number;
  errors: string[];
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isAuthorized(req: Request): boolean {
  const cronSecret = Deno.env.get("BTC_GIFT_CRON_SECRET") ?? "";
  const presented = req.headers.get("x-cron-secret") ?? "";
  if (cronSecret && presented && timingSafeEqual(presented, cronSecret)) return true;

  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const serviceKeys = [
    Deno.env.get("SUPABASE_SECRET_KEY") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  ].filter((k) => k.length > 0);
  return bearer.length > 0 && serviceKeys.some((k) => timingSafeEqual(bearer, k));
}

// ---------------------------------------------------------------------------
// Provider fetching with alternation and backoff
// ---------------------------------------------------------------------------

interface FetchResult {
  ok: boolean;
  status: number;
  body: unknown;
  provider: string;
  quotaExhausted: boolean;
}

async function fetchProviderPath(
  path: string,
  startProviderIdx: number,
  summary: Summary,
): Promise<FetchResult> {
  let saw429 = 0;
  for (let attempt = 0; attempt < PROVIDERS.length; attempt++) {
    const provider = PROVIDERS[(startProviderIdx + attempt) % PROVIDERS.length];
    summary.provider_calls += 1;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(`${provider.base}${path}`, {
        headers: { accept: "application/json" },
        signal: ctrl.signal,
      });
      if (res.ok) {
        return { ok: true, status: res.status, body: await res.json(), provider: provider.name, quotaExhausted: false };
      }
      summary.provider_errors += 1;
      if (res.status === 404) {
        // Definitive for this provider; still confirm with the other one
        // before anyone concludes a tx is gone (plan section 4).
        if (attempt === PROVIDERS.length - 1) {
          return { ok: false, status: 404, body: null, provider: provider.name, quotaExhausted: false };
        }
        continue;
      }
      if (res.status === 429) saw429 += 1;
      // Backoff before switching provider on 429 / 5xx.
      await sleep(800 * (attempt + 1));
    } catch (_e) {
      summary.provider_errors += 1;
      await sleep(500 * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    ok: false,
    status: saw429 === PROVIDERS.length ? 429 : 0,
    body: null,
    provider: "none",
    quotaExhausted: saw429 === PROVIDERS.length,
  };
}

// ---------------------------------------------------------------------------
// Small DB helpers
// ---------------------------------------------------------------------------

async function logEvent(
  supabase: SupabaseAdmin,
  event: {
    intent_id?: string | null;
    txid?: string | null;
    donation_id?: string | null;
    event_type: string;
    from_status?: string | null;
    to_status?: string | null;
    detail?: Record<string, unknown>;
  },
): Promise<void> {
  const { error } = await supabase.from("btc_gift_events").insert({
    intent_id: event.intent_id ?? null,
    txid: event.txid ?? null,
    donation_id: event.donation_id ?? null,
    event_type: event.event_type,
    from_status: event.from_status ?? null,
    to_status: event.to_status ?? null,
    detail: event.detail ?? {},
    actor: "scanner",
  });
  if (error) console.error("[btc-gift-monitor] event log failed:", error.message);
}

async function setIntentStatus(
  supabase: SupabaseAdmin,
  intent: IntentRow,
  to: IntentStatus,
  extra: Record<string, unknown> = {},
): Promise<boolean> {
  if (!canTransitionIntent(intent.status, to)) {
    console.warn(`[btc-gift-monitor] illegal intent transition ${intent.status} -> ${to} (${intent.id})`);
    return false;
  }
  const { data, error } = await supabase
    .from("btc_gift_intents")
    .update({ status: to, ...extra })
    .eq("id", intent.id)
    .eq("status", intent.status)
    .select("id");
  if (error) {
    console.error("[btc-gift-monitor] intent update failed:", error.message);
    return false;
  }
  if (!data || data.length === 0) return false; // concurrent mover won
  intent.status = to;
  Object.assign(intent, extra);
  return true;
}

// ---------------------------------------------------------------------------
// Tx / output upserts
// ---------------------------------------------------------------------------

function txInputAddresses(tx: EsploraTx): string[] {
  const set = new Set<string>();
  for (const vin of tx.vin ?? []) {
    const a = btcNormalizeAddress(vin.prevout?.scriptpubkey_address);
    if (a) set.add(a);
  }
  return [...set];
}

function txInputOutpoints(tx: EsploraTx): string[] {
  const out: string[] = [];
  for (const vin of tx.vin ?? []) {
    if (vin.txid && Number.isInteger(vin.vout)) {
      out.push(`${normalizeTxid(vin.txid)}:${vin.vout}`);
    }
  }
  return out;
}

function toObservedTx(tx: EsploraTx): ObservedTx {
  return {
    txid: normalizeTxid(tx.txid),
    inputAddresses: txInputAddresses(tx),
    inputOutpoints: txInputOutpoints(tx),
    outputs: (tx.vout ?? [])
      .map((o, vout) => ({
        txid: normalizeTxid(tx.txid),
        vout,
        address: btcNormalizeAddress(o.scriptpubkey_address),
        amountSats: o.value ?? 0,
      }))
      .filter((o) => o.address && o.amountSats > 0),
    rbfSignaled: isRbfSignaled((tx.vin ?? []).map((v) => v.sequence)),
  };
}

async function upsertTxAndOutputs(
  supabase: SupabaseAdmin,
  tx: EsploraTx,
  provider: string,
  tipHeight: number | null,
  recipientIdByAddress: Map<string, string | null>,
  summary: Summary,
): Promise<void> {
  const txid = normalizeTxid(tx.txid);
  const nowIso = new Date().toISOString();
  const confirmed = tx.status?.confirmed === true;
  const blockHeight = confirmed ? (tx.status?.block_height ?? null) : null;
  const inputAddresses = txInputAddresses(tx);
  const totalInput = (tx.vin ?? []).reduce((s, v) => s + (v.prevout?.value ?? 0), 0);
  const totalOutput = (tx.vout ?? []).reduce((s, o) => s + (o.value ?? 0), 0);

  const { data: existing } = await supabase
    .from("btc_transactions")
    .select("txid, first_seen_at, provider_first_seen, status")
    .eq("txid", txid)
    .maybeSingle();

  const terminal = existing && ["replaced", "conflicted", "dropped"].includes(existing.status);
  const row = {
    txid,
    first_seen_at: existing?.first_seen_at ?? nowIso,
    last_seen_at: nowIso,
    seen_in_mempool: !confirmed,
    block_height: blockHeight,
    block_hash: confirmed ? (tx.status?.block_hash ?? null) : null,
    confirmations: confirmationsFromHeights(tipHeight, blockHeight),
    confirmed_at: confirmed && tx.status?.block_time
      ? new Date(tx.status.block_time * 1000).toISOString()
      : null,
    fee_sats: typeof tx.fee === "number" ? tx.fee : null,
    size_vbytes: typeof tx.weight === "number" ? Math.ceil(tx.weight / 4) : null,
    rbf_signaled: isRbfSignaled((tx.vin ?? []).map((v) => v.sequence)),
    input_addresses: inputAddresses,
    total_input_sats: totalInput > 0 ? totalInput : null,
    total_output_sats: totalOutput > 0 ? totalOutput : null,
    provider_first_seen: existing?.provider_first_seen ?? provider,
    provider_last_seen: provider,
    status: terminal ? existing.status : confirmed ? "confirmed" : "mempool",
    raw_summary: {
      input_outpoints: txInputOutpoints(tx),
      vin_count: tx.vin?.length ?? 0,
      vout_count: tx.vout?.length ?? 0,
      version: tx.version ?? null,
      locktime: tx.locktime ?? null,
    },
  };
  const { error: txErr } = await supabase
    .from("btc_transactions")
    .upsert(row, { onConflict: "txid" });
  if (txErr) throw new Error(`btc_transactions upsert ${txid}: ${txErr.message}`);
  summary.txs_upserted += 1;

  const outputs = (tx.vout ?? [])
    .map((o, vout) => {
      const address = btcNormalizeAddress(o.scriptpubkey_address);
      if (!address || !o.value || o.value <= 0) return null;
      return {
        txid,
        vout,
        address,
        amount_sats: String(o.value),
        recipient_id: recipientIdByAddress.get(address) ?? null,
      };
    })
    .filter((o) => o !== null);
  if (outputs.length > 0) {
    const { error: outErr } = await supabase
      .from("btc_transaction_outputs")
      .upsert(outputs, { onConflict: "txid,vout" });
    if (outErr) throw new Error(`btc_transaction_outputs upsert ${txid}: ${outErr.message}`);
    summary.outputs_upserted += outputs.length;
  }
}

// ---------------------------------------------------------------------------
// Expiry sweep
// ---------------------------------------------------------------------------

async function expireStaleIntents(supabase: SupabaseAdmin, summary: Summary): Promise<void> {
  const nowIso = new Date().toISOString();
  const detectedCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: stale } = await supabase
    .from("btc_gift_intents")
    .select("*")
    .in("status", ["created", "awaiting", "ambiguous", "detected"])
    .lt("expires_at", nowIso)
    .order("expires_at", { ascending: true })
    .limit(200);
  for (const row of (stale ?? []) as IntentRow[]) {
    // A detected intent (wallet claim attached) gets a 24h grace window:
    // its tx may still be crawling through the mempool.
    if (row.status === "detected" && row.expires_at >= detectedCutoff) continue;
    if (row.donation_id) continue;
    const from = row.status;
    if (await setIntentStatus(supabase, row, "expired")) {
      summary.intents_expired += 1;
      await logEvent(supabase, {
        intent_id: row.id, event_type: "expired",
        from_status: from, to_status: "expired",
        detail: { reason: "ttl_elapsed" },
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Allocation (allocate mode only)
// ---------------------------------------------------------------------------

async function loadWalletClaims(
  supabase: SupabaseAdmin,
  intentIds: string[],
): Promise<Map<string, string>> {
  const claims = new Map<string, string>();
  if (intentIds.length === 0) return claims;
  const { data } = await supabase
    .from("btc_gift_events")
    .select("intent_id, txid, detail, created_at")
    .in("intent_id", intentIds)
    .eq("event_type", "tx_detected")
    .order("created_at", { ascending: true })
    .limit(500);
  for (const e of data ?? []) {
    const claim = e.detail?.wallet_txid_claim;
    if (e.intent_id && typeof claim === "string") claims.set(e.intent_id, normalizeTxid(claim));
  }
  return claims;
}

async function createOrClaimDonation(
  supabase: SupabaseAdmin,
  intent: IntentRow,
  tx: EsploraTx,
  vout: number,
  outputAddress: string,
  evidenceLevel: number,
  summary: Summary,
): Promise<{ donationId: string | null; conflict: boolean }> {
  const txid = normalizeTxid(tx.txid);
  // Round #29 tombstone: a tx already cleaned up as a self-transfer /
  // hidden misrecord must never be claimed, re-recorded or
  // re-celebrated by allocation. ensureBtcGiftEffects also guards,
  // this stops the claim mutation itself.
  const { data: tombstoneRow } = await supabase
    .from("donations")
    .select("id, leaderboard_eligibility")
    .eq("tx_hash", txid)
    .eq("recipient_id", intent.recipient_id)
    .maybeSingle();
  if (tombstoneRow
    && await isBtcDonationTombstoned(supabase, tombstoneRow.id, tombstoneRow.leaderboard_eligibility)) {
    await logEvent(supabase, {
      intent_id: intent.id, txid, donation_id: tombstoneRow.id,
      event_type: "manual_review",
      detail: { reason: "tombstoned_self_transfer" },
    });
    return { donationId: null, conflict: true };
  }
  const sats = parseSats(intent.amount_sats) ?? 0n;
  const metadata = {
    source: "btc-gift-monitor",
    intent_id: intent.id,
    evidence_level: evidenceLevel,
    sender_verified: evidenceLevel >= 2,
    required_confirmations: requiredConfirmationsForSats(sats),
    detected_at: new Date().toISOString(),
  };
  const { data: inserted, error: insertErr } = await supabase
    .from("donations")
    .insert({
      sender_id: intent.sender_id,
      recipient_id: intent.recipient_id,
      amount: satsToBtc(sats),
      token_symbol: "BTC",
      token_address: null,
      chain_id: 0,
      chain_family: "bitcoin",
      tx_hash: txid,
      vout_index: vout,
      message: intent.message,
      message_template: intent.message_template,
      card_theme: intent.card_theme || "celebration",
      status: "pending",
      is_external: false,
      sender_address: txInputAddresses(tx)[0] ?? null,
      recipient_address: outputAddress,
      confirmations: 0,
      light_score_earned: 0,
      metadata,
    })
    .select("id")
    .single();
  if (!insertErr && inserted) {
    summary.donations_created += 1;
    await ensureBtcGiftEffects(supabase, inserted.id);
    return { donationId: inserted.id, conflict: false };
  }
  if ((insertErr as { code?: string } | null)?.code !== "23505") {
    throw new Error(`donations insert ${txid}: ${insertErr?.message}`);
  }

  // Unique key won by a concurrent writer (layer 1 record-donation or the
  // background scanner). Reuse that row; claim it only if it is still an
  // unidentified external gift, mirroring record-donation's claim path.
  const { data: existing } = await supabase
    .from("donations")
    .select("id, sender_id, status, metadata")
    .eq("tx_hash", txid)
    .eq("recipient_id", intent.recipient_id)
    .maybeSingle();
  if (!existing) return { donationId: null, conflict: true };
  if (existing.sender_id === intent.sender_id) {
    await ensureBtcGiftEffects(supabase, existing.id);
    return { donationId: existing.id, conflict: false };
  }
  if (existing.sender_id === null) {
    const { data: claimed } = await supabase
      .from("donations")
      .update({
        sender_id: intent.sender_id,
        is_external: false,
        message: intent.message,
        message_template: intent.message_template,
        vout_index: vout,
        metadata: { ...(existing.metadata ?? {}), ...metadata, claimed_external: true },
      })
      .eq("id", existing.id)
      .is("sender_id", null)
      .select("id");
    if (claimed && claimed.length > 0) {
      summary.donations_claimed += 1;
      await ensureBtcGiftEffects(supabase, existing.id);
      return { donationId: existing.id, conflict: false };
    }
  }
  // Recorded for a different sender: never steal it, flag for review.
  await logEvent(supabase, {
    intent_id: intent.id, txid, donation_id: existing.id,
    event_type: "manual_review",
    detail: { reason: "donation_recorded_for_other_sender" },
  });
  return { donationId: null, conflict: true };
}

async function allocateObservedTxs(
  supabase: SupabaseAdmin,
  observed: Array<{ tx: EsploraTx; address: string }>,
  intentsByAddress: Map<string, IntentRow[]>,
  claims: Map<string, string>,
  summary: Summary,
): Promise<void> {
  for (const { tx, address } of observed) {
    const intents = intentsByAddress.get(address) ?? [];
    if (intents.length === 0) continue;
    const txid = normalizeTxid(tx.txid);
    const inputAddresses = txInputAddresses(tx);
    // Do not infer ownership from a partial vin list or a client claim.
    // Until aux proof provenance is audited, only BIP-322 verified primary
    // addresses qualify for automatic attribution in this path.
    const completeInputs = (tx.vin?.length ?? 0) > 0
      && (tx.vin ?? []).every((vin) => !!btcNormalizeAddress(vin.prevout?.scriptpubkey_address));
    const { data: owners, error: ownerError } = await supabase.from("profiles")
      .select("id, btc_address").gte("btc_verification_level", 2)
      .in("id", [...new Set(intents.map((i) => i.sender_id))]);
    if (ownerError) throw new Error("load verified BTC ownership failed");
    const { data: observation, error: observationError } = await supabase
      .from("btc_transactions").select("first_seen_at").eq("txid", txid).single();
    if (observationError || !observation) throw new Error("load BTC observation failed");
    const verifiedBySender = new Map<string, string>();
    for (const owner of owners ?? []) {
      const addr = btcNormalizeAddress(owner.btc_address);
      if (addr) verifiedBySender.set(owner.id, addr);
    }

    for (let vout = 0; vout < (tx.vout?.length ?? 0); vout++) {
      const out = tx.vout![vout];
      const outAddr = btcNormalizeAddress(out.scriptpubkey_address);
      if (outAddr !== address || !out.value || out.value <= 0) continue;

      const candidates: CandidateIntent[] = intents.map((i) => ({
        id: i.id,
        senderId: i.sender_id,
        recipientId: i.recipient_id,
        recipientBtcAddress: i.recipient_btc_address,
        amountSats: i.amount_sats,
        expectedSenderAddresses: i.expected_sender_addresses ?? [],
        verifiedSenderAddresses: verifiedBySender.has(i.sender_id) ? [verifiedBySender.get(i.sender_id)!] : [],
        createdAt: i.created_at,
        status: i.status,
        expiresAt: i.expires_at,
        walletTxidClaim: claims.get(i.id) ?? null,
      }));
      const match = matchOutputToIntents(
        { txid, vout, address: outAddr, amountSats: out.value, firstSeenAt: observation.first_seen_at },
        candidates,
        { inputAddresses: completeInputs ? inputAddresses : [] },
      );
      if (match.outcome === "no_match") continue;

      const { data: existingAlloc } = await supabase
        .from("btc_gift_allocations")
        .select("id, intent_id, donation_id, status")
        .eq("txid", txid)
        .eq("vout", vout)
        .maybeSingle();

      if (match.outcome === "ambiguous") {
        if (existingAlloc && existingAlloc.status !== "ambiguous") continue;
        if (!existingAlloc) {
          await supabase.from("btc_gift_allocations").insert({
            intent_id: null, txid, vout, donation_id: null,
            sender_evidence_level: match.candidates[0]?.evidence.level ?? 1,
            evidence_detail: { tied_intent_ids: match.tiedIntentIds },
            allocated_sats: String(out.value), status: "ambiguous",
          });
        }
        for (const tiedId of match.tiedIntentIds) {
          const intent = intents.find((i) => i.id === tiedId);
          if (intent && intent.status !== "ambiguous") {
            const from = intent.status;
            if (await setIntentStatus(supabase, intent, "ambiguous")) {
              await logEvent(supabase, {
                intent_id: intent.id, txid, event_type: "allocation_ambiguous",
                from_status: from, to_status: "ambiguous",
                detail: { tied_intent_ids: match.tiedIntentIds, vout },
              });
            }
          }
        }
        summary.ambiguous += 1;
        continue;
      }

      // Unique winner.
      const winner = intents.find((i) => i.id === match.intent!.id)!;
      const evidence = match.evidence!;
      if (existingAlloc?.donation_id) {
        // Already allocated (earlier run / RBF move): repair intent link
        // and any missing gift post/message/notification.
        await ensureBtcGiftEffects(supabase, existingAlloc.donation_id);
        if (existingAlloc.intent_id === winner.id && winner.status !== "pending") {
          await setIntentStatus(supabase, winner, "pending", {
            donation_id: existingAlloc.donation_id,
            detected_at: winner.detected_at ?? new Date().toISOString(),
          });
        }
        continue;
      }
      if (existingAlloc && existingAlloc.intent_id && existingAlloc.intent_id !== winner.id) {
        await logEvent(supabase, {
          intent_id: winner.id, txid, event_type: "manual_review",
          detail: { reason: "output_allocated_to_other_intent", vout },
        });
        continue;
      }

      const { donationId, conflict } = await createOrClaimDonation(
        supabase, winner, tx, vout, outAddr, evidence.level, summary,
      );
      if (!donationId || conflict) continue;

      const allocRow = {
        intent_id: winner.id, txid, vout, donation_id: donationId,
        sender_evidence_level: evidence.level,
        evidence_detail: {
          reason: evidence.reason,
          matched_input_addresses: evidence.matchedInputAddresses,
          input_addresses: inputAddresses,
        },
        allocated_sats: String(out.value), status: "allocated",
      };
      const { error: allocErr } = existingAlloc
        ? await supabase.from("btc_gift_allocations").update(allocRow).eq("id", existingAlloc.id)
        : await supabase.from("btc_gift_allocations").insert(allocRow);
      if (allocErr) throw new Error(`allocation write ${txid}:${vout}: ${allocErr.message}`);

      const from = winner.status;
      await setIntentStatus(supabase, winner, "pending", {
        donation_id: donationId,
        detected_at: winner.detected_at ?? new Date().toISOString(),
      });
      summary.allocated += 1;
      await logEvent(supabase, {
        intent_id: winner.id, txid, donation_id: donationId,
        event_type: "tx_detected", from_status: from, to_status: "detected",
        detail: { vout, evidence_level: evidence.level, evidence_reason: evidence.reason },
      });
      await logEvent(supabase, {
        intent_id: winner.id, txid, donation_id: donationId,
        event_type: "pending_recorded", from_status: "detected", to_status: "pending",
        detail: { vout, amount_sats: String(out.value) },
      });
    }
  }
}

// ---------------------------------------------------------------------------
// RBF reconciliation (allocate mode, runs before allocation)
// ---------------------------------------------------------------------------

async function reconcileReplacements(
  supabase: SupabaseAdmin,
  observedTxs: EsploraTx[],
  summary: Summary,
): Promise<void> {
  if (observedTxs.length === 0) return;
  // Old candidates: still-mempool txs we stored earlier. Their prevouts
  // live in raw_summary.input_outpoints (no dedicated column yet).
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: stored } = await supabase
    .from("btc_transactions")
    .select("txid, input_addresses, raw_summary, status")
    .eq("status", "mempool")
    .gte("last_seen_at", since)
    .limit(200);
  const oldCandidates: ObservedTx[] = (stored ?? []).map((r: SupabaseAdmin) => ({
    txid: r.txid,
    inputAddresses: r.input_addresses ?? [],
    inputOutpoints: r.raw_summary?.input_outpoints ?? [],
    outputs: [],
  }));
  if (oldCandidates.length === 0) return;

  for (const newTx of observedTxs) {
    const observedNew = toObservedTx(newTx);
    for (const oldTx of oldCandidates) {
      if (oldTx.txid === observedNew.txid) continue;
      const { data: alloc } = await supabase
        .from("btc_gift_allocations")
        .select("id, intent_id, donation_id, vout, allocated_sats, status")
        .eq("txid", oldTx.txid)
        .in("status", ["allocated", "proposed"])
        .maybeSingle();
      if (!alloc?.intent_id) continue;

      const { data: oldOutput } = await supabase
        .from("btc_transaction_outputs")
        .select("address, amount_sats")
        .eq("txid", oldTx.txid)
        .eq("vout", alloc.vout)
        .maybeSingle();
      if (!oldOutput) continue;

      const verdict = classifyReplacement(oldTx, observedNew, {
        address: oldOutput.address, amountSats: oldOutput.amount_sats,
      });
      if (verdict.kind === "not_replacement" || verdict.kind === "possible_replacement_address_only") {
        continue;
      }

      const { data: intentRow } = await supabase
        .from("btc_gift_intents").select("*").eq("id", alloc.intent_id).maybeSingle();
      if (!intentRow) continue;
      const intent = intentRow as IntentRow;

      await supabase.from("btc_transactions")
        .update({ status: "replaced", replaced_by_txid: observedNew.txid })
        .eq("txid", oldTx.txid);
      await supabase.from("btc_transactions")
        .update({ supersedes_txid: oldTx.txid })
        .eq("txid", observedNew.txid);

      if (verdict.kind === "same_recipient_same_amount" && verdict.preservedOutput) {
        // Move the allocation + pending donation to the replacement txid.
        await supabase.from("btc_gift_allocations")
          .update({ txid: observedNew.txid, vout: verdict.preservedOutput.vout })
          .eq("id", alloc.id);
        if (alloc.donation_id) {
          await supabase.from("donations")
            .update({ tx_hash: observedNew.txid, vout_index: verdict.preservedOutput.vout })
            .eq("id", alloc.donation_id)
            .eq("status", "pending");
          // Same gift, new txid: move the public post/message/
          // notification effect key instead of creating a second set.
          await ensureBtcGiftEffects(supabase, alloc.donation_id);
        }
        summary.rbf_moved += 1;
        await logEvent(supabase, {
          intent_id: intent.id, txid: observedNew.txid, donation_id: alloc.donation_id,
          event_type: "replaced", from_status: intent.status, to_status: intent.status,
          detail: { old_txid: oldTx.txid, new_txid: observedNew.txid, allocation_moved: true },
        });
      } else {
        // Recipient/amount changed: revoke, reopen the intent if in date.
        await supabase.from("btc_gift_allocations")
          .update({ status: "revoked" }).eq("id", alloc.id);
        if (alloc.donation_id) {
          // superseded_by is a uuid column; writing the replacement
          // txid there made this whole update fail its cast and left
          // the donation pending. The event log below records the
          // replacement txid instead.
          await supabase.from("donations")
            .update({ status: "failed" })
            .eq("id", alloc.donation_id)
            .eq("status", "pending");
          await retireBtcGiftEffects(supabase, alloc.donation_id);
        }
        const reopen = Date.parse(intent.expires_at) > Date.now() ? "awaiting" : "expired";
        await setIntentStatus(supabase, intent, reopen as IntentStatus, { donation_id: null });
        summary.rbf_revoked += 1;
        await logEvent(supabase, {
          intent_id: intent.id, txid: observedNew.txid, donation_id: alloc.donation_id,
          event_type: "conflicted", from_status: "pending", to_status: reopen,
          detail: { old_txid: oldTx.txid, new_txid: observedNew.txid, allocation_revoked: true },
        });
      }
      break; // one replacement verdict per new tx is enough
    }
  }
}

// ---------------------------------------------------------------------------
// Confirmation progress / intent-confirmed / crediting / reorg (allocate)
// ---------------------------------------------------------------------------

async function processConfirmations(
  supabase: SupabaseAdmin,
  tipHeight: number | null,
  runParity: number,
  summary: Summary,
): Promise<void> {
  const maxChecks = Number(Deno.env.get("BTC_GIFT_MONITOR_MAX_CONFIRM_CHECKS") ?? "50") || 50;
  const creditedSince = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: intents, error: confirmationQueryError } = await supabase
    .from("btc_gift_intents")
    .select("*")
    // Exclude old credited intents BEFORE limiting the query. Otherwise
    // the oldest completed gifts can permanently consume every slot.
    // Keep reorged intents and recently credited ones for reconciliation.
    .in("status", ["pending", "confirmed", "credited", "reorged"])
    .not("donation_id", "is", null)
    .or(`status.neq.credited,credited_at.gte.${creditedSince}`)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(maxChecks);
  if (confirmationQueryError) {
    throw new Error("load BTC confirmation candidates failed: " + confirmationQueryError.message);
  }
  const rows = (intents ?? []) as IntentRow[];
  if (rows.length === 0) return;

  const { data: donations } = await supabase
    .from("donations")
    .select("id, tx_hash, status, confirmations, block_height, created_at, metadata")
    .in("id", rows.map((i) => i.donation_id));
  const donationById = new Map((donations ?? []).map((d: SupabaseAdmin) => [d.id, d]));

  let checkIdx = 0;
  for (const intent of rows) {
    const donation = donationById.get(intent.donation_id!);
    if (!donation?.tx_hash) continue;
    const sats = parseSats(intent.amount_sats) ?? 0n;

    // Scanner (layer 1) already promoted the donation and ran the
    // community effects: only now credit the intent/allocation. This is
    // the sole path to credited; the monitor never flips the donation
    // itself (see header, credited side-effects safety). A reorged
    // intent is the exception: it fell below threshold once, so it must
    // pass the provider threshold check below before re-crediting, even
    // though its donation still reads confirmed.
    if (
      donation.status === "confirmed" &&
      intent.status !== "credited" &&
      intent.status !== "reorged"
    ) {
      await creditIntent(supabase, intent, donation, summary, "external_scanner");
      continue;
    }
    if (
      donation.status !== "pending" &&
      donation.status !== "confirmed" &&
      intent.status !== "credited"
    ) continue;

    summary.confirmation_checks += 1;
    const res = await fetchProviderPath(
      `/tx/${donation.tx_hash}/status`, runParity + checkIdx++, summary,
    );
    if (!res.ok) {
      if (res.status === 404 && donation.status === "pending") {
        const ageMs = Date.now() - Date.parse(donation.created_at);
        if (ageMs > PENDING_TX_MISSING_FAIL_MS) {
          // Gone from both providers for 72h: fail the pending donation
          // and reopen/expire the intent (same rule as scan-btc).
          await supabase.from("donations").update({ status: "failed" })
            .eq("id", donation.id).eq("status", "pending");
          await retireBtcGiftEffects(supabase, donation.id);
          await supabase.from("btc_gift_allocations").update({ status: "revoked" })
            .eq("donation_id", donation.id);
          const reopen = Date.parse(intent.expires_at) > Date.now() ? "awaiting" : "expired";
          await setIntentStatus(supabase, intent, reopen as IntentStatus, { donation_id: null });
          await logEvent(supabase, {
            intent_id: intent.id, txid: donation.tx_hash, donation_id: donation.id,
            event_type: "conflicted", from_status: "pending", to_status: reopen,
            detail: { reason: "tx_missing_both_providers_72h" },
          });
        }
      }
      continue; // provider trouble: keep state, retry next run
    }

    const status = res.body as { confirmed?: boolean; block_height?: number; block_time?: number };
    const confirmations = status.confirmed
      ? confirmationsFromHeights(tipHeight, status.block_height)
      : 0;
    const progress = confirmationProgress(sats, confirmations);

    // Reorg: a confirmed/credited gift fell below its policy threshold.
    // Ownership line (see header): the monitor never flipped
    // donations.status, so it never reverts it either - not even the
    // confirmations/block_height counters in this branch. Only the
    // intent/allocation revert here. When the donation is already
    // confirmed, community effects may already have run, so flag a
    // manual_review event and leave unwinding the donation to the
    // scanner/manual path. When it is still pending, nothing was
    // promoted yet and the scanner simply will not promote it below
    // threshold, so no manual flag is needed.
    if (
      (intent.status === "credited" || intent.status === "confirmed") &&
      !progress.thresholdMet
    ) {
      const from = intent.status;
      const moved = await setIntentStatus(supabase, intent, "reorged", { credited_at: null });
      if (moved) {
        await supabase.from("btc_gift_allocations").update({ status: "allocated" })
          .eq("donation_id", donation.id);
        summary.reorged += 1;
        await logEvent(supabase, {
          intent_id: intent.id, txid: donation.tx_hash, donation_id: donation.id,
          event_type: "reorged", from_status: from, to_status: "reorged",
          detail: {
            confirmations, required: progress.required,
            donation_status: donation.status,
            donation_status_left_to_scanner: true,
          },
        });
        if (donation.status === "confirmed") {
          await logEvent(supabase, {
            intent_id: intent.id, txid: donation.tx_hash, donation_id: donation.id,
            event_type: "manual_review",
            from_status: from, to_status: "reorged",
            detail: {
              reason: "reorg_below_threshold_donation_already_confirmed",
              confirmations, required: progress.required,
            },
          });
        }
      }
      continue;
    }
    if (intent.status === "credited") continue;

    if (confirmations !== donation.confirmations || status.block_height !== donation.block_height) {
      await supabase.from("donations")
        .update({ confirmations, block_height: status.block_height ?? null })
        .eq("id", donation.id).eq("status", "pending");
      await logEvent(supabase, {
        intent_id: intent.id, txid: donation.tx_hash, donation_id: donation.id,
        event_type: "confirmation_progress",
        from_status: intent.status, to_status: intent.status,
        detail: { confirmations, required: progress.required },
      });
    }

    if (progress.thresholdMet) {
      if (donation.status === "confirmed") {
        // Only a reorged intent reaches here with a confirmed donation
        // (every other status credited at the top of the loop): the
        // threshold holds again and the scanner already ran the
        // community effects, so re-credit intent/allocation. The
        // donation row itself is left exactly as the scanner left it.
        await creditIntent(supabase, intent, donation, summary, "external_scanner");
        continue;
      }
      // Threshold met but the donation is still pending. Do NOT flip
      // donations.status or confirmed_at here:
      // scan-btc-transactions.promotePendingBtcDonations owns that flip
      // and the community effects attached to it, and flipping ahead of
      // it would silently skip those effects. Only refresh the
      // confirmations/block_height counters (guarded to pending, so a
      // scanner flip racing this update is never overwritten) and mark
      // the intent confirmed. A later run credits intent/allocation
      // once the scanner has promoted the donation.
      await supabase.from("donations")
        .update({ confirmations, block_height: status.block_height ?? null })
        .eq("id", donation.id).eq("status", "pending");
      if (intent.status !== "confirmed") {
        const from = intent.status;
        const moved = await setIntentStatus(supabase, intent, "confirmed");
        if (moved) {
          summary.intents_confirmed += 1;
          await logEvent(supabase, {
            intent_id: intent.id, txid: donation.tx_hash, donation_id: donation.id,
            event_type: "confirmation_progress",
            from_status: from, to_status: "confirmed",
            detail: {
              confirmations, required: progress.required,
              threshold_met: true,
              donation_status_left_pending_for_scanner: true,
            },
          });
        }
      }
      // Already confirmed on an earlier run: stay confirmed and wait for
      // the scanner; no repeat event, no credit until donation flips.
    } else if (confirmations > 0 && intent.status === "pending") {
      // Partially confirmed but below a multi-confirmation threshold:
      // stay pending (donation row carries the count for the UI).
    }
  }
}

async function creditIntent(
  supabase: SupabaseAdmin,
  intent: IntentRow,
  donation: { id: string; tx_hash: string },
  summary: Summary,
  promotedBy: string,
): Promise<void> {
  // Callers only reach here once the donation itself is confirmed (the
  // scanner promoted it and ran the community effects). Move the intent
  // first: if the transition is illegal or a concurrent run won, the
  // allocation must not be credited on its own.
  // Repair any missing post/message/notification before crediting;
  // idempotent, so the normal path creates nothing new.
  await ensureBtcGiftEffects(supabase, donation.id);
  const from = intent.status;
  const ok = await setIntentStatus(supabase, intent, "credited", {
    credited_at: new Date().toISOString(),
  });
  if (!ok) return;
  await supabase.from("btc_gift_allocations").update({ status: "credited" })
    .eq("donation_id", donation.id);
  summary.credited += 1;
  await logEvent(supabase, {
    intent_id: intent.id, txid: donation.tx_hash, donation_id: donation.id,
    event_type: "credited", from_status: from, to_status: "credited",
    detail: { promoted_by: promotedBy },
  });
}

// ---------------------------------------------------------------------------
// Main run
// ---------------------------------------------------------------------------

let inProcessRunning = false;

// Lease window for one run. A run that outlives it can be overlapped by
// the next claim, so writes stay idempotent (unique keys, status-guarded
// updates); a crashed holder only blocks runs until the window passes.
const LEASE_SECONDS = 120;

interface MonitorLock {
  ok: boolean;
  kind: string;
  holder: string | null;
}

async function acquireLock(supabase: SupabaseAdmin): Promise<MonitorLock> {
  if (inProcessRunning) return { ok: false, kind: "in_process_held", holder: null };

  // Claim the single-row DB lease (migration section 3.6) with one
  // conditional UPDATE ... WHERE locked_until < now() RETURNING id,
  // expressed through PostgREST. Exactly one concurrent claimant gets
  // the row back; the rest get zero rows. No RPC (see header).
  const holder = crypto.randomUUID();
  const now = new Date();
  const { data, error } = await supabase
    .from("btc_gift_monitor_lease")
    .update({
      locked_until: new Date(now.getTime() + LEASE_SECONDS * 1000).toISOString(),
      holder,
      updated_at: now.toISOString(),
    })
    .eq("id", 1)
    .lt("locked_until", now.toISOString())
    .select("id");
  if (error) {
    // Fail closed: lease table missing/unreadable (migration not applied
    // yet) must skip the run, never fall back to unguarded execution.
    console.error("[btc-gift-monitor] lease claim failed:", error.message);
    return { ok: false, kind: "db_lease_unavailable", holder: null };
  }
  if (!data || data.length === 0) {
    // Zero rows: either another instance holds the lease, or the seed
    // row is missing. One diagnostic read tells them apart in the
    // summary; both outcomes skip this run.
    const { data: row } = await supabase
      .from("btc_gift_monitor_lease")
      .select("id")
      .eq("id", 1)
      .maybeSingle();
    return {
      ok: false,
      kind: row ? "db_lease_held" : "db_lease_row_missing",
      holder: null,
    };
  }
  inProcessRunning = true;
  return { ok: true, kind: "db_lease", holder };
}

async function releaseLock(supabase: SupabaseAdmin, holder: string | null): Promise<void> {
  inProcessRunning = false;
  if (!holder) return;
  // Release early so the next cron tick is not blocked for the whole
  // lease window. Guarded by holder: if this run overran its window and
  // another instance already claimed the lease, its row is untouched.
  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("btc_gift_monitor_lease")
    .update({ locked_until: nowIso, holder: null, updated_at: nowIso })
    .eq("id", 1)
    .eq("holder", holder);
  if (error) {
    // Best effort only: the lease expires on its own at locked_until.
    console.error("[btc-gift-monitor] lease release failed:", error.message);
  }
}

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;
  if (req.method !== "POST") return jsonError("Method not allowed", 405);
  if (!isAuthorized(req)) return jsonError("Unauthorized", 401);

  const mode = (Deno.env.get("BTC_GIFT_ENGINE_MODE") ?? "observe").toLowerCase() === "allocate"
    ? "allocate"
    : "observe";
  const summary: Summary = {
    mode, lock: "none", addresses_scanned: 0, provider_calls: 0,
    provider_errors: 0, txs_upserted: 0, outputs_upserted: 0,
    intents_expired: 0, allocated: 0, ambiguous: 0, donations_created: 0,
    donations_claimed: 0, intents_confirmed: 0, credited: 0, reorged: 0, rbf_moved: 0,
    rbf_revoked: 0, confirmation_checks: 0, errors: [],
  };

  const supabase = createAdminClient();
  const lock = await acquireLock(supabase);
  summary.lock = lock.kind;
  if (!lock.ok) return jsonOk({ skipped: true, summary });

  try {
    await expireStaleIntents(supabase, summary);

    // Open intents grouped by recipient address: one provider call per
    // address serves every sender gifting that recipient (plan section 5).
    const { data: openIntents, error: intentsErr } = await supabase
      .from("btc_gift_intents")
      .select("*")
      .in("status", ["awaiting", "detected", "ambiguous"])
      .order("expires_at", { ascending: true })
      .limit(1000);
    if (intentsErr) throw new Error(`load intents: ${intentsErr.message}`);

    const intentsByAddress = new Map<string, IntentRow[]>();
    for (const row of (openIntents ?? []) as IntentRow[]) {
      const addr = btcNormalizeAddress(row.recipient_btc_address);
      if (!addr) continue;
      const list = intentsByAddress.get(addr) ?? [];
      list.push(row);
      intentsByAddress.set(addr, list);
    }

    // Pending donations also keep their recipient address under watch.
    const { data: pendingDonations } = await supabase
      .from("donations")
      .select("recipient_address")
      .eq("chain_family", "bitcoin")
      .eq("status", "pending")
      .not("recipient_address", "is", null)
      .limit(200);
    const pendingOnlyAddresses: string[] = [];
    for (const d of pendingDonations ?? []) {
      const addr = btcNormalizeAddress(d.recipient_address);
      if (addr && !intentsByAddress.has(addr) && !pendingOnlyAddresses.includes(addr)) {
        pendingOnlyAddresses.push(addr);
      }
    }

    const maxAddresses = Number(Deno.env.get("BTC_GIFT_MONITOR_MAX_ADDRESSES") ?? "50") || 50;
    const intentAddresses = [...intentsByAddress.entries()]
      .sort((a, b) => b[1].length - a[1].length) // busiest recipient first
      .map(([addr]) => addr);
    const addresses = [...intentAddresses, ...pendingOnlyAddresses].slice(0, maxAddresses);

    // Recipient profile per address, only when unambiguous.
    const recipientIdByAddress = new Map<string, string | null>();
    for (const [addr, list] of intentsByAddress) {
      const ids = new Set(list.map((i) => i.recipient_id));
      recipientIdByAddress.set(addr, ids.size === 1 ? [...ids][0] : null);
    }

    // Alternation parity flips each ~15s cron tick.
    const runParity = Math.floor(Date.now() / 15_000) % PROVIDERS.length;
    const tipRes = await fetchProviderPath("/blocks/tip/height", runParity, summary);
    const tipHeight = tipRes.ok && typeof tipRes.body === "number" ? tipRes.body : null;

    const observed: Array<{ tx: EsploraTx; address: string }> = [];
    for (let i = 0; i < addresses.length; i++) {
      const address = addresses[i];
      const res = await fetchProviderPath(
        `/address/${encodeURIComponent(address)}/txs/mempool`,
        runParity + i,
        summary,
      );
      if (!res.ok) {
        if (res.quotaExhausted) {
          summary.errors.push("provider_quota_exhausted_stopping_address_loop");
          break;
        }
        summary.errors.push(`address_fetch_failed:${address.slice(0, 12)}:${res.status}`);
        continue;
      }
      summary.addresses_scanned += 1;
      const txs = Array.isArray(res.body) ? (res.body as EsploraTx[]) : [];
      for (const tx of txs) {
        if (!tx?.txid) continue;
        try {
          await upsertTxAndOutputs(supabase, tx, res.provider, tipHeight, recipientIdByAddress, summary);
          observed.push({ tx, address });
        } catch (e) {
          summary.errors.push(String((e as Error)?.message ?? e).slice(0, 200));
        }
      }
    }

    if (mode === "allocate") {
      const uniqueObservedTxs = [...new Map(observed.map((o) => [normalizeTxid(o.tx.txid), o.tx])).values()];
      await reconcileReplacements(supabase, uniqueObservedTxs, summary);
      const allIntentIds = [...intentsByAddress.values()].flat().map((i) => i.id);
      const claims = await loadWalletClaims(supabase, allIntentIds);
      await allocateObservedTxs(supabase, observed, intentsByAddress, claims, summary);
      await processConfirmations(supabase, tipHeight, runParity, summary);
    }

    return jsonOk({ summary });
  } catch (e) {
    console.error("[btc-gift-monitor] run failed:", e);
    summary.errors.push(String((e as Error)?.message ?? e).slice(0, 300));
    return jsonOk({ summary }, 500);
  } finally {
    await releaseLock(supabase, lock.holder);
  }
});
