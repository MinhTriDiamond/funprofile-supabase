import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = (Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    const { tx_hash, sender_id, recipient_id, amount, token_symbol, message } = await req.json();

    // BTC re-enable (vòng #18, 11/12/2026) — cờ đóng băng đã bỏ. Mọi giao dịch
    // BTC thật đều phải qua xác minh on-chain phía server (xem khối BTC_VERIFY
    // bên dưới) trước khi ghi. Ghi thủ công 'btc-manual-' vẫn khóa (không có tx
    // on-chain để kiểm tra). Lịch sử BTC cũ không bị ảnh hưởng.
    const isBtcTx =
      String(token_symbol ?? "").toUpperCase() === "BTC" ||
      (typeof tx_hash === "string" && tx_hash.startsWith("btc-manual-"));
    if (isBtcTx && typeof tx_hash === "string" && tx_hash.startsWith("btc-manual-")) {
      console.warn(`[manual-create-donation][BTC_MANUAL_LOCK] rejected tx=${tx_hash}`);
      return new Response(
        JSON.stringify({
          error: "BTC_MANUAL_CONFIRM_LOCKED",
          message: "Ghi nhận thủ công BTC đang tạm khóa. Chỉ ghi giao dịch BTC thật đã xác minh on-chain.",
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Check if sender is banned
    const { data: senderBanCheck } = await adminClient
      .from('profiles').select('is_banned').eq('id', sender_id).maybeSingle();
    if (senderBanCheck?.is_banned) {
      return new Response(
        JSON.stringify({ error: 'Tài khoản người gửi đã bị cấm vĩnh viễn.' }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate required fields
    if (!tx_hash || !sender_id || !recipient_id || !amount || !token_symbol) {
      return new Response(
        JSON.stringify({ error: "tx_hash, sender_id, recipient_id, amount, token_symbol are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if donation already exists
    const { data: existing } = await adminClient
      .from("donations")
      .select("id")
      .eq("tx_hash", tx_hash)
      .maybeSingle();

    if (existing) {
      return new Response(
        JSON.stringify({ error: "Donation with this tx_hash already exists", existing_id: existing.id }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get profiles for content
    const { data: profiles } = await adminClient
      .from("profiles")
      .select("id, username, display_name")
      .in("id", [sender_id, recipient_id]);

    const profileMap: Record<string, { username: string; display_name: string | null }> = {};
    for (const p of profiles || []) {
      profileMap[p.id] = { username: p.username, display_name: p.display_name };
    }

    const sender = profileMap[sender_id];
    const recipient = profileMap[recipient_id];

    if (!sender || !recipient) {
      return new Response(
        JSON.stringify({ error: "Sender or recipient profile not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ────────────────────────────────────────────────────────────────
    // BTC server-side verification (vòng #18, 11/12/2026) — BẮT BUỘC trước khi ghi.
    // Kiểm tra on-chain qua mempool.space/blockstream.info: tx phải tồn tại và
    // tổng vout tới địa chỉ BTC của người nhận phải đúng số tiền (±2 sat).
    // Không tính tiền thừa. Provider không tới được → fail-closed 503, không ghi.
    // ────────────────────────────────────────────────────────────────
    if (isBtcTx) {
      const { verifyBtcDonationTx } = await import("../_shared/btcVerifyTx.ts");
      const { btcToSats } = await import("../_shared/btcAmount.ts");
      // Sanity cap (giống record-donation): từ chối BTC > 1.
      let amountSats: bigint;
      try {
        amountSats = btcToSats(String(amount));
      } catch {
        return new Response(
          JSON.stringify({ error: "Invalid BTC amount" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (amountSats > 100000000n) {
        return new Response(
          JSON.stringify({ error: "Số tiền BTC vượt giới hạn an toàn (1 BTC). Liên hệ admin nếu hợp lệ." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const { data: recipientBtc } = await adminClient
        .from("profiles")
        .select("btc_address")
        .eq("id", recipient_id)
        .maybeSingle();
      const { data: recipientAux } = await adminClient
        .from("profile_btc_aux_addresses")
        .select("address")
        .eq("user_id", recipient_id);
      const expectedAddresses = [
        (recipientBtc as { btc_address?: string | null } | null)?.btc_address,
        ...((recipientAux ?? []).map((a: { address?: string | null }) => a.address)),
      ].filter((a): a is string => typeof a === "string" && a.length > 0);
      if (expectedAddresses.length === 0) {
        return new Response(
          JSON.stringify({ error: "Recipient has no BTC address on file. Ask the recipient to link a verified BTC address first." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const verification = await verifyBtcDonationTx({
        txid: tx_hash,
        expectedAmountBtc: String(amount),
        expectedAddresses,
      });
      if (!verification.ok) {
        if (verification.reason === "provider_unavailable") {
          console.error(`[manual-create-donation][BTC_VERIFY] provider unavailable tx=${tx_hash}`);
          return new Response(
            JSON.stringify({ error: "BTC_VERIFICATION_UNAVAILABLE", message: "Không kiểm tra được giao dịch trên blockchain lúc này, vui lòng thử lại sau." }),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        console.warn(`[manual-create-donation][BTC_VERIFY] failed reason=${verification.reason} tx=${tx_hash}`);
        return new Response(
          JSON.stringify({ error: "BTC_VERIFICATION_FAILED", reason: verification.reason, message: "Không xác minh được giao dịch BTC: mã giao dịch không tồn tại hoặc số tiền/địa chỉ nhận không khớp." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      console.log(`[manual-create-donation][BTC_VERIFY] ok tx=${tx_hash} matched=${verification.matchedSats} sats confirmed=${verification.confirmed}`);
    }

    // 1. Create donation
    const { data: donation, error: donErr } = await adminClient
      .from("donations")
      .insert({
        sender_id,
        recipient_id,
        amount: String(amount),
        token_symbol,
        tx_hash,
        status: "confirmed",
        confirmed_at: new Date().toISOString(),
        chain_id: isBtcTx ? 0 : 56,
        chain_family: isBtcTx ? "bitcoin" : "evm",
        card_theme: "celebration",
        card_sound: "rich-1",
        message: message || null,
        light_score_earned: 0,
      })
      .select("id")
      .single();

    if (donErr) throw new Error(`Failed to create donation: ${donErr.message}`);

    // 2. Create gift_celebration post
    const senderName = sender.display_name || sender.username;
    const recipientName = recipient.display_name || recipient.username;

    const { data: post, error: postErr } = await adminClient
      .from("posts")
      .insert({
        user_id: sender_id,
        content: `${senderName} đã tặng ${amount} ${token_symbol} cho ${recipientName}`,
        post_type: "gift_celebration",
        tx_hash,
        gift_sender_id: sender_id,
        gift_recipient_id: recipient_id,
        gift_token: token_symbol,
        gift_amount: String(amount),
        gift_message: message || null,
        is_highlighted: true,
        visibility: "public",
        moderation_status: "approved",
      })
      .select("id")
      .single();

    if (postErr) {
      console.error("Failed to create post:", postErr.message);
    }

    // 3. Update donation with post_id
    if (post?.id && donation?.id) {
      await adminClient
        .from("donations")
        .update({ post_id: post.id })
        .eq("id", donation.id);
    }

    // 4. Create notification
    if (sender_id !== recipient_id) {
      await adminClient
        .from("notifications")
        .insert({
          user_id: recipient_id,
          actor_id: sender_id,
          type: "donation",
          post_id: post?.id || null,
          read: false,
        });
    }

    return new Response(
      JSON.stringify({
        success: true,
        donation_id: donation?.id,
        post_id: post?.id || null,
        message: `Đã tạo donation + post cho @${sender.username} → @${recipient.username}: ${amount} ${token_symbol}`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("manual-create-donation error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
