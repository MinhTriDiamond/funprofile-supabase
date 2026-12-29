import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buildProfileSearchOr, rankProfileSearchResults } from "@/lib/profileSearch";

export interface ServerSearchUser {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  wallet_address: string | null;
  is_banned: boolean;
  created_at: string | null;
  reward_status: string;
  pending_reward: number;
  approved_reward: number;
  posts_count?: number;
  email?: string | null;
  username_normalized?: string | null;
}

/**
 * Tìm kiếm user PHÍA SERVER trên profiles (username, username_normalized,
 * full_name, display_name, các ví) bằng ilike — dùng làm nguồn kết quả chính
 * cho ô tìm kiếm ở trang quản trị người dùng, thay cho việc chờ tải toàn bộ
 * danh sách về client rồi mới lọc.
 * Có debounce 300ms để không bắn truy vấn theo từng phím gõ.
 */
export function useAdminUserServerSearch(query: string, enabled: boolean = true) {
  const [debouncedQuery, setDebouncedQuery] = useState(query.trim());

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const q = debouncedQuery;
  return useQuery<ServerSearchUser[]>({
    queryKey: ["admin-user-server-search", q],
    enabled: enabled && q.length >= 2,
    staleTime: 30_000,
    queryFn: async () => {
      // LƯU Ý: KHÔNG query cột `email` — quyền SELECT cột này đã bị thu hồi
      // với role `authenticated`; đưa vào select/filter sẽ khiến truy vấn lỗi.
      const safeWallet = q.replace(/[,()%*]/g, " ").trim();
      const filters = [
        buildProfileSearchOr(q),
        `wallet_address.ilike.%${safeWallet}%`,
        `public_wallet_address.ilike.%${safeWallet}%`,
        `btc_address.ilike.%${safeWallet}%`,
      ].join(",");

      const { data, error } = await supabase
        .from("profiles")
        .select(
          "id, username, username_normalized, full_name, display_name, avatar_url, wallet_address, public_wallet_address, btc_address, is_banned, created_at, reward_status, pending_reward, approved_reward"
        )
        .or(filters)
        .limit(100);

      // Không nuốt lỗi: để UI hiện lỗi thật thay vì "không tìm thấy"
      if (error) throw error;

      return rankProfileSearchResults(data ?? [], q, (p: any) => [p.username, p.username_normalized, p.display_name, p.full_name, p.wallet_address, p.public_wallet_address, p.btc_address], 50).map((p: any) => ({
        id: p.id,
        username: p.username ?? "",
        username_normalized: p.username_normalized ?? null,
        full_name: p.full_name ?? p.display_name ?? null,
        avatar_url: p.avatar_url ?? null,
        wallet_address: p.wallet_address ?? p.public_wallet_address ?? p.btc_address ?? null,
        is_banned: !!p.is_banned,
        created_at: p.created_at ?? null,
        reward_status: p.reward_status ?? "pending",
        pending_reward: Number(p.pending_reward) || 0,
        approved_reward: Number(p.approved_reward) || 0,
        email: null,
      }));
    },
  });
}
