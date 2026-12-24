/**
 * btcGiftEffects - immediate, idempotent community effects for a detected
 * BTC gift (round #28, Tri decision 2026-12-23).
 *
 * Product rule: the moment a BTC gift is detected and recorded, the
 * recipient history row, the public Home gift_celebration post, the
 * direct message and the notification all appear together with normal
 * congratulation wording. Blockchain confirmation stays an internal
 * state only: donations.status remains 'pending' until the value
 * policy threshold is met, light_score_earned stays 0 while pending,
 * and Honor Board / points keep counting confirmed gifts only. No
 * public surface created here carries any waiting-state wording, and
 * nothing here ever fakes a confirmed status.
 *
 * Idempotency: every effect row carries metadata.btc_gift_effect_key
 * (= btc:<txid>:<recipient_id>) and metadata.donation_id. Unique
 * partial indexes on that key (migration 20261223150000) make the
 * three writers (record-donation, btc-gift-monitor,
 * scan-btc-transactions) plus promotion/repair runs converge on one
 * post, one message and one notification per gift. Existing legacy
 * rows are found by donation link / tx+recipient first, so repair
 * runs never duplicate them. Post, message and notification are
 * ensured independently: one failing never blocks the others, and a
 * later promotion run repairs whatever is missing.
 *
 * Failure path: when a pending gift expires or is revoked by an RBF
 * conflict, retireBtcGiftEffects soft-deletes the public post
 * (deleted_at) so Home stops celebrating a gift that never landed.
 *
 * Round #29 tombstone/backfill guard: a donation marked
 * leaderboard_eligibility='self_transfer' or hidden in
 * hidden_misrecorded_donations never (re)gains post, message,
 * notification or history sync here, whichever writer calls; a
 * stale scanner backfill without a post syncs history silently
 * with no celebration. See btcScannerGuard.ts.
 */
import {
  isBtcDonationTombstoned,
  shouldSuppressBtcGiftEffects,
} from "./btcScannerGuard.ts";

// deno-lint-ignore no-explicit-any
type SupabaseAdmin = any;

export interface BtcGiftEffectsResult {
  postId: string | null;
  messageId: string | null;
  conversationId: string | null;
  notificationId: string | null;
  created: { post: boolean; message: boolean; notification: boolean };
  errors: string[];
}

interface DonationRow {
  id: string;
  sender_id: string | null;
  recipient_id: string | null;
  amount: string;
  tx_hash: string;
  status: string;
  message: string | null;
  is_external: boolean | null;
  sender_address: string | null;
  post_id: string | null;
  message_id: string | null;
  conversation_id: string | null;
  chain_id: number | null;
  leaderboard_eligibility: string | null;
  created_at: string | null;
  metadata: Record<string, unknown> | null;
}

export function btcGiftEffectKey(txHash: string, recipientId: string): string {
  return `btc:${String(txHash).trim().toLowerCase()}:${recipientId}`;
}

/** Normal congratulation wording, identical for every gift state. */
export function buildGiftPostContent(
  senderName: string,
  recipientName: string,
  amount: string,
  message: string | null,
  senderKnown: boolean,
): string {
  const senderLabel = senderKnown ? `@${senderName}` : senderName;
  const quote = message ? `\n\n"${String(message).slice(0, 120)}"` : "";
  return `🎉 ${senderLabel} đã trao gửi ${amount} BTC cho @${recipientName} ❤️${quote}`;
}

export function buildGiftMessageContent(
  senderName: string,
  amount: string,
  txHash: string,
  message: string | null,
): string {
  const quote = message ? `\n\n"${message}"` : "";
  return `🎁 ${senderName} đã tặng bạn ${amount} BTC!${quote}\n\n💰 TX: ${txHash.slice(0, 18)}...\n🔗 https://mempool.space/tx/${txHash}\n\n👉 Nhấn "Xem Card Chúc Mừng" để xem chi tiết!`;
}

function emptyResult(): BtcGiftEffectsResult {
  return {
    postId: null,
    messageId: null,
    conversationId: null,
    notificationId: null,
    created: { post: false, message: false, notification: false },
    errors: [],
  };
}

async function loadDonation(
  supabase: SupabaseAdmin,
  donationId: string,
): Promise<DonationRow | null> {
  const { data } = await supabase
    .from("donations")
    .select(
      "id, sender_id, recipient_id, amount, tx_hash, status, message, is_external, sender_address, post_id, message_id, conversation_id, chain_id, leaderboard_eligibility, created_at, metadata",
    )
    .eq("id", donationId)
    .maybeSingle();
  return (data as DonationRow) ?? null;
}

/**
 * History reads unified_transactions_snapshot, appended by trigger on
 * donation insert. Keep its rows in step with the donation so a
 * detected gift shows in both parties' history at once, a claimed
 * external gift gains its sender, an RBF move carries the new txid,
 * and an expired gift stops reading as still in flight.
 */
async function syncHistorySnapshot(
  supabase: SupabaseAdmin,
  donation: DonationRow,
  result: BtcGiftEffectsResult,
): Promise<void> {
  const { data: rows } = await supabase
    .from("unified_transactions_snapshot")
    .select("id, direction")
    .eq("source_table", "donations")
    .eq("source_id", donation.id);
  const directions = new Set((rows ?? []).map((r: { direction: string }) => r.direction));
  const missing = (!directions.has("in") && !!donation.recipient_id)
    || (!directions.has("out") && !!donation.sender_id);
  if (missing) {
    const { error } = await supabase.rpc("append_donation_to_snapshot", {
      p_donation_id: donation.id,
    });
    if (error) result.errors.push(`history_append:${error.message}`);
  }
  const base = {
    tx_hash: donation.tx_hash,
    status: donation.status,
    is_external: donation.is_external ?? false,
    memo: donation.message,
  };
  if (donation.recipient_id) {
    const { error } = await supabase
      .from("unified_transactions_snapshot")
      .update({ ...base, user_id: donation.recipient_id, counterparty_user_id: donation.sender_id })
      .eq("source_table", "donations")
      .eq("source_id", donation.id)
      .eq("direction", "in");
    if (error) result.errors.push(`history_in:${error.message}`);
  }
  if (donation.sender_id) {
    const { error } = await supabase
      .from("unified_transactions_snapshot")
      .update({ ...base, user_id: donation.sender_id, counterparty_user_id: donation.recipient_id })
      .eq("source_table", "donations")
      .eq("source_id", donation.id)
      .eq("direction", "out");
    if (error) result.errors.push(`history_out:${error.message}`);
  }
}

async function profileName(
  supabase: SupabaseAdmin,
  userId: string | null,
): Promise<{ username: string | null; displayName: string | null }> {
  if (!userId) return { username: null, displayName: null };
  const { data } = await supabase
    .from("profiles")
    .select("username, display_name")
    .eq("id", userId)
    .maybeSingle();
  return {
    username: data?.username ?? null,
    displayName: data?.display_name ?? null,
  };
}

async function findExistingPost(
  supabase: SupabaseAdmin,
  donation: DonationRow,
  effectKey: string,
): Promise<Record<string, unknown> | null> {
  const cols =
    "id, user_id, content, tx_hash, gift_sender_id, gift_recipient_id, gift_message, metadata, deleted_at";
  if (donation.post_id) {
    const { data } = await supabase
      .from("posts").select(cols).eq("id", donation.post_id).maybeSingle();
    if (data && !data.deleted_at) return data;
  }
  const byKey = await supabase
    .from("posts").select(cols)
    .eq("post_type", "gift_celebration")
    .eq("metadata->>btc_gift_effect_key", effectKey)
    .is("deleted_at", null)
    .limit(1);
  if (byKey.data?.[0]) return byKey.data[0];
  const byDonation = await supabase
    .from("posts").select(cols)
    .eq("post_type", "gift_celebration")
    .eq("metadata->>donation_id", donation.id)
    .is("deleted_at", null)
    .limit(1);
  if (byDonation.data?.[0]) return byDonation.data[0];
  // Legacy rows written before effect keys existed.
  const byTx = await supabase
    .from("posts").select(cols)
    .eq("post_type", "gift_celebration")
    .eq("tx_hash", donation.tx_hash)
    .eq("gift_recipient_id", donation.recipient_id)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(1);
  return byTx.data?.[0] ?? null;
}

async function ensurePost(
  supabase: SupabaseAdmin,
  donation: DonationRow,
  effectKey: string,
  senderName: string,
  recipientName: string,
  result: BtcGiftEffectsResult,
): Promise<void> {
  const senderKnown = !!donation.sender_id;
  const content = buildGiftPostContent(
    senderName, recipientName, String(donation.amount), donation.message, senderKnown,
  );
  const existing = await findExistingPost(supabase, donation, effectKey);
  if (existing) {
    result.postId = existing.id as string;
    const meta = (existing.metadata ?? {}) as Record<string, unknown>;
    const senderChanged = (existing.gift_sender_id ?? null) !== donation.sender_id;
    const txChanged = String(existing.tx_hash ?? "").toLowerCase()
      !== donation.tx_hash.toLowerCase();
    if (
      senderChanged || txChanged
      || meta.btc_gift_effect_key !== effectKey
      || meta.donation_id !== donation.id
    ) {
      // Repair: external gift claimed by its sender, RBF tx move, or a
      // legacy row that predates effect keys. Content is rebuilt only
      // when the sender identity changed, never on a plain re-run.
      const patch: Record<string, unknown> = {
        tx_hash: donation.tx_hash,
        gift_sender_id: donation.sender_id,
        user_id: donation.sender_id || donation.recipient_id,
        metadata: {
          ...meta,
          chain_id: 0,
          chain_family: "bitcoin",
          btc_gift_effect_key: effectKey,
          donation_id: donation.id,
        },
      };
      if (senderChanged) {
        patch.content = content;
        if (donation.message) patch.gift_message = donation.message;
      }
      const { error } = await supabase
        .from("posts").update(patch).eq("id", existing.id);
      if (error) result.errors.push(`post_repair:${error.message}`);
    }
    return;
  }

  const payload = {
    user_id: donation.sender_id || donation.recipient_id,
    content,
    post_type: "gift_celebration",
    tx_hash: donation.tx_hash,
    gift_sender_id: donation.sender_id,
    gift_recipient_id: donation.recipient_id,
    gift_token: "BTC",
    gift_amount: String(donation.amount),
    gift_message: donation.message || null,
    metadata: {
      chain_id: 0,
      chain_family: "bitcoin",
      ...(donation.is_external || !donation.sender_id
        ? { is_external: true, sender_address: donation.sender_address ?? null }
        : {}),
      btc_gift_effect_key: effectKey,
      donation_id: donation.id,
    },
    is_highlighted: true,
    highlight_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    visibility: "public",
    moderation_status: "approved",
  };
  const { data, error } = await supabase
    .from("posts").insert(payload).select("id").single();
  if (!error && data?.id) {
    result.postId = data.id;
    result.created.post = true;
    return;
  }
  if ((error as { code?: string } | null)?.code === "23505") {
    // A concurrent writer won the unique effect key; adopt its row.
    const raced = await findExistingPost(supabase, donation, effectKey);
    if (raced) {
      result.postId = raced.id as string;
      return;
    }
  }
  result.errors.push(`post_insert:${error?.message ?? "unknown"}`);
}

async function findOrCreateDirectConversation(
  supabase: SupabaseAdmin,
  senderId: string,
  recipientId: string,
): Promise<string | null> {
  const { data: recipientConvs } = await supabase
    .from("conversation_participants")
    .select("conversation_id")
    .eq("user_id", recipientId);
  const recipientConvIds = (recipientConvs ?? []).map(
    (r: { conversation_id: string }) => r.conversation_id,
  );
  if (recipientConvIds.length > 0) {
    const { data: overlap } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", senderId)
      .in("conversation_id", recipientConvIds);
    for (const conv of overlap ?? []) {
      const { data: convData } = await supabase
        .from("conversations")
        .select("id, type")
        .eq("id", conv.conversation_id)
        .eq("type", "direct")
        .maybeSingle();
      if (convData) return convData.id;
    }
  }
  const { data: newConv } = await supabase
    .from("conversations")
    .insert({ type: "direct", created_by: senderId })
    .select("id")
    .single();
  if (!newConv) return null;
  await supabase.from("conversation_participants").insert([
    { conversation_id: newConv.id, user_id: senderId, role: "member" },
    { conversation_id: newConv.id, user_id: recipientId, role: "member" },
  ]);
  return newConv.id;
}

async function ensureMessage(
  supabase: SupabaseAdmin,
  donation: DonationRow,
  effectKey: string,
  senderName: string,
  result: BtcGiftEffectsResult,
): Promise<void> {
  if (!donation.sender_id || !donation.recipient_id) return;
  if (donation.sender_id === donation.recipient_id) return;
  if (donation.message_id) {
    result.messageId = donation.message_id;
    result.conversationId = donation.conversation_id;
    return;
  }
  const byDonation = await supabase
    .from("messages").select("id, conversation_id, metadata")
    .eq("metadata->>donation_id", donation.id)
    .limit(1);
  const byKey = byDonation.data?.[0] ? byDonation : await supabase
    .from("messages").select("id, conversation_id, metadata")
    .eq("metadata->>btc_gift_effect_key", effectKey)
    .limit(1);
  const existing = byKey.data?.[0];
  if (existing) {
    result.messageId = existing.id;
    result.conversationId = existing.conversation_id;
    const meta = (existing.metadata ?? {}) as Record<string, unknown>;
    if (meta.btc_gift_effect_key !== effectKey) {
      // RBF move: keep the message, refresh its effect key.
      await supabase.from("messages")
        .update({ metadata: { ...meta, btc_gift_effect_key: effectKey, donation_id: donation.id } })
        .eq("id", existing.id);
    }
    return;
  }

  const conversationId = await findOrCreateDirectConversation(
    supabase, donation.sender_id, donation.recipient_id,
  );
  if (!conversationId) {
    result.errors.push("message_conversation:unavailable");
    return;
  }
  const content = buildGiftMessageContent(
    senderName, String(donation.amount), donation.tx_hash, donation.message,
  );
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: donation.sender_id,
      content,
      media_urls: JSON.stringify([{
        type: "donation",
        donation_id: donation.id,
        amount: String(donation.amount),
        token_symbol: "BTC",
        tx_hash: donation.tx_hash,
      }]),
      metadata: { btc_gift_effect_key: effectKey, donation_id: donation.id },
    })
    .select("id")
    .single();
  if (!error && data?.id) {
    result.messageId = data.id;
    result.conversationId = conversationId;
    result.created.message = true;
    await supabase.from("conversations").update({
      last_message_at: new Date().toISOString(),
      last_message_preview: content.substring(0, 100),
    }).eq("id", conversationId);
    return;
  }
  if ((error as { code?: string } | null)?.code === "23505") {
    const raced = await supabase
      .from("messages").select("id, conversation_id")
      .eq("metadata->>btc_gift_effect_key", effectKey)
      .limit(1);
    if (raced.data?.[0]) {
      result.messageId = raced.data[0].id;
      result.conversationId = raced.data[0].conversation_id;
      return;
    }
  }
  result.errors.push(`message_insert:${error?.message ?? "unknown"}`);
}

async function ensureNotification(
  supabase: SupabaseAdmin,
  donation: DonationRow,
  effectKey: string,
  result: BtcGiftEffectsResult,
): Promise<void> {
  if (!donation.recipient_id) return;
  const cols = "id, user_id, actor_id, post_id, metadata";
  let existing: Record<string, unknown> | null = null;
  const byDonation = await supabase
    .from("notifications").select(cols)
    .eq("type", "donation")
    .eq("metadata->>donation_id", donation.id)
    .limit(1);
  existing = byDonation.data?.[0] ?? null;
  if (!existing) {
    const byKey = await supabase
      .from("notifications").select(cols)
      .eq("type", "donation")
      .eq("metadata->>btc_gift_effect_key", effectKey)
      .limit(1);
    existing = byKey.data?.[0] ?? null;
  }
  if (!existing && result.postId) {
    // Legacy notification written before effect keys existed.
    const byPost = await supabase
      .from("notifications").select(cols)
      .eq("type", "donation")
      .eq("user_id", donation.recipient_id)
      .eq("post_id", result.postId)
      .limit(1);
    existing = byPost.data?.[0] ?? null;
  }
  if (existing) {
    result.notificationId = existing.id as string;
    const meta = (existing.metadata ?? {}) as Record<string, unknown>;
    const actor = donation.sender_id || donation.recipient_id;
    if (
      meta.btc_gift_effect_key !== effectKey
      || meta.donation_id !== donation.id
      || (donation.sender_id && existing.actor_id !== donation.sender_id)
      || (!existing.post_id && result.postId)
    ) {
      const { error } = await supabase.from("notifications").update({
        actor_id: actor,
        post_id: result.postId ?? existing.post_id ?? null,
        metadata: {
          ...meta,
          btc_gift_effect_key: effectKey,
          donation_id: donation.id,
          tx_hash: donation.tx_hash,
        },
      }).eq("id", existing.id);
      if (error) result.errors.push(`notification_repair:${error.message}`);
    }
    return;
  }

  const { data, error } = await supabase
    .from("notifications")
    .insert({
      user_id: donation.recipient_id,
      actor_id: donation.sender_id || donation.recipient_id,
      post_id: result.postId,
      type: "donation",
      read: false,
      metadata: {
        btc_gift_effect_key: effectKey,
        donation_id: donation.id,
        tx_hash: donation.tx_hash,
      },
    })
    .select("id")
    .single();
  if (!error && data?.id) {
    result.notificationId = data.id;
    result.created.notification = true;
    return;
  }
  if ((error as { code?: string } | null)?.code === "23505") {
    const raced = await supabase
      .from("notifications").select("id")
      .eq("type", "donation")
      .eq("metadata->>btc_gift_effect_key", effectKey)
      .limit(1);
    if (raced.data?.[0]) {
      result.notificationId = raced.data[0].id;
      return;
    }
  }
  result.errors.push(`notification_insert:${error?.message ?? "unknown"}`);
}

/**
 * Ensure post + message + notification exist for one recorded BTC
 * donation, whatever its internal confirmation state. Safe to call
 * from every writer and from promotion; never throws.
 */
export async function ensureBtcGiftEffects(
  supabase: SupabaseAdmin,
  donationId: string,
): Promise<BtcGiftEffectsResult> {
  const result = emptyResult();
  try {
    const donation = await loadDonation(supabase, donationId);
    if (!donation || !donation.recipient_id || !donation.tx_hash) {
      result.errors.push("donation_not_found");
      return result;
    }
    if (donation.status === "failed") {
      await retireBtcGiftEffects(supabase, donationId);
      return result;
    }
    if (donation.status !== "pending" && donation.status !== "confirmed") {
      result.errors.push(`donation_status_${donation.status}`);
      return result;
    }
    // Round #29: tombstoned (self_transfer / hidden misrecorded) and
    // stale scanner backfills never gain celebration effects here,
    // whichever writer (scanner, monitor, record-donation, promotion)
    // calls. Tombstones skip history sync too, so a cleaned-up
    // misrecord cannot resurrect in history; stale backfills still
    // sync history silently.
    const meta = donation.metadata ?? {};
    const suppress = shouldSuppressBtcGiftEffects({
      leaderboardEligibility: donation.leaderboard_eligibility,
      hiddenTombstone: await isBtcDonationTombstoned(
        supabase,
        donation.id,
        donation.leaderboard_eligibility,
      ),
      metadataSource: typeof meta.source === "string" ? meta.source : null,
      metadataSilent: meta.btc_silent === true,
      donationCreatedAtMs: donation.created_at
        ? Date.parse(donation.created_at)
        : null,
      nowMs: Date.now(),
      hasPost: !!donation.post_id,
    });
    if (suppress.suppress) {
      result.errors.push(`effects_suppressed:${suppress.reason}`);
      console.log(
        `[btcGiftEffects] suppressed donation=${donation.id} tx=${donation.tx_hash} reason=${suppress.reason}`,
      );
      if (!suppress.suppressHistorySync) {
        try {
          await syncHistorySnapshot(supabase, donation, result);
        } catch (e) {
          result.errors.push(`history:${(e as Error).message}`);
        }
      }
      return result;
    }
    const effectKey = btcGiftEffectKey(donation.tx_hash, donation.recipient_id);
    try {
      await syncHistorySnapshot(supabase, donation, result);
    } catch (e) {
      result.errors.push(`history:${(e as Error).message}`);
    }
    const sender = await profileName(supabase, donation.sender_id);
    const recipient = await profileName(supabase, donation.recipient_id);
    const senderName = donation.sender_id
      ? (sender.username || "Người dùng")
      : "Ví ngoài";
    const recipientName = recipient.displayName || recipient.username || "User";

    // Decoupled on purpose: a post failure must not trap the message
    // or notification, and the reverse. Promotion repairs the rest.
    try {
      await ensurePost(supabase, donation, effectKey, senderName, recipientName, result);
    } catch (e) {
      result.errors.push(`post:${(e as Error).message}`);
    }
    try {
      await ensureMessage(supabase, donation, effectKey, senderName, result);
    } catch (e) {
      result.errors.push(`message:${(e as Error).message}`);
    }
    try {
      await ensureNotification(supabase, donation, effectKey, result);
    } catch (e) {
      result.errors.push(`notification:${(e as Error).message}`);
    }

    const link: Record<string, unknown> = {};
    if (result.postId && donation.post_id !== result.postId) link.post_id = result.postId;
    if (result.messageId && donation.message_id !== result.messageId) {
      link.message_id = result.messageId;
    }
    if (result.conversationId && donation.conversation_id !== result.conversationId) {
      link.conversation_id = result.conversationId;
    }
    if (Object.keys(link).length > 0) {
      const { error } = await supabase
        .from("donations").update(link).eq("id", donation.id);
      if (error) result.errors.push(`donation_link:${error.message}`);
    }
    if (result.errors.length > 0) {
      console.error(
        `[btcGiftEffects] donation=${donation.id} tx=${donation.tx_hash} errors=${result.errors.join("; ")}`,
      );
    }
    return result;
  } catch (e) {
    result.errors.push(`ensure:${(e as Error).message}`);
    console.error(`[btcGiftEffects] donation=${donationId} failed:`, e);
    return result;
  }
}

/**
 * Soft-delete the public gift post when its pending gift expires or
 * is revoked (RBF conflict / tx vanished). Message and notification
 * are left as private history; only the public celebration retires.
 */
export async function retireBtcGiftEffects(
  supabase: SupabaseAdmin,
  donationId: string,
): Promise<{ retiredPostId: string | null; errors: string[] }> {
  const errors: string[] = [];
  try {
    const donation = await loadDonation(supabase, donationId);
    if (!donation || !donation.recipient_id) {
      return { retiredPostId: null, errors: ["donation_not_found"] };
    }
    const effectKey = btcGiftEffectKey(donation.tx_hash, donation.recipient_id);
    const syncResult = emptyResult();
    try {
      await syncHistorySnapshot(
        supabase, { ...donation, status: "failed" }, syncResult,
      );
      errors.push(...syncResult.errors);
    } catch (e) {
      errors.push(`history:${(e as Error).message}`);
    }
    const post = await findExistingPost(supabase, donation, effectKey);
    if (!post) return { retiredPostId: null, errors };
    const { error } = await supabase
      .from("posts")
      .update({ deleted_at: new Date().toISOString(), is_highlighted: false })
      .eq("id", post.id)
      .is("deleted_at", null);
    if (error) errors.push(`post_retire:${error.message}`);
    return { retiredPostId: error ? null : (post.id as string), errors };
  } catch (e) {
    return { retiredPostId: null, errors: [`retire:${(e as Error).message}`] };
  }
}
