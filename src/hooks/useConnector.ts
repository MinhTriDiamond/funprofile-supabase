import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { aggregateGifts, aggregateGiftMemos, mergeGiftsMax, normalizeGifts, visibleConnections } from "@/pages/connector/connectorGifts";

export function useMyConnector(userId?: string) {
  return useQuery({
    queryKey: ["my-connector", userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) return null;
      const [{ data: window }, { data: link }] = await Promise.all([
        supabase
          .from("connector_windows")
          .select("*")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("connector_links")
          .select(
            "id,connector_user_id,tx_hash,chain,token_symbol,amount,matched_at,status"
          )
          .eq("new_user_id", userId)
          .maybeSingle(),
      ]);

      let connectorProfile = null as any;
      if (link?.connector_user_id) {
        const { data } = await supabase
          .from("profiles")
          .select("id,username,display_name,full_name,avatar_url,fun_id,soul_level")
          .eq("id", link.connector_user_id)
          .maybeSingle();
        connectorProfile = data;
      }

      return { window, link, connectorProfile };
    },
    staleTime: 30_000,
  });
}

async function fetchUsersIConnect(userId: string, confirmedOnly: boolean) {
      // Public Connector Hall: RLS hides ~half of profiles/donations rows
      // from anon/authenticated readers, so names/gifts went missing.
      // The SECURITY DEFINER RPC returns the full public list; fall back
      // to the direct queries until the migration reaches production.
      if (confirmedOnly) {
        const { data: rpcRows, error: rpcError } = await supabase.rpc(
          "get_connector_connections" as never,
          { p_connector_id: userId } as never
        );
        if (!rpcError && Array.isArray(rpcRows)) {
          const rows = rpcRows as any[];
          // Supplement: production RPC missed USDT/BNB for some users
          // (nguyenductung/duyenle only CAMLY). Merge donations + paired
          // transactions, max per token so nothing double-counts.
          const ids = rows.map((r) => r.new_user_id);
          let giftRows: any[] = [], txRows: any[] = [], pubProfiles: any[] = [];
          try { const res = await Promise.all([
            supabase.from("donations").select("recipient_id,token_symbol,amount,created_at,confirmed_at,tx_hash")
              .in("recipient_id", ids).eq("sender_id", userId).eq("status", "confirmed").limit(10000),
            supabase.from("transactions").select("user_id,tx_hash,token_symbol,amount,created_at,status")
              .in("user_id", [...ids, userId]).limit(10000),
            supabase.from("public_profiles").select("id,username,display_name,full_name,avatar_url").in("id", ids),
          ]); giftRows = res[0].data ?? []; txRows = res[1].data ?? []; pubProfiles = res[2].data ?? []; } catch { /* supplement optional */ }
          const matchedAtByRecipient = new Map(rows.map((r) => [r.new_user_id, r.matched_at]));
          const senderTx = new Set((txRows ?? []).filter((t: any) => t.user_id === userId).map((t: any) => t.tx_hash));
          const seen = new Set((giftRows ?? []).map((g: any) => `${g.tx_hash ?? ""}|${g.token_symbol}`));
          const paired = (txRows ?? []).filter((t: any) => t.user_id !== userId && senderTx.has(t.tx_hash))
            .map((t: any) => ({ recipient_id: t.user_id, token_symbol: t.token_symbol, amount: t.amount, created_at: t.created_at, tx_hash: t.tx_hash }))
            .filter((g: any) => !seen.has(`${g.tx_hash}|${g.token_symbol}`));
          const giftsByRecipient = aggregateGifts([...(giftRows ?? []), ...paired] as any, matchedAtByRecipient);
          const pubMap = new Map((pubProfiles ?? []).map((p: any) => [p.id, p]));
          return rows.map((r) => { const pub = pubMap.get(r.new_user_id); return ({
            id: r.id,
            new_user_id: r.new_user_id,
            tx_hash: r.tx_hash,
            token_symbol: r.token_symbol,
            amount: r.amount,
            matched_at: r.matched_at,
            status: r.status,
            new_user: (r.username || pub?.username)
              ? {
                  id: r.new_user_id,
                  username: r.username ?? pub?.username,
                  profile_username: r.profile_username ?? pub?.username ?? r.username,
                  display_name: (r.display_name && r.display_name !== r.username) ? r.display_name : (pub?.display_name ?? r.full_name ?? pub?.full_name ?? r.display_name),
                  full_name: r.full_name ?? pub?.full_name,
                  avatar_url: r.avatar_url || pub?.avatar_url || null,
                }
              : null,
            growth_events: r.growth_events ?? [],
            gifts: mergeGiftsMax(normalizeGifts(r.gifts), giftsByRecipient.get(r.new_user_id)),
            gift_memo: r.gift_memo ?? null,
          }); });
        }
      }
      let query = supabase
        .from("connector_links")
        .select(
          "id,new_user_id,tx_hash,token_symbol,amount,matched_at,status"
        )
        .eq("connector_user_id", userId);
      if (confirmedOnly) query = query.eq("status", "confirmed");
      const { data: links } = await query.order("matched_at", {
        ascending: false,
      });
      if (!links || links.length === 0) return [];

      const ids = links.map((l) => l.new_user_id);
      // This list is also shown publicly at /:username/connections, where
      // anon viewers cannot SELECT the profiles table. public_profiles
      // exposes exactly the identity fields the list renders.
      const { data: profiles } = await supabase
        .from("public_profiles")
        .select("id,username,display_name,full_name,avatar_url")
        .in("id", ids);
      const pmap = new Map((profiles ?? []).map((p) => [p.id, p]));

      const { data: events } = await supabase
        .from("connector_growth_events")
        .select("link_id,milestone,score_delta,awarded_at")
        .in("link_id", links.map((l) => l.id));
      const emap = new Map<string, any[]>();
      for (const e of events ?? []) {
        const arr = emap.get(e.link_id) ?? [];
        arr.push(e);
        emap.set(e.link_id, arr);
      }

      // Confirmed gifts this Connector gave each connected user on the
      // day that user registered / matched only (Asia/Kuala_Lumpur),
      // not all-time gifts (Ái Vân 29/12/2026).
      const { data: giftRows } = await supabase
        .from("donations")
        .select("recipient_id,token_symbol,amount,created_at,confirmed_at,tx_hash,message")
        .eq("sender_id", userId)
        .in("recipient_id", ids)
        .eq("status", "confirmed")
        .limit(10000);
      const matchedAtByRecipient = new Map(links.map((l) => [l.new_user_id, l.matched_at]));
      // Paired transaction gifts (e.g. nguyenductung 30 USDT + 0,003 BNB)
      // may exist only in transactions, not donations.
      const { data: txRows } = await supabase
        .from("transactions")
        .select("user_id,tx_hash,token_symbol,amount,created_at,status")
        .in("user_id", [...ids, userId])
        .eq("status", "confirmed")
        .limit(10000);
      const senderTx = new Set((txRows ?? []).filter((t: any) => t.user_id === userId).map((t: any) => t.tx_hash));
      const seen = new Set((giftRows ?? []).map((g: any) => `${g.tx_hash ?? ""}|${g.token_symbol}`));
      const paired = (txRows ?? []).filter((t: any) => t.user_id !== userId && senderTx.has(t.tx_hash))
        .map((t: any) => ({ recipient_id: t.user_id, token_symbol: t.token_symbol, amount: t.amount, created_at: t.created_at, tx_hash: t.tx_hash }))
        .filter((g: any) => !seen.has(`${g.tx_hash}|${g.token_symbol}`));
      const giftsByRecipient = aggregateGifts([...(giftRows ?? []), ...paired] as any, matchedAtByRecipient);
      const memosByRecipient = aggregateGiftMemos((giftRows ?? []) as any, matchedAtByRecipient);

      return links.map((l) => ({
        ...l,
        new_user: pmap.get(l.new_user_id) ?? null,
        growth_events: emap.get(l.id) ?? [],
        gifts: giftsByRecipient.get(l.new_user_id) ?? new Map(),
        gift_memo: memosByRecipient.get(l.new_user_id) ?? null,
      }));
}

export function useUsersIConnect(
  userId?: string,
  options?: { confirmedOnly?: boolean }
) {
  const confirmedOnly = options?.confirmedOnly ?? false;
  return useQuery({
    queryKey: ["users-i-connect", userId, confirmedOnly],
    enabled: !!userId,
    queryFn: async () => (userId ? fetchUsersIConnect(userId, confirmedOnly) : []),
    staleTime: 30_000,
  });
}

export function useConnectorStats(userId?: string) {
  return useQuery({
    queryKey: ["connector-stats", userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) return { count: 0 };
      const { count } = await supabase
        .from("connector_links")
        .select("id", { count: "exact", head: true })
        .eq("connector_user_id", userId)
        .eq("status", "confirmed");
      return { count: count ?? 0 };
    },
    staleTime: 60_000,
  });
}

/**
 * Public Connector & Connections statistics for any profile page:
 * the profile owner's one official Connector (confirmed connector_links
 * row where they are the new user) and how many users they officially
 * connected (confirmed rows where they are the connector). Read-only;
 * assignment, eligibility and Light & Love Score rules stay untouched.
 */
export function useProfileConnectorStats(userId?: string) {
  return useQuery({
    queryKey: ["profile-connector-stats", userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) return { connectorProfile: null, connectionsCount: 0 };
      const { data: link, error: linkError } = await supabase
        .from("connector_links")
        .select("id,connector_user_id,status")
        .eq("new_user_id", userId)
        .eq("status", "confirmed")
        .maybeSingle();
      if (linkError) throw linkError;

      // Connections count = visible real users only (username required,
      // LoveHUB/house/wallet accounts and under-10.000-CAMLY first gifts
      // excluded), matching the Connector Hall list. The RPC already
      // applies those filters; fall back to the raw count until the
      // Never fall back to the raw link count: profile and Hall must
      // show the same visible filtered number (104 vs 97 bug).
      // Same fetch + visible filter as Connector Hall, so outside and
      // inside counts can never diverge (0 vs 25 bug, 30/12/2026).
      const connections = await fetchUsersIConnect(userId, true);
      const connectionsCount = visibleConnections(connections as any[]).length;

      let connectorProfile = null as {
        id: string;
        username: string | null;
        display_name: string | null;
        avatar_url: string | null;
      } | null;
      if (link?.connector_user_id) {
        // Public profile pages are viewable without login; anon cannot
        // SELECT profiles, so resolve the Connector via public_profiles.
        const { data } = await supabase
          .from("public_profiles")
          .select("id,username,display_name,avatar_url")
          .eq("id", link.connector_user_id)
          .maybeSingle();
        connectorProfile = data;
      }

      return { connectorProfile, connectionsCount };
    },
    staleTime: 60_000,
  });
}

/**
 * Resolve a profile owner by username for the public
 * /:username/connections page. Uses public_profiles (the view public
 * profile pages read) because anon viewers cannot SELECT profiles.
 */
export function useConnectorOwnerByUsername(username?: string) {
  return useQuery({
    queryKey: ["connector-owner", username],
    enabled: !!username,
    queryFn: async () => {
      if (!username) return null;
      const { data } = await supabase
        .from("public_profiles")
        .select("id,username,display_name,full_name,avatar_url")
        .eq("username", username)
        .maybeSingle();
      if (data) return data;
      const escaped = username.replace(/[%_\\]/g, "\\$&");
      const { data: ciData } = await supabase
        .from("public_profiles")
        .select("id,username,display_name,full_name,avatar_url")
        .ilike("username", escaped)
        .maybeSingle();
      return ciData;
    },
    staleTime: 60_000,
  });
}
