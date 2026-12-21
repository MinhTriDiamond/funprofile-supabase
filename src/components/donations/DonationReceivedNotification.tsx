import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DonationReceivedCard, DonationReceivedData } from "./DonationReceivedCard";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { getGiftTokenLabel } from "@/lib/giftTokenLabel";
import { useLanguage } from "@/i18n/LanguageContext";

type RawDonation = {
  id: string;
  recipient_id: string;
  status: string;
  card_viewed_at?: string | null;
  amount: string;
  token_symbol: string;
  chain_id?: number | null;
  sender_id: string | null;
  sender_address?: string | null;
  is_external?: boolean | null;
  message?: string | null;
  tx_hash: string;
  created_at: string;
};

const LEGACY_SEEN_KEY = "donation_celebration_seen_ids_v1";
const seenKey = (userId: string) => `donation_celebration_seen_ids_v2:${userId}`;
function readSeen(userId: string): Set<string> {
  const ids = new Set<string>();
  for (const key of [LEGACY_SEEN_KEY, seenKey(userId)]) {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(parsed))
        parsed.forEach((id) => {
          if (typeof id === "string") ids.add(id);
        });
    } catch {
      /* Storage is optional; the in-memory queue still deduplicates. */
    }
  }
  return ids;
}
const FIELDS =
  "id, recipient_id, status, card_viewed_at, amount, token_symbol, chain_id, sender_id, sender_address, is_external, message, tx_hash, created_at";

export const DonationReceivedNotification = () => {
  const { language } = useLanguage();
  const languageRef = useRef(language);
  languageRef.current = language;
  const { userId } = useCurrentUser();
  const [current, setCurrent] = useState<{ owner: string; data: DonationReceivedData } | null>(
    null,
  );
  const closeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setCurrent(null);
    closeRef.current = null;
    if (!userId) return;
    // Everything in this session belongs to this user. Cleanup invalidates late
    // profile/backlog responses before a different account can see them.
    let cancelled = false;
    let showing: RawDonation | null = null;
    let hydrating = false;
    let fetching = false;
    let nextTimer: ReturnType<typeof setTimeout> | undefined;
    const queue: RawDonation[] = [];
    const enqueued = new Set<string>();
    const seen = readSeen(userId);
    const eligible = (row: RawDonation) =>
      row?.id &&
      row.recipient_id === userId &&
      row.status === "confirmed" &&
      !row.card_viewed_at &&
      !row.is_external &&
      !!row.sender_id;

    const showNext = async () => {
      if (cancelled || hydrating || showing || document.hidden) return;
      const next = queue.shift();
      if (!next) return;
      hydrating = true;
      try {
        const [sender, recipient] = await Promise.all([
          supabase
            .from("public_profiles")
            .select("full_name, display_name, username, avatar_url")
            .eq("id", next.sender_id!)
            .maybeSingle(),
          supabase
            .from("public_profiles")
            .select("full_name, display_name, username, avatar_url")
            .eq("id", userId)
            .maybeSingle(),
        ]);
        if (cancelled) return;
        // A tab hidden while profile lookup was in flight must not open a modal.
        if (document.hidden) {
          queue.unshift(next);
          return;
        }
        const senderUsername =
          sender.data?.username ||
          sender.data?.full_name ||
          (next.sender_address
            ? `${next.sender_address.slice(0, 6)}...${next.sender_address.slice(-4)}`
            : "FUN Profile");
        const recipientUsername = recipient.data?.username || recipient.data?.full_name || (languageRef.current === "vi" ? "Bạn" : "You");
        showing = next;
        setCurrent({
          owner: userId,
          data: {
            id: next.id,
            amount: next.amount,
            tokenSymbol: getGiftTokenLabel(next.token_symbol, next.chain_id),
            chainId: next.chain_id ?? null,
            senderUsername,
            senderDisplayName:
              sender.data?.display_name || sender.data?.full_name || senderUsername,
            senderAvatarUrl: sender.data?.avatar_url,
            senderId: next.sender_id!,
            recipientId: userId,
            recipientUsername,
            recipientDisplayName:
              recipient.data?.display_name || recipient.data?.full_name || recipientUsername,
            recipientAvatarUrl: recipient.data?.avatar_url,
            message: next.message,
            txHash: next.tx_hash,
            createdAt: next.created_at,
          },
        });
      } catch (error) {
        enqueued.delete(next.id); // Retry on the next backlog check, not a hot loop.
        if (!cancelled) nextTimer = setTimeout(() => void showNext(), 350);
        console.warn("[DonationReceivedNotification] profile lookup failed", error);
      } finally {
        hydrating = false;
      }
    };
    const enqueue = (row: RawDonation) => {
      if (cancelled || !eligible(row) || seen.has(row.id) || enqueued.has(row.id)) return;
      enqueued.add(row.id);
      queue.push(row);
      void showNext();
    };
    const refresh = async () => {
      if (cancelled || fetching || document.hidden) return;
      fetching = true;
      try {
        const { data, error } = await supabase
          .from("donations")
          .select(FIELDS)
          .eq("recipient_id", userId)
          .eq("status", "confirmed")
          .is("card_viewed_at", null)
          .or("is_external.is.null,is_external.eq.false")
          .not("sender_id", "is", null)
          .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString())
          .order("created_at", { ascending: false })
          .limit(100);
        if (cancelled) return;
        if (error) {
          console.warn("[DonationReceivedNotification] backlog error", error);
          return;
        }
        [...(data || [])].reverse().forEach((row) => enqueue(row as RawDonation));
      } catch (error) {
        if (!cancelled) console.warn("[DonationReceivedNotification] refresh failed", error);
      } finally {
        fetching = false;
      }
    };
    closeRef.current = () => {
      if (cancelled || !showing) return;
      const id = showing.id;
      seen.add(id);
      try {
        localStorage.setItem(seenKey(userId), JSON.stringify([...seen].slice(-200)));
      } catch {
        /* optional */
      }
      showing = null;
      setCurrent(null);
      // Advance independently of the persistence request; slow network must not
      // hold every subsequent gift behind the closed card.
      nextTimer = setTimeout(() => void showNext(), 350);
      void (async () => {
        try {
          const { error } = await supabase
            .from("donations")
            .update({ card_viewed_at: new Date().toISOString() })
            .eq("id", id)
            .eq("recipient_id", userId);
          if (error) console.warn("[DonationReceivedNotification] mark viewed failed", error);
        } catch (error) {
          console.warn("[DonationReceivedNotification] mark viewed failed", error);
        }
      })();
    };
    const onResume = () => {
      if (!document.hidden) {
        void showNext();
        void refresh();
      }
    };
    const channel = supabase
      .channel(`donation-received-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "donations", filter: `recipient_id=eq.${userId}` },
        (payload) => enqueue(payload.new as RawDonation),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void refresh();
      });
    void refresh();
    const poll = setInterval(() => void refresh(), 30000);
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("focus", onResume);
    window.addEventListener("online", onResume);
    return () => {
      cancelled = true;
      closeRef.current = null;
      clearInterval(poll);
      if (nextTimer) clearTimeout(nextTimer);
      queue.length = 0;
      document.removeEventListener("visibilitychange", onResume);
      window.removeEventListener("focus", onResume);
      window.removeEventListener("online", onResume);
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  if (!current || current.owner !== userId) return null;
  return <DonationReceivedCard isOpen onClose={() => closeRef.current?.()} data={current.data} />;
};
