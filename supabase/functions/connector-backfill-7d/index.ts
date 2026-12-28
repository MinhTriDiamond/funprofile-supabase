// Connector Backfill — quét donations confirmed, tìm quà đủ điều kiện đầu
// tiên trong 48 giờ sau khi tạo tài khoản cho mỗi user.
//
// - scope "days" (mặc định 7, tối đa 30) hoặc "all_time" (toàn bộ lịch sử
//   FUN.Rich từ đầu tới nay, theo yêu cầu của Ái Vân 28/12/2026).
// - dry_run mặc định TRUE: chỉ báo cáo, không ghi link/điểm/thông báo.
//   Báo cáo gồm tổng ứng viên, số theo từng Connector, khoảng ngày, mẫu
//   (luôn kèm @angelaivan -> @nguyenductung nếu có), loại trừ kèm lý do,
//   cờ bằng chứng yếu, tác động Light Score và kế hoạch đường lui.
// - Ghi thật cần dry_run=false + confirm_write=true (admin). Ứng viên
//   bằng chứng yếu (quà ghi trong app, donation không có địa chỉ ví để
//   đối chiếu on-chain) chỉ được ghi khi confirm_unverified=true sau khi
//   admin/bé Trí đã kiểm chứng mẫu giao dịch. Ứng viên đáng ngờ (sai mã
//   giao dịch, địa chỉ không thuộc hồ sơ, cờ external/fake, hồ sơ bị cấm)
//   không bao giờ vào tập ghi.
// - Idempotent: unique new_user_id + (tx_hash, log_index), điểm cộng một
//   lần theo link_id (xem _shared/connectorDetect.ts). Chạy lại an toàn.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { detectConnector } from "../_shared/connectorDetect.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// deno-lint-ignore no-explicit-any
type Client = any;

const norm = (a: string | null | undefined) => (a ? a.trim().toLowerCase() : "");

async function fetchAll(
  admin: Client,
  table: string,
  select: string,
  orderColumn: string,
  // deno-lint-ignore no-explicit-any
  apply?: (q: any) => any,
): Promise<any[]> {
  const rows: any[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    let query = admin.from(table).select(select)
      .order(orderColumn, { ascending: true })
      .range(from, from + pageSize - 1);
    if (apply) query = apply(query);
    const { data, error } = await query;
    if (error) throw new Error(`${table} query error: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

function profileWallets(p: any): string[] {
  if (!p) return [];
  return [
    p.custodial_wallet_address,
    p.wallet_address,
    p.external_wallet_address,
    p.public_wallet_address,
    p.btc_address,
  ].map(norm).filter(Boolean);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    // Secret/service-key caller (như bản Dashboard đang chạy 28/12/2026):
    // bearer hoặc apikey trùng SUPABASE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY
    // thì coi là admin hệ thống, bỏ qua getUser/has_role.
    const presentedKey = (authHeader?.replace(/^Bearer\s+/i, "") ??
      req.headers.get("apikey") ?? "").trim();
    const secretKeys = [
      Deno.env.get("SUPABASE_SECRET_KEY"),
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    ].filter(Boolean) as string[];
    const isSecretCaller = presentedKey.length > 0 &&
      secretKeys.includes(presentedKey);
    if (!authHeader && !isSecretCaller) {
      return json({ ok: false, reason: "missing_auth" }, 401);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SUPABASE_SECRET_KEY") ??
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
      { auth: { persistSession: false } },
    );
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
        Deno.env.get("SUPABASE_ANON_KEY"))!,
      {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false },
      },
    );
    let adminId: string | null = null;
    if (!isSecretCaller) {
      const { data: userRes } = await userClient.auth.getUser();
      adminId = userRes?.user?.id ?? null;
      if (!adminId) return json({ ok: false, reason: "invalid_token" }, 401);
      const { data: isAdmin } = await admin.rpc("has_role", {
        _user_id: adminId,
        _role: "admin",
      });
      if (!isAdmin) return json({ ok: false, reason: "forbidden" }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const dryRun: boolean = body?.dry_run !== false; // mặc định dry-run
    const scope: string = body?.scope === "all_time" ? "all_time" : "days";
    const days: number = Math.min(Math.max(Number(body?.days ?? 7), 1), 30);
    const sinceIso = scope === "all_time"
      ? null
      : new Date(Date.now() - days * 86400_000).toISOString();
    if (!dryRun && body?.confirm_write !== true) {
      return json({
        ok: false,
        reason: "confirm_write_required",
        message:
          "Chạy dry_run trước, xem báo cáo, rồi gọi lại với dry_run=false và confirm_write=true.",
      }, 400);
    }
    const confirmUnverified = body?.confirm_unverified === true;
    // Mỗi đợt ghi tối đa 25 mối (tránh timeout 150s như lần chạy 28/12);
    // gọi lặp lại tới khi remaining_candidates = 0.
    const limit: number = Math.min(
      Math.max(Number(body?.limit ?? 25) || 25, 1),
      25,
    );

    const { data: cfgRows } = await admin.from("connector_config")
      .select("key,value");
    const cfg = Object.fromEntries(
      (cfgRows ?? []).map((r: any) => [r.key, r.value]),
    );
    if (cfg.enabled === false) return json({ ok: false, reason: "disabled" });
    const minAmounts = cfg.min_amounts ?? {};
    const whitelist: string[] = cfg.whitelist_tokens ?? [];
    const minTC = Number(cfg.min_tc ?? 0.15);
    const baseScore = Number(cfg.base_score ?? 10);
    const windowHours = Number(cfg.window_hours ?? 48);

    const [profiles, existingLinks, trustRows, donations] = await Promise.all([
      fetchAll(
        admin,
        "profiles",
        "id,username,created_at,is_banned,custodial_wallet_address,wallet_address,external_wallet_address,public_wallet_address,btc_address",
        "created_at",
      ),
      fetchAll(
        admin,
        "connector_links",
        "id,new_user_id,connector_user_id,status,tx_hash",
        "created_at",
      ),
      fetchAll(
        admin,
        "identity_trust_scores",
        "user_id,trust_confidence,sybil_flag",
        "user_id",
      ).catch(() => []),
      fetchAll(
        admin,
        "donations",
        "id,sender_id,recipient_id,amount,token_symbol,chain_id,tx_hash,status,sender_address,recipient_address,is_external,leaderboard_eligibility,confirmed_at,created_at,metadata",
        "created_at",
        // deno-lint-ignore no-explicit-any
        (q: any) => {
          q = q.eq("status", "confirmed");
          if (sinceIso) q = q.gte("created_at", sinceIso);
          return q;
        },
      ),
    ]);

    const profileById = new Map(profiles.map((p) => [p.id, p]));
    const trustById = new Map(trustRows.map((t) => [t.user_id, t]));
    const alreadyLinked = new Set(existingLinks.map((l) => l.new_user_id));

    const excluded: Record<string, number> = {};
    const exclude = (reason: string) => {
      excluded[reason] = (excluded[reason] ?? 0) + 1;
    };
    interface Candidate {
      new_user_id: string;
      new_username: string | null;
      connector_user_id: string;
      connector_username: string | null;
      tx_hash: string;
      token_symbol: string;
      amount: number;
      occurred_at: string;
      evidence: string;
      flags: string[];
      donation_id: string;
    }
    const candidates: Candidate[] = [];
    const candidateUsers = new Set<string>();
    let scanned = 0;
    let firstDonationAt: string | null = null;
    let lastDonationAt: string | null = null;

    const sorted = [...donations].sort((a, b) => {
      const ta = new Date(a.confirmed_at ?? a.created_at).getTime();
      const tb = new Date(b.confirmed_at ?? b.created_at).getTime();
      return ta - tb || String(a.id).localeCompare(String(b.id));
    });

    for (const d of sorted) {
      const occurredIso = d.confirmed_at ?? d.created_at;
      const occurredMs = new Date(occurredIso).getTime();
      if (sinceIso && occurredMs < new Date(sinceIso).getTime()) continue;
      scanned++;
      if (!firstDonationAt) firstDonationAt = occurredIso;
      lastDonationAt = occurredIso;

      const recipient = profileById.get(d.recipient_id);
      if (!recipient) { exclude("no_recipient_profile"); continue; }
      if (!d.sender_id) { exclude("external_no_sender_profile"); continue; }
      const sender = profileById.get(d.sender_id);
      if (!sender) { exclude("no_sender_profile"); continue; }
      if (d.sender_id === d.recipient_id) { exclude("self_gift"); continue; }

      const symbol = String(d.token_symbol || "").toUpperCase();
      if (whitelist.length && !whitelist.includes(symbol)) {
        exclude("token_not_whitelisted");
        continue;
      }
      const amt = Number(d.amount);
      const minAmt = Number(minAmounts[symbol] ?? Infinity);
      if (!isFinite(amt) || amt < minAmt) {
        exclude("amount_below_min");
        continue;
      }

      const txHash = String(d.tx_hash ?? "").trim();
      const txValid = symbol === "BTC"
        ? /^[0-9a-fA-F]{64}$/.test(txHash)
        : /^0x[0-9a-fA-F]{64}$/.test(txHash);
      if (!txValid) { exclude("invalid_tx_hash"); continue; }

      const createdMs = new Date(recipient.created_at).getTime();
      if (occurredMs < createdMs) { exclude("before_account_creation"); continue; }
      if (occurredMs > createdMs + windowHours * 3600_000) {
        exclude("after_48h_window");
        continue;
      }
      if (alreadyLinked.has(d.recipient_id)) {
        exclude("already_matched_existing_link");
        continue;
      }
      if (candidateUsers.has(d.recipient_id)) {
        exclude("duplicate_after_first_qualifying");
        continue;
      }
      if (sender.is_banned || recipient.is_banned) {
        exclude("banned_profile");
        continue;
      }
      const meta = (d.metadata ?? {}) as Record<string, unknown>;
      if (
        d.is_external === true ||
        d.leaderboard_eligibility === "external_excluded" ||
        meta.fake === true || meta.suspicious === true ||
        meta.tombstone === true
      ) {
        exclude("suspicious_donation_flag");
        continue;
      }
      const trust = trustById.get(d.sender_id);
      if (trust?.sybil_flag) { exclude("connector_sybil_flagged"); continue; }
      if (trust && Number(trust.trust_confidence ?? 0) < minTC) {
        exclude("connector_low_tc");
        continue;
      }

      // Bằng chứng on-chain: địa chỉ trong donation có thuộc hồ sơ không.
      const fromAddr = norm(d.sender_address);
      const toAddr = norm(d.recipient_address);
      const flags: string[] = [];
      let evidence = "in_app_unverified_addresses";
      if (fromAddr && toAddr) {
        const fromOk = profileWallets(sender).includes(fromAddr);
        const toOk = profileWallets(recipient).includes(toAddr);
        if (symbol !== "BTC" && (!fromOk || !toOk)) {
          exclude("address_not_owned_by_profile");
          continue;
        }
        evidence = fromOk && toOk
          ? "verified_addresses"
          : "btc_addresses_partially_verified";
        if (!fromOk || !toOk) flags.push("btc_aux_address_not_on_profile");
      } else if (
        meta.auto_scanned === true ||
        String(meta.source ?? "").includes("scan") ||
        String(meta.source ?? "").includes("reconciliation")
      ) {
        evidence = "scanner_sourced";
      } else {
        flags.push("donation_has_no_addresses_admin_must_verify_tx");
      }

      candidateUsers.add(d.recipient_id);
      candidates.push({
        new_user_id: d.recipient_id,
        new_username: recipient.username ?? null,
        connector_user_id: d.sender_id,
        connector_username: sender.username ?? null,
        tx_hash: txHash,
        token_symbol: symbol,
        amount: amt,
        occurred_at: occurredIso,
        evidence,
        flags,
        donation_id: d.id,
      });
    }

    const perConnector = new Map<string, { username: string | null; count: number }>();
    for (const c of candidates) {
      const prev = perConnector.get(c.connector_user_id) ??
        { username: c.connector_username, count: 0 };
      prev.count++;
      perConnector.set(c.connector_user_id, prev);
    }
    const perConnectorList = [...perConnector.entries()]
      .map(([user_id, v]) => ({
        user_id,
        username: v.username,
        connections: v.count,
        light_score_delta: v.count * baseScore,
      }))
      .sort((a, b) => b.connections - a.connections);
    const unverified = candidates.filter(
      (c) => c.evidence === "in_app_unverified_addresses",
    );
    const sampleCase = candidates.find(
      (c) =>
        c.connector_username === "angelaivan" &&
        c.new_username === "nguyenductung",
    ) ?? null;
    const samples = candidates.slice(0, 20);
    if (
      sampleCase &&
      !samples.some((c) => c.donation_id === sampleCase.donation_id)
    ) {
      samples.push(sampleCase);
    }

    const report = {
      scope,
      days: scope === "days" ? days : null,
      since: sinceIso,
      date_range: { first_donation_at: firstDonationAt, last_donation_at: lastDonationAt },
      scanned_confirmed_donations: scanned,
      existing_links: existingLinks.length,
      candidate_links: candidates.length,
      candidate_evidence: {
        verified_addresses: candidates.filter((c) => c.evidence === "verified_addresses").length,
        scanner_sourced: candidates.filter((c) => c.evidence === "scanner_sourced").length,
        btc_addresses_partially_verified: candidates.filter((c) => c.evidence === "btc_addresses_partially_verified").length,
        in_app_unverified_addresses: unverified.length,
      },
      per_connector: perConnectorList,
      light_score_impact: {
        base_score_per_link: baseScore,
        total_delta: candidates.length * baseScore,
        top_changes: perConnectorList.slice(0, 20),
      },
      sample_case_angelaivan_to_nguyenductung: sampleCase,
      samples,
      excluded,
      admin_must_verify_before_write: [
        "Mẫu giao dịch in_app_unverified_addresses trên blockchain (tx tồn tại, đúng người gửi/nhận/số tiền) trước khi bật confirm_unverified.",
        "Các trường hợp bị loại vì cờ đáng ngờ/địa chỉ không thuộc hồ sơ nếu muốn xét riêng bằng đường admin revert/manual.",
        "Tổng số ứng viên và tác động Light Score so với kỳ vọng của bé Ái Vân + bé Trí.",
      ],
      rollback_plan:
        "Link tạo sai: dùng connector-admin-revert (không mở lại cửa sổ 48 giờ, hoàn điểm theo RPC). Chạy lại backfill an toàn nhờ unique new_user_id/(tx_hash,log_index) và điểm theo link_id. Trước khi ghi thật nên chụp counts connector_links/light_actions để đối chiếu.",
    };

    if (dryRun) {
      await admin.from("connector_admin_audit").insert({
        admin_id: adminId,
        action: "backfill_run",
        reason: "dry_run",
        metadata: {
          scope,
          days: report.days,
          scanned,
          candidate_links: candidates.length,
          unverified: unverified.length,
          excluded,
        },
      }).then(() => null, () => null);
      return json({ ok: true, dry_run: true, report });
    }

    // === Ghi thật (admin đã confirm_write) ===
    let created = 0;
    let alreadyMatched = 0;
    let skippedUnverified = 0;
    let errors = 0;
    const createdFor: string[] = [];
    const batch = candidates.slice(0, limit);
    for (const c of batch) {
      if (
        c.evidence === "in_app_unverified_addresses" && !confirmUnverified
      ) {
        skippedUnverified++;
        continue;
      }
      const result = await detectConnector(admin, {
        tx_hash: c.tx_hash,
        chain: c.token_symbol === "BTC" ? "BTC" : "BSC",
        token_symbol: c.token_symbol,
        amount: c.amount,
        sender_id: c.connector_user_id,
        recipient_id: c.new_user_id,
        occurred_at: c.occurred_at,
        account_creation_window: true,
        notify: false,
        source: `connector-backfill-${scope}`,
      });
      if (result.ok) {
        created++;
        createdFor.push(c.new_user_id);
      } else if (String(result.reason ?? "").startsWith("already_")) {
        alreadyMatched++;
      } else {
        errors++;
        console.error("[connector-backfill] candidate failed", c.tx_hash, result);
      }
    }

    if (createdFor.length > 0) {
      const notiRows = createdFor.map((userId) => ({
        user_id: userId,
        type: "connector_backfilled",
        title: "🌟 Connector của bạn vừa được ghi nhận",
        message:
          "Hệ thống vừa hoàn tất việc ghi nhận lại Connector chính thức cho bạn từ món quà đầu tiên trong 48 giờ đầu.",
        metadata: { backfilled: true, scope },
      }));
      for (let i = 0; i < notiRows.length; i += 100) {
        await admin.from("notifications").insert(notiRows.slice(i, i + 100))
          .then(() => null, () => null);
      }
    }

    await admin.from("connector_admin_audit").insert({
      admin_id: adminId,
      action: "backfill_run",
      reason: "execute",
      metadata: {
        scope,
        days: report.days,
        scanned,
        candidate_links: candidates.length,
        processed_this_run: batch.length,
        remaining_candidates: candidates.length - batch.length,
        created,
        already_matched: alreadyMatched,
        skipped_unverified: skippedUnverified,
        errors,
        excluded,
      },
    }).then(() => null, () => null);

    return json({
      ok: true,
      dry_run: false,
      candidate_links: candidates.length,
      processed_this_run: batch.length,
      remaining_candidates: candidates.length - batch.length,
      created,
      already_matched: alreadyMatched,
      skipped_unverified: skippedUnverified,
      errors,
      notified_users: createdFor.length,
      report,
    });
  } catch (e) {
    return json({ ok: false, reason: "exception", error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
