// @ts-ignore Deno types
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ensureBtcGiftEffects } from "../_shared/btcGiftEffects.ts";
import { isBtcDonationTombstoned } from "../_shared/btcScannerGuard.ts";
import { detectConnectorFailSafe } from "../_shared/connectorDetect.ts";
import {
  CAMLY_ADDRESS, CAMLY_DECIMALS, CLAIMED_TOPIC, USDT_ADDRESS, USDT_DECIMALS,
  confirmationsOf, escrowAddress, escrowEnabled, formatRaw, getReceipt,
  GIFT_REGISTRATION_REQUIRED_MESSAGE, hexToBigInt, isGiftEligibleProfile,
  latestBlock, recordConfirmations, topicAddress, wordAt,
} from "../_shared/luckyEnvelope.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface DonationRequest {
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
  // Claim Bao Lì Xì escrow: người nhận gọi ghi biên nhận sau claimWithVoucher.
  lucky_envelope_claim_id?: string;
}

/** Chính sách xác nhận BTC theo giá trị (vòng #23 lớp 1, thay trần cứng 1 BTC). */
function requiredBtcConfirmations(amountBtc: number): number {
  if (amountBtc < 0.01) return 1;
  if (amountBtc < 0.1) return 2;
  if (amountBtc < 1) return 3;
  return 6;
}

function giftTokenLabel(symbol: string, chainId?: number | null): string {
  const s = (symbol || "UNKNOWN").toUpperCase();
  if (s === "BNB") return chainId === 97 ? "BNB (BSC Testnet)" : "BNB (BSC Chain)";
  return s;
}

// Ghi nhận Connector cho món quà vừa confirmed. Await nhưng fail-safe:
// lỗi ghi nhận không làm hỏng việc ghi donation; idempotent theo
// new_user_id/tx_hash nên ghi trùng/gọi lại không tạo link/điểm thứ hai.
// Địa chỉ ví trống (quà EVM trong app) được helper tự tra từ profiles.
// deno-lint-ignore no-explicit-any
async function runConnectorDetect(supabase: any, body: DonationRequest, status: string, btcVerification: { vinAddresses: string[]; recipientAddress?: string } | null) {
  if (status !== "confirmed") return null;
  // Bao Lì Xì escrow không tính Connector (quy tắc FUN Lucky Envelope).
  if (body.lucky_envelope_claim_id) return null;
  return await detectConnectorFailSafe(supabase, {
    tx_hash: body.tx_hash,
    chain: body.token_symbol === "BTC" ? "BTC" : "BSC",
    token_symbol: body.token_symbol,
    amount: body.amount,
    sender_id: body.sender_id,
    recipient_id: body.recipient_id,
    from_address: btcVerification?.vinAddresses?.[0] ?? null,
    to_address: btcVerification?.recipientAddress ?? null,
    source: "record-donation",
  });
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = (Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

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
    // Chuẩn hóa mã giao dịch BTC về chữ thường để chống trùng không bị
    // vượt qua bằng cách đổi hoa thường.
    if (typeof body.tx_hash === "string" && /^[0-9a-fA-F]{64}$/.test(body.tx_hash.trim())) {
      body.tx_hash = body.tx_hash.trim().toLowerCase();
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
      if (manualEnabled !== true) {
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
          : (regRows && regRows.length > 0)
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


    // ── Bao Lì Xì escrow claim ────────────────────────────────────────
    // Người nhận (auth) ghi biên nhận cho quà người tặng đã escrow trước.
    // Chỉ nhận khi claim đã cấp voucher cho đúng người/ví, số tiền token
    // khớp raw đã cấp và receipt có event Claimed của đúng escrow/đợt/ví
    // với đủ confirmations. Không qua đường này thì sender check cũ giữ nguyên.
    let luckyClaim: { id: string; round_id: string; usdt_raw: string; camly_raw: string } | null = null;
    const linkLuckyDonation = async (donationId: string) => {
      if (!luckyClaim) return;
      const isUsdt = String(body.token_symbol).toUpperCase() === "USDT";
      const { data: claimNow } = await supabase.from("lucky_envelope_claims")
        .select("usdt_raw,camly_raw,usdt_donation_id,camly_donation_id")
        .eq("id", luckyClaim.id).maybeSingle();
      if (!claimNow) return;
      const usdtDonationId = isUsdt ? donationId : claimNow.usdt_donation_id;
      const camlyDonationId = isUsdt ? claimNow.camly_donation_id : donationId;
      const recorded = (BigInt(claimNow.usdt_raw || "0") === 0n || !!usdtDonationId) &&
        (BigInt(claimNow.camly_raw || "0") === 0n || !!camlyDonationId);
      await supabase.from("lucky_envelope_claims").update({
        usdt_donation_id: usdtDonationId, camly_donation_id: camlyDonationId,
        donation_id: donationId,
        status: recorded ? "recorded" : "claimed",
        claim_tx_hash: String(body.tx_hash).toLowerCase(),
        updated_at: new Date().toISOString(),
      }).eq("id", luckyClaim.id);
    };
    if (body.lucky_envelope_claim_id) {
      const escrow = escrowAddress();
      if (!escrowEnabled() || !escrow) {
        return new Response(JSON.stringify({ error: "escrow_not_configured" }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (body.recipient_id !== user.id || body.chain_id !== 56) {
        return new Response(JSON.stringify({ error: "Lucky claim recipient does not match authenticated user" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const { data: claim } = await supabase.from("lucky_envelope_claims")
        .select("id,round_id,recipient_id,recipient_wallet,usdt_raw,camly_raw,status")
        .eq("id", body.lucky_envelope_claim_id).maybeSingle();
      const { data: round } = claim ? await supabase.from("lucky_envelope_rounds")
        .select("id,sender_id,onchain_round_id,escrow_address,chain_id")
        .eq("id", claim.round_id).maybeSingle() : { data: null };
      if (!claim || !round || claim.recipient_id !== user.id || round.sender_id !== body.sender_id ||
          round.chain_id !== 56 || String(round.escrow_address).toLowerCase() !== escrow) {
        return new Response(JSON.stringify({ error: "Lucky claim not found or mismatched" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const symbol = String(body.token_symbol || "").toUpperCase();
      const isUsdt = symbol === "USDT";
      if (!isUsdt && symbol !== "CAMLY") {
        return new Response(JSON.stringify({ error: "Lucky claim token not supported" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const expectedToken = isUsdt ? USDT_ADDRESS : CAMLY_ADDRESS;
      const expectedAmount = formatRaw(isUsdt ? claim.usdt_raw : claim.camly_raw,
        isUsdt ? USDT_DECIMALS : CAMLY_DECIMALS);
      if (String(body.token_address || "").toLowerCase() !== expectedToken.toLowerCase() ||
          String(body.amount) !== expectedAmount || expectedAmount === "0") {
        return new Response(JSON.stringify({ error: "Lucky claim amount/token mismatch" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      let receipt, latest;
      try {
        receipt = await getReceipt(String(body.tx_hash).toLowerCase());
        latest = await latestBlock();
      } catch {
        return new Response(JSON.stringify({ error: "chain_unavailable" }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (!receipt || receipt.status !== "0x1" ||
          (receipt.to || "").toLowerCase() !== escrow ||
          receipt.from.toLowerCase() !== String(claim.recipient_wallet).toLowerCase()) {
        return new Response(JSON.stringify({ error: "Lucky claim tx not verified" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (confirmationsOf(hexToBigInt(receipt.blockNumber), latest) < recordConfirmations()) {
        return new Response(JSON.stringify({ error: "waiting_finality", message: "Giao dịch đang chờ xác nhận thêm trên chain." }),
          { status: 425, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const claimedLog = receipt.logs.find((l: { address: string; topics: string[]; data: string }) =>
        l.address.toLowerCase() === escrow &&
        l.topics[0]?.toLowerCase() === CLAIMED_TOPIC.toLowerCase() &&
        BigInt(l.topics[1]) === BigInt(round.onchain_round_id) &&
        topicAddress(l.topics[2]) === String(claim.recipient_wallet).toLowerCase() &&
        wordAt(l.data, 0) === BigInt(claim.usdt_raw || "0") &&
        wordAt(l.data, 1) === BigInt(claim.camly_raw || "0"));
      if (!claimedLog) {
        return new Response(JSON.stringify({ error: "Lucky Claimed event not found" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      luckyClaim = claim;
      const { error: markError } = await supabase.rpc("lucky_envelope_mark_claimed", {
        p_round_id: round.id, p_recipient_wallet: claim.recipient_wallet,
        p_usdt_raw: claim.usdt_raw, p_camly_raw: claim.camly_raw,
        p_claim_tx_hash: String(body.tx_hash).toLowerCase(),
      });
      if (markError) {
        console.error("[record-donation][LUCKY] mark claimed failed", markError.message);
        return new Response(JSON.stringify({ error: "Lucky claim state update failed" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    if (!luckyClaim && body.sender_id !== user.id) {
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

    // Sanity check: BTC amount cap (chống nhập sai data inflate UI)
    const numericAmount = parseFloat(body.amount);
    if (!isFinite(numericAmount) || numericAmount <= 0) {
      return new Response(
        JSON.stringify({ error: "Invalid amount" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    // Vòng #23 lớp 1: bỏ trần cứng 1 BTC, thay bằng chính sách xác nhận
    // theo giá trị và nhật ký kiểm toán cho quà lớn ở khối dưới.
    if (body.token_symbol === "BTC" && numericAmount > 0.1) {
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

    // Hồ sơ tạm chỉ đăng nhập bằng ví, chưa hoàn tất đăng ký thì không nhận
    // quà qua hồ sơ fun.rich: không ghi biên nhận/Honor/Connector tại đây.
    // Chuyển tiền trực tiếp ngoài giao diện không bị hàm này ngăn tuyệt đối,
    // nhưng fun.rich không công nhận món quà đó cho hồ sơ chưa hoàn tất.
    const { data: recipientEligibilityProfile } = await supabase
      .from("profiles")
      .select("id,username,username_normalized,is_banned,account_status,signup_method,reward_locked")
      .eq("id", body.recipient_id)
      .maybeSingle();
    if (!recipientEligibilityProfile || !isGiftEligibleProfile(recipientEligibilityProfile)) {
      return new Response(
        JSON.stringify({
          error: "registration_incomplete",
          message: GIFT_REGISTRATION_REQUIRED_MESSAGE,
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Note: on_hold/rejected only affects claim-reward, not donations
    // Donations are blockchain transactions that must be recorded for transparency

    // ────────────────────────────────────────────────────────────────
    // Nhận diện người tặng cho quà ví ngoài (vòng #23): bộ quét có thể ghi
    // trước một món quà external với sender_id null; người tặng thật gửi
    // từ ví ngoài (ví sàn như Bitget) sau đó ghi nhận qua đây phải nhận
    // được món quà về mình, thay vì bị chặn 409 vĩnh viễn. Chỉ nhận diện
    // sau khi qua xác minh BTC on-chain + quy tắc trung gian người tặng ở
    // khối BTC_VERIFY dưới đây, và cập nhật có điều kiện sender_id IS NULL
    // để hai người cùng nhận diện thì chỉ một người thắng.
    // ────────────────────────────────────────────────────────────────
    const isClaimableExternal = (
      row: { sender_id: string | null; status: string; leaderboard_eligibility?: string | null } | null | undefined,
    ): boolean =>
      !!row
      // Round #29: a tombstoned self-transfer misrecord is never claimable.
      && row.leaderboard_eligibility !== "self_transfer"
      && row.sender_id === null
      && (row.status === "pending" || row.status === "confirmed")
      && isBtcRequest
      && !(typeof body.tx_hash === "string" && body.tx_hash.startsWith("btc-manual-"));

    const claimExternalDonation = async (
      existing: { id: string; status: string; metadata: unknown },
      senderVerified: boolean,
    ): Promise<{ outcome: "claimed" | "already_mine" | "conflict" | "error"; status?: string }> => {
      const existingMeta = existing.metadata && typeof existing.metadata === "object"
        ? existing.metadata as Record<string, unknown>
        : {};
      const claimUpdate: Record<string, unknown> = {
        sender_id: body.sender_id,
        is_external: false,
        metadata: {
          ...existingMeta,
          is_external: false,
          sender_verified: senderVerified,
          claimed_at: new Date().toISOString(),
        },
      };
      if (body.message) claimUpdate.message = body.message;
      if (body.message_template) claimUpdate.message_template = body.message_template;
      const { data: claimed, error: claimErr } = await supabase
        .from("donations")
        .update(claimUpdate)
        .eq("id", existing.id)
        .is("sender_id", null)
        .in("status", ["pending", "confirmed"])
        .select("id, status");
      if (claimErr) {
        console.error(`[record-donation][BTC_CLAIM] update error tx=${body.tx_hash}:`, claimErr);
        return { outcome: "error" };
      }
      if (claimed && claimed.length > 0) {
        console.log(`[record-donation][BTC_CLAIM] claimed tx=${body.tx_hash} donation=${existing.id} sender=${body.sender_id} sender_verified=${senderVerified}`);
        return { outcome: "claimed", status: claimed[0].status as string };
      }
      // Thua đua nhận diện: đọc lại để phân biệt chính mình đã thắng ở
      // một yêu cầu song song (thành công idempotent) với người khác thắng.
      const { data: current } = await supabase
        .from("donations")
        .select("id, sender_id, status")
        .eq("id", existing.id)
        .maybeSingle();
      if (current && current.sender_id === body.sender_id) {
        return { outcome: "already_mine", status: current.status as string };
      }
      return { outcome: "conflict" };
    };

    const claimedResponse = async (donationId: string, status: string, senderVerified: boolean) => {
      // Vòng #28: quà đã có bài đăng/thông báo từ lúc phát hiện; nhận diện
      // người tặng xong thì bổ sung tin nhắn và sửa tên người tặng trên bài
      // đăng, vẫn idempotent theo khóa hiệu ứng.
      const effects = await ensureBtcGiftEffects(supabase, donationId);
      const connector = await runConnectorDetect(supabase, body, status, null);
      return new Response(
        JSON.stringify({
          success: true,
          duplicate: true,
          claimed: true,
          donation: { id: donationId, tx_hash: body.tx_hash },
          status,
          connector,
          sender_verified: senderVerified,
          conversation_id: effects.conversationId,
          message_id: effects.messageId,
          post_created: !!effects.postId,
          post_id: effects.postId,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    };

    // Check duplicate — dedup theo (tx_hash, recipient_id, token_symbol):
    // FunDisperse 1 tx nhiều người nhận; claim escrow 1 tx cả USDT + CAMLY.
    const { data: existingDonation } = await supabase
      .from("donations")
      .select("id, sender_id, status, metadata, leaderboard_eligibility")
      .eq("tx_hash", body.tx_hash)
      .eq("recipient_id", body.recipient_id)
      .eq("token_symbol", body.token_symbol)
      .maybeSingle();

    // Quà external sender_id null có thể nhận diện: không trả về sớm,
    // đi tiếp qua xác minh BTC rồi mới nhận diện ở dưới.
    let claimTarget: { id: string; status: string; metadata: unknown } | null = null;
    if (existingDonation && isBtcRequest
      && await isBtcDonationTombstoned(supabase, existingDonation.id, existingDonation.leaderboard_eligibility)) {
      // Round #29 tombstone: never claim or re-celebrate a cleaned-up
      // self-transfer / hidden misrecord.
      return new Response(
        JSON.stringify({ error: "Transaction already recorded", donation: { id: existingDonation.id } }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (existingDonation) {
      // Ghi trùng idempotent: cùng người tặng thì coi là thành công,
      // khác người tặng là xung đột ghi nhận cần chặn.
      if (existingDonation.sender_id === body.sender_id) {
        // Ghi lại idempotent: đồng thời sửa/bổ sung hiệu ứng quà BTC nếu
        // lần ghi đầu còn thiếu bài đăng, tin nhắn hoặc thông báo.
        const effects = isBtcRequest
          ? await ensureBtcGiftEffects(supabase, existingDonation.id)
          : null;
        const connector = await runConnectorDetect(supabase, body, existingDonation.status, null);
        await linkLuckyDonation(existingDonation.id);
        return new Response(
          JSON.stringify({
            success: true,
            duplicate: true,
            connector,
            donation: { id: existingDonation.id, tx_hash: body.tx_hash },
            status: existingDonation.status,
            conversation_id: effects?.conversationId ?? null,
            message_id: effects?.messageId ?? null,
            post_created: !!effects?.postId,
            post_id: effects?.postId ?? null,
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (isClaimableExternal(existingDonation)) {
        claimTarget = existingDonation;
      } else {
        return new Response(
          JSON.stringify({ error: "Transaction already recorded", donation: { id: existingDonation.id } }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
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
    // Kết quả xác minh BTC dùng cho trạng thái pending/confirmed ở dưới.
    let btcVerification: {
      confirmed: boolean;
      vinAddresses: string[];
      recipientAddress?: string;
      blockHeight?: number;
      senderVerified: boolean;
    } | null = null;
    if (isBtcRequest && !(typeof body.tx_hash === "string" && body.tx_hash.startsWith("btc-manual-"))) {
      const { verifyBtcDonationTx } = await import("../_shared/btcVerifyTx.ts");
      // Địa chỉ BTC của người nhận: địa chỉ chính + địa chỉ phụ đã biết.
      const { data: recipientBtc } = await supabase
        .from("profiles")
        .select("btc_address")
        .eq("id", body.recipient_id)
        .maybeSingle();
      const { data: recipientAux } = await supabase
        .from("profile_btc_aux_addresses")
        .select("address")
        .eq("user_id", body.recipient_id)
        .eq("verified", true);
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
        txid: body.tx_hash,
        expectedAmountBtc: body.amount,
        expectedAddresses,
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
      console.log(`[record-donation][BTC_VERIFY] ok tx=${body.tx_hash} matched=${verification.matchedSats} sats confirmed=${verification.confirmed}`);

      // ── Xác minh người tặng (vòng #23 lớp 1, quy tắc trung gian) ──
      // Input thuộc hồ sơ FUN khác người khai tặng: chặn chiếm ghi nhận.
      // Input thuộc chính người tặng: sender_verified = true.
      // Input không thuộc hồ sơ nào (ví sàn, ví ngoài như Bitget): ghi nhận
      // trung thực sender_verified = false, không suy đoán danh tính.
      const vinAddresses = verification.vinAddresses ?? [];
      let senderVerified = false;
      if (vinAddresses.length > 0) {
        const { data: ownerProfiles } = await supabase
          .from("profiles")
          .select("id")
          .in("btc_address", vinAddresses);
        const { data: ownerAux } = await supabase
          .from("profile_btc_aux_addresses")
          .select("user_id")
          .in("address", vinAddresses)
          .eq("verified", true);
        const ownerIds = new Set<string>([
          ...((ownerProfiles ?? []).map((r: { id: string }) => r.id)),
          ...((ownerAux ?? []).map((r: { user_id: string }) => r.user_id)),
        ]);
        if (ownerIds.size > 0 && !ownerIds.has(body.sender_id)) {
          console.warn(`[record-donation][BTC_SENDER] mismatch tx=${body.tx_hash} claimant=${body.sender_id} owners=${[...ownerIds].join(",")}`);
          return new Response(
            JSON.stringify({
              error: "BTC_SENDER_MISMATCH",
              message: "Địa chỉ gửi Bitcoin thuộc hồ sơ FUN khác, không ghi nhận món quà này cho tài khoản của bạn.",
            }),
            { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        senderVerified = ownerIds.has(body.sender_id);
      }
      btcVerification = {
        confirmed: verification.confirmed ?? false,
        vinAddresses,
        recipientAddress: verification.recipientAddress,
        blockHeight: verification.blockHeight,
        senderVerified,
      };
    }

    // Nhận diện quà external: tới đây xác minh BTC on-chain và quy tắc
    // trung gian người tặng đã qua (mọi nhánh lỗi đã trả về ở trên).
    if (claimTarget) {
      if (!btcVerification) {
        // Phòng thủ: claimTarget chỉ đặt cho yêu cầu BTC không phải
        // btc-manual-, nên xác minh luôn đã chạy; thiếu kết quả thì chặn.
        return new Response(
          JSON.stringify({ error: "Transaction already recorded", donation: { id: claimTarget.id } }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const claimResult = await claimExternalDonation(claimTarget, btcVerification.senderVerified);
      if (claimResult.outcome === "claimed" || claimResult.outcome === "already_mine") {
        return await claimedResponse(claimTarget.id, claimResult.status ?? claimTarget.status, btcVerification.senderVerified);
      }
      if (claimResult.outcome === "error") {
        return new Response(
          JSON.stringify({ error: "Failed to claim donation" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ error: "Transaction already recorded", donation: { id: claimTarget.id } }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Calculate Light Score
    const amount = parseFloat(body.amount);
    // Vòng #23 lớp 1: quà BTC chỉ ở mempool hoặc chưa đủ xác nhận theo
    // chính sách giá trị thì ghi pending, chưa tính bảng vinh danh/điểm sáng.
    // Bộ quét máy chủ chuyển confirmed khi đủ xác nhận.
    const requiredConfirmations = btcVerification ? requiredBtcConfirmations(amount) : 0;
    const isPendingBtc = !!btcVerification
      && (!btcVerification.confirmed || requiredConfirmations > 1);
    const lightScoreEarned = isPendingBtc ? 0 : Math.floor(amount / 100);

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
        status: isPendingBtc ? "pending" : "confirmed",
        light_score_earned: lightScoreEarned,
        light_action_id: lightActionId,
        confirmed_at: isPendingBtc ? null : new Date().toISOString(),
        sender_address: btcVerification?.vinAddresses?.[0] ?? null,
        recipient_address: btcVerification?.recipientAddress ?? null,
        confirmations: btcVerification?.confirmed ? 1 : 0,
        block_height: btcVerification?.blockHeight ?? null,
        metadata: btcVerification ? {
          sender_verified: btcVerification.senderVerified,
          required_confirmations: requiredConfirmations,
          detected_at: new Date().toISOString(),
          source: "record-donation",
        } : null,
        card_theme: body.card_theme || "celebration",
        card_sound: body.card_sound || "rich-1",
      })
      .select()
      .single();

    if (insertError) {
      // Đua ghi đồng thời: ràng buộc duy nhất thắng, đọc lại bản ghi có sẵn.
      if ((insertError as { code?: string }).code === "23505") {
        const { data: raced } = await supabase
          .from("donations")
          .select("id, sender_id, status, metadata, leaderboard_eligibility")
          .eq("tx_hash", body.tx_hash)
          .eq("recipient_id", body.recipient_id)
          .eq("token_symbol", body.token_symbol)
          .maybeSingle();
        // Bộ quét vừa ghi quà external sender_id null trong lúc yêu cầu
        // này đang xác minh: xác minh đã qua nên nhận diện luôn tại đây.
        if (raced && btcVerification && isClaimableExternal(raced)
          && !await isBtcDonationTombstoned(supabase, raced.id, raced.leaderboard_eligibility)) {
          const claimResult = await claimExternalDonation(raced, btcVerification.senderVerified);
          if (claimResult.outcome === "claimed" || claimResult.outcome === "already_mine") {
            return await claimedResponse(raced.id, claimResult.status ?? raced.status, btcVerification.senderVerified);
          }
          if (claimResult.outcome === "error") {
            return new Response(
              JSON.stringify({ error: "Failed to claim donation" }),
              { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          return new Response(
            JSON.stringify({ error: "Transaction already recorded" }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        if (raced && raced.sender_id === body.sender_id) {
          const effects = btcVerification
            ? await ensureBtcGiftEffects(supabase, raced.id)
            : null;
          const connector = await runConnectorDetect(supabase, body, raced.status, btcVerification);
          await linkLuckyDonation(raced.id);
          return new Response(
            JSON.stringify({
              success: true,
              duplicate: true,
              connector,
              donation: { id: raced.id, tx_hash: body.tx_hash },
              status: raced.status,
              conversation_id: effects?.conversationId ?? null,
              message_id: effects?.messageId ?? null,
              post_created: !!effects?.postId,
              post_id: effects?.postId ?? null,
            }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        return new Response(
          JSON.stringify({ error: "Transaction already recorded" }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      console.error("Error inserting donation:", insertError);
      return new Response(
        JSON.stringify({ error: "Failed to record donation", details: insertError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Connector: quà confirmed đầu tiên trong 48 giờ ghi nhận người tặng
    // là Connector chính thức (fail-safe, xem runConnectorDetect). Quà BTC
    // pending chưa ghi nhận; bộ quét/backfill sẽ ghi khi confirmed.
    const connector = await runConnectorDetect(
      supabase,
      body,
      isPendingBtc ? "pending" : "confirmed",
      btcVerification,
    );
    await linkLuckyDonation(donation.id);

    // Vòng #28 (Trí quyết 23/12/2026): quà BTC vừa phát hiện là có ngay
    // lịch sử, bài đăng chúc mừng công khai, tin nhắn và thông báo cùng
    // một lúc, lời chúc bình thường như mọi món quà. Trạng thái xác nhận
    // blockchain chỉ là nội bộ: pending vẫn ghi pending thật, điểm sáng
    // và bảng vinh danh chỉ tính khi confirmed. Hộp bí ẩn và sự kiện thú
    // cưng là phần thưởng nội bộ nên vẫn chờ confirmed như trước.
    const fireConfirmedRewards = () => {
      try {
        fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/pet-event-hook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${(Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))}`,
          },
          body: JSON.stringify({ user_id: body.sender_id, event: 'donation_sent' }),
        }).catch(() => null);
      } catch { /* ignore */ }
      try {
        import('../_shared/grantMysteryBox.ts').then(({ grantMysteryBox }) =>
          grantMysteryBox({
            user_id: body.sender_id,
            source: 'gift_sent',
            source_ref_id: body.tx_hash ?? null,
          }).catch(() => null)
        ).catch(() => null);
      } catch { /* ignore */ }
    };

    if (btcVerification) {
      if (!isPendingBtc) fireConfirmedRewards();
      const effects = await ensureBtcGiftEffects(supabase, donation.id);
      return new Response(
        JSON.stringify({
          success: true,
          donation: { id: donation.id, tx_hash: donation.tx_hash },
          status: isPendingBtc ? "pending" : "confirmed",
          connector,
          sender_verified: btcVerification.senderVerified,
          required_confirmations: requiredConfirmations,
          light_score_earned: lightScoreEarned,
          conversation_id: effects.conversationId,
          message_id: effects.messageId,
          post_created: !!effects.postId,
          post_id: effects.postId,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    fireConfirmedRewards();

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
        status: "confirmed",
        connector,
        sender_verified: btcVerification?.senderVerified ?? null,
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
