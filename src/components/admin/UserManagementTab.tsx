import { useCallback, useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Ghost, Trash2, Share2, Trophy, Wrench } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/i18n/LanguageContext";
import { usePersistedTab } from "@/hooks/usePersistedTab";
import { ANGEL_HUU_KIET_CANONICAL } from "@/lib/loveHubMembers";
import { LUCKY_REQUEST_CANCEL_PREFIX, LUCKY_REQUEST_COMMENT_PREFIX, LUCKY_REQUEST_KIND, LUCKY_REQUEST_PAYMENT_PREFIX, parseLuckyRequestCancellation } from "@/lib/luckyEnvelopeRequests";
import UserReviewTab from "./UserReviewTab";
import GhostCleanupTab from "./GhostCleanupTab";
import QuickDeleteTab from "./QuickDeleteTab";
import SocialLinksTab from "./SocialLinksTab";
import QualifiedUsersTab from "./QualifiedUsersTab";
import type { AdminUserData } from "@/hooks/useAdminUsers";

interface UserManagementTabProps {
  users: AdminUserData[];
  adminId: string;
  onRefresh: () => void;
}

type ProfileUsernameRow = {
  id: string;
  username: string | null;
  username_normalized: string | null;
  display_name: string | null;
  public_wallet_address: string | null;
  is_banned?: boolean | null;
};

type WrongAccountCleanupState = {
  unpaidRequests: Array<{ id: string; post_id: string }>;
  paidRequests: number;
  alreadyCancelled: number;
  ownRounds: number;
  notifications: number | null;
  loaded: boolean;
  error?: string;
};

const emptyCleanupState: WrongAccountCleanupState = {
  unpaidRequests: [], paidRequests: 0, alreadyCancelled: 0, ownRounds: 0, notifications: null, loaded: false,
};

const shortWallet = (wallet?: string | null) =>
  wallet ? `${wallet.slice(0, 6)}…${wallet.slice(-5)}` : "chưa có ví";

/**
 * Sửa đúng một xung đột đã xác minh: Bé Gấu thật không đổi username thành
 * angelhuukiet được vì username gốc còn gắn tài khoản ví đuôi 089.
 * Nút này chỉ chạy trong Admin, chỉ chạm hai tài khoản cố định bên dưới,
 * không xóa tài khoản/giao dịch/tiền và không đổi ví của ai.
 */
const AngelHuuKietUsernameRepair = ({ adminId, onRefresh }: { adminId: string; onRefresh: () => void }) => {
  const [rows, setRows] = useState<ProfileUsernameRow[]>([]);
  const [checking, setChecking] = useState(true);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [cleanup, setCleanup] = useState<WrongAccountCleanupState>(emptyCleanupState);

  const canonical = rows.find((row) => row.id === ANGEL_HUU_KIET_CANONICAL.userId);
  const wrong = rows.find((row) => row.id === ANGEL_HUU_KIET_CANONICAL.wrongUserId);
  const alreadyFixed = canonical?.username === ANGEL_HUU_KIET_CANONICAL.username
    && wrong?.username !== ANGEL_HUU_KIET_CANONICAL.username;
  const conflict = canonical?.username !== ANGEL_HUU_KIET_CANONICAL.username
    && wrong?.username === ANGEL_HUU_KIET_CANONICAL.username;

  const inspectCleanup = useCallback(async (): Promise<WrongAccountCleanupState> => {
    const wrongId = ANGEL_HUU_KIET_CANONICAL.wrongUserId;
    const [requestsRes, cancellationsRes, donationsRes, roundsRes, notificationsRes] = await Promise.all([
      (supabase as any).from("comments").select("id,post_id,created_at").eq("user_id", wrongId)
        .ilike("content", `${LUCKY_REQUEST_COMMENT_PREFIX}%`).order("created_at", { ascending: true }).limit(1000),
      (supabase as any).from("comments").select("id,post_id,content")
        .ilike("content", `${LUCKY_REQUEST_CANCEL_PREFIX}%`).ilike("content", `%${wrongId}%`).limit(1000),
      (supabase as any).from("donations").select("id,sender_id,message").eq("recipient_id", wrongId)
        .ilike("message", `${LUCKY_REQUEST_PAYMENT_PREFIX}%`).limit(1000),
      (supabase as any).from("posts").select("id,metadata,post_type,visibility").eq("user_id", wrongId)
        .eq("post_type", "lucky_envelope").limit(1000),
      (supabase as any).from("notifications").select("id").eq("actor_id", wrongId)
        .eq("type", "lucky_envelope_open_request").limit(1000),
    ]);
    if (requestsRes.error) throw requestsRes.error;
    const cancelledIds = new Set<string>();
    for (const row of cancellationsRes.data || []) {
      const parsed = parseLuckyRequestCancellation(row.content);
      if (parsed?.recipientId === wrongId) cancelledIds.add(parsed.requestId);
    }
    const paidRoundIds = new Set<string>();
    for (const row of donationsRes.data || []) {
      const message = String(row.message || "");
      if (message.startsWith(LUCKY_REQUEST_PAYMENT_PREFIX)) {
        paidRoundIds.add(message.slice(LUCKY_REQUEST_PAYMENT_PREFIX.length).split(":")[0]);
      }
    }
    const requests = (requestsRes.data || []) as Array<{ id: string; post_id: string }>;
    const unpaidRequests = requests.filter((row) => !paidRoundIds.has(row.post_id) && !cancelledIds.has(row.id));
    const ownRounds = (roundsRes.data || []).filter((row: any) => row.metadata?.kind === LUCKY_REQUEST_KIND).length;
    const next: WrongAccountCleanupState = {
      unpaidRequests,
      paidRequests: requests.filter((row) => paidRoundIds.has(row.post_id)).length,
      alreadyCancelled: requests.filter((row) => cancelledIds.has(row.id) && !paidRoundIds.has(row.post_id)).length,
      ownRounds,
      notifications: notificationsRes.error ? null : (notificationsRes.data || []).length,
      loaded: true,
      error: [cancellationsRes.error, donationsRes.error, roundsRes.error].find(Boolean)?.message,
    };
    setCleanup(next);
    return next;
  }, []);

  const load = useCallback(async () => {
    setChecking(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, username_normalized, display_name, public_wallet_address, is_banned")
      .in("id", [ANGEL_HUU_KIET_CANONICAL.userId, ANGEL_HUU_KIET_CANONICAL.wrongUserId]);
    if (error) {
      setChecking(false);
      setStatus(`Chưa đọc được hai tài khoản để sửa: ${error.message}`);
      return;
    }
    setRows((data || []) as ProfileUsernameRow[]);
    try { await inspectCleanup(); } catch (cleanupError) {
      setCleanup({ ...emptyCleanupState, loaded: true, error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError) });
    }
    setChecking(false);
  }, [inspectCleanup]);

  useEffect(() => { void load(); }, [load]);

  const verify = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, username_normalized, display_name, public_wallet_address, is_banned")
      .in("id", [ANGEL_HUU_KIET_CANONICAL.userId, ANGEL_HUU_KIET_CANONICAL.wrongUserId]);
    if (error) throw error;
    const next = (data || []) as ProfileUsernameRow[];
    setRows(next);
    const nextCanonical = next.find((row) => row.id === ANGEL_HUU_KIET_CANONICAL.userId);
    const nextWrong = next.find((row) => row.id === ANGEL_HUU_KIET_CANONICAL.wrongUserId);
    return nextCanonical?.username === ANGEL_HUU_KIET_CANONICAL.username
      && nextCanonical?.username_normalized === ANGEL_HUU_KIET_CANONICAL.username
      && nextWrong?.username !== ANGEL_HUU_KIET_CANONICAL.username;
  };

  const updateProfileUsername = async (
    id: string,
    fromUsername: string,
    toUsername: string,
    displayName?: string,
    banWrongAccount = false,
  ) => {
    const patch: Record<string, string | boolean> = {
      username: toUsername,
      username_normalized: toUsername,
      updated_at: new Date().toISOString(),
    };
    if (displayName) patch.display_name = displayName;
    if (banWrongAccount) patch.is_banned = true;
    const { data, error } = await supabase
      .from("profiles")
      .update(patch as never)
      .eq("id", id)
      .eq("username", fromUsername)
      .select("id, username, username_normalized");
    if (error) throw error;
    if (!data?.length) throw new Error("Quyền admin hiện tại chưa sửa được username của tài khoản này.");
  };

  const runAdminSql = async (sql: string) => {
    const { data, error } = await supabase.functions.invoke("admin-sql", {
      body: { mode: "write", sql },
      headers: { "x-admin-confirm": "yes" },
    });
    const payload = data as { ok?: boolean; message?: string; error?: string } | null;
    if (error || payload?.ok !== true) {
      throw new Error(payload?.message || payload?.error || error?.message || "admin-sql chưa chạy được");
    }
  };

  const repairViaAdminSql = async () => {
    // Ba câu riêng, đúng thứ tự giải phóng tên trước rồi mới gán cho Bé Gấu.
    await runAdminSql(`
      update public.profiles
      set username = '${ANGEL_HUU_KIET_CANONICAL.wrongStoredUsername}',
          username_normalized = '${ANGEL_HUU_KIET_CANONICAL.wrongStoredUsername}',
          is_banned = true,
          updated_at = now()
      where id = '${ANGEL_HUU_KIET_CANONICAL.wrongUserId}'
        and username = '${ANGEL_HUU_KIET_CANONICAL.username}'
      returning id, username
    `);
    await runAdminSql(`
      update public.profiles
      set username = '${ANGEL_HUU_KIET_CANONICAL.username}',
          username_normalized = '${ANGEL_HUU_KIET_CANONICAL.username}',
          display_name = coalesce(nullif(display_name, ''), '${ANGEL_HUU_KIET_CANONICAL.displayName}'),
          updated_at = now()
      where id = '${ANGEL_HUU_KIET_CANONICAL.userId}'
        and username = '${ANGEL_HUU_KIET_CANONICAL.storedUsername}'
      returning id, username
    `);
    await runAdminSql(`
      insert into public.username_history (user_id, old_username, new_username)
      values
        ('${ANGEL_HUU_KIET_CANONICAL.wrongUserId}', '${ANGEL_HUU_KIET_CANONICAL.username}', '${ANGEL_HUU_KIET_CANONICAL.wrongStoredUsername}'),
        ('${ANGEL_HUU_KIET_CANONICAL.userId}', '${ANGEL_HUU_KIET_CANONICAL.storedUsername}', '${ANGEL_HUU_KIET_CANONICAL.username}')
      returning user_id, old_username, new_username
    `);
  };

  const cleanupWrongAccount = async () => {
    const wrongId = ANGEL_HUU_KIET_CANONICAL.wrongUserId;
    const before = await inspectCleanup();
    let cancelledNow = 0;
    if (before.unpaidRequests.length) {
      const markers = before.unpaidRequests.map((request) => ({
        post_id: request.post_id,
        user_id: adminId,
        content: `${LUCKY_REQUEST_CANCEL_PREFIX} [LE_CANCEL:${request.id}:${wrongId}]`,
      }));
      const { data, error } = await (supabase as any).from("comments").insert(markers).select("id");
      if (error) throw new Error(`Chưa huỷ được lệnh chờ của tài khoản 089: ${error.message}`);
      cancelledNow = data?.length || 0;
      if (cancelledNow !== markers.length) throw new Error(`Chỉ huỷ được ${cancelledNow}/${markers.length} lệnh chờ của tài khoản 089.`);
    }

    // Thông báo/nút xác nhận: xoá nếu RLS cho phép; nếu không, giao diện vẫn
    // ẩn các thông báo này và link xác nhận trực tiếp vẫn bị chặn ở code.
    let notificationsDeleted = 0;
    const notificationDeletes = await Promise.all([
      (supabase as any).from("notifications").delete().eq("actor_id", wrongId)
        .eq("type", "lucky_envelope_open_request").select("id"),
      (supabase as any).from("notifications").delete().eq("user_id", wrongId)
        .in("type", ["lucky_envelope_open_request", "lucky_envelope_available"]).select("id"),
    ]);
    for (const result of notificationDeletes) {
      if (!result.error) notificationsDeleted += result.data?.length || 0;
    }

    // Bao do tài khoản 089 tạo: chuyển riêng tư nếu quyền cho phép; code
    // cũng lọc bỏ mọi đợt của tài khoản này khỏi danh sách/badge.
    let roundsHidden = 0;
    const { data: hiddenRounds, error: hideError } = await (supabase as any).from("posts")
      .update({ visibility: "private" }).eq("user_id", wrongId).eq("post_type", "lucky_envelope")
      .neq("visibility", "private").select("id");
    if (!hideError) roundsHidden = hiddenRounds?.length || 0;

    // Khoá tài khoản ở dữ liệu gốc nếu quyền hiện tại cho phép.
    let banned = Boolean(wrong?.is_banned);
    if (!banned) {
      const { data, error } = await (supabase as any).from("profiles")
        .update({ is_banned: true, updated_at: new Date().toISOString() }).eq("id", wrongId).select("id,is_banned");
      banned = !error && Boolean(data?.length);
      if (!banned) {
        try {
          await runAdminSql(`update public.profiles set is_banned = true, updated_at = now() where id = '${wrongId}' returning id, is_banned`);
          banned = true;
        } catch { /* code vẫn chặn cứng theo user id */ }
      }
    }

    const after = await inspectCleanup();
    return { before, after, cancelledNow, notificationsDeleted, roundsHidden, banned };
  };

  const cleanupSummary = (result: Awaited<ReturnType<typeof cleanupWrongAccount>>) =>
    `Đã huỷ ${result.cancelledNow} lệnh chờ chưa trả tiền của tài khoản 089`
    + ` (trước đó đã huỷ ${result.before.alreadyCancelled}, đã trả tiền/giữ lịch sử ${result.before.paidRequests}); `
    + `còn ${result.after.unpaidRequests.length} lệnh chờ chưa huỷ được. `
    + `Đã xoá ${result.notificationsDeleted} thông báo liên quan nếu quyền cho phép, ẩn riêng tư ${result.roundsHidden} bao do tài khoản này tạo. `
    + (result.banned ? "Tài khoản 089 đã bị khoá is_banned." : "Chưa ghi được is_banned bằng quyền hiện tại, nhưng code vẫn chặn cứng tài khoản này khỏi tìm kiếm/tặng/nhận quà.");

  const handleCleanupOnly = async () => {
    if (running) return;
    const ok = window.confirm(
      "Huỷ vĩnh viễn các lệnh bấm nhận quà chưa trả tiền của tài khoản ví đuôi 089, xoá thông báo liên quan nếu quyền cho phép, ẩn bao do tài khoản này tạo và khoá tài khoản?\n\n"
      + "Không xoá giao dịch/biên nhận/tiền đã chuyển và không chạm Bé Gấu thật.",
    );
    if (!ok) return;
    setRunning(true);
    setStatus("Đang huỷ lệnh chờ và khoá tài khoản ví đuôi 089…");
    try {
      const result = await cleanupWrongAccount();
      const message = cleanupSummary(result);
      setStatus(message);
      toast.success("Đã xử lý lệnh chờ của tài khoản 089");
      await load();
      onRefresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(message);
      toast.error(message);
      await load();
    } finally { setRunning(false); }
  };

  const handleRepair = async () => {
    if (!conflict || running) return;
    const ok = window.confirm(
      "Trả username @angelhuukiet cho Bé Gấu thật, đồng thời huỷ lệnh chờ chưa trả tiền và khoá tài khoản ví đuôi 089?\n\n"
      + "Tài khoản 089 sẽ về tên wallet cũ, bị ẩn khỏi tìm kiếm/tặng/nhận quà. "
      + "Không xóa giao dịch/biên nhận/tiền đã chuyển, không đổi ví của ai và không chạm Bé Gấu thật.",
    );
    if (!ok) return;

    setRunning(true);
    setStatus("Đang trả username cho Bé Gấu, huỷ lệnh chờ và khoá tài khoản 089…");
    try {
      // Đường 1: RPC sửa gốc nếu migration đã triển khai.
      const { error: rpcError } = await (supabase as any).rpc("repair_angelhuukiet_username");
      if (!rpcError && await verify()) {
        const cleanupResult = await cleanupWrongAccount();
        setStatus(`Đã trả @angelhuukiet cho Bé Gấu thật. ${cleanupSummary(cleanupResult)}`);
        toast.success("Đã trả username angelhuukiet cho Bé Gấu");
        await load();
        onRefresh();
        return;
      }

      // Đường 2: admin sửa trực tiếp hai dòng cố định; kiểm tra từng dòng có
      // thật sự đổi hay không để RLS chặn không bị báo thành công giả.
      let wrongReleased = false;
      let historyRecorded = false;
      try {
        await updateProfileUsername(
          ANGEL_HUU_KIET_CANONICAL.wrongUserId,
          ANGEL_HUU_KIET_CANONICAL.username,
          ANGEL_HUU_KIET_CANONICAL.wrongStoredUsername,
          undefined,
          true,
        );
        wrongReleased = true;
        await updateProfileUsername(
          ANGEL_HUU_KIET_CANONICAL.userId,
          ANGEL_HUU_KIET_CANONICAL.storedUsername,
          ANGEL_HUU_KIET_CANONICAL.username,
          canonical?.display_name ? undefined : ANGEL_HUU_KIET_CANONICAL.displayName,
        );
      } catch (directError) {
        if (wrongReleased) {
          // Nếu gán cho Bé Gấu chưa được, thử trả trạng thái cũ để không để
          // username lơ lửng; nếu rollback cũng bị chặn thì admin-sql bên dưới
          // vẫn tiếp tục từ trạng thái đã giải phóng.
          await updateProfileUsername(
            ANGEL_HUU_KIET_CANONICAL.wrongUserId,
            ANGEL_HUU_KIET_CANONICAL.wrongStoredUsername,
            ANGEL_HUU_KIET_CANONICAL.username,
          ).catch(() => undefined);
        }
        // Đường 3: edge function admin-sql dành cho admin đã đăng nhập.
        try {
          await repairViaAdminSql();
          historyRecorded = true;
        } catch (adminSqlError) {
          throw new Error(
            `Chưa sửa được bằng quyền hiện tại. Bé Trí cần chạy migration `
            + `20270101084300_fix_angelhuukiet_username.sql trong Supabase SQL Editor. `
            + `Chi tiết: ${adminSqlError instanceof Error ? adminSqlError.message : String(adminSqlError)}`,
          );
        }
      }

      const { error: historyError } = historyRecorded ? { error: null } : await (supabase as any)
        .from("username_history")
        .insert([
          {
            user_id: ANGEL_HUU_KIET_CANONICAL.wrongUserId,
            old_username: ANGEL_HUU_KIET_CANONICAL.username,
            new_username: ANGEL_HUU_KIET_CANONICAL.wrongStoredUsername,
          },
          {
            user_id: ANGEL_HUU_KIET_CANONICAL.userId,
            old_username: ANGEL_HUU_KIET_CANONICAL.storedUsername,
            new_username: ANGEL_HUU_KIET_CANONICAL.username,
          },
        ]);
      if (historyError) console.warn("[Admin] username history insert failed", historyError);

      if (!await verify()) throw new Error("Đã chạy sửa nhưng kiểm tra lại chưa thấy Bé Gấu giữ @angelhuukiet.");
      const cleanupResult = await cleanupWrongAccount();
      setStatus(`Đã trả @angelhuukiet cho Bé Gấu thật. Tài khoản đuôi 089 đã về tên wallet cũ. ${cleanupSummary(cleanupResult)}`);
      toast.success("Đã trả username angelhuukiet cho Bé Gấu");
      await load();
      onRefresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(message);
      toast.error(message);
      await load();
    } finally {
      setRunning(false);
    }
  };

  return (
    <Card className="border-amber-200 bg-amber-50/60">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Wrench className="h-4 w-4" /> Sửa username Bé Gấu + loại tài khoản 089 khỏi tặng quà
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p>
          Bé Gấu thật đang là <strong>@{canonical?.username || ANGEL_HUU_KIET_CANONICAL.storedUsername}</strong>,
          ví {shortWallet(canonical?.public_wallet_address || ANGEL_HUU_KIET_CANONICAL.walletAddress)}.
          Tài khoản ví đuôi 089 đang giữ <strong>@{wrong?.username || ANGEL_HUU_KIET_CANONICAL.username}</strong>,
          ví {shortWallet(wrong?.public_wallet_address)}.
        </p>
        <p className="text-muted-foreground">
          Vì vậy Bé Gấu tự đổi username không được. Nút chính trả tên về đúng Bé Gấu, huỷ lệnh bấm nhận quà
          chưa trả tiền của tài khoản 089, xoá thông báo liên quan nếu quyền cho phép, ẩn bao do tài khoản đó tạo
          và khoá tài khoản. Giao dịch/biên nhận/tiền đã chuyển vẫn giữ nguyên để đối chiếu.
        </p>
        <p className="rounded-md bg-white/80 px-3 py-2">
          {cleanup.loaded
            ? `Lệnh chờ chưa trả tiền của 089: ${cleanup.unpaidRequests.length}. Đã huỷ trước đó: ${cleanup.alreadyCancelled}. Đã trả tiền/giữ lịch sử: ${cleanup.paidRequests}. Bao do 089 tạo: ${cleanup.ownRounds}. Thông báo yêu cầu mở bao đọc được: ${cleanup.notifications ?? "chưa đọc được do quyền"}.${cleanup.error ? ` Lưu ý đọc dữ liệu: ${cleanup.error}` : ""}`
            : "Đang đếm lệnh chờ của tài khoản 089…"}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={handleRepair} disabled={checking || running || !conflict}>
            {running ? "Đang sửa…" : alreadyFixed ? "Đã trả username cho Bé Gấu" : "Trả username + huỷ lệnh 089"}
          </Button>
          <Button type="button" variant="destructive" onClick={handleCleanupOnly} disabled={checking || running}>
            Huỷ lệnh chờ + khoá tài khoản 089
          </Button>
          <Button type="button" variant="outline" onClick={() => void load()} disabled={checking || running}>
            Kiểm tra lại
          </Button>
        </div>
        {status && <p className="rounded-md bg-white/80 px-3 py-2">{status}</p>}
      </CardContent>
    </Card>
  );
};

const UserManagementTab = ({ users, adminId, onRefresh }: UserManagementTabProps) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = usePersistedTab('admin-users-tab', 'review', ['review', 'qualified', 'ghost', 'delete', 'social'] as const);

  return (
    <div className="space-y-4">
      <AngelHuuKietUsernameRepair adminId={adminId} onRefresh={onRefresh} />
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5 h-auto">
          <TabsTrigger value="review" className="gap-2 py-2">
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">{t('adminReview')}</span>
          </TabsTrigger>
          <TabsTrigger value="qualified" className="gap-2 py-2">
            <Trophy className="w-4 h-4" />
            <span className="hidden sm:inline">{t('adminQualified')}</span>
          </TabsTrigger>
          <TabsTrigger value="ghost" className="gap-2 py-2">
            <Ghost className="w-4 h-4" />
            <span className="hidden sm:inline">{t('adminGhostUsers')}</span>
          </TabsTrigger>
          <TabsTrigger value="delete" className="gap-2 py-2">
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">{t('adminQuickDelete')}</span>
          </TabsTrigger>
          <TabsTrigger value="social" className="gap-2 py-2">
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">{t('adminSocialLinks')}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="review">
          <UserReviewTab users={users} adminId={adminId} onRefresh={onRefresh} />
        </TabsContent>
        <TabsContent value="qualified">
          <QualifiedUsersTab adminId={adminId} />
        </TabsContent>
        <TabsContent value="ghost">
          <GhostCleanupTab adminId={adminId} onNavigate={() => {}} />
        </TabsContent>
        <TabsContent value="delete">
          <QuickDeleteTab users={users} adminId={adminId} onRefresh={onRefresh} />
        </TabsContent>
        <TabsContent value="social">
          <SocialLinksTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default UserManagementTab;
