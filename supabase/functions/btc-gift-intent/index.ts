/**
 * btc-gift-intent - gift intent slips for the Bitcoin Gift Engine
 * (round #27, layer 2). Authenticated actions only; the sender is always
 * the JWT user, never a body field.
 *
 * POST JSON { action, ... }:
 *   create      { recipient_id, amount_sats, client_nonce, send_method?,
 *                 message?, message_template?, card_theme? }
 *               -> intent in status "awaiting", expires in 2 hours.
 *               Idempotent on (sender_id, client_nonce): a retry returns
 *               the existing intent with duplicate: true; reusing the
 *               nonce for a different recipient/amount is a 409.
 *   get         { intent_id } -> own intent (sender or recipient).
 *   attach_txid { intent_id, txid }
 *               Level 3 claim from the connected-wallet button. Stored as
 *               an append-only btc_gift_events row (the intents table has
 *               no claim column) and moves awaiting -> detected. This is
 *               a claim only: btc-gift-monitor verifies the tx on-chain
 *               and the evidence level before allocating anything.
 *   cancel      { intent_id } -> closes an open intent. The lifecycle has
 *               no "cancelled" status, so this lands on "expired" with
 *               detail.cancelled_by_user = true in the audit event.
 *   expire      { intent_id } -> same close path, reason "user_expired".
 *
 * Writes go through the service-role client (RLS gives authenticated
 * select-only on btc_gift_intents); ownership is checked in code on
 * every action.
 */

import { handleCors } from "../_shared/cors.ts";
import { jsonError, jsonOk } from "../_shared/response.ts";
import { createAdminClient } from "../_shared/supabase.ts";
import { getAuthUser } from "../_shared/auth.ts";
import { btcNormalizeAddress } from "../_shared/btcAddress.ts";
import {
  canTransitionIntent,
  INTENT_TTL_MS,
  isValidGiftAmountSats,
  isValidTxid,
  normalizeTxid,
  parseSats,
  requiredConfirmationsForSats,
  SEND_METHODS,
  type IntentStatus,
  type SendMethod,
} from "../_shared/btcGiftEngine.ts";

// deno-lint-ignore no-explicit-any
type SupabaseAdmin = any;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_MESSAGE_LEN = 1000;
const MAX_NONCE_LEN = 128;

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
  client_nonce: string;
  created_at: string;
  updated_at: string;
  detected_at: string | null;
  credited_at: string | null;
}

function presentIntent(row: IntentRow) {
  const sats = parseSats(row.amount_sats);
  return {
    ...row,
    // String form so the client never loses satoshi precision to float.
    amount_sats: sats !== null ? sats.toString() : String(row.amount_sats),
    required_confirmations: sats !== null ? requiredConfirmationsForSats(sats) : null,
  };
}

async function logEvent(
  supabase: SupabaseAdmin,
  event: {
    intent_id: string;
    txid?: string | null;
    donation_id?: string | null;
    event_type: string;
    from_status?: string | null;
    to_status?: string | null;
    detail?: Record<string, unknown>;
    actor?: string;
  },
): Promise<void> {
  const { error } = await supabase.from("btc_gift_events").insert({
    intent_id: event.intent_id,
    txid: event.txid ?? null,
    donation_id: event.donation_id ?? null,
    event_type: event.event_type,
    from_status: event.from_status ?? null,
    to_status: event.to_status ?? null,
    detail: event.detail ?? {},
    actor: event.actor ?? "user",
  });
  // Audit-log failure must not fail the user action, but never hide it.
  if (error) console.error("[btc-gift-intent] event log failed:", error.message);
}

async function loadOwnIntent(
  supabase: SupabaseAdmin,
  intentId: string,
  userId: string,
  role: "sender" | "either",
): Promise<{ row: IntentRow | null; status: number; error?: string }> {
  if (!UUID_RE.test(intentId)) return { row: null, status: 400, error: "Invalid intent_id" };
  const { data, error } = await supabase
    .from("btc_gift_intents")
    .select("*")
    .eq("id", intentId)
    .maybeSingle();
  if (error) return { row: null, status: 500, error: "Failed to load intent" };
  if (!data) return { row: null, status: 404, error: "Intent not found" };
  const row = data as IntentRow;
  const allowed = role === "sender"
    ? row.sender_id === userId
    : row.sender_id === userId || row.recipient_id === userId;
  // Same 404 for foreign intents: do not leak existence.
  if (!allowed) return { row: null, status: 404, error: "Intent not found" };
  return { row, status: 200 };
}

/**
 * Snapshot of the sender's known BTC addresses: profile main address plus
 * verified auxiliary addresses. Table/column names follow the live schema
 * used by record-donation (profile_btc_aux_addresses.address, verified).
 */
async function snapshotSenderAddresses(
  supabase: SupabaseAdmin,
  senderId: string,
): Promise<string[]> {
  const [{ data: profile }, { data: aux }] = await Promise.all([
    supabase.from("profiles").select("btc_address").eq("id", senderId).maybeSingle(),
    supabase
      .from("profile_btc_aux_addresses")
      .select("address")
      .eq("user_id", senderId)
      .eq("verified", true),
  ]);
  const set = new Set<string>();
  const main = btcNormalizeAddress(profile?.btc_address);
  if (main) set.add(main);
  for (const row of aux ?? []) {
    const a = btcNormalizeAddress(row?.address);
    if (a) set.add(a);
  }
  return [...set];
}

async function actionCreate(
  supabase: SupabaseAdmin,
  userId: string,
  body: Record<string, unknown>,
): Promise<Response> {
  const recipientId = String(body.recipient_id ?? "");
  const clientNonce = String(body.client_nonce ?? "").trim();
  const amountSats = parseSats(body.amount_sats as number | string | undefined);
  const sendMethod = String(body.send_method ?? "copy_address") as SendMethod;

  if (!UUID_RE.test(recipientId)) return jsonError("Invalid recipient_id", 400);
  if (!clientNonce || clientNonce.length > MAX_NONCE_LEN) {
    return jsonError("client_nonce is required (max 128 chars)", 400);
  }
  if (amountSats === null || !isValidGiftAmountSats(amountSats)) {
    return jsonError("amount_sats must be an integer >= 1000", 400);
  }
  if (!SEND_METHODS.includes(sendMethod)) return jsonError("Invalid send_method", 400);
  // A body sender_id that disagrees with the JWT is a client bug or an
  // impersonation attempt; the JWT always wins, loudly.
  if (body.sender_id !== undefined && String(body.sender_id) !== userId) {
    return jsonError("sender_id does not match authenticated user", 403);
  }

  const message = body.message === undefined || body.message === null
    ? null
    : String(body.message).slice(0, MAX_MESSAGE_LEN);
  const messageTemplate = body.message_template ? String(body.message_template).slice(0, 200) : null;
  const cardTheme = body.card_theme ? String(body.card_theme).slice(0, 100) : null;

  // Idempotent retry: same sender + nonce returns the original intent.
  const { data: existing } = await supabase
    .from("btc_gift_intents")
    .select("*")
    .eq("sender_id", userId)
    .eq("client_nonce", clientNonce)
    .maybeSingle();
  if (existing) {
    const row = existing as IntentRow;
    const sameShape = row.recipient_id === recipientId &&
      parseSats(row.amount_sats) === amountSats;
    if (!sameShape) {
      return jsonError("client_nonce already used for a different gift", 409);
    }
    return jsonOk({ intent: presentIntent(row), duplicate: true });
  }

  const { data: recipient, error: recipientErr } = await supabase
    .from("profiles")
    .select("id, btc_address")
    .eq("id", recipientId)
    .maybeSingle();
  if (recipientErr) return jsonError("Failed to load recipient", 500);
  if (!recipient) return jsonError("Recipient not found", 404);
  const recipientBtcAddress = btcNormalizeAddress(recipient.btc_address);
  if (!recipientBtcAddress) {
    return jsonError(
      "Recipient has no BTC address on file. Ask the recipient to link a verified BTC address first.",
      400,
    );
  }

  const expectedSenderAddresses = await snapshotSenderAddresses(supabase, userId);
  const now = new Date();

  const { data: inserted, error: insertErr } = await supabase
    .from("btc_gift_intents")
    .insert({
      sender_id: userId,
      recipient_id: recipientId,
      recipient_btc_address: recipientBtcAddress,
      // PostgREST accepts a digit string for bigint without float loss.
      amount_sats: amountSats.toString(),
      message,
      message_template: messageTemplate,
      card_theme: cardTheme,
      send_method: sendMethod,
      expected_sender_addresses: expectedSenderAddresses,
      status: "awaiting",
      expires_at: new Date(now.getTime() + INTENT_TTL_MS).toISOString(),
      client_nonce: clientNonce,
    })
    .select("*")
    .single();

  if (insertErr) {
    // Lost a concurrent double-tap race on the unique (sender, nonce) key:
    // return the winner instead of an error.
    if ((insertErr as { code?: string }).code === "23505") {
      const { data: raced } = await supabase
        .from("btc_gift_intents")
        .select("*")
        .eq("sender_id", userId)
        .eq("client_nonce", clientNonce)
        .maybeSingle();
      if (raced) return jsonOk({ intent: presentIntent(raced as IntentRow), duplicate: true });
    }
    console.error("[btc-gift-intent] create failed:", insertErr.message);
    return jsonError("Failed to create intent", 500);
  }

  const row = inserted as IntentRow;
  await logEvent(supabase, {
    intent_id: row.id,
    event_type: "intent_created",
    from_status: null,
    to_status: "awaiting",
    detail: {
      send_method: sendMethod,
      amount_sats: amountSats.toString(),
      expected_sender_address_count: expectedSenderAddresses.length,
    },
  });
  return jsonOk({ intent: presentIntent(row), duplicate: false }, 201);
}

async function actionGet(
  supabase: SupabaseAdmin,
  userId: string,
  body: Record<string, unknown>,
): Promise<Response> {
  const { row, status, error } = await loadOwnIntent(
    supabase, String(body.intent_id ?? ""), userId, "either",
  );
  if (!row) return jsonError(error ?? "Intent not found", status);
  return jsonOk({ intent: presentIntent(row) });
}

async function actionAttachTxid(
  supabase: SupabaseAdmin,
  userId: string,
  body: Record<string, unknown>,
): Promise<Response> {
  const txid = normalizeTxid(String(body.txid ?? ""));
  if (!isValidTxid(txid)) return jsonError("Invalid txid", 400);

  const { row, status, error } = await loadOwnIntent(
    supabase, String(body.intent_id ?? ""), userId, "sender",
  );
  if (!row) return jsonError(error ?? "Intent not found", status);

  if (["pending", "confirmed", "credited"].includes(row.status)) {
    // Already allocated by the monitor; the claim adds nothing.
    return jsonOk({ intent: presentIntent(row), duplicate: true, note: "already_allocated" });
  }
  if (!["created", "awaiting", "detected", "ambiguous"].includes(row.status)) {
    return jsonError(`Cannot attach txid to an intent in status ${row.status}`, 409);
  }
  if (Date.parse(row.expires_at) <= Date.now()) {
    return jsonError("Intent has expired", 409);
  }

  // Idempotent per (intent, txid): the claim lives in the audit log.
  const { data: priorClaims } = await supabase
    .from("btc_gift_events")
    .select("id, detail")
    .eq("intent_id", row.id)
    .eq("event_type", "tx_detected")
    .eq("txid", txid)
    .limit(5);
  const alreadyClaimed = (priorClaims ?? []).some(
    (e: { detail?: Record<string, unknown> }) => e.detail?.wallet_txid_claim === txid,
  );
  if (alreadyClaimed) {
    return jsonOk({ intent: presentIntent(row), duplicate: true });
  }

  const toStatus: IntentStatus = row.status === "ambiguous" ? "ambiguous" : "detected";
  if (!canTransitionIntent(row.status, toStatus)) {
    return jsonError(`Illegal transition ${row.status} -> ${toStatus}`, 409);
  }

  await logEvent(supabase, {
    intent_id: row.id,
    txid,
    event_type: "tx_detected",
    from_status: row.status,
    to_status: toStatus,
    detail: {
      wallet_txid_claim: txid,
      claim_source: "connected_wallet_button",
      evidence_level_claim: 3,
      // The monitor still verifies tx, output and inputs on-chain;
      // this event alone never credits anything.
      pending_monitor_verification: true,
    },
  });

  if (toStatus !== row.status) {
    const { data: updated, error: updateErr } = await supabase
      .from("btc_gift_intents")
      .update({ status: toStatus, detected_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("status", row.status)
      .select("*")
      .maybeSingle();
    if (updateErr) return jsonError("Failed to update intent", 500);
    // A concurrent monitor run may have moved it further; that is fine,
    // the claim event is already recorded for the monitor to read.
    if (updated) return jsonOk({ intent: presentIntent(updated as IntentRow), duplicate: false });
  }
  return jsonOk({ intent: presentIntent({ ...row, status: toStatus }), duplicate: false });
}

async function actionCancelOrExpire(
  supabase: SupabaseAdmin,
  userId: string,
  body: Record<string, unknown>,
  reason: "cancelled_by_user" | "user_expired",
): Promise<Response> {
  const { row, status, error } = await loadOwnIntent(
    supabase, String(body.intent_id ?? ""), userId, "sender",
  );
  if (!row) return jsonError(error ?? "Intent not found", status);

  if (row.status === "expired") {
    return jsonOk({ intent: presentIntent(row), duplicate: true });
  }
  if (!["created", "awaiting", "detected", "ambiguous"].includes(row.status)) {
    return jsonError(
      `Cannot cancel an intent in status ${row.status}; the gift is already recorded`,
      409,
    );
  }
  if (!canTransitionIntent(row.status, "expired")) {
    return jsonError(`Illegal transition ${row.status} -> expired`, 409);
  }

  const { data: updated, error: updateErr } = await supabase
    .from("btc_gift_intents")
    .update({ status: "expired" })
    .eq("id", row.id)
    .eq("status", row.status)
    .select("*")
    .maybeSingle();
  if (updateErr) return jsonError("Failed to close intent", 500);
  if (!updated) return jsonError("Intent changed concurrently, reload and retry", 409);

  await logEvent(supabase, {
    intent_id: row.id,
    event_type: "expired",
    from_status: row.status,
    to_status: "expired",
    detail: { reason, cancelled_by_user: reason === "cancelled_by_user" },
  });
  return jsonOk({ intent: presentIntent(updated as IntentRow), duplicate: false });
}

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;
  if (req.method !== "POST") return jsonError("Method not allowed", 405);

  try {
    const supabase = createAdminClient();
    const { user, error: authError } = await getAuthUser(req, supabase);
    if (authError || !user) return authError ?? jsonError("Unauthorized", 401);

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    switch (String(body.action ?? "")) {
      case "create":
        return await actionCreate(supabase, user.id, body);
      case "get":
        return await actionGet(supabase, user.id, body);
      case "attach_txid":
        return await actionAttachTxid(supabase, user.id, body);
      case "cancel":
        return await actionCancelOrExpire(supabase, user.id, body, "cancelled_by_user");
      case "expire":
        return await actionCancelOrExpire(supabase, user.id, body, "user_expired");
      default:
        return jsonError("Unknown action", 400);
    }
  } catch (e) {
    console.error("[btc-gift-intent] unhandled:", e);
    return jsonError("Internal error", 500);
  }
});
