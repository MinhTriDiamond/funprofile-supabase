import { corsHeaders, handleCors } from "../_shared/cors.ts";
import { createAdminClient } from "../_shared/supabase.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchBtcResolverShadowLog } from "../_shared/btcResolverShadowLog.ts";
import { btcNormalizeAddress } from '../_shared/btcAddress.ts';
import { ensureBtcGiftEffects, retireBtcGiftEffects } from "../_shared/btcGiftEffects.ts";
import {
  classifyBtcScannerOutput,
  extractBtcAddressesFromJsonb,
} from "../_shared/btcScannerGuard.ts";

const MEMPOOL_API = "https://mempool.space/api";
const BTC_CHAIN_ID = 0;
const BTC_DECIMALS = 8;
const MIN_CONFIRMATIONS = 1;

interface MempoolTx {
  txid: string;
  status: {
    confirmed: boolean;
    block_height?: number;
    block_time?: number;
  };
  vin: Array<{
    prevout?: {
      scriptpubkey_address?: string;
      value?: number;
    };
  }>;
  vout: Array<{
    scriptpubkey_address?: string;
    value?: number;
  }>;
  fee?: number;
}

/** Normalize BTC address for comparison — bech32 lowercase, legacy giữ nguyên case. */
function normalizeBtcAddr(addr: string | undefined): string {
  return btcNormalizeAddress(addr);
}

/** Parse sender address from vin (Phase 1: use first input) */
function parseSender(tx: MempoolTx): string | null {
  if (!tx.vin || tx.vin.length === 0) return null;
  return tx.vin[0]?.prevout?.scriptpubkey_address || null;
}

/** 
 * Parse recipient outputs (exclude change back to sender).
 * Returns list of {address, valueSat} for outputs NOT going back to sender.
 */
function parseRecipientOutputs(tx: MempoolTx, senderAddr: string | null): Array<{ address: string; valueSat: number }> {
  const senderNorm = normalizeBtcAddr(senderAddr || "");
  const results: Array<{ address: string; valueSat: number }> = [];
  
  for (const vout of tx.vout) {
    const addr = vout.scriptpubkey_address;
    if (!addr) continue;
    // Skip change outputs (going back to sender)
    if (normalizeBtcAddr(addr) === senderNorm) continue;
    results.push({ address: addr, valueSat: vout.value || 0 });
  }
  
  return results;
}

/** Convert satoshis to BTC string */
function satsToBtc(sats: number): string {
  const btc = sats / 1e8;
  if (btc === 0) return "0";
  return btc.toFixed(8).replace(/\.?0+$/, "") || "0";
}

/** Sleep helper */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fetch tx history for a BTC address from Mempool.space (with retry on 429).
 *  fullHistory=true paginates via /txs/chain/{last_txid} up to MAX_PAGES * 25 tx. */
async function fetchBtcTxHistory(address: string, fullHistory = false): Promise<MempoolTx[]> {
  const all: MempoolTx[] = [];
  let lastTxid: string | null = null;
  let pages = 0;
  const MAX_PAGES = fullHistory ? 40 : 1; // 40 * 25 = 1000 tx max

  while (pages < MAX_PAGES) {
    const url = lastTxid
      ? `${MEMPOOL_API}/address/${address}/txs/chain/${lastTxid}`
      : `${MEMPOOL_API}/address/${address}/txs`;
    let pageTxs: MempoolTx[] | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url);
        if (res.status === 429) { await sleep(1500 * (attempt + 1)); continue; }
        if (!res.ok) { console.error(`Mempool API error for ${address}: ${res.status}`); return all; }
        pageTxs = await res.json();
        break;
      } catch (err) {
        console.error(`Mempool fetch error for ${address} (attempt ${attempt + 1}):`, err);
        await sleep(800);
      }
    }
    if (!pageTxs || pageTxs.length === 0) break;
    all.push(...pageTxs);
    if (!fullHistory || pageTxs.length < 25) break;
    lastTxid = pageTxs[pageTxs.length - 1].txid;
    pages++;
    await sleep(400);
  }
  return all;
}

/** Chính sách xác nhận BTC theo giá trị (vòng #23 lớp 1). */
function requiredBtcConfirmations(amountBtc: number): number {
  if (amountBtc < 0.01) return 1;
  if (amountBtc < 0.1) return 2;
  if (amountBtc < 1) return 3;
  return 6;
}

async function fetchJsonWithFallback(path: string): Promise<unknown | null> {
  for (const base of ["https://mempool.space/api", "https://blockstream.info/api"]) {
    try {
      // Giới hạn 8 giây mỗi nhà cung cấp: fetch treo không được chặn
      // bước thăng pending thành confirmed ở đầu lượt quét.
      const res = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(8000) });
      if (res.ok) return await res.json();
    } catch { /* thử nhà cung cấp còn lại */ }
  }
  return null;
}

/**
 * Vòng #23 lớp 1: chuyển quà BTC pending thành confirmed khi đủ xác nhận
 * theo chính sách giá trị. Quà pending quá 72 giờ mà giao dịch biến mất
 * khỏi mạng (RBF/rơi mempool) thì đánh dấu failed, không tính vinh danh.
 * Chạy đầu mỗi lượt quét, tối đa 50 món, lỗi nhà cung cấp thì giữ pending.
 */
async function promotePendingBtcDonations(adminClient: ReturnType<typeof createAdminClient>): Promise<number> {
  const { data: pending } = await adminClient
    .from("donations")
    .select("id, tx_hash, sender_id, recipient_id, amount, message, created_at, metadata, is_external, sender_address")
    .eq("chain_id", BTC_CHAIN_ID)
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(50);
  if (!pending || pending.length === 0) return 0;

  const tipRaw = await fetchJsonWithFallback("/blocks/tip/height");
  const tipHeight = typeof tipRaw === "number" ? tipRaw : null;
  let promoted = 0;

  for (const d of pending) {
    const tx = await fetchJsonWithFallback(`/tx/${d.tx_hash}`) as MempoolTx | null;
    const ageMs = Date.now() - new Date(d.created_at as string).getTime();
    if (!tx || !tx.txid) {
      if (ageMs > 72 * 60 * 60 * 1000) {
        await adminClient.from("donations")
          .update({ status: "failed" })
          .eq("id", d.id).eq("status", "pending");
        await retireBtcGiftEffects(adminClient, d.id);
        console.log(`[BTC_PENDING] expired failed tx=${d.tx_hash}`);
      }
      continue;
    }
    if (!tx.status?.confirmed || !tx.status.block_height || tipHeight === null) continue;
    const confirmations = tipHeight - tx.status.block_height + 1;
    const meta = (d.metadata as Record<string, unknown>) || {};
    const required = typeof meta.required_confirmations === "number"
      ? meta.required_confirmations
      : requiredBtcConfirmations(parseFloat(String(d.amount)) || 0);
    if (confirmations < required) continue;

    const confirmedAt = tx.status.block_time
      ? new Date(tx.status.block_time * 1000).toISOString()
      : new Date().toISOString();
    const { data: updated } = await adminClient
      .from("donations")
      .update({
        status: "confirmed",
        confirmed_at: confirmedAt,
        confirmations,
        block_height: tx.status.block_height,
      })
      .eq("id", d.id)
      .eq("status", "pending")
      .select("id");
    if (!updated || updated.length === 0) continue;
    promoted += 1;

    // Đồng bộ trạng thái sang snapshot lịch sử giao dịch.
    try {
      await adminClient
        .from("unified_transactions_snapshot")
        .update({ status: "confirmed", confirmed_at: confirmedAt })
        .eq("source_table", "donations")
        .eq("source_id", d.id);
    } catch (e) {
      console.error("[BTC_PENDING] snapshot update error:", e);
    }

    // Vòng #28: bài đăng, tin nhắn và thông báo đã có từ lúc phát hiện;
    // bước chuyển confirmed chỉ sửa/bổ sung phần còn thiếu, idempotent
    // và tách rời nhau (thiếu bài đăng không chặn thông báo nữa).
    await ensureBtcGiftEffects(adminClient, d.id);
    try {
      await adminClient
        .from("wallet_transfers")
        .update({ status: "confirmed", confirmations })
        .eq("tx_hash", d.tx_hash)
        .eq("user_id", d.recipient_id)
        .eq("status", "pending");
    } catch (e) {
      console.error("[BTC_PENDING] wallet transfer update error:", e);
    }
    console.log(`[BTC_PENDING] promoted tx=${d.tx_hash} confirmations=${confirmations}/${required}`);
  }
  return promoted;
}

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    // Auth: support both user-initiated (Bearer token) and cron (no auth)
    const authHeader = req.headers.get("Authorization");
    let requestUserId: string | null = null;

    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.replace("Bearer ", "");
      const anonClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        (Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY'))!,
        { global: { headers: { Authorization: authHeader } } }
      );
      const { data: userData } = await anonClient.auth.getUser(token);
      requestUserId = userData?.user?.id || null;
    }

    // Parse body for explicit target_user_id (cho phép admin/cron target 1 user cụ thể)
    let bodyTargetUserId: string | null = null;
    let fullHistory = false;
    try {
      if (req.headers.get("content-type")?.includes("application/json")) {
        const body = await req.json();
        if (body && typeof body.target_user_id === "string") {
          bodyTargetUserId = body.target_user_id;
        }
        if (body && body.full_history === true) fullHistory = true;
      }
    } catch { /* ignore */ }

    const adminClient = createAdminClient();

    // Vòng #23 lớp 1: chuyển quà pending đủ xác nhận trước lượt quét thường.
    try {
      const promotedCount = await promotePendingBtcDonations(adminClient);
      if (promotedCount > 0) console.log(`[BTC_PENDING] promoted ${promotedCount} donations`);
    } catch (e) {
      console.error("[BTC_PENDING] promotion sweep error:", e);
    }

    // Get all profiles with btc_address
    let profileQuery = adminClient
      .from("profiles")
      .select("id, btc_address, btc_addresses, username, display_name, avatar_url, created_at")
      .not("btc_address", "is", null);

    // Priority: explicit body target > authenticated user > all
    const effectiveTarget = bodyTargetUserId || requestUserId;
    if (effectiveTarget) {
      profileQuery = profileQuery.eq("id", effectiveTarget);
    }



    const { data: profiles, error: profileError } = await profileQuery;
    if (profileError) throw new Error(`Profile query error: ${profileError.message}`);
    if (!profiles || profiles.length === 0) {
      return new Response(
        JSON.stringify({ scanned: 0, newTransfers: 0, message: "Không có user nào có địa chỉ BTC" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build BTC address → profile map
    const btcToProfile = new Map<string, { id: string; username: string; display_name: string | null; avatar_url: string | null; created_at: string }>();
    // Round #29: every profile row seen, for known-address seeding below.
    const profileRowsById = new Map<string, { id: string; btc_address?: string | null; btc_addresses?: unknown }>();
    for (const p of profiles) {
      profileRowsById.set(p.id, p);
      if (p.btc_address) {
        const castProfile = p as typeof p & { btc_address: string };
        btcToProfile.set(normalizeBtcAddr(castProfile.btc_address), {
          id: p.id,
          username: p.username,
          display_name: p.display_name,
          avatar_url: p.avatar_url,
          created_at: p.created_at,
        });
      }
    }

    // Also load ALL btc addresses for counterparty mapping
    if (!effectiveTarget) {
      // Already have all profiles
    } else {
      const { data: allBtcProfiles } = await adminClient
        .from("profiles")
        .select("id, btc_address, btc_addresses, username, display_name, avatar_url, created_at")
        .not("btc_address", "is", null);
      for (const p of allBtcProfiles || []) {
        profileRowsById.set(p.id, p);
        if (p.btc_address) {
          const castP = p as typeof p & { btc_address: string };
          const key = normalizeBtcAddr(castP.btc_address);
          if (!btcToProfile.has(key)) {
            btcToProfile.set(key, {
              id: p.id,
              username: p.username,
              display_name: p.display_name,
              avatar_url: p.avatar_url,
              created_at: p.created_at,
            });
          }
        }
      }
    }

    // Load HD aux addresses ĐÃ XÁC MINH (verified=true). Aux do heuristic tự sinh
    // (hd_change_auto/hd_change_out/hd_input_back) KHÔNG được dùng để gán sender/recipient,
    // tránh tái diễn sự cố gán nhầm (mem://infrastructure/btc-aux-misattribution-2026-06-12).
    const { data: auxRows } = await adminClient
      .from("profile_btc_aux_addresses")
      .select("user_id, address")
      .eq("verified", true);
    const auxByUser = new Map<string, string[]>();
    const userProfileById = new Map<string, { id: string; username: string; display_name: string | null; avatar_url: string | null; created_at: string; btc_address?: string | null }>();
    for (const p of profiles) userProfileById.set(p.id, p);
    // Cũng load profile gốc cho aux user nằm ngoài current batch
    const missingUserIds = Array.from(new Set((auxRows || [])
      .map(r => r.user_id as string)
      .filter(id => !userProfileById.has(id))));
    if (missingUserIds.length > 0) {
      const { data: extraProfiles } = await adminClient
        .from("profiles")
        .select("id, btc_address, btc_addresses, username, display_name, avatar_url, created_at")
        .in("id", missingUserIds);
      for (const p of extraProfiles || []) {
        userProfileById.set(p.id, p);
        profileRowsById.set(p.id, p);
      }
    }
    for (const row of auxRows || []) {
      const addr = normalizeBtcAddr(row.address as string);
      if (!addr) continue;
      const owner = userProfileById.get(row.user_id as string);
      if (!owner) continue;
      if (!btcToProfile.has(addr)) {
        btcToProfile.set(addr, {
          id: owner.id,
          username: owner.username,
          display_name: owner.display_name,
          avatar_url: owner.avatar_url,
          created_at: owner.created_at,
        });
      }
      const list = auxByUser.get(row.user_id as string) || [];
      list.push(row.address as string);
      auxByUser.set(row.user_id as string, list);
    }

    // Round #29 known-address sets per profile, for self-transfer
    // detection: current btc_address + profiles.btc_addresses +
    // verified aux + ownership history + previous recipient_address
    // values from the profile's own BTC donation history. A sweep
    // from any of these into the current address is the owner moving
    // their own coins, never an external gift. Ownership valid_from
    // also gives the address link time when it is recorded.
    const knownAddrsByUser = new Map<string, Set<string>>();
    const linkedAtByAddress = new Map<string, number>();
    const addKnown = (userId: string, raw: string | null | undefined) => {
      const addr = normalizeBtcAddr(raw || "");
      if (!addr) return;
      let set = knownAddrsByUser.get(userId);
      if (!set) { set = new Set(); knownAddrsByUser.set(userId, set); }
      set.add(addr);
    };
    for (const p of profileRowsById.values()) {
      addKnown(p.id, p.btc_address);
      for (const addr of extractBtcAddressesFromJsonb(p.btc_addresses)) addKnown(p.id, addr);
    }
    for (const [userId, addrs] of auxByUser) {
      for (const addr of addrs) addKnown(userId, addr);
    }
    try {
      const knownUserIds = Array.from(profileRowsById.keys());
      const { data: historyRows, error: historyErr } = await adminClient
        .from("donations")
        .select("recipient_id, recipient_address")
        .eq("chain_family", "bitcoin")
        .in("recipient_id", knownUserIds)
        .not("recipient_address", "is", null)
        .limit(10000);
      if (historyErr) console.warn("[BTC_SCAN] known-address history load failed:", historyErr.message);
      for (const row of historyRows || []) {
        if (row.recipient_id) addKnown(row.recipient_id as string, row.recipient_address as string);
      }
      const { data: ownershipRows, error: ownershipErr } = await adminClient
        .from("btc_address_ownership_history")
        .select("user_id, address, valid_from")
        .in("user_id", knownUserIds)
        .limit(10000);
      if (ownershipErr) console.warn("[BTC_SCAN] ownership history load failed:", ownershipErr.message);
      for (const row of ownershipRows || []) {
        addKnown(row.user_id as string, row.address as string);
        const addr = normalizeBtcAddr(row.address as string);
        const validFromMs = row.valid_from ? Date.parse(row.valid_from as string) : NaN;
        if (addr && Number.isFinite(validFromMs)) {
          const prev = linkedAtByAddress.get(addr);
          if (prev === undefined || validFromMs < prev) linkedAtByAddress.set(addr, validFromMs);
        }
      }
    } catch (e) {
      // Fail open on the known set only: the 24h historical guard in
      // classifyBtcScannerOutput still blocks old backfills.
      console.warn("[BTC_SCAN] known-address load error:", e);
    }

    // Vòng #23 lớp 1: chiều cao đỉnh chuỗi lấy 1 lần cho cả lượt quét để
    // tính số xác nhận thật của từng giao dịch theo chính sách giá trị.
    // Không lấy được đỉnh chuỗi thì tipHeight = null: quà cần hơn 1 xác
    // nhận sẽ ghi pending (fail-closed), quà nhỏ dưới 0.01 BTC vẫn
    // confirmed như trước vì bộ lọc đã đòi giao dịch nằm trong block.
    const tipRaw = await fetchJsonWithFallback("/blocks/tip/height");
    const tipHeight = typeof tipRaw === "number" ? tipRaw : null;
    const detectedAt = new Date().toISOString();
    if (tipHeight === null) {
      console.warn("[BTC_SCAN] tip height unavailable; gifts needing >1 confirmation will be recorded pending");
    }

    let totalNewTransfers = 0;
    let totalSilentHistorical = 0;
    let totalSkippedSelfTransfer = 0;

    // Process each profile (batch 10 at a time to respect rate limits)
    const batchSize = 10;
    for (let i = 0; i < profiles.length; i += batchSize) {
      const batch = profiles.slice(i, i + batchSize);

      for (const profile of batch) {
        if (!profile.btc_address) continue;
        const castProfile = profile as typeof profile & { btc_address: string };
        const myAddr = normalizeBtcAddr(castProfile.btc_address);
        const userRegTime = new Date(profile.created_at).getTime();

        // Throttle: Mempool free tier ~3 req/s → 350ms giữa các user
        await sleep(350);

        // Fetch tx history cho địa chỉ chính + mọi địa chỉ HD aux đã học của user.
        // Hợp nhất theo txid để không xử lý trùng.
        const allAddrsToScan = [castProfile.btc_address, ...(auxByUser.get(profile.id) || [])];
        const seenTxIds = new Set<string>();
        const txs: MempoolTx[] = [];
        const myAddrSet = new Set<string>(allAddrsToScan.map(a => normalizeBtcAddr(a)));
        for (const addr of allAddrsToScan) {
          const t = await fetchBtcTxHistory(addr, fullHistory);
          for (const tx of t) {
            if (seenTxIds.has(tx.txid)) continue;
            seenTxIds.add(tx.txid);
            txs.push(tx);
          }
          await sleep(250);
        }
        if (txs.length === 0) continue;

        // Filter: confirmed. Khi fullHistory=true, KHÔNG lọc theo userRegTime
        // để backfill được mọi giao dịch quá khứ trên on-chain vào lịch sử
        // ví thầm lặng. Round #29: full_history chỉ mở rộng phạm vi fetch;
        // classifyBtcScannerOutput vẫn chặn quà/hiệu ứng/Honor cho giao
        // dịch cũ hơn cửa sổ 24 giờ, trước lúc gắn địa chỉ, tự chuyển,
        // hoặc đã bị tombstone.
        const confirmedTxs = txs.filter(tx => {
          if (!tx.status.confirmed) return false;
          if (!tx.status.block_time) return false;
          if (fullHistory) return true;
          const txTime = tx.status.block_time * 1000;
          return txTime >= userRegTime;
        });

        if (confirmedTxs.length === 0) continue;

        // Check existing tx_hashes for THIS user (allow same tx_hash for different recipients)
        const txIds = confirmedTxs.map(tx => tx.txid);
        const { data: existingDonations } = await adminClient
          .from("donations")
          .select("id, tx_hash, recipient_id, leaderboard_eligibility")
          .in("tx_hash", txIds);
        // Round #29 tombstones: a tx already cleaned up as a
        // self-transfer / hidden misrecord must never be re-recorded
        // or re-celebrated by a later scan.
        const tombstonedTxHashes = new Set<string>();
        for (const d of existingDonations || []) {
          if (d.leaderboard_eligibility === "self_transfer") {
            tombstonedTxHashes.add(String(d.tx_hash).toLowerCase());
          }
        }
        const existingDonationIds = (existingDonations || []).map(d => d.id).filter(Boolean);
        if (existingDonationIds.length > 0) {
          const { data: hiddenRows, error: hiddenErr } = await adminClient
            .from("hidden_misrecorded_donations")
            .select("donation_id")
            .in("donation_id", existingDonationIds);
          if (hiddenErr) {
            console.warn("[BTC_SCAN] hidden_misrecorded_donations load failed:", hiddenErr.message);
          } else if (hiddenRows && hiddenRows.length > 0) {
            const hiddenIds = new Set(hiddenRows.map(r => r.donation_id as string));
            for (const d of existingDonations || []) {
              if (hiddenIds.has(d.id as string)) {
                tombstonedTxHashes.add(String(d.tx_hash).toLowerCase());
              }
            }
          }
        }
        // Build set of "tx_hash__recipient_id" to allow multi-recipient
        const existingDonationKeys = new Set(
          (existingDonations || []).map(d => `${d.tx_hash}__${d.recipient_id}`)
        );
        // Also track which tx_hashes have ANY record for this user as sender
        const existingSenderKeys = new Set(
          (existingDonations || [])
            .filter(d => d.recipient_id === profile.id)
            .map(d => d.tx_hash)
        );

        // Round #29: silent historical rows already in wallet history
        // are skipped quietly on later scans (no log spam every cron).
        const { data: existingWalletRows } = await adminClient
          .from("wallet_transfers")
          .select("tx_hash")
          .eq("user_id", profile.id)
          .eq("direction", "in")
          .in("tx_hash", txIds);
        const existingWalletInTxHashes = new Set(
          (existingWalletRows || []).map(w => String(w.tx_hash).toLowerCase()),
        );

        // Don't filter newTxs by existingSet — filter per-output instead
        const newTxs = confirmedTxs;

        const donationsToInsert: Record<string, unknown>[] = [];
        const walletTransfersToInsert: Record<string, unknown>[] = [];
        // Round #29: silent historical rows must not fire connector
        // detection either; they are private wallet history only.
        const silentTxHashes = new Set<string>();

        for (const tx of newTxs) {
          const senderAddr = parseSender(tx);
          const senderNorm = normalizeBtcAddr(senderAddr || "");
          const recipientOutputs = parseRecipientOutputs(tx, senderAddr);
          const feeSats = tx.fee || 0;
          const blockTime = tx.status.block_time ? new Date(tx.status.block_time * 1000).toISOString() : new Date().toISOString();

          // Sender check: dùng TOÀN BỘ input addresses thay vì chỉ vin[0]
          // để tránh "ví ngoài" giả khi ví HD gom từ nhiều input của cùng user.
          const allVinAddrs = new Set<string>();
          for (const v of tx.vin) {
            const a = normalizeBtcAddr(v.prevout?.scriptpubkey_address);
            if (a) allVinAddrs.add(a);
          }
          const isSender = Array.from(allVinAddrs).some(a => myAddrSet.has(a));

          // Shadow-log (Phase 2, chỉ quan sát): so sánh gán sender hiện tại (map btcToProfile)
          // với resolver mới, 1 lần/tx (không lặp theo output).
          if (senderAddr) {
            dispatchBtcResolverShadowLog(adminClient, {
              address: senderAddr,
              rawAddressLegacySide: senderAddr,
              callSite: "scan-btc-transactions:sender",
              legacyUserId: btcToProfile.get(senderNorm)?.id ?? null,
              legacySource: "btcToProfile",
              idempotencyKey: `scan-btc-transactions:sender:${tx.txid}:${senderNorm}`,
              createdBy: "scan-btc-transactions",
              eventAt: blockTime,
              txHash: tx.txid,
            });
          }

          // === HD AUTO-DISCOVERY ĐÃ TẮT (12/06/2026) ===
          // Trước đây heuristic hd_change_auto/hd_input_back tự gán địa chỉ lạ thành "ví của user",
          // gây sự cố hiển thị sai sender/recipient trong lịch sử BTC (xem audit
          // btc_aux_misattribution_audit_20260612). Hiện chỉ chấp nhận aux verified=true
          // do user/admin xác nhận thủ công. KHÔNG còn auto-insert ở scanner.


          for (const output of recipientOutputs) {
            const recipientNorm = normalizeBtcAddr(output.address);
            const isRecipient = myAddrSet.has(recipientNorm);

            // Skip if user is neither sender nor recipient of this output
            if (!isSender && !isRecipient) continue;

            const matchedSenderProfile = btcToProfile.get(senderNorm);
            const matchedRecipientProfile = btcToProfile.get(recipientNorm);

            dispatchBtcResolverShadowLog(adminClient, {
              address: output.address,
              rawAddressLegacySide: output.address,
              callSite: "scan-btc-transactions:recipient",
              legacyUserId: matchedRecipientProfile?.id ?? null,
              legacySource: "btcToProfile",
              idempotencyKey: `scan-btc-transactions:recipient:${tx.txid}:${recipientNorm}`,
              createdBy: "scan-btc-transactions",
              eventAt: blockTime,
              txHash: tx.txid,
            });

            // Skip if this specific tx_hash + recipient already exists in DB
            const donationDedupKey = `${tx.txid}__${matchedRecipientProfile?.id || ""}`;
            if (existingDonationKeys.has(donationDedupKey)) continue;

            const amount = satsToBtc(output.valueSat);
            const numAmount = parseFloat(amount);

            // Skip dust amounts
            if (numAmount < 0.00001) continue;

            // Skip change-to-self (sender và recipient cùng 1 user → đây là output change của ví HD,
            // không phải donation/transfer thật sự).
            if (matchedSenderProfile && matchedRecipientProfile && matchedSenderProfile.id === matchedRecipientProfile.id) continue;

            // Round #29 guard (see btcScannerGuard.ts): tombstoned txs
            // and self-transfers from any known address of the
            // recipient are skipped entirely; historical txs (older
            // than 24h, before address link, before profile) are
            // recorded silently as wallet history only - no donation
            // row, so no post/message/notification/Honor. Recent real
            // gifts keep round #28 immediate effects unchanged.
            const recipientProfileId = matchedRecipientProfile?.id
              ?? (isRecipient ? profile.id : null);
            const verdict = classifyBtcScannerOutput({
              nowMs: Date.now(),
              blockTimeMs: (tx.status.block_time ?? 0) * 1000,
              senderAddresses: Array.from(allVinAddrs),
              recipientKnownAddresses: recipientProfileId
                ? (knownAddrsByUser.get(recipientProfileId) ?? new Set<string>())
                : new Set<string>(),
              recipientLinkedAtMs: linkedAtByAddress.get(recipientNorm) ?? null,
              recipientProfileCreatedAtMs: matchedRecipientProfile
                ? Date.parse(matchedRecipientProfile.created_at)
                : null,
              tombstoned: tombstonedTxHashes.has(tx.txid.toLowerCase()),
            });
            if (verdict.action === "skip_tombstone" || verdict.action === "skip_self_transfer") {
              if (verdict.action === "skip_self_transfer") totalSkippedSelfTransfer += 1;
              console.log(
                `[BTC_SCAN] ${verdict.action} tx=${tx.txid} recipient=${recipientProfileId ?? "?"} reason=${verdict.reason}`,
              );
              continue;
            }
            const silentHistorical = verdict.action === "silent_history";
            if (silentHistorical && isRecipient
              && existingWalletInTxHashes.has(tx.txid.toLowerCase())) {
              continue;
            }
            if (silentHistorical) {
              silentTxHashes.add(tx.txid);
              totalSilentHistorical += 1;
              console.log(
                `[BTC_SCAN] silent_history tx=${tx.txid} recipient=${recipientProfileId ?? "?"} reason=${verdict.reason} block_time=${blockTime}`,
              );
            }

            const isRecognizedByFun = !!matchedSenderProfile && !!matchedRecipientProfile;

            // Vòng #23 lớp 1: chính sách xác nhận theo giá trị áp dụng cả ở
            // lượt quét chính, không chỉ ở record-donation. Chưa đủ xác
            // nhận (hoặc không biết đỉnh chuỗi mà quà cần hơn 1 xác nhận)
            // thì ghi pending, confirmed_at null; promotePendingBtcDonations
            // chuyển confirmed + tạo bài đăng/thông báo khi đủ xác nhận.
            const requiredConfirmations = requiredBtcConfirmations(numAmount);
            const confirmations = tipHeight !== null && tx.status.block_height
              ? Math.max(MIN_CONFIRMATIONS, tipHeight - tx.status.block_height + 1)
              : MIN_CONFIRMATIONS;
            const isPendingDonation = requiredConfirmations > 1
              && (tipHeight === null || !tx.status.block_height || confirmations < requiredConfirmations);
            const donationStatus = isPendingDonation ? "pending" : "confirmed";
            const donationConfirmedAt = isPendingDonation ? null : blockTime;
            // Quà pending lấy thời điểm phát hiện làm created_at để mốc hết
            // hạn 72 giờ của bước chuyển confirmed tính từ lúc ghi nhận.
            const donationCreatedAt = isPendingDonation ? detectedAt : blockTime;

            // Determine direction for wallet_transfers
            const direction = isSender ? "out" : "in";
            const counterpartyAddr = isSender ? output.address : (senderAddr || "");

            // Create donation record (for FUN-recognized transfers).
            // Round #29: silent historical txs never create a donation
            // row, so they cannot gain effects or Honor later.
            if (!silentHistorical && isRecognizedByFun) {
              donationsToInsert.push({
                sender_id: matchedSenderProfile!.id,
                sender_address: senderAddr,
                recipient_id: matchedRecipientProfile!.id,
                recipient_address: output.address,
                amount,
                token_symbol: "BTC",
                token_address: null,
                chain_id: BTC_CHAIN_ID,
                chain_family: "bitcoin",
                tx_hash: tx.txid,
                status: donationStatus,
                confirmed_at: donationConfirmedAt,
                created_at: donationCreatedAt,
                is_external: false,
                fee: satsToBtc(feeSats),
                confirmations,
                block_height: tx.status.block_height || null,
                card_theme: "celebration",
                card_sound: "rich-1",
                message: null,
                light_score_earned: 0,
                metadata: {
                  chain_family: "bitcoin",
                  sender_name: matchedSenderProfile!.display_name || matchedSenderProfile!.username,
                  recipient_name: matchedRecipientProfile!.display_name || matchedRecipientProfile!.username,
                  sender_verified: true,
                  required_confirmations: requiredConfirmations,
                  detected_at: detectedAt,
                  source: "scan-btc-transactions",
                },
              });
            } else if (!silentHistorical && isRecipient && matchedRecipientProfile && !matchedSenderProfile) {
              // External wallet → FUN user: create donation with is_external: true
              donationsToInsert.push({
                sender_id: null,
                sender_address: senderAddr,
                recipient_id: matchedRecipientProfile.id,
                recipient_address: output.address,
                amount,
                token_symbol: "BTC",
                token_address: null,
                chain_id: BTC_CHAIN_ID,
                chain_family: "bitcoin",
                tx_hash: tx.txid,
                status: donationStatus,
                confirmed_at: donationConfirmedAt,
                created_at: donationCreatedAt,
                is_external: true,
                fee: satsToBtc(feeSats),
                confirmations,
                block_height: tx.status.block_height || null,
                card_theme: "celebration",
                card_sound: "rich-1",
                message: null,
                light_score_earned: 0,
                metadata: {
                  chain_family: "bitcoin",
                  is_external: true,
                  sender_address: senderAddr,
                  sender_name: "Ví ngoài",
                  recipient_name: matchedRecipientProfile.display_name || matchedRecipientProfile.username,
                  sender_verified: false,
                  required_confirmations: requiredConfirmations,
                  detected_at: detectedAt,
                  source: "scan-btc-transactions",
                },
              });
            }

            // Create wallet_transfer record for history.
            // QUY TẮC (cập nhật 11/06/2026):
            // - Nếu CẢ sender VÀ recipient đều là user nội bộ FUN (`isRecognizedByFun`)
            //   thì donation đã thay thế đầy đủ — KHÔNG ghi wallet_transfer (tránh
            //   trùng lặp + tránh badge "Ví ngoài" sai cho lệnh nội bộ → nội bộ,
            //   ví dụ các tx BTC từ ví FATHER `bc1qgxf7...`).
            // - Khi user là sender mà recipient là ví ngoài: KHÔNG ghi (output này
            //   thường là change-address của ví HD → cộng nhầm số đã gửi).
            // - Khi user là recipient nhận từ ví ngoài: GHI `in` để có lịch sử
            //   "Nhận ví ngoài".
            const shouldRecordTransfer = isRecipient && (!isRecognizedByFun || silentHistorical);
            if (shouldRecordTransfer) {
              walletTransfersToInsert.push({
                user_id: profile.id,
                tx_hash: tx.txid,
                direction: silentHistorical ? "in" : direction,
                token_symbol: "BTC",
                token_address: null,
                amount,
                counterparty_address: counterpartyAddr,
                chain_id: BTC_CHAIN_ID,
                chain_family: "bitcoin",
                fee: satsToBtc(feeSats),
                confirmations,
                status: silentHistorical ? "confirmed" : donationStatus,
                created_at: blockTime,
              });
            }
          }
        }

        // Insert donations
        if (donationsToInsert.length > 0) {
          // Deduplicate by tx_hash + recipient_id (one TX can have multiple recipients)
          const dedupKey = (d: Record<string, unknown>) => `${d.tx_hash}__${d.recipient_id}`;
          const dedupedDonations = Array.from(
            new Map(donationsToInsert.map(d => [dedupKey(d), d])).values()
          );

          const { data: inserted, error: insertErr } = await adminClient
            .from("donations")
            .insert(dedupedDonations)
            .select("id, tx_hash, sender_id, recipient_id, amount, token_symbol");

          if (insertErr) {
            console.error("BTC donations insert error:", insertErr);
          } else {
            totalNewTransfers += (inserted || []).length;
            console.log(`Inserted ${(inserted || []).length} BTC donations for user ${profile.username}`);

            // Vòng #28: mọi quà vừa ghi, kể cả còn chờ xác nhận nội bộ,
            // đều có ngay bài đăng chúc mừng, tin nhắn và thông báo qua
            // helper chung idempotent. Điểm sáng của scanner luôn 0 và
            // bảng vinh danh chỉ tính quà confirmed.
            const pendingCount = dedupedDonations.filter(d => d.status === "pending").length;
            if (pendingCount > 0) {
              console.log(`Recorded ${pendingCount} BTC donations pending confirmation for user ${profile.username}`);
            }
            for (const row of inserted || []) {
              await ensureBtcGiftEffects(adminClient, row.id);
            }
          }
        }

        // Insert wallet_transfers (dedup by tx_hash + user_id + direction)
        if (walletTransfersToInsert.length > 0) {
          const wtTxHashes = walletTransfersToInsert.map(w => w.tx_hash as string);
          const { data: existingWt } = await adminClient
            .from("wallet_transfers")
            .select("tx_hash, direction")
            .in("tx_hash", wtTxHashes)
            .eq("user_id", profile.id);
          const existingWtSet = new Set((existingWt || []).map(w => `${w.tx_hash}__${w.direction}`));
          const newWt = walletTransfersToInsert.filter(w => !existingWtSet.has(`${w.tx_hash}__${w.direction}`));

          if (newWt.length > 0) {
            const { error: wtErr } = await adminClient.from("wallet_transfers").insert(newWt);
            if (wtErr) console.error("BTC wallet_transfers error:", wtErr);
            else console.log(`Inserted ${newWt.length} BTC wallet_transfers for ${profile.username}`);

            // === Connector detect (BTC, fire-and-forget, only "in" direction) ===
            try {
              const supaUrl = Deno.env.get("SUPABASE_URL")!;
              const svcKey = (Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
              for (const w of newWt) {
                if ((w as any).direction !== "in") continue;
                // Round #29: silent historical history never fires
                // connector detection.
                if (silentTxHashes.has((w as any).tx_hash)) continue;
                fetch(`${supaUrl}/functions/v1/pplp-connector-detect`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json", "Authorization": `Bearer ${svcKey}` },
                  body: JSON.stringify({
                    tx_hash: (w as any).tx_hash,
                    chain: "BTC",
                    token_symbol: "BTC",
                    amount: (w as any).amount,
                    from_address: (w as any).counterparty_address,
                    to_address: (profile as any).btc_native_address ?? (profile as any).custodial_wallet_address ?? "",
                  }),
                }).catch(e => console.warn("connector-detect BTC call failed:", e?.message ?? e));
              }
            } catch (e) {
              console.warn("connector hook BTC error:", e);
            }
          }
        }

        // Small delay between users to respect rate limits
        await new Promise(r => setTimeout(r, 200));
      }
    }

    return new Response(
      JSON.stringify({
        scanned: profiles.length,
        newTransfers: totalNewTransfers,
        silentHistorical: totalSilentHistorical,
        skippedSelfTransfer: totalSkippedSelfTransfer,
        message: totalNewTransfers > 0
          ? `Tìm thấy ${totalNewTransfers} giao dịch BTC mới`
          : "Không có giao dịch BTC mới",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("scan-btc-transactions error:", error);
    const msg = error instanceof Error ? error.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
