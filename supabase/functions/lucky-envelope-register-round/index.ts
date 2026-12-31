// @ts-ignore Deno types
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  BSC_CHAIN_ID, CAMLY_ADDRESS, CAMLY_DECIMALS, ROUND_CREATED_TOPIC, TRANSFER_TOPIC,
  USDT_ADDRESS, USDT_DECIMALS, confirmationsOf, corsHeaders, escrowAddress, escrowEnabled,
  finalityConfirmations, getReceipt, hexToBigInt, humanAmount, json, latestBlock,
  metadataHash, readCreateRoundCall, readEscrowRound, requireUser, serviceClient, splitExact, topicAddress, wordAt,
} from "../_shared/luckyEnvelope.ts";

/**
 * Đăng ký đợt tự động qua hộp (Trang chủ/LoveHUB/Chọn người nhận) sau createRound.
 * Không tin số client gửi: receipt + RoundCreated + rounds() + Transfer vào
 * escrow quyết định sender/tổng/scope/hết hạn; wish/split/seed chỉ nhận khi
 * metadataHash khớp cam kết on-chain. Chưa đủ finality -> pending_finality,
 * indexer treo open sau. Gọi lại cùng tx là idempotent.
 */
serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const escrow = escrowAddress();
  if (!escrowEnabled() || !escrow) {
    return json({ error: "escrow_not_configured", message: "Hộp giữ tiền chưa sẵn sàng, chưa ghi đợt." }, 503);
  }
  const supabase = serviceClient();
  const user = await requireUser(req, supabase);
  if (!user) return json({ error: "unauthorized" }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const txHash = String(body.tx_hash || "").toLowerCase();
  const scope = String(body.scope || "");
  const splitMode = String(body.split_mode || "");
  const wish = String(body.wish || "").slice(0, 500);
  const seed = Number(body.seed);
  if (!/^0x[0-9a-f]{64}$/.test(txHash)) return json({ error: "invalid_tx_hash" }, 400);
  if (!["homepage", "lovehub", "preselected"].includes(scope)) return json({ error: "invalid_scope" }, 400);
  if (!["equal", "lucky"].includes(splitMode)) return json({ error: "invalid_split" }, 400);
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) return json({ error: "invalid_seed" }, 400);

  const { data: existing } = await supabase.from("lucky_envelope_rounds")
    .select("id,sender_id,status,expires_at").eq("create_tx_hash", txHash).maybeSingle();
  if (existing && existing.status !== "awaiting_registration") {
    if (existing.sender_id !== user.id) return json({ error: "tx_belongs_to_other_sender" }, 403);
    return json({ ok: true, round_id: existing.id, status: existing.status, duplicate: true });
  }
  // Vỏ awaiting_registration do indexer tạo: đăng ký metadata sẽ nâng cấp
  // chính dòng đó sau khi verify đầy đủ bên dưới, không tạo đợt trùng.

  let receipt, latest;
  try {
    receipt = await getReceipt(txHash);
    latest = await latestBlock();
  } catch { return json({ error: "chain_unavailable", message: "Chưa kiểm tra được giao dịch, bé thử lại sau nhé." }, 503); }
  if (!receipt) return json({ error: "tx_not_found", message: "Giao dịch chưa hiện trên chain, bé chờ một chút rồi thử lại." }, 404);
  if (receipt.status !== "0x1") return json({ error: "tx_failed" }, 400);
  if ((receipt.to || "").toLowerCase() !== escrow) return json({ error: "tx_not_escrow" }, 400);
  const senderWallet = receipt.from.toLowerCase();

  const created = receipt.logs.find((l) =>
    l.address.toLowerCase() === escrow && l.topics[0]?.toLowerCase() === ROUND_CREATED_TOPIC.toLowerCase());
  if (!created) return json({ error: "round_created_not_found" }, 400);
  const onchainRoundId = BigInt(created.topics[1]);
  const eventSender = topicAddress(created.topics[2]);
  const envelopeCount = Number(wordAt(created.data, 0));
  const totalUsdt = wordAt(created.data, 1);
  const totalCamly = wordAt(created.data, 2);
  const expiresAtSec = wordAt(created.data, 3);
  if (eventSender !== senderWallet) return json({ error: "sender_mismatch" }, 400);
  if (envelopeCount < 1 || envelopeCount > 999) return json({ error: "invalid_envelope_count" }, 400);
  if (totalUsdt === 0n && totalCamly === 0n) return json({ error: "empty_round" }, 400);
  if (expiresAtSec <= BigInt(Math.floor(Date.now() / 1000))) return json({ error: "round_expired" }, 400);

  // Tiền phải thật vào escrow đúng tổng (chống token phí chuyển/thiếu hụt).
  const transferIn = (token: string) => receipt!.logs
    .filter((l) => l.address.toLowerCase() === token &&
      l.topics[0]?.toLowerCase() === TRANSFER_TOPIC.toLowerCase() &&
      topicAddress(l.topics[1]) === senderWallet && topicAddress(l.topics[2]) === escrow)
    .reduce((sum, l) => sum + wordAt(l.data, 0), 0n);
  if (transferIn(USDT_ADDRESS.toLowerCase()) !== totalUsdt ||
      transferIn(CAMLY_ADDRESS.toLowerCase()) !== totalCamly) {
    return json({ error: "escrow_transfer_mismatch" }, 400);
  }

  let onchain;
  try { onchain = await readEscrowRound(escrow, onchainRoundId); }
  catch { return json({ error: "chain_unavailable" }, 503); }
  const expectedScope = scope === "homepage" ? 0 : scope === "lovehub" ? 1 : 2;
  if (onchain.sender !== senderWallet || onchain.scope !== expectedScope ||
      onchain.envelopeCount !== envelopeCount || onchain.totalUsdt !== totalUsdt ||
      onchain.totalCamly !== totalCamly || onchain.expiresAt !== expiresAtSec || onchain.refunded) {
    return json({ error: "round_state_mismatch" }, 400);
  }
  if ((totalUsdt > 0n && onchain.usdtToken !== USDT_ADDRESS.toLowerCase()) ||
      (totalCamly > 0n && onchain.camlyToken !== CAMLY_ADDRESS.toLowerCase())) {
    return json({ error: "token_mismatch" }, 400);
  }
  const expectedHash = metadataHash({ scope, splitMode, wish, seed, senderId: user.id });
  if (onchain.metadataHash !== expectedHash) return json({ error: "metadata_mismatch" }, 400);

  // Preselected: danh sách ví/số tiền lấy từ calldata on-chain, không tin
  // client. Client chỉ gửi recipient_id để gắn hồ sơ; từng hồ sơ phải có
  // đúng ví trong calldata và không phải người tặng.
  let preselectedRows: Array<Record<string, unknown>> = [];
  if (scope === "preselected") {
    let call;
    try { call = await readCreateRoundCall(txHash); }
    catch { return json({ error: "chain_unavailable" }, 503); }
    if (!call || call.to !== escrow || call.from !== senderWallet || call.scope !== 2 ||
        call.envelopeCount !== envelopeCount || call.totalUsdt !== totalUsdt ||
        call.totalCamly !== totalCamly || call.expiresAt !== expiresAtSec ||
        call.metadataHash !== expectedHash || call.recipients.length !== envelopeCount) {
      return json({ error: "create_call_mismatch" }, 400);
    }
    const recipientIds = Array.isArray(body.recipient_ids) ? body.recipient_ids.map(String) : [];
    if (recipientIds.length !== envelopeCount || new Set(recipientIds).size !== envelopeCount ||
        recipientIds.some((id) => !/^[0-9a-f-]{36}$/i.test(id) || id === user.id)) {
      return json({ error: "invalid_recipients" }, 400);
    }
    const { data: profiles } = await supabase.from("profiles")
      .select("id,is_banned,external_wallet_address,public_wallet_address,login_wallet_address,wallet_address")
      .in("id", recipientIds);
    const byId = new Map((profiles ?? []).map((x: any) => [x.id, x]));
    for (let i = 0; i < envelopeCount; i++) {
      const profile: any = byId.get(recipientIds[i]);
      const wallets = [profile?.external_wallet_address, profile?.public_wallet_address,
        profile?.login_wallet_address, profile?.wallet_address]
        .filter(Boolean).map((x: string) => x.toLowerCase());
      if (!profile || profile.is_banned || !wallets.includes(call.recipients[i]) ||
          call.recipients[i] === senderWallet) {
        return json({ error: "recipient_wallet_mismatch" }, 400);
      }
      preselectedRows.push({
        recipient_id: recipientIds[i], recipient_wallet: call.recipients[i],
        usdt_amount: humanAmount(call.usdtAmounts[i].toString(), USDT_DECIMALS),
        camly_amount: humanAmount(call.camlyAmounts[i].toString(), CAMLY_DECIMALS),
        usdt_raw: call.usdtAmounts[i].toString(), camly_raw: call.camlyAmounts[i].toString(),
        _usdtRaw: call.usdtAmounts[i], _camlyRaw: call.camlyAmounts[i],
      });
    }
  }

  const lucky = splitMode === "lucky";
  const usdtAmounts = scope === "preselected"
    ? preselectedRows.map((r) => r._usdtRaw as bigint)
    : splitExact(totalUsdt, envelopeCount, lucky, seed);
  const camlyAmounts = scope === "preselected"
    ? preselectedRows.map((r) => r._camlyRaw as bigint)
    : splitExact(totalCamly, envelopeCount, lucky, seed + 1);
  if (usdtAmounts.some((v, i) => v === 0n && camlyAmounts[i] === 0n)) {
    return json({ error: "empty_envelope", message: "Số bao nhiều hơn số tiền nhỏ nhất, có bao trống." }, 400);
  }

  // Tối đa 3 đợt/người tặng/ngày UTC (contract cũng chặn theo ví).
  const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
  const { count: todayCount } = await supabase.from("lucky_envelope_rounds")
    .select("id", { count: "exact", head: true })
    .eq("sender_id", user.id).gte("created_at", dayStart.toISOString())
    .neq("create_tx_hash", txHash);
  if ((todayCount ?? 0) >= 3) return json({ error: "daily_limit" }, 429);

  const receiptBlock = hexToBigInt(receipt.blockNumber);
  const finalized = confirmationsOf(receiptBlock, latest) >= finalityConfirmations();
  const status = finalized ? "open" : "pending_finality";
  const roundRow = {
    chain_id: BSC_CHAIN_ID, escrow_address: escrow,
    onchain_round_id: onchainRoundId.toString(), sender_id: user.id, sender_wallet: senderWallet,
    scope, split_mode: splitMode,
    total_usdt: humanAmount(totalUsdt.toString(), USDT_DECIMALS),
    total_camly: humanAmount(totalCamly.toString(), CAMLY_DECIMALS),
    total_usdt_raw: totalUsdt.toString(), total_camly_raw: totalCamly.toString(),
    remaining_usdt_raw: totalUsdt.toString(), remaining_camly_raw: totalCamly.toString(),
    envelope_count: envelopeCount, claimed_count: 0, allocated_count: 0,
    wish, create_tx_hash: txHash, create_block_number: Number(receiptBlock),
    metadata_hash: expectedHash, split_seed: seed,
    expires_at: new Date(Number(expiresAtSec) * 1000).toISOString(),
    status, finalized_at: finalized ? new Date().toISOString() : null,
  };
  const { data: round, error: insertError } = existing
    ? await supabase.from("lucky_envelope_rounds").update(roundRow)
        .eq("id", existing.id).eq("status", "awaiting_registration")
        .select("id,status").single()
    : await supabase.from("lucky_envelope_rounds").insert(roundRow)
        .select("id,status").single();
  if (insertError) {
    // Đua đăng ký trùng: đọc lại bản đã ghi.
    const { data: raced } = await supabase.from("lucky_envelope_rounds")
      .select("id,sender_id,status").eq("create_tx_hash", txHash).maybeSingle();
    if (raced && raced.sender_id === user.id) {
      return json({ ok: true, round_id: raced.id, status: raced.status, duplicate: true });
    }
    console.error("[lucky-register] insert failed", insertError.message);
    return json({ error: "register_failed" }, 500);
  }

  const envelopes = usdtAmounts.map((usdt, i) => ({
    round_id: round.id, envelope_index: i,
    usdt_raw: usdt.toString(), camly_raw: camlyAmounts[i].toString(), status: "available",
  }));
  const { error: envelopeError } = await supabase.from("lucky_envelope_envelopes")
    .upsert(envelopes, { onConflict: "round_id,envelope_index", ignoreDuplicates: true });
  if (envelopeError) {
    console.error("[lucky-register] envelopes failed", envelopeError.message);
    return json({ error: "register_failed", round_id: round.id }, 500);
  }
  if (scope === "preselected") {
    const rows = preselectedRows.map(({ _usdtRaw, _camlyRaw, ...row }) => ({ round_id: round.id, ...row }));
    const { error: recipientError } = await supabase.from("lucky_envelope_recipients")
      .upsert(rows, { onConflict: "round_id,recipient_id", ignoreDuplicates: true });
    if (recipientError) {
      console.error("[lucky-register] recipients failed", recipientError.message);
      return json({ error: "register_failed", round_id: round.id }, 500);
    }
  }
  return json({
    ok: true, round_id: round.id, onchain_round_id: onchainRoundId.toString(), status,
    confirmations: confirmationsOf(receiptBlock, latest),
    required_confirmations: finalityConfirmations(),
  });
});
