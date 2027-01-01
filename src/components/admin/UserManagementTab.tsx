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
};

const shortWallet = (wallet?: string | null) =>
  wallet ? `${wallet.slice(0, 6)}…${wallet.slice(-5)}` : "chưa có ví";

/**
 * Sửa đúng một xung đột đã xác minh: Bé Gấu thật không đổi username thành
 * angelhuukiet được vì username gốc còn gắn tài khoản ví đuôi 089.
 * Nút này chỉ chạy trong Admin, chỉ chạm hai tài khoản cố định bên dưới,
 * không xóa tài khoản/giao dịch/tiền và không đổi ví của ai.
 */
const AngelHuuKietUsernameRepair = ({ onRefresh }: { onRefresh: () => void }) => {
  const [rows, setRows] = useState<ProfileUsernameRow[]>([]);
  const [checking, setChecking] = useState(true);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");

  const canonical = rows.find((row) => row.id === ANGEL_HUU_KIET_CANONICAL.userId);
  const wrong = rows.find((row) => row.id === ANGEL_HUU_KIET_CANONICAL.wrongUserId);
  const alreadyFixed = canonical?.username === ANGEL_HUU_KIET_CANONICAL.username
    && wrong?.username !== ANGEL_HUU_KIET_CANONICAL.username;
  const conflict = canonical?.username !== ANGEL_HUU_KIET_CANONICAL.username
    && wrong?.username === ANGEL_HUU_KIET_CANONICAL.username;

  const load = useCallback(async () => {
    setChecking(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, username_normalized, display_name, public_wallet_address")
      .in("id", [ANGEL_HUU_KIET_CANONICAL.userId, ANGEL_HUU_KIET_CANONICAL.wrongUserId]);
    setChecking(false);
    if (error) {
      setStatus(`Chưa đọc được hai tài khoản để sửa: ${error.message}`);
      return;
    }
    setRows((data || []) as ProfileUsernameRow[]);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const verify = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, username_normalized, display_name, public_wallet_address")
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
  ) => {
    const patch: Record<string, string> = {
      username: toUsername,
      username_normalized: toUsername,
      updated_at: new Date().toISOString(),
    };
    if (displayName) patch.display_name = displayName;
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

  const handleRepair = async () => {
    if (!conflict || running) return;
    const ok = window.confirm(
      "Trả username @angelhuukiet cho Bé Gấu thật?\n\n"
      + "Tài khoản ví đuôi 089 sẽ về tên wallet cũ và vẫn bị chặn mở bao LoveHUB. "
      + "Không xóa tài khoản, giao dịch hay tiền, không đổi ví của ai.",
    );
    if (!ok) return;

    setRunning(true);
    setStatus("Đang trả username cho Bé Gấu…");
    try {
      // Đường 1: RPC sửa gốc nếu migration đã triển khai.
      const { error: rpcError } = await (supabase as any).rpc("repair_angelhuukiet_username");
      if (!rpcError && await verify()) {
        setStatus("Đã trả @angelhuukiet cho Bé Gấu thật. Bé Gấu vào sửa hồ sơ sẽ thấy đúng username.");
        toast.success("Đã trả username angelhuukiet cho Bé Gấu");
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
      setStatus("Đã trả @angelhuukiet cho Bé Gấu thật. Tài khoản đuôi 089 đã về tên wallet cũ và vẫn bị chặn bao LoveHUB.");
      toast.success("Đã trả username angelhuukiet cho Bé Gấu");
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
          <Wrench className="h-4 w-4" /> Sửa username Bé Gấu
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
          Vì vậy Bé Gấu tự đổi username không được. Bấm nút dưới đây để trả tên về đúng Bé Gấu;
          không xóa tài khoản/giao dịch/tiền và không đổi ví.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={handleRepair} disabled={checking || running || !conflict}>
            {running ? "Đang sửa…" : alreadyFixed ? "Đã trả username cho Bé Gấu" : "Trả username angelhuukiet cho Bé Gấu"}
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
      <AngelHuuKietUsernameRepair onRefresh={onRefresh} />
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
