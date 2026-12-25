/**
 * btc-ownership-verify — Phase 1 BTC Attribution Resolver
 *
 * Xác thực sở hữu địa chỉ BTC bằng chữ ký BIP-322 (thay cho "sở hữu = tự gõ chuỗi vào ô
 * input", RC1). Dùng BIP-322 (không dùng bitcoinjs-message kiểu cũ, chỉ hỗ trợ P2PKH) vì hệ
 * thống có cả địa chỉ SegWit (bc1q...) và Taproot (bc1p...).
 *
 * Bộ xác thực chữ ký là bản tự viết trong _shared/bip322Verify.ts (vòng #23): bản cũ dùng
 * npm:bip322-js@4.0.0 ném lỗi trên mọi chữ ký nên chưa từng xác thực thành công.
 *
 * Verify tầng 2 ghi lịch sử sở hữu qua claim_btc_ownership() và gắn
 * profiles.btc_address + mức 2. EvM bind tầng 1 gắn địa chỉ + mức 1.
 *
 * actions:
 *   { action: 'challenge', address }              → { nonce, message, expires_at }
 *   { action: 'verify', address, nonce, signature } → { success, ownership, level: 2 }
 *   { action: 'evm_bind', address, nonce, evmSignature, evmAddress }
 *       → { success, level: 1 }
 *
 * Xác thực hai tầng (Trí duyệt 21/12/2026, vòng #23): MetaMask tiện ích
 * ký Bitcoin lỗi "Keyring not found" phía MetaMask, nên:
 *   - Tầng 1 (evm_bind): địa chỉ lấy từ phiên kết nối ví Bitcoin, user ký
 *     tuyên bố bằng ví EVM trên profile (personal_sign). Máy chủ khôi phục
 *     người ký, đối chiếu ví EVM công khai của profile, một địa chỉ Bitcoin
 *     chỉ thuộc một profile (khai trước giữ quyền).
 *   - Tầng 2 (verify): ký bằng chính ví Bitcoin, bằng chứng tuyệt đối.
 *     Ghi đè khai nhận tầng 1 của profile khác (chuyển địa chỉ, ghi nhật
 *     ký); profile khác đã ở tầng 2 thì từ chối.
 * profiles.btc_verification_level: 0 chưa gắn, 1 tầng 1, 2 tầng 2.
 * Ghi profiles qua service_role nên qua được trigger khóa địa chỉ BTC.
 *
 * Auth: bắt buộc đăng nhập (requireUser) — khác wallet_challenges (EVM login, ẩn danh),
 * đây là luồng "chứng minh sở hữu địa chỉ cho tài khoản đang có".
 */
import { corsHeaders, json, createAdminClient, requireUser, normalizeError } from "../_shared/httpAuth.ts";
import { verifyBip322Signature } from "../_shared/bip322Verify.ts";
import { secp256k1 } from "npm:@noble/curves@1.9.1/secp256k1";
import { keccak_256 } from "npm:@noble/hashes@1.8.0/sha3";

const CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 phút, cùng TTL với wagmi challenge (EVM) đã có.
const RATE_WINDOW_MS = 60 * 1000;
// challenge: không tự phát tác dụng gì (chỉ sinh nonce), 10/phút đủ rộng cho retry tay
// (copy/paste sai, đổi ví, gõ lại địa chỉ) mà vẫn chặn được spam ghi bảng challenges.
const CHALLENGE_RATE_LIMIT = 10;
// verify: đây là điểm GHI ownership thật (tương đương claim-reward/admin-merge-mint-requests
// về mức độ hệ trọng — cả 2 đều rate-limit 1/phút cho hành động ghi tài chính). Vẫn nới hơn
// 1/phút vì verify có thể fail vì lý do vô hại (dán nhầm chữ ký, ví ngoài trả sai định dạng)
// và cần cho phép thử lại trong cùng phiên mà không phải đợi hết cửa sổ.
const VERIFY_RATE_LIMIT = 5;

/**
 * Rate limit BỀN (không dùng Map trong bộ nhớ — mất hết state mỗi khi edge function cold
 * start, cho phép reset giới hạn chỉ bằng cách chờ instance mới). Dùng lại
 * public.check_rate_limit(p_key, p_limit, p_window_ms) — RPC atomic (INSERT ... ON CONFLICT)
 * đã có sẵn và đang dùng ở claim-reward, sso-otp-request, angel-chat... KHÔNG tự chế mới.
 */
async function checkRateLimit(
  admin: ReturnType<typeof createAdminClient>,
  key: string,
  limit: number,
): Promise<boolean> {
  const { data, error } = await admin.rpc("check_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_ms: RATE_WINDOW_MS,
  });
  if (error) {
    console.error("[btc-ownership-verify] check_rate_limit error:", error);
    return true; // fail-open trên lỗi hạ tầng rate-limit, không chặn luồng chính vì lỗi phụ
  }
  return data?.allowed !== false;
}

/**
 * Bech32 (bc1q.../bc1p...) case-insensitive theo BIP-173 → lowercase an toàn.
 * Legacy base58 (1.../3...) case-SENSITIVE — lowercase vô điều kiện sẽ tạo địa chỉ khác/
 * không hợp lệ VÀ làm verify chữ ký BIP-322 luôn fail (verify theo đúng chuỗi gốc).
 * Phải khớp public.btc_normalize_address() trong migration.
 */
function btcNormalizeAddress(address: string): string {
  const trimmed = (address ?? "").trim();
  return /^bc1[a-z0-9]+$/i.test(trimmed) ? trimmed.toLowerCase() : trimmed;
}

const SUPPORTED_ADDRESS_RE = /^(bc1[a-z0-9]{25,90}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/i;

function randomNonce(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * Nhận challenge nguyên tử (UPDATE ... WHERE used_at IS NULL RETURNING),
 * kiểm tra đúng user và đúng địa chỉ. Trả { challenge } hoặc { error, status }.
 */
async function claimChallenge(
  admin: AdminClient,
  userId: string,
  nonce: string,
  address: string,
): Promise<{ challenge?: Record<string, unknown>; error?: string; status?: number }> {
  const { data: claimedRows, error: challengeError } = await admin
    .from("btc_ownership_challenges")
    .update({ used_at: new Date().toISOString() })
    .eq("nonce", nonce)
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("*");

  const challenge = claimedRows?.[0];
  if (challengeError || !challenge) {
    return { error: "Invalid or expired nonce. Please request a new challenge.", status: 401 };
  }
  if (challenge.user_id !== userId) {
    console.warn(`[btc-ownership-verify] nonce/user mismatch: challenge.user=${challenge.user_id} caller=${userId}`);
    return { error: "Nonce không thuộc phiên đăng nhập này", status: 401 };
  }
  if (challenge.address !== address) {
    console.warn(`[btc-ownership-verify] nonce/address mismatch: challenge.address=${challenge.address} body.address=${address}`);
    return { error: "Địa chỉ không khớp challenge đã cấp", status: 401 };
  }
  return { challenge };
}

/**
 * Khôi phục địa chỉ EVM người ký personal_sign (EIP-191).
 * Trả địa chỉ lowercase hoặc null nếu chữ ký không hợp lệ. Không ném lỗi.
 */
function recoverEvmSigner(message: string, signatureHex: string): string | null {
  try {
    const clean = signatureHex.trim().replace(/^0x/i, "");
    if (!/^[0-9a-fA-F]{130}$/.test(clean)) return null;
    const raw = new Uint8Array(65);
    for (let i = 0; i < 65; i++) raw[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    let v = raw[64];
    if (v >= 27) v -= 27;
    if (v !== 0 && v !== 1) return null;
    const messageBytes = new TextEncoder().encode(message);
    const prefix = new TextEncoder().encode(
      `\x19Ethereum Signed Message:\n${messageBytes.length}`,
    );
    const prefixed = new Uint8Array(prefix.length + messageBytes.length);
    prefixed.set(prefix);
    prefixed.set(messageBytes, prefix.length);
    const hash = keccak_256(prefixed);
    const point = secp256k1.Signature.fromCompact(raw.slice(0, 64))
      .addRecoveryBit(v)
      .recoverPublicKey(hash);
    const pub = point.toRawBytes(false);
    const digest = keccak_256(pub.slice(1));
    return "0x" + Array.from(digest.slice(12))
      .map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

interface AddressHolder {
  id: string;
  btc_address: string | null;
  btc_verification_level: number | null;
}

/** Các profile khác đang giữ địa chỉ này (so khớp không phân biệt hoa thường). */
async function findOtherHolders(
  admin: AdminClient,
  address: string,
  userId: string,
): Promise<AddressHolder[]> {
  const { data, error } = await admin
    .from("profiles")
    .select("id, btc_address, btc_verification_level")
    .ilike("btc_address", address)
    .neq("id", userId);
  if (error) {
    console.error("[btc-ownership-verify] holder lookup error:", error);
    throw new Error("Failed to check address ownership");
  }
  return (data ?? []) as AddressHolder[];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const user = await requireUser(req);
    const admin = createAdminClient();
    const body = await req.json().catch(() => ({}));
    const action = body.action;
    const ipAddress = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || req.headers.get("cf-connecting-ip") || null;

    if (action === "challenge") {
      const rawAddress: string | undefined = body.address;
      if (!rawAddress || typeof rawAddress !== "string") {
        return json({ error: "address required" }, 400);
      }
      const address = btcNormalizeAddress(rawAddress);
      if (!SUPPORTED_ADDRESS_RE.test(address)) {
        return json({ error: "Định dạng địa chỉ BTC không hợp lệ" }, 400);
      }
      if (!(await checkRateLimit(admin, `btc_ownership_challenge:${user.id}`, CHALLENGE_RATE_LIMIT))) {
        return json({ error: "Too many requests" }, 429);
      }

      // Dọn challenge hết hạn của chính user này (best-effort, không chặn luồng chính).
      await admin.from("btc_ownership_challenges")
        .delete().eq("user_id", user.id).lt("expires_at", new Date().toISOString());

      const nonce = randomNonce();
      const issuedAt = new Date();
      const expiresAt = new Date(issuedAt.getTime() + CHALLENGE_TTL_MS);
      const message = [
        // ASCII thuần: một số ví (MetaMask) từ chối ký nội dung có dấu.
        "FUN Profile - Verify BTC address ownership",
        `Address: ${address}`,
        `Account: ${user.id}`,
        `Nonce: ${nonce}`,
        `Issued At: ${issuedAt.toISOString()}`,
        `Expires At: ${expiresAt.toISOString()}`,
      ].join("\n");

      const { error: insertError } = await admin.from("btc_ownership_challenges").insert({
        user_id: user.id,
        address,
        nonce,
        message,
        expires_at: expiresAt.toISOString(),
        ip_address: ipAddress,
      });
      if (insertError) {
        console.error("[btc-ownership-verify] challenge insert error:", insertError);
        return json({ error: "Failed to create challenge" }, 500);
      }

      return json({ nonce, message, expires_at: expiresAt.toISOString() });
    }

    if (action === "verify") {
      const rawAddress: string | undefined = body.address;
      const nonce: string | undefined = body.nonce;
      const signature: string | undefined = body.signature;
      if (!rawAddress || !nonce || !signature) {
        return json({ error: "address, nonce, signature required" }, 400);
      }
      // Rate limit RIÊNG cho verify (không dùng chung bộ đếm với challenge) — đây là điểm
      // ghi ownership thật, cần giới hạn độc lập kể cả khi user đã dùng hết quota challenge.
      if (!(await checkRateLimit(admin, `btc_ownership_verify:${user.id}`, VERIFY_RATE_LIMIT))) {
        return json({ error: "Too many requests" }, 429);
      }
      const address = btcNormalizeAddress(rawAddress);

      const claimed = await claimChallenge(admin, user.id, nonce, address);
      if (!claimed.challenge) {
        return json({ error: claimed.error }, claimed.status ?? 401);
      }
      const challenge = claimed.challenge as { id: string; message: string };

      let signatureValid = false;
      try {
        signatureValid = verifyBip322Signature(address, challenge.message, signature);
      } catch (e) {
        console.warn(`[btc-ownership-verify] BIP-322 verify threw for address=${address}:`, normalizeError(e).message);
        signatureValid = false;
      }

      if (!signatureValid) {
        await admin.from("account_activity_logs").insert({
          user_id: user.id,
          action: "btc_ownership_verify_failed",
          details: { address, reason: "signature_invalid" },
          ip_address: ipAddress,
        });
        return json({ error: "Invalid signature" }, 401);
      }

      // Tầng 2 là bằng chứng tuyệt đối: ghi đè khai nhận tầng 1 của profile
      // khác, nhưng không ghi đè profile khác đã đạt tầng 2.
      const otherHolders = await findOtherHolders(admin, address, user.id);
      if (otherHolders.some((h) => (h.btc_verification_level ?? 0) >= 2)) {
        return json({
          error: "Địa chỉ Bitcoin này đã được xác thực sở hữu bởi một tài khoản khác.",
        }, 409);
      }

      // Vòng #30: mode pending thì ký BIP-322 xong cũng chưa lưu hồ sơ,
      // chưa ghi lịch sử sở hữu, chưa chuyển quyền. Chỉ ghi phiếu chờ
      // mức 2, bấm Cập nhật hồ sơ mới áp dụng qua evm_bind_apply.
      // pending_evm_address giữ ví EVM hồ sơ lúc ký để ràng buộc phiếu
      // với đúng hồ sơ, RPC không đối chiếu ví EVM cho phiếu bip322.
      if (body.mode === "pending") {
        const { data: prof } = await admin.from("profiles")
          .select("public_wallet_address, wallet_address")
          .eq("id", user.id).single();
        const pendingExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
        const { error: pendingError } = await admin
          .from("btc_ownership_challenges")
          .update({
            pending_evm_address: (prof?.public_wallet_address || prof?.wallet_address || "bip322").toLowerCase(),
            pending_verified_at: new Date().toISOString(),
            pending_expires_at: pendingExpiresAt.toISOString(),
            pending_consumed_at: null,
            pending_level: 2,
            pending_method: "bip322",
            pending_evidence: signature,
          })
          .eq("id", challenge.id)
          .eq("user_id", user.id);
        if (pendingError) {
          console.error("[btc-ownership-verify] bip322 pending store error:", pendingError);
          return json({ error: "Failed to store pending link" }, 500);
        }
        return json({ success: true, pending: true, level: 2, expires_at: pendingExpiresAt.toISOString() });
      }

      const { data: ownership, error: claimError } = await admin.rpc("claim_btc_ownership", {
        p_address: address,
        p_user_id: user.id,
        p_verification_method: "signature",
        p_evidence_ref: signature,
        p_created_by: user.id,
        p_request_id: challenge.id,
      });

      if (claimError) {
        console.error("[btc-ownership-verify] claim_btc_ownership error:", claimError);
        return json({ error: "Failed to record ownership" }, 500);
      }

      for (const holder of otherHolders) {
        await admin.from("profiles")
          .update({ btc_address: null, btc_verification_level: 0 })
          .eq("id", holder.id);
        await admin.from("account_activity_logs").insert({
          user_id: holder.id,
          action: "btc_ownership_transferred",
          details: { address, to_user_id: user.id, from_level: holder.btc_verification_level ?? 1 },
          ip_address: ipAddress,
        });
      }

      const { error: profileError } = await admin.from("profiles")
        .update({ btc_address: address, btc_verification_level: 2 })
        .eq("id", user.id);
      if (profileError) {
        console.error("[btc-ownership-verify] profile level 2 update error:", profileError);
        return json({ error: "Failed to attach verified address" }, 500);
      }

      await admin.from("account_activity_logs").insert({
        user_id: user.id,
        action: "btc_ownership_verify_succeeded",
        details: { address, level: 2 },
        ip_address: ipAddress,
      });

      return json({ success: true, ownership, level: 2 });
    }

    if (action === "evm_bind") {
      const rawAddress: string | undefined = body.address;
      const nonce: string | undefined = body.nonce;
      const evmSignature: string | undefined = body.evmSignature;
      const evmAddress: string | undefined = body.evmAddress;
      if (!rawAddress || !nonce || !evmSignature || !evmAddress) {
        return json({ error: "address, nonce, evmSignature, evmAddress required" }, 400);
      }
      if (!(await checkRateLimit(admin, `btc_ownership_verify:${user.id}`, VERIFY_RATE_LIMIT))) {
        return json({ error: "Too many requests" }, 429);
      }
      const address = btcNormalizeAddress(rawAddress);
      if (!SUPPORTED_ADDRESS_RE.test(address)) {
        return json({ error: "Định dạng địa chỉ BTC không hợp lệ" }, 400);
      }

      const claimed = await claimChallenge(admin, user.id, nonce, address);
      if (!claimed.challenge) {
        return json({ error: claimed.error }, claimed.status ?? 401);
      }
      const challenge = claimed.challenge as { id: string; message: string };

      const signer = recoverEvmSigner(challenge.message, evmSignature);
      if (!signer || signer !== evmAddress.trim().toLowerCase()) {
        await admin.from("account_activity_logs").insert({
          user_id: user.id,
          action: "btc_ownership_evm_bind_failed",
          details: { address, reason: "evm_signature_invalid" },
          ip_address: ipAddress,
        });
        return json({ error: "Chữ ký ví EVM không hợp lệ" }, 401);
      }

      const { data: profile, error: profileFetchError } = await admin
        .from("profiles")
        .select("public_wallet_address, wallet_address, btc_address, btc_verification_level")
        .eq("id", user.id)
        .single();
      if (profileFetchError || !profile) {
        console.error("[btc-ownership-verify] profile fetch error:", profileFetchError);
        return json({ error: "Failed to load profile" }, 500);
      }

      const profileEvm = (profile.public_wallet_address || profile.wallet_address || "")
        .trim().toLowerCase();
      if (!profileEvm) {
        return json({
          error: "Hồ sơ chưa có địa chỉ ví EVM công khai. Hãy gắn ví EVM vào hồ sơ trước nhé.",
        }, 400);
      }
      if (signer !== profileEvm) {
        await admin.from("account_activity_logs").insert({
          user_id: user.id,
          action: "btc_ownership_evm_bind_failed",
          details: { address, reason: "evm_signer_mismatch" },
          ip_address: ipAddress,
        });
        return json({
          error: "Ví EVM vừa ký không khớp ví EVM trên hồ sơ. Hãy chuyển MetaMask sang đúng tài khoản ví trên hồ sơ rồi thử lại nhé.",
        }, 401);
      }

      // Một địa chỉ Bitcoin chỉ thuộc một profile: khai trước giữ quyền.
      const otherHolders = await findOtherHolders(admin, address, user.id);
      if (otherHolders.length > 0) {
        return json({
          error: "Địa chỉ Bitcoin này đã gắn với một tài khoản khác. Nếu đây là ví của bạn, hãy ký bằng chính ví Bitcoin để xác thực sở hữu nhé.",
        }, 409);
      }

      const currentLevel = profile.btc_verification_level ?? 0;
      const sameAddress = (profile.btc_address ?? "").toLowerCase() === address.toLowerCase();
      const nextLevel = sameAddress && currentLevel >= 2 ? 2 : 1;

      // Vòng #30, quyết định của Trí 25/12/2026: mode pending thì ký xong
      // CHƯA lưu vào hồ sơ. Chỉ ghi phiếu chờ lên chính dòng challenge đã
      // dùng, ràng buộc người dùng + ví EVM ký + địa chỉ Bitcoin, hết hạn
      // 30 phút, dùng một lần khi bấm Cập nhật hồ sơ (evm_bind_apply).
      // Không gửi mode thì giữ hành vi cũ lưu ngay để giao diện production
      // hiện tại không đổi trong lúc chờ preview nghiệm thu.
      if (body.mode === "pending") {
        const pendingExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
        const { error: pendingError } = await admin
          .from("btc_ownership_challenges")
          .update({
            pending_evm_address: signer,
            pending_verified_at: new Date().toISOString(),
            pending_expires_at: pendingExpiresAt.toISOString(),
            pending_consumed_at: null,
            pending_level: nextLevel,
            pending_method: "evm",
          })
          .eq("id", (challenge as { id: string }).id)
          .eq("user_id", user.id);
        if (pendingError) {
          console.error("[btc-ownership-verify] pending link store error:", pendingError);
          return json({ error: "Failed to store pending link" }, 500);
        }
        await admin.from("account_activity_logs").insert({
          user_id: user.id,
          action: "btc_ownership_evm_pending",
          details: { address, evm_address: signer, expires_at: pendingExpiresAt.toISOString() },
          ip_address: ipAddress,
        });
        return json({
          success: true,
          pending: true,
          level: nextLevel,
          expires_at: pendingExpiresAt.toISOString(),
        });
      }

      const { error: updateError } = await admin.from("profiles")
        .update({ btc_address: address, btc_verification_level: nextLevel })
        .eq("id", user.id);
      if (updateError) {
        console.error("[btc-ownership-verify] evm_bind profile update error:", updateError);
        return json({ error: "Failed to attach address" }, 500);
      }

      await admin.from("account_activity_logs").insert({
        user_id: user.id,
        action: "btc_ownership_evm_bound",
        details: { address, evm_address: signer, level: nextLevel },
        ip_address: ipAddress,
      });

      return json({ success: true, level: nextLevel });
    }

    if (action === "evm_bind_apply") {
      const rawAddress: string | undefined = body.address;
      const nonce: string | undefined = body.nonce;
      if (!rawAddress || !nonce) {
        return json({ error: "address, nonce required" }, 400);
      }
      if (!(await checkRateLimit(admin, `btc_ownership_verify:${user.id}`, VERIFY_RATE_LIMIT))) {
        return json({ error: "Too many requests" }, 429);
      }
      const address = btcNormalizeAddress(rawAddress);
      // Áp dụng nguyên tử trong RPC: khóa phiếu chờ và hồ sơ, kiểm tra hết
      // hạn, dùng một lần, ví ký còn khớp hồ sơ, địa chỉ chưa thuộc hồ sơ
      // khác, rồi mới ghi profiles.btc_address và mức xác thực. Đổi địa chỉ
      // không kế thừa mức 2 của địa chỉ cũ.
      const { data: applied, error: applyError } = await admin.rpc(
        "apply_pending_btc_link",
        { p_user_id: user.id, p_nonce: nonce, p_address: address },
      );
      if (applyError) {
        const msg = applyError.message || "";
        if (msg.includes("pending_expired")) {
          return json({ error: "Phiếu xác nhận đã hết hạn 30 phút. Hãy kết nối ví và ký lại nhé." }, 410);
        }
        if (msg.includes("pending_already_used")) {
          return json({ error: "Phiếu xác nhận này đã được dùng rồi. Hãy kết nối ví và ký lại nếu muốn đổi địa chỉ nhé." }, 409);
        }
        if (msg.includes("btc_address_taken")) {
          return json({ error: "Địa chỉ Bitcoin này đã gắn với một tài khoản khác nên chưa lưu được vào hồ sơ của bạn." }, 409);
        }
        if (msg.includes("pending_signer_mismatch")) {
          return json({ error: "Ví EVM trên hồ sơ đã thay đổi sau khi ký nên phiếu xác nhận không còn dùng được. Hãy ký lại nhé." }, 401);
        }
        if (msg.includes("pending_not_found")) {
          return json({ error: "Không tìm thấy phiếu xác nhận chờ lưu. Hãy kết nối ví và ký lại nhé." }, 404);
        }
        console.error("[btc-ownership-verify] apply_pending_btc_link error:", applyError);
        return json({ error: "Failed to apply pending link" }, 500);
      }
      await admin.from("account_activity_logs").insert({
        user_id: user.id,
        action: "btc_ownership_evm_applied",
        details: { address, level: (applied as { level?: number } | null)?.level ?? 1 },
        ip_address: ipAddress,
      });
      return json({ success: true, applied: true, level: (applied as { level?: number } | null)?.level ?? 1 });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    const normalized = normalizeError(error);
    console.error("[btc-ownership-verify] error:", normalized);
    return json({ error: normalized.message || "Internal server error" }, normalized.status || 500);
  }
});
