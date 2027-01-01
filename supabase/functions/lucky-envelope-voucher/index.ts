// @ts-ignore Deno types
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
// @ts-ignore Deno types
import { privateKeyToAccount } from "https://esm.sh/viem@2.38.6/accounts";
import {
  BSC_CHAIN_ID, corsHeaders, escrowAddress, escrowEnabled, getProfile,
  GIFT_REGISTRATION_REQUIRED_MESSAGE, isGiftEligibleProfile, isLoveHubMemberIdentity,
  json, linkedWallet, minAccountAgeHours, profileIdHash, readVoucherSigner, requireUser,
  serviceClient, voucherInnerHash,
} from "../_shared/luckyEnvelope.ts";

/**
 * Cấp voucher mở bao Trang chủ/LoveHUB (allocate-on-demand):
 * auth -> profile không bị cấm, tuổi tài khoản, LoveHUB 37 nếu scope lovehub,
 * loại người tặng, ví liên kết -> RPC cấp bao nguyên tử -> ký raw hash.
 * Signer key chỉ nằm trong secret dashboard; thiếu cấu hình là khóa (503),
 * không cấp voucher, không trừ tiền.
 */
serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const escrow = escrowAddress();
  const signerKey = Deno.env.get("LUCKY_ENVELOPE_VOUCHER_SIGNER_PRIVATE_KEY") || "";
  if (!escrowEnabled() || !escrow || !/^0x[0-9a-fA-F]{64}$/.test(signerKey)) {
    return json({ error: "escrow_not_configured", message: "Hộp giữ tiền chưa sẵn sàng, chưa mở được bao thật." }, 503);
  }
  const supabase = serviceClient();
  const user = await requireUser(req, supabase);
  if (!user) return json({ error: "unauthorized", message: "Bé đăng nhập FUN Profile trước giúp Muse nhé." }, 401);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const roundId = String(body.round_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(roundId)) return json({ error: "invalid_round" }, 400);

  const { data: round } = await supabase.from("lucky_envelope_rounds")
    .select("id,sender_id,sender_wallet,scope,status,expires_at,onchain_round_id,escrow_address,chain_id,wish,allocated_count")
    .eq("id", roundId).maybeSingle();
  if (!round) return json({ error: "round_not_found" }, 404);
  if (round.chain_id !== BSC_CHAIN_ID || String(round.escrow_address).toLowerCase() !== escrow) {
    return json({ error: "round_escrow_mismatch" }, 400);
  }
  if (round.status !== "open") return json({ error: "round_not_open", message: "Đợt này chưa mở hoặc đã kết thúc ạ." }, 409);
  if (new Date(round.expires_at).getTime() <= Date.now()) {
    return json({ error: "round_expired", message: "Đợt này đã hết hạn ạ." }, 409);
  }
  if (round.sender_id === user.id) {
    return json({ error: "sender_cannot_claim", message: "Bao của chính bé tặng thì bé không tự mở nhận được ạ." }, 403);
  }

  const profile = await getProfile(supabase, user.id);
  if (!profile) return json({ error: "profile_not_found" }, 404);
  if (profile.is_banned) return json({ error: "account_banned" }, 403);
  if (!isGiftEligibleProfile(profile)) {
    return json({
      error: "registration_incomplete",
      message: GIFT_REGISTRATION_REQUIRED_MESSAGE,
    }, 403);
  }
  const ageHours = (Date.now() - new Date(profile.created_at).getTime()) / 3600000;
  if (ageHours < minAccountAgeHours()) {
    return json({ error: "account_too_new", message: "Tài khoản còn mới, bé chờ thêm một chút rồi mở bao giúp Muse nhé." }, 403);
  }
  if (round.scope === "lovehub" &&
      !isLoveHubMemberIdentity(profile.username, profile.id) && !isLoveHubMemberIdentity(profile.username_normalized, profile.id)) {
    return json({ error: "lovehub_only", message: "Bao này chỉ dành cho 37 thành viên LoveHUB ạ." }, 403);
  }
  const wallet = linkedWallet(profile);
  if (!wallet) {
    return json({ error: "no_linked_wallet", message: "Bé liên kết ví BSC vào hồ sơ trước giúp Muse nhé." }, 400);
  }
  if (wallet === String(round.sender_wallet).toLowerCase()) {
    return json({ error: "sender_cannot_claim" }, 403);
  }

  // Chọn người nhận tự động: contract tự kiểm tra ví trong danh sách đã
  // escrow, không cần voucher ký. Hàm này chỉ cấp/ghi claim để frontend
  // gọi claimPreselected rồi ghi biên nhận; mỗi profile/ví chỉ một claim.
  if (round.scope === "preselected") {
    const { data: recipient } = await supabase.from("lucky_envelope_recipients")
      .select("recipient_id,recipient_wallet,usdt_amount,camly_amount,usdt_raw,camly_raw")
      .eq("round_id", roundId).eq("recipient_id", user.id).maybeSingle();
    if (!recipient || String(recipient.recipient_wallet).toLowerCase() !== wallet) {
      return json({ error: "not_preselected", message: "Bao tự động này chỉ dành cho người đã được chọn ạ." }, 403);
    }
    const { data: envelopes } = await supabase.from("lucky_envelope_envelopes")
      .select("envelope_index,usdt_raw,camly_raw,status,claim_id")
      .eq("round_id", roundId).order("envelope_index");
    const { data: existingClaim } = await supabase.from("lucky_envelope_claims")
      .select("id,envelope_index,usdt_raw,camly_raw,status,claim_tx_hash")
      .eq("round_id", roundId).eq("recipient_id", user.id).maybeSingle();
    if (existingClaim && ["claimed", "recorded"].includes(existingClaim.status)) {
      return json({ ok: true, already_claimed: true, claim_id: existingClaim.id,
        claim_tx_hash: existingClaim.claim_tx_hash, usdt_raw: existingClaim.usdt_raw,
        camly_raw: existingClaim.camly_raw, message: "Bé đã mở bao đợt này rồi ạ." });
    }
    // Bao của người được chọn là bao có đúng số tiền đã đăng ký và chưa
    // cấp cho claim khác; claim cũ của chính bé giữ nguyên bao đó.
    const envelope = existingClaim
      ? (envelopes ?? []).find((e: any) => e.envelope_index === existingClaim.envelope_index)
      : (envelopes ?? []).find((e: any) => e.status === "available" &&
          e.usdt_raw === recipient.usdt_raw && e.camly_raw === recipient.camly_raw);
    if (!envelope) return json({ error: "envelope_not_found" }, 409);
    let claim = existingClaim;
    if (!claim) {
      const { data: inserted, error: claimError } = await supabase.from("lucky_envelope_claims")
        .insert({
          round_id: roundId, recipient_id: user.id, recipient_wallet: wallet,
          envelope_index: envelope.envelope_index,
          usdt_raw: envelope.usdt_raw, camly_raw: envelope.camly_raw,
          usdt_amount: recipient.usdt_amount, camly_amount: recipient.camly_amount,
          profile_id_hash: profileIdHash(user.id), allocated_at: new Date().toISOString(),
          status: "allocated",
        }).select("id,envelope_index,usdt_raw,camly_raw,status,claim_tx_hash").single();
      if (claimError || !inserted) return json({ error: "allocate_failed" }, 500);
      claim = inserted;
      await supabase.from("lucky_envelope_envelopes")
        .update({ status: "allocated", claim_id: claim.id, updated_at: new Date().toISOString() })
        .eq("round_id", roundId).eq("envelope_index", envelope.envelope_index)
        .eq("status", "available");
      await supabase.from("lucky_envelope_rounds")
        .update({ allocated_count: (round.allocated_count ?? 0) + 1, updated_at: new Date().toISOString() })
        .eq("id", roundId);
    }
    return json({
      ok: true, mode: "preselected", claim_id: claim.id, round_id: round.id,
      onchain_round_id: String(round.onchain_round_id), escrow_address: escrow,
      chain_id: BSC_CHAIN_ID, recipient_wallet: wallet, sender_id: round.sender_id,
      usdt_raw: claim.usdt_raw, camly_raw: claim.camly_raw, wish: round.wish,
    });
  }

  // Signer trong secret phải khớp voucherSigner immutable trên contract.
  const account = privateKeyToAccount(signerKey as `0x${string}`);
  try {
    const onchainSigner = await readVoucherSigner(escrow);
    if (onchainSigner !== account.address.toLowerCase()) {
      console.error("[lucky-voucher] signer mismatch");
      return json({ error: "signer_mismatch" }, 503);
    }
  } catch { return json({ error: "chain_unavailable", message: "Chưa kiểm tra được hộp giữ tiền, bé thử lại sau nhé." }, 503); }

  const nonceBytes = new Uint8Array(16);
  crypto.getRandomValues(nonceBytes);
  const nonce = BigInt(`0x${[...nonceBytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`) + 1n;
  const deadlineSec = Math.floor(Date.now() / 1000) + 600;
  const hash = profileIdHash(user.id);
  const { data: allocated, error: allocError } = await supabase.rpc("lucky_envelope_allocate", {
    p_round_id: roundId, p_recipient_id: user.id, p_recipient_wallet: wallet,
    p_profile_id_hash: hash, p_voucher_nonce: nonce.toString(),
    p_voucher_deadline: new Date(deadlineSec * 1000).toISOString(),
  });
  if (allocError) {
    const msg = String(allocError.message || "");
    if (msg.includes("sold_out")) return json({ error: "sold_out", message: "Bao đợt này đã hết rồi ạ." }, 409);
    if (msg.includes("sender_cannot_claim")) return json({ error: "sender_cannot_claim" }, 403);
    if (msg.includes("round_expired")) return json({ error: "round_expired" }, 409);
    if (msg.includes("round_not_open")) return json({ error: "round_not_open" }, 409);
    if (msg.includes("wallet_profile_mismatch")) {
      return json({ error: "wallet_profile_mismatch", message: "Ví liên kết đã đổi so với lần mở trước, bé kiểm tra lại giúp Muse nhé." }, 409);
    }
    console.error("[lucky-voucher] allocate failed", msg);
    return json({ error: "allocate_failed" }, 500);
  }
  const claim = Array.isArray(allocated) ? allocated[0] : allocated;
  if (!claim) return json({ error: "allocate_failed" }, 500);
  if (["claimed", "recorded"].includes(claim.o_claim_status)) {
    return json({
      ok: true, already_claimed: true, claim_id: claim.o_claim_id,
      claim_tx_hash: claim.o_claim_tx_hash, usdt_raw: claim.o_usdt_raw, camly_raw: claim.o_camly_raw,
      message: "Bé đã mở bao đợt này rồi ạ.",
    });
  }
  const finalNonce = BigInt(claim.o_voucher_nonce);
  const finalDeadline = BigInt(Math.floor(new Date(claim.o_voucher_deadline).getTime() / 1000));
  const inner = voucherInnerHash({
    escrow, roundId: BigInt(round.onchain_round_id), recipient: wallet, profileHash: hash,
    usdtRaw: BigInt(claim.o_usdt_raw), camlyRaw: BigInt(claim.o_camly_raw),
    nonce: finalNonce, deadline: finalDeadline,
  });
  const signature = await account.signMessage({ message: { raw: inner } });
  return json({
    ok: true, claim_id: claim.o_claim_id, round_id: round.id,
    onchain_round_id: String(round.onchain_round_id), escrow_address: escrow,
    chain_id: BSC_CHAIN_ID, recipient_wallet: wallet, sender_id: round.sender_id,
    profile_id_hash: hash, usdt_raw: claim.o_usdt_raw, camly_raw: claim.o_camly_raw,
    nonce: finalNonce.toString(), deadline: Number(finalDeadline), signature,
    wish: round.wish,
  });
});
