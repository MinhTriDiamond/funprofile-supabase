// connectorDetect.ts — Ghi nhận Connector (First On-chain Giver) dùng chung.
//
// Một chỗ duy nhất quyết định luật Connector cho mọi đường ghi quà:
// record-donation (quà trong app), auto/fast scan, scanner ticks qua
// ingestTransfer, wallet reconciliation, pplp-connector-detect và
// connector-backfill-7d. Luật giữ nguyên từ hệ Connector hiện có:
// - một Connector chính thức duy nhất cho mỗi user mới
//   (unique new_user_id + unique (tx_hash, log_index) ở DB);
// - quà on-chain đủ điều kiện ĐẦU TIÊN trong cửa sổ 48 giờ;
// - whitelist token + mức tối thiểu + Trust Confidence từ connector_config;
// - Light Score base cộng đúng một lần theo link_id.
//
// Idempotent: gọi lại với cùng tx/user không tạo link thứ hai và không
// cộng điểm lần hai. Nếu lần gọi trước tạo được link nhưng cộng điểm lỗi,
// lần gọi sau (already_matched) sẽ kiểm tra light_actions theo link_id và
// chỉ cộng bù khi thật sự chưa có.
//
// Fail-safe cho đường ghi quà: dùng detectConnectorFailSafe() — không bao
// giờ throw, lỗi ghi nhận Connector không làm hỏng việc ghi donation.

// deno-lint-ignore no-explicit-any
type Client = any;

export interface ConnectorDetectInput {
  tx_hash: string;
  chain?: string;
  token_symbol: string;
  amount: number | string;
  amount_usd?: number | null;
  /** Ưu tiên id hồ sơ khi đường ghi đã biết chắc người tặng/người nhận. */
  sender_id?: string | null;
  recipient_id?: string | null;
  from_address?: string | null;
  to_address?: string | null;
  block_number?: number;
  tx_index?: number;
  log_index?: number;
  /** Thời điểm giao dịch thật (ISO). Mặc định: hiện tại. */
  occurred_at?: string | null;
  /** Chỉ kiểm tra, không ghi link/điểm/thông báo/cửa sổ. */
  dry_run?: boolean;
  /** Gửi thông báo cho hai phía khi tạo link mới. Mặc định true. */
  notify?: boolean;
  /**
   * Backfill lịch sử: cửa sổ tính từ lúc tạo tài khoản (profiles.created_at
   * + 48 giờ) thay vì opened_at của connector_windows (có thể mở muộn khi
   * user gắn ví sau). Đường ghi trực tiếp không dùng cờ này.
   */
  account_creation_window?: boolean;
  source?: string;
}

export interface ConnectorDetectResult {
  ok: boolean;
  reason?: string;
  link_id?: string;
  connector_user_id?: string;
  new_user_id?: string;
  dry_run?: boolean;
  eligible?: boolean;
  score_awarded?: boolean;
  from_address?: string;
  to_address?: string;
  [key: string]: unknown;
}

const PROFILE_WALLET_COLUMNS =
  "id,username,created_at,is_banned,custodial_wallet_address,wallet_address,external_wallet_address,public_wallet_address,btc_address";

function norm(addr: string | null | undefined): string {
  return addr ? addr.trim().toLowerCase() : "";
}

function profileWallets(profile: any): string[] {
  if (!profile) return [];
  return [
    profile.custodial_wallet_address,
    profile.wallet_address,
    profile.external_wallet_address,
    profile.public_wallet_address,
    profile.btc_address,
  ].map(norm).filter(Boolean);
}

async function loadProfile(admin: Client, id: string): Promise<any | null> {
  const { data } = await admin
    .from("profiles")
    .select(PROFILE_WALLET_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  return data ?? null;
}

export async function resolveUserByAddress(
  admin: Client,
  addr: string,
): Promise<string | null> {
  const address = norm(addr);
  if (!address) return null;
  const { data: p } = await admin
    .from("profiles")
    .select("id")
    .or(
      `custodial_wallet_address.eq.${address},wallet_address.eq.${address},external_wallet_address.eq.${address},public_wallet_address.eq.${address},btc_address.eq.${address}`,
    )
    .limit(1)
    .maybeSingle();
  if (p?.id) return p.id;
  const { data: cw } = await admin
    .from("custodial_wallets")
    .select("user_id")
    .eq("wallet_address", address)
    .limit(1)
    .maybeSingle();
  return cw?.user_id ?? null;
}

async function awardBaseScoreOnce(
  admin: Client,
  linkId: string,
  connectorUser: string,
  newUser: string,
  input: ConnectorDetectInput,
  symbol: string,
  amt: number,
  baseScore: number,
): Promise<boolean> {
  // Chỉ cộng khi chưa có light_action nào cho link này. Nếu truy vấn kiểm
  // tra lỗi thì KHÔNG cộng (tránh cộng hai lần); lần gọi sau sẽ thử lại.
  const { data: existing, error: checkError } = await admin
    .from("light_actions")
    .select("id")
    .eq("action_type", "FIRST_GIVER_CONNECTOR")
    .eq("reference_id", linkId)
    .limit(1);
  if (checkError) {
    console.error("[connector] score check error", checkError.message);
    return false;
  }
  if (existing && existing.length > 0) return false;
  // Schema thật production (kiểm chứng 28/12/2026): light_actions không có
  // cột points/metadata; điểm nằm ở base_reward/light_score, chi tiết ở
  // angel_evaluation, chống trùng bằng reference_id = linkId.
  const { error } = await admin.from("light_actions").insert({
    user_id: connectorUser,
    action_type: "FIRST_GIVER_CONNECTOR",
    reference_id: linkId,
    reference_type: "connector_link",
    content_preview: "First Giver Connector",
    base_reward: baseScore,
    quality_score: 1,
    impact_score: 1,
    integrity_score: 1,
    unity_score: 1,
    unity_multiplier: 1,
    light_score: baseScore,
    tx_hash: input.tx_hash,
    angel_evaluation: {
      link_id: linkId,
      new_user_id: newUser,
      tx_hash: input.tx_hash,
      token: symbol,
      amount: amt,
      source: input.source ?? "connector-detect",
    },
    actor_id: newUser,
  });
  if (error) {
    console.error("[connector] score insert error", error.message);
    return false;
  }
  return true;
}

export async function detectConnector(
  admin: Client,
  input: ConnectorDetectInput,
): Promise<ConnectorDetectResult> {
  const dryRun = input.dry_run === true;
  if (!input?.tx_hash || !input?.token_symbol) {
    return { ok: false, reason: "missing_fields", dry_run: dryRun };
  }

  const { data: cfgRows } = await admin
    .from("connector_config")
    .select("key,value");
  const cfg = Object.fromEntries(
    (cfgRows ?? []).map((r: any) => [r.key, r.value]),
  );
  if (cfg.enabled === false) {
    return { ok: false, reason: "disabled", dry_run: dryRun };
  }
  const minAmounts = cfg.min_amounts ?? {};
  const whitelist: string[] = cfg.whitelist_tokens ?? [];
  const minTC = Number(cfg.min_tc ?? 0.15);
  const baseScore = Number(cfg.base_score ?? 10);
  const windowHours = Number(cfg.window_hours ?? 48);

  const symbol = String(input.token_symbol).toUpperCase();
  if (whitelist.length && !whitelist.includes(symbol)) {
    return { ok: false, reason: "token_not_whitelisted", dry_run: dryRun };
  }
  const amt = Number(input.amount);
  const minAmt = Number(minAmounts[symbol] ?? Infinity);
  if (!isFinite(amt) || amt < minAmt) {
    return {
      ok: false,
      reason: "amount_below_min",
      min: minAmt,
      dry_run: dryRun,
    };
  }

  // === Xác định người nhận (user mới) và người tặng (Connector) ===
  let newUser = input.recipient_id ?? null;
  let connectorUser = input.sender_id ?? null;
  if (!newUser && input.to_address) {
    newUser = await resolveUserByAddress(admin, input.to_address);
  }
  if (!newUser) {
    return { ok: false, reason: "to_not_funrich_user", dry_run: dryRun };
  }
  if (!connectorUser && input.from_address) {
    connectorUser = await resolveUserByAddress(admin, input.from_address);
  }
  if (!connectorUser) {
    return { ok: false, reason: "from_external_wallet", dry_run: dryRun };
  }
  if (connectorUser === newUser) {
    return { ok: false, reason: "self_gift", dry_run: dryRun };
  }

  // Hồ sơ hai phía: lấy ví khi donation không ghi địa chỉ, và created_at
  // của người nhận để dựng cửa sổ 48 giờ khi connector_windows còn thiếu.
  const [recipientProfile, senderProfile] = await Promise.all([
    loadProfile(admin, newUser),
    loadProfile(admin, connectorUser),
  ]);
  const fromAddress = norm(input.from_address) ||
    profileWallets(senderProfile)[0] || "";
  const toAddress = norm(input.to_address) ||
    profileWallets(recipientProfile)[0] || "";

  const occurredAt = input.occurred_at
    ? new Date(input.occurred_at)
    : new Date();
  const occurredMs = occurredAt.getTime();
  if (!isFinite(occurredMs)) {
    return { ok: false, reason: "invalid_occurred_at", dry_run: dryRun };
  }

  // === Đã có link cho user này chưa (một Connector duy nhất) ===
  const { data: existingLink } = await admin
    .from("connector_links")
    .select("id,connector_user_id,status,tx_hash")
    .eq("new_user_id", newUser)
    .maybeSingle();
  if (existingLink) {
    // Phục hồi cộng điểm nếu lần ghi trước tạo link xong nhưng điểm lỗi.
    let scoreAwarded = false;
    if (!dryRun && existingLink.status === "confirmed") {
      scoreAwarded = await awardBaseScoreOnce(
        admin,
        existingLink.id,
        existingLink.connector_user_id,
        newUser,
        input,
        symbol,
        amt,
        baseScore,
      );
    }
    return {
      ok: false,
      reason: existingLink.status === "confirmed"
        ? "already_matched"
        : "already_reverted_no_reopen",
      link_id: existingLink.id,
      connector_user_id: existingLink.connector_user_id,
      new_user_id: newUser,
      score_awarded: scoreAwarded,
      dry_run: dryRun,
    };
  }

  // === Cửa sổ 48 giờ ===
  const { data: win } = await admin
    .from("connector_windows")
    .select("id,status,opened_at,expires_at")
    .eq("user_id", newUser)
    .maybeSingle();
  const accountCreatedMs = recipientProfile?.created_at
    ? new Date(recipientProfile.created_at).getTime()
    : NaN;
  const accountWindowEnd = isFinite(accountCreatedMs)
    ? accountCreatedMs + windowHours * 3600_000
    : NaN;

  if (win?.status === "matched") {
    return {
      ok: false,
      reason: "already_matched",
      new_user_id: newUser,
      dry_run: dryRun,
    };
  }
  if (input.account_creation_window) {
    // Backfill lịch sử: giao dịch phải nằm trong [tạo tài khoản, +48 giờ].
    if (
      !isFinite(accountCreatedMs) || occurredMs < accountCreatedMs ||
      occurredMs > accountWindowEnd
    ) {
      return {
        ok: false,
        reason: "outside_48h_window",
        new_user_id: newUser,
        dry_run: dryRun,
      };
    }
  } else if (win) {
    const openedMs = new Date(win.opened_at).getTime();
    const expiresMs = new Date(win.expires_at).getTime();
    if (occurredMs < openedMs || occurredMs > expiresMs) {
      return {
        ok: false,
        reason: "window_expired",
        new_user_id: newUser,
        dry_run: dryRun,
      };
    }
    if (win.status !== "open") {
      return {
        ok: false,
        reason: `window_${win.status}`,
        new_user_id: newUser,
        dry_run: dryRun,
      };
    }
  } else {
    // Chưa có cửa sổ (vd user chỉ có ví public/external trước khi trigger
    // được sửa): dựng từ lúc tạo tài khoản nếu giao dịch còn trong 48 giờ.
    if (
      !isFinite(accountCreatedMs) || occurredMs < accountCreatedMs ||
      occurredMs > accountWindowEnd
    ) {
      return {
        ok: false,
        reason: "no_window",
        new_user_id: newUser,
        dry_run: dryRun,
      };
    }
  }

  // === Trust Confidence (best-effort như hiện tại: chưa có thì không chặn) ===
  const { data: trust } = await admin
    .from("identity_trust_scores")
    .select("trust_confidence,sybil_flag")
    .eq("user_id", connectorUser)
    .maybeSingle();
  if (trust) {
    if (trust.sybil_flag) {
      return {
        ok: false,
        reason: "connector_sybil_flagged",
        dry_run: dryRun,
      };
    }
    if (Number(trust.trust_confidence ?? 0) < minTC) {
      return {
        ok: false,
        reason: "connector_low_tc",
        tc: trust.trust_confidence,
        dry_run: dryRun,
      };
    }
  }

  if (dryRun) {
    return {
      ok: true,
      eligible: true,
      dry_run: true,
      connector_user_id: connectorUser,
      new_user_id: newUser,
      from_address: fromAddress,
      to_address: toAddress,
    };
  }

  // Bổ sung cửa sổ còn thiếu trước khi ghi link (idempotent theo user_id).
  if (!win && isFinite(accountCreatedMs)) {
    await admin.from("connector_windows").insert({
      user_id: newUser,
      opened_at: new Date(accountCreatedMs).toISOString(),
      expires_at: new Date(accountWindowEnd).toISOString(),
      status: "open",
    }).then(() => null, () => null);
  }

  // === Ghi link (unique new_user_id + unique (tx_hash, log_index)) ===
  const { data: ins, error: insErr } = await admin
    .from("connector_links")
    .insert({
      new_user_id: newUser,
      connector_user_id: connectorUser,
      tx_hash: input.tx_hash,
      chain: input.chain ?? "BSC",
      token_symbol: symbol,
      amount: amt,
      amount_usd: input.amount_usd ?? null,
      block_number: input.block_number ?? 0,
      tx_index: input.tx_index ?? 0,
      log_index: input.log_index ?? 0,
      matched_at: occurredAt.toISOString(),
      status: "confirmed",
    })
    .select("id")
    .maybeSingle();
  if (insErr) {
    if (
      String(insErr.message).includes("duplicate") ||
      String(insErr.code) === "23505"
    ) {
      return {
        ok: false,
        reason: "already_matched",
        new_user_id: newUser,
        dry_run: false,
      };
    }
    return {
      ok: false,
      reason: "insert_error",
      error: insErr.message,
      dry_run: false,
    };
  }
  if (!ins) return { ok: false, reason: "insert_no_row", dry_run: false };

  await admin
    .from("connector_windows")
    .update({ status: "matched", matched_link_id: ins.id })
    .eq("user_id", newUser);

  const scoreAwarded = await awardBaseScoreOnce(
    admin,
    ins.id,
    connectorUser,
    newUser,
    input,
    symbol,
    amt,
    baseScore,
  );

  if (input.notify !== false) {
    await admin.from("notifications").insert([
      {
        user_id: newUser,
        type: "connector_matched_as_new_user",
        title: "🌟 Connector of Light được ghi nhận",
        message: "Người Dẫn Sáng đầu tiên của bạn đã được ghi nhận trên hệ thống.",
        metadata: { link_id: ins.id, connector_user_id: connectorUser },
      },
      {
        user_id: connectorUser,
        type: "connector_matched_as_giver",
        title: "💫 Bạn là First Giver",
        message:
          `Bạn vừa trở thành Connector chính thức và nhận +${baseScore} Light Score.`,
        metadata: {
          link_id: ins.id,
          new_user_id: newUser,
          base_score: baseScore,
        },
      },
    ]).then(() => null, () => null);
  }

  return {
    ok: true,
    link_id: ins.id,
    connector_user_id: connectorUser,
    new_user_id: newUser,
    score_awarded: scoreAwarded,
    from_address: fromAddress,
    to_address: toAddress,
    dry_run: false,
  };
}

/** Bản fail-safe cho đường ghi quà: không bao giờ throw. */
export async function detectConnectorFailSafe(
  admin: Client,
  input: ConnectorDetectInput,
): Promise<ConnectorDetectResult> {
  try {
    return await detectConnector(admin, input);
  } catch (e) {
    console.error(
      "[connector] detect failed (gift recording unaffected)",
      input?.tx_hash,
      e instanceof Error ? e.message : String(e),
    );
    return { ok: false, reason: "exception", error: String(e) };
  }
}
