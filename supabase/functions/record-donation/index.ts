// @ts-ignore Deno types
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, createAdminClient, json } from "../_shared/httpAuth.ts";
import { btcNormalizeAddress } from "../_shared/btcAddress.ts";
import { btcToSats, satsToBtc } from "../_shared/btcAmount.ts";
import { btcSendBaseline, readBtcSendIntent, signBtcSendIntent } from "../_shared/btcSendIntent.ts";

interface DonationRequest {
  action?: "prepare_btc_send";
  btc_intent?: string;
  sender_id: string;
  recipient_id: string;
  amount: string;
  token_symbol: string;
  token_address: string | null;
  chain_id: number;
  tx_hash: string;
  message?: string;
  message_template?: string;
  post_id?: string;
  card_theme?: string;
  card_sound?: string;
}

function giftTokenLabel(symbol: string, chainId?: number | null): string {
  const s = (symbol || "UNKNOWN").toUpperCase();
  if (s === "BNB") return chainId === 97 ? "BNB (BSC Testnet)" : "BNB (BSC Chain)";
  return s;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseServiceKey = (Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
    const supabase = createAdminClient();
    if (!supabaseServiceKey) return json({ error: "Server configuration unavailable" }, 503);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "No authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body: DonationRequest = await req.json();

    if (body.action === "prepare_btc_send") {
      const fail = (message: string, status = 400) =>
        new Response(JSON.stringify({ error: message }), {
          status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      const { data: allowed, error: rateError } = await supabase.rpc("check_rate_limit", {
        p_key: `btc-send-intent:${user.id}`,
        p_limit: 5,
        p_window_ms: 60000,
      });
      if (rateError || allowed?.allowed !== true)
        return fail("Vui lòng đợi trước khi chuẩn bị lại yêu cầu BTC.", 429);
      let amount: string;
      try {
        const sat = btcToSats(body.amount);
        if (sat < 1000n || sat > 100000000n) throw new Error();
        amount = satsToBtc(sat);
      } catch {
        return fail("Số lượng BTC phải từ 0.00001 đến 1 BTC, tối đa 8 chữ số thập phân.");
      }
      if (!body.recipient_id || body.recipient_id === user.id)
        return fail("Người nhận BTC không hợp lệ.");
      const [sender, recipient] = await Promise.all([
        supabase.from("profiles").select("btc_address, is_banned").eq("id", user.id).maybeSingle(),
        supabase
        .from("profiles")
        .select("btc_address")
        .eq("id", body.recipient_id)
        .maybeSingle(),
      ]);
      if (sender.data?.is_banned) return fail("Tài khoản đã bị cấm.", 403);
      const senderAddress = btcNormalizeAddress(sender.data?.btc_address);
      const recipientAddress = btcNormalizeAddress(recipient.data?.btc_address);
      if (
        sender.error ||
        recipient.error ||
        !senderAddress ||
        !recipientAddress ||
        senderAddress === recipientAddress
      )
        return fail("Cần hai địa chỉ Bitcoin gửi và nhận khác nhau.");
      const at = new Date().toISOString();
      const owners = await Promise.all(
        [senderAddress, recipientAddress].map((p_address) =>
          supabase.rpc("resolve_btc_owner", { p_address, p_at: at }),
        ),
      );
      if (
        owners[0].error ||
        owners[1].error ||
        owners[0].data !== user.id ||
        owners[1].data !== body.recipient_id
      )
        return fail(
          "Ví Bitcoin gửi và nhận cần được xác minh quyền sở hữu trong hồ sơ trước khi tạo quà.",
        );
      const baseline = await btcSendBaseline(recipientAddress);
      const issuedAt = Date.now(),
        expiresAt = issuedAt + 86400000;
      const payload = {
        v: 1 as const,
        userId: user.id,
        recipientId: body.recipient_id,
        senderAddress,
        recipientAddress,
        amount,
        issuedAt,
        expiresAt,
        baseline,
        nonce: crypto.randomUUID(),
      };
      const token = await signBtcSendIntent(payload, supabaseServiceKey);
      return new Response(
        JSON.stringify({
          token,
          ownerId: user.id,
          recipientId: body.recipient_id,
          senderAddress,
          recipientAddress,
          amount,
          issuedAt,
          expiresAt,
          baseline,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ────────────────────────────────────────────────────────────────
    // BTC re-enable (vòng #18, 11/12/2026) — cờ đóng băng BTC_NEW_TX_DISABLED
    // đã bỏ. Mọi giao dịch BTC mới đều phải qua xác minh on-chain phía server
    // (xem khối BTC_VERIFY bên dưới) trước khi ghi. Lịch sử BTC cũ không đổi.
    // ────────────────────────────────────────────────────────────────
    const isBtcRequest =
      body.chain_id === 0 ||
      String(body.token_symbol ?? "").toUpperCase() === "BTC" ||
      (typeof body.tx_hash === "string" && body.tx_hash.startsWith("btc-manual-"));

    // ────────────────────────────────────────────────────────────────
    // BTC_MANUAL_CONFIRM_LOCK (P0) — chặn ghi nhận thủ công "Tôi đã gửi xong".
    // Bật lại: app_settings.btc_manual_confirm_enabled = 'true'.
    // Luồng scanner/polling thật (tx_hash on-chain) KHÔNG bị ảnh hưởng.
    // ────────────────────────────────────────────────────────────────
    if (typeof body.tx_hash === "string" && body.tx_hash.startsWith("btc-manual-")) {
      const { data: manualEnabled } = await supabase.rpc("btc_manual_confirm_enabled");
      if (manualEnabled !== true || isBtcRequest) {
        console.warn(
          `[record-donation][BTC_MANUAL_LOCK] rejected tx=${body.tx_hash} user=${user.id}`,
        );
        return new Response(
          JSON.stringify({
            error: "BTC_MANUAL_CONFIRM_LOCKED",
            message:
              "Đang chờ xác nhận tự động từ blockchain, vui lòng đợi (thường vài phút tới ~1 giờ). Tính năng tự xác nhận thủ công đang tạm khoá.",
          }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // Defense-in-depth: chain_id=0 hoặc tx_hash 'btc-manual-' luôn là BTC native.
    // Nếu client lỡ truyền BNB/BTCB (do bug auto-switch token cũ) → ép về BTC.
    if (
      (body.chain_id === 0 || (typeof body.tx_hash === "string" && body.tx_hash.startsWith("btc-manual-"))) &&
      body.token_symbol !== "BTC"
    ) {
      console.warn(`[record-donation] Normalizing token_symbol ${body.token_symbol} → BTC (chain_id=${body.chain_id}, tx=${body.tx_hash})`);
      body.token_symbol = "BTC";
      body.token_address = null;
      body.chain_id = 0;
    }

    if (isBtcRequest) {
      body.token_symbol = "BTC";
      body.chain_id = 0;
      body.token_address = null;
    }

    if (!body.sender_id || !body.recipient_id || !body.amount || !body.tx_hash) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ────────────────────────────────────────────────────────────────
    // Token↔Chain validate — LOG-ONLY mode (24-48h shadow)
    // Sau khi log-only sạch, đổi cờ ENFORCE=true để reject cứng (trả 400).
    // Registry là SoT: (chain_id, lower(token_address) | NULL nếu native)
    //   phải match 1 record active + risk_level ∈ {trusted, allowed}.
    // ────────────────────────────────────────────────────────────────
    const REGISTRY_ENFORCE = false; // ⚠️ giữ false trong log-only window
    try {
      const symUpper = (body.token_symbol || "").toUpperCase();
      const addrLower = body.token_address ? body.token_address.toLowerCase() : null;
      let query = supabase
        .from("tokens_registry")
        .select("symbol, risk_level, is_active, token_address")
        .eq("chain_id", body.chain_id)
        .eq("is_active", true);
      query = addrLower
        ? query.eq("token_address", addrLower)
        : query.is("token_address", null).eq("symbol", symUpper);
      const { data: regRows, error: regErr } = await query.limit(2);
      const match = (regRows || []).find(
        (r) => r.risk_level === "trusted" || r.risk_level === "allowed",
      );
      if (regErr || !match) {
        const reason = regErr
          ? `registry_query_error:${regErr.message}`
          : regRows && regRows.length > 0
            ? `blocked_or_suspicious:${regRows[0].risk_level}`
            : "no_registry_match";
        console.warn(
          `[record-donation][REGISTRY_VALIDATE] miss reason=${reason} ` +
          `chain_id=${body.chain_id} token_symbol=${symUpper} ` +
          `token_address=${addrLower ?? "native"} tx=${body.tx_hash} ` +
          `sender=${body.sender_id} recipient=${body.recipient_id} amount=${body.amount}`,
        );
        // Fire-and-forget: ghi vào bảng cho cron aggregation.
        // TUYỆT ĐỐI không block flow donation — nuốt mọi lỗi.
        try {
          const numAmount = Number.parseFloat(body.amount);
          supabase.from("registry_validate_log").insert({
            reason,
            chain_id: body.chain_id,
            token_symbol: symUpper,
            token_address: addrLower,
            tx_hash: body.tx_hash,
            sender_wallet: body.sender_id,
            recipient_wallet: body.recipient_id,
            amount: Number.isFinite(numAmount) ? numAmount : null,
            extra: { enforce_mode: REGISTRY_ENFORCE, raw_registry_rows: regRows ?? [] },
          }).then(({ error: logErr }) => {
            if (logErr) console.error("[record-donation][REGISTRY_VALIDATE] log insert error:", logErr.message);
          });
        } catch (logCatch) {
          console.error("[record-donation][REGISTRY_VALIDATE] log insert threw:", logCatch);
        }
        if (REGISTRY_ENFORCE) {
          return new Response(
            JSON.stringify({
              error: "Token/chain not allowed by registry",
              reason,
              chain_id: body.chain_id,
              token_symbol: symUpper,
              token_address: addrLower,
            }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
      }
    } catch (e) {
      // Log-only: KHÔNG chặn flow nếu registry check tự lỗi
      console.error("[record-donation][REGISTRY_VALIDATE] unexpected error:", e);
    }

    if (body.sender_id !== user.id) {
      // Allow admin recovery for stuck donations
      const { data: isAdmin } = await supabase.rpc("has_role", {
        _user_id: user.id,
        _role: "admin",
      });
      if (!isAdmin) {
        return new Response(
          JSON.stringify({ error: "Sender does not match authenticated user" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      console.log(`[record-donation] Admin ${user.id} recovering donation for sender ${body.sender_id}, tx: ${body.tx_hash}`);
    }

    // Native Bitcoin decisions are exact satoshi; never use a float for a cap or receipt.
    if(isBtcRequest) {
      try {const sats=btcToSats(body.amount);if(sats<1000n || sats>100000000n)throw new Error();body.amount=satsToBtc(sats);}
      catch{return json({error:'Số lượng BTC phải từ 0.00001 đến 1 BTC, tối đa 8 chữ số thập phân.'},400);}
    } else {
      const value=parseFloat(body.amount);
      if(!isFinite(value)||value<=0)return json({error:'Invalid amount'},400);
    }
    if (isBtcRequest && btcToSats(body.amount) > 10000000n) {
      // Log warning vào audit_logs
      await supabase.from("audit_logs").insert({
        admin_id: user.id,
        target_user_id: body.recipient_id,
        action: "large_btc_donation",
        details: { amount: body.amount, tx_hash: body.tx_hash, recipient: body.recipient_id },
        reason: "BTC donation > 0.1 BTC",
      });
    }

    // Check sender profile status - block banned/on_hold users
    const { data: senderStatus } = await supabase
      .from("profiles")
      .select("reward_status, is_banned")
      .eq("id", user.id)
      .single();

    if (senderStatus?.is_banned) {
      return new Response(
        JSON.stringify({ error: "Tài khoản đã bị cấm. Không thể thực hiện giao dịch." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Note: on_hold/rejected only affects claim-reward, not donations
    // Donations are blockchain transactions that must be recorded for transparency

    // Check duplicate — dedup theo CẶP (tx_hash, recipient_id) để hỗ trợ FunDisperse
    // (1 tx blockchain chứa nhiều donation cho nhiều người nhận khác nhau).
    const { data: existingDonation } = await supabase
      .from("donations")
      .select("id, sender_id, recipient_id, amount, status")
      .eq("tx_hash", body.tx_hash)
      .eq("recipient_id", body.recipient_id)
      .maybeSingle();

    if (existingDonation && isBtcRequest) {
      if (
        existingDonation.sender_id !== body.sender_id ||
        existingDonation.recipient_id !== body.recipient_id ||
        btcToSats(String(existingDonation.amount)) !== btcToSats(body.amount) ||
        existingDonation.status !== "confirmed"
      ) {
        return new Response(JSON.stringify({ error: "BTC_ALREADY_RECORDED_DIFFERENT_PARTIES" }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ donation: existingDonation, already_recorded: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (existingDonation) {
      return new Response(
        JSON.stringify({ error: "Transaction already recorded", donation: existingDonation }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ────────────────────────────────────────────────────────────────
    // BTC server-side verification (vòng #18, 11/12/2026) — BẮT BUỘC trước khi ghi.
    // Trước đây record-donation tin hoàn toàn tx_hash + amount do client gửi.
    // Giờ tự kiểm tra on-chain qua mempool.space/blockstream.info: tx phải tồn
    // tại và tổng vout tới địa chỉ BTC của người nhận phải đúng số tiền (±2 sat,
    // khớp luồng polling phía client). Không tính tiền thừa (change).
    // Provider không tới được → fail-closed 503, không ghi.
    // Ghi thủ công 'btc-manual-' không đi qua đây (vẫn khóa ở khối MANUAL_LOCK trên).
    // ────────────────────────────────────────────────────────────────
    if (
      isBtcRequest && !(typeof body.tx_hash === "string" && body.tx_hash.startsWith("btc-manual-"))
    ) {
      const { verifyBtcDonationTx } = await import("../_shared/btcVerifyTx.ts");
      const intent = await readBtcSendIntent(body.btc_intent || "", supabaseServiceKey);
      if (
        !intent ||
        intent.userId !== body.sender_id ||
        intent.recipientId !== body.recipient_id ||
        body.sender_id !== user.id ||
        btcToSats(intent.amount) !== btcToSats(body.amount) ||
        intent.baseline.includes(body.tx_hash.toLowerCase())
      ) {
        return new Response(
          JSON.stringify({
            error: "BTC_SEND_INTENT_INVALID",
            message:
              "Yêu cầu BTC hết hạn hoặc không khớp. Không gửi lại tiền; kiểm tra txid và liên hệ hỗ trợ để đối soát.",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const expectedAddresses = [intent.recipientAddress];
      const verification = await verifyBtcDonationTx({
        txid: body.tx_hash,
        expectedAmountBtc: body.amount,
        expectedAddresses,
        toleranceSats: 0n,
        requireConfirmed: true,
        notBefore: Math.floor(intent.issuedAt / 1000) - 120,
        expectedSenderAddress: intent.senderAddress,
      });
      if (!verification.ok) {
        if (verification.reason === "provider_unavailable") {
          console.error(`[record-donation][BTC_VERIFY] provider unavailable tx=${body.tx_hash}`);
          return new Response(
            JSON.stringify({ error: "BTC_VERIFICATION_UNAVAILABLE", message: "Không kiểm tra được giao dịch trên blockchain lúc này, vui lòng thử lại sau." }),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        console.warn(`[record-donation][BTC_VERIFY] failed reason=${verification.reason} tx=${body.tx_hash} matched=${verification.matchedSats ?? "?"} expected=${verification.expectedSats ?? "?"}`);
        return new Response(
          JSON.stringify({ error: "BTC_VERIFICATION_FAILED", reason: verification.reason, message: "Không xác minh được giao dịch BTC: mã giao dịch không tồn tại hoặc số tiền/địa chỉ nhận không khớp." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const at = new Date(Math.max(verification.blockTime! * 1000, intent.issuedAt)).toISOString();
      const owners = await Promise.all(
        [intent.senderAddress, intent.recipientAddress].map((p_address) =>
          supabase.rpc("resolve_btc_owner", { p_address, p_at: at }),
        ),
      );
      if (
        owners[0].error ||
        owners[1].error ||
        owners[0].data !== body.sender_id ||
        owners[1].data !== body.recipient_id
      ) {
        return new Response(
          JSON.stringify({
            error: "BTC_OWNERSHIP_NOT_VERIFIED",
            message:
              "Chưa xác minh được chủ ví tại thời điểm giao dịch. Không gửi lại tiền; liên hệ hỗ trợ để đối soát.",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      console.log(`[record-donation][BTC_VERIFY] ok tx=${body.tx_hash} matched=${verification.matchedSats} sats confirmed=${verification.confirmed}`);
    }

    // Calculate Light Score
    const amount = isBtcRequest ? 0 : parseFloat(body.amount);
    const lightScoreEarned = Math.floor(amount / 100);

    // Create light_action
    let lightActionId = null;
    if (lightScoreEarned > 0) {
      const { data: lightAction } = await supabase
        .from("light_actions")
        .insert({
          user_id: body.sender_id,
          action_type: "donate",
          reference_type: body.post_id ? "post" : "profile",
          reference_id: body.post_id || body.recipient_id,
          content_preview: `Tặng ${body.amount} ${body.token_symbol} cho @${body.recipient_id.slice(0, 8)}`,
          base_reward: 50,
          quality_score: 1.0,
          impact_score: Math.min(5.0, 1 + amount / 1000),
          integrity_score: 1.0,
          unity_score: 80,
          light_score: lightScoreEarned * 10,
          mint_status: "pending",
          mint_amount: lightScoreEarned,
        })
        .select("id")
        .single();

      if (lightAction) lightActionId = lightAction.id;
    }

    // Derive chain_family: BTC always 'bitcoin', else 'evm'
    const chainFamily = body.token_symbol === "BTC" ? "bitcoin" : "evm";

    // Insert donation
    const { data: donation, error: insertError } = await supabase
      .from("donations")
      .insert({
        sender_id: body.sender_id,
        recipient_id: body.recipient_id,
        post_id: body.post_id || null,
        amount: body.amount,
        token_symbol: body.token_symbol,
        token_address: body.token_address,
        chain_id: body.chain_id,
        chain_family: chainFamily,
        tx_hash: body.tx_hash,
        message: body.message,
        message_template: body.message_template,
        status: "confirmed",
        light_score_earned: lightScoreEarned,
        light_action_id: lightActionId,
        confirmed_at: new Date().toISOString(),
        card_theme: body.card_theme || "celebration",
        card_sound: body.card_sound || "rich-1",
      })
      .select()
      .single();

    if (insertError) {
      console.error("Error inserting donation:", insertError);
      return new Response(
        JSON.stringify({ error: "Failed to record donation", details: insertError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Pet event: donation_sent (fire-and-forget)
    try {
      fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/pet-event-hook`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        },
        body: JSON.stringify({ user_id: body.sender_id, event: 'donation_sent' }),
      }).catch(() => null);
    } catch {
      /* ignore */
    }

    // Mystery Box: gift_sent (fire-and-forget, idempotent theo tx_hash)
    try {
      const { grantMysteryBox } = await import('../_shared/grantMysteryBox.ts');
      grantMysteryBox({
        user_id: body.sender_id,
        source: 'gift_sent',
        source_ref_id: body.tx_hash ?? null,
      }).catch(() => null);
    } catch { /* ignore */ }

    // Create conversation & message
    let conversationId = null;
    let messageId = null;

    // Step 1: get recipient's conversation IDs as a plain array
    const { data: recipientConvs } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", body.recipient_id);

    const recipientConvIds = (recipientConvs || []).map((r: any) => r.conversation_id);

    // Step 2: find sender's conversations that overlap with recipient's
    const { data: existingConv } = recipientConvIds.length > 0
      ? await supabase
          .from("conversation_participants")
          .select("conversation_id")
          .eq("user_id", body.sender_id)
          .in("conversation_id", recipientConvIds)
      : { data: [] };

    if (existingConv && existingConv.length > 0) {
      for (const conv of existingConv) {
        const { data: convData } = await supabase
          .from("conversations")
          .select("id, type")
          .eq("id", conv.conversation_id)
          .eq("type", "direct")
          .single();
        if (convData) { conversationId = convData.id; break; }
      }
    }

    if (!conversationId) {
      const { data: newConv } = await supabase
        .from("conversations")
        .insert({ type: "direct" })
        .select("id")
        .single();
      if (newConv) {
        conversationId = newConv.id;
        await supabase.from("conversation_participants").insert([
          { conversation_id: conversationId, user_id: body.sender_id, role: "member" },
          { conversation_id: conversationId, user_id: body.recipient_id, role: "member" },
        ]);
      }
    }

    // Fetch senderProfile BEFORE conversation block - used for both message and gift post
    const { data: senderProfile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", body.sender_id)
      .single();

    if (conversationId) {
      const messageContent = `🎁 ${senderProfile?.username || "Người dùng"} đã tặng bạn ${amount.toLocaleString()} ${body.token_symbol}!\n\n${body.message ? `"${body.message}"\n\n` : ""}💰 TX: ${body.tx_hash.slice(0, 18)}...\n\n👉 Nhấn "Xem Card Chúc Mừng" để xem chi tiết!`;

      const { data: message } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversationId,
          sender_id: body.sender_id,
          content: messageContent,
          media_urls: JSON.stringify([{
            type: "donation",
            donation_id: donation.id,
            amount: body.amount,
            token_symbol: body.token_symbol,
            tx_hash: body.tx_hash,
          }]),
        })
        .select("id")
        .single();

      if (message) {
        messageId = message.id;
        await supabase
          .from("donations")
          .update({ conversation_id: conversationId, message_id: messageId })
          .eq("id", donation.id);
      }
    }

    // Create gift celebration post on feed
    const { data: recipientProfileData } = await supabase
      .from("profiles")
      .select("username, display_name")
      .eq("id", body.recipient_id)
      .single();

    const recipientName = recipientProfileData?.display_name || recipientProfileData?.username || "User";
    const senderName = senderProfile?.username || "Người dùng";
    const tokenLabel = giftTokenLabel(body.token_symbol, body.chain_id);

    // Always create gift celebration post (even if recipient name not found)
    const postContent = `🎉 @${senderName} đã trao gửi ${amount.toLocaleString()} ${tokenLabel} cho @${recipientName} ❤️${body.message ? `\n\n"${body.message.slice(0, 120)}"` : ''}`;

    let postCreated = false;
    let giftPostId: string | null = null;
    const postPayload = {
      user_id: body.sender_id,
      content: postContent,
      post_type: "gift_celebration",
      tx_hash: body.tx_hash,
      gift_sender_id: body.sender_id,
      gift_recipient_id: body.recipient_id,
      gift_token: body.token_symbol,
      gift_amount: body.amount,
      gift_message: body.message || null,
      metadata: { chain_id: body.chain_id, chain_family: chainFamily },
      is_highlighted: true,
      highlight_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      visibility: "public",
      moderation_status: "approved",
    };

    // Retry up to 3 times with exponential backoff (200ms, 600ms, 1400ms)
    const maxAttempts = 3;
    let lastError: any = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const { data: postData, error: postError } = await supabase
        .from("posts")
        .insert(postPayload)
        .select("id")
        .single();

      if (!postError && postData?.id) {
        postCreated = true;
        giftPostId = postData.id;
        lastError = null;
        if (attempt > 1) {
          console.log(`[record-donation] Post created on attempt ${attempt} for tx_hash: ${body.tx_hash}`);
        }
        break;
      }

      lastError = postError;
      console.error(`[record-donation] Post insert attempt ${attempt}/${maxAttempts} failed:`, postError?.message, "tx_hash:", body.tx_hash);

      if (attempt < maxAttempts) {
        const delayMs = 200 * Math.pow(3, attempt - 1); // 200, 600, 1800
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }

    if (!postCreated && lastError) {
      console.error(`[record-donation] CRITICAL: All ${maxAttempts} post insert attempts failed for tx_hash ${body.tx_hash}. Error: ${lastError.message}. Donation ID: ${donation.id}`);
    }

    // Link post to donation
    if (giftPostId) {
      await supabase
        .from("donations")
        .update({ post_id: giftPostId })
        .eq("id", donation.id);
    }

    // Notification
    await supabase.from("notifications").insert({
      user_id: body.recipient_id,
      actor_id: body.sender_id,
      post_id: giftPostId || body.post_id || null,
      type: "donation",
    });

    return new Response(
      JSON.stringify({
        success: true,
        donation: { id: donation.id, tx_hash: donation.tx_hash },
        light_score_earned: lightScoreEarned,
        conversation_id: conversationId,
        message_id: messageId,
        post_created: postCreated,
        post_id: giftPostId,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error in record-donation:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
