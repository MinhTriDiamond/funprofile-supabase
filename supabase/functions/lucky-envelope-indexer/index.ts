// @ts-ignore Deno types
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  BSC_CHAIN_ID, CAMLY_DECIMALS, CLAIMED_TOPIC, REFUNDED_TOPIC, ROUND_CREATED_TOPIC,
  USDT_DECIMALS, corsHeaders, escrowAddress, escrowEnabled, finalityConfirmations,
  hexToBigInt, humanAmount, json, latestBlock, readEscrowRound, rpc, serviceClient,
  topicAddress, wordAt, type ChainLog,
} from "../_shared/luckyEnvelope.ts";

/**
 * Indexer Bao Lì Xì: quét RoundCreated/Claimed/Refunded của escrow tới block
 * đã đủ finality, cập nhật pending_finality -> open, claimed/exhausted,
 * refunded và quét expired. Gọi bằng cron/dashboard với header
 * x-lucky-indexer-secret khớp secret; verify_jwt=false vì cron không có JWT
 * user, nhưng thiếu/sai secret là 401. Idempotent theo tx/round.
 */
const secretOk = (req: Request) => {
  const expected = Deno.env.get("LUCKY_ENVELOPE_INDEXER_SECRET") || "";
  const given = req.headers.get("x-lucky-indexer-secret") || "";
  if (!expected || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!secretOk(req)) return json({ error: "unauthorized" }, 401);
  const escrow = escrowAddress();
  if (!escrowEnabled() || !escrow) return json({ error: "escrow_not_configured" }, 503);
  const supabase = serviceClient();
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* body rỗng: quét tiếp từ trạng thái đã lưu */ }

  let latest: bigint;
  try { latest = await latestBlock(); }
  catch { return json({ error: "chain_unavailable" }, 503); }
  const finalizedTip = latest - BigInt(finalityConfirmations() - 1);
  const { data: state } = await supabase.from("lucky_envelope_indexer_state")
    .select("last_scanned_block").eq("id", 1).maybeSingle();
  const maxScan = Math.max(100, Number(Deno.env.get("LUCKY_ENVELOPE_INDEXER_MAX_BLOCKS") || 20000) || 20000);
  let fromBlock = body.from_block != null ? BigInt(String(body.from_block))
    : BigInt(state?.last_scanned_block ?? 0) + 1n;
  if (fromBlock < 0n) fromBlock = 0n;
  // Lần đầu chưa có trạng thái: chỉ quét đoạn gần nhất, không quét từ genesis.
  if (!state?.last_scanned_block && body.from_block == null && finalizedTip > BigInt(maxScan)) {
    fromBlock = finalizedTip - BigInt(maxScan) + 1n;
  }
  let toBlock = body.to_block != null ? BigInt(String(body.to_block)) : finalizedTip;
  if (toBlock > finalizedTip) toBlock = finalizedTip;
  if (toBlock - fromBlock + 1n > BigInt(maxScan)) toBlock = fromBlock + BigInt(maxScan) - 1n;

  const result = { created: 0, opened: 0, claimed: 0, refunded: 0, expired: 0, skipped: 0 };
  if (toBlock >= fromBlock) {
    const topics = [[ROUND_CREATED_TOPIC, CLAIMED_TOPIC, REFUNDED_TOPIC]];
    for (let start = fromBlock; start <= toBlock; start += 2000n) {
      const end = start + 1999n > toBlock ? toBlock : start + 1999n;
      let logs: ChainLog[];
      try {
        logs = await rpc<ChainLog[]>("eth_getLogs", [{
          address: escrow, topics,
          fromBlock: `0x${start.toString(16)}`, toBlock: `0x${end.toString(16)}`,
        }]);
      } catch { return json({ error: "chain_unavailable", ...result }, 503); }
      for (const log of logs) {
        const topic = log.topics[0]?.toLowerCase();
        const onchainRoundId = BigInt(log.topics[1]);
        if (topic === ROUND_CREATED_TOPIC.toLowerCase()) {
          const senderWallet = topicAddress(log.topics[2]);
          const { data: known } = await supabase.from("lucky_envelope_rounds")
            .select("id,status").eq("chain_id", BSC_CHAIN_ID).eq("escrow_address", escrow)
            .eq("onchain_round_id", onchainRoundId.toString()).maybeSingle();
          if (known) {
            if (known.status === "pending_finality") {
              await supabase.from("lucky_envelope_rounds")
                .update({ status: "open", finalized_at: new Date().toISOString(), updated_at: new Date().toISOString() })
                .eq("id", known.id).eq("status", "pending_finality");
              result.opened++;
            } else result.skipped++;
            continue;
          }
          // Đợt chưa đăng ký metadata: chỉ tạo vỏ awaiting_registration khi
          // nhận diện được người tặng qua ví liên kết; wish/split/seed vẫn
          // phải qua register-round khớp metadataHash mới mở được.
          const { data: senderProfile } = await supabase.from("profiles")
            .select("id")
            .or(`external_wallet_address.ilike.${senderWallet},public_wallet_address.ilike.${senderWallet},login_wallet_address.ilike.${senderWallet},wallet_address.ilike.${senderWallet}`)
            .limit(1).maybeSingle();
          if (!senderProfile) { result.skipped++; continue; }
          let onchain;
          try { onchain = await readEscrowRound(escrow, onchainRoundId); }
          catch { result.skipped++; continue; }
          const scope = onchain.scope === 0 ? "homepage" : onchain.scope === 1 ? "lovehub" : onchain.scope === 2 ? "preselected" : null;
          if (!scope) { result.skipped++; continue; }
          const { error } = await supabase.from("lucky_envelope_rounds").insert({
            chain_id: BSC_CHAIN_ID, escrow_address: escrow,
            onchain_round_id: onchainRoundId.toString(), sender_id: senderProfile.id,
            sender_wallet: senderWallet, scope, split_mode: "equal",
            total_usdt: humanAmount(onchain.totalUsdt.toString(), USDT_DECIMALS),
            total_camly: humanAmount(onchain.totalCamly.toString(), CAMLY_DECIMALS),
            total_usdt_raw: onchain.totalUsdt.toString(), total_camly_raw: onchain.totalCamly.toString(),
            remaining_usdt_raw: onchain.remainingUsdt.toString(),
            remaining_camly_raw: onchain.remainingCamly.toString(),
            envelope_count: onchain.envelopeCount, claimed_count: onchain.claimedCount,
            wish: null, create_tx_hash: log.transactionHash.toLowerCase(),
            create_block_number: Number(hexToBigInt(log.blockNumber)),
            metadata_hash: onchain.metadataHash,
            expires_at: new Date(Number(onchain.expiresAt) * 1000).toISOString(),
            status: "awaiting_registration",
          });
          if (error) result.skipped++; else result.created++;
        } else if (topic === CLAIMED_TOPIC.toLowerCase()) {
          const recipientWallet = topicAddress(log.topics[2]);
          const { data: round } = await supabase.from("lucky_envelope_rounds")
            .select("id").eq("chain_id", BSC_CHAIN_ID).eq("escrow_address", escrow)
            .eq("onchain_round_id", onchainRoundId.toString()).maybeSingle();
          if (!round) { result.skipped++; continue; }
          const { error } = await supabase.rpc("lucky_envelope_mark_claimed", {
            p_round_id: round.id, p_recipient_wallet: recipientWallet,
            p_usdt_raw: wordAt(log.data, 0).toString(), p_camly_raw: wordAt(log.data, 1).toString(),
            p_claim_tx_hash: log.transactionHash.toLowerCase(),
          });
          if (error) { console.error("[lucky-indexer] mark claimed", error.message); result.skipped++; }
          else result.claimed++;
        } else if (topic === REFUNDED_TOPIC.toLowerCase()) {
          const { error } = await supabase.from("lucky_envelope_rounds")
            .update({ status: "refunded", remaining_usdt_raw: "0", remaining_camly_raw: "0", updated_at: new Date().toISOString() })
            .eq("chain_id", BSC_CHAIN_ID).eq("escrow_address", escrow)
            .eq("onchain_round_id", onchainRoundId.toString());
          if (error) result.skipped++; else result.refunded++;
        }
      }
    }
    await supabase.from("lucky_envelope_indexer_state")
      .upsert({ id: 1, last_scanned_block: Number(toBlock), updated_at: new Date().toISOString() });
  }

  // Đợt pending_finality đã đủ finality nhưng event nằm ngoài đoạn quét này.
  const { data: pending } = await supabase.from("lucky_envelope_rounds")
    .select("id,create_block_number").eq("status", "pending_finality")
    .eq("escrow_address", escrow).limit(100);
  for (const round of pending ?? []) {
    if (round.create_block_number != null &&
        BigInt(round.create_block_number) <= finalizedTip) {
      await supabase.from("lucky_envelope_rounds")
        .update({ status: "open", finalized_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", round.id).eq("status", "pending_finality");
      result.opened++;
    }
  }
  const { data: expiredCount } = await supabase.rpc("lucky_envelope_expire_rounds");
  result.expired = Number(expiredCount ?? 0);
  return json({
    ok: true, from_block: fromBlock.toString(), to_block: toBlock.toString(),
    finalized_tip: finalizedTip.toString(), ...result,
  });
});
