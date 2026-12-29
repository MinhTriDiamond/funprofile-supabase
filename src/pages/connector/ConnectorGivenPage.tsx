import { Link, useParams } from "react-router-dom";
import { useLanguage } from '@/i18n/LanguageContext';
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useConnectorOwnerByUsername, useUsersIConnect } from "@/hooks/useConnector";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Sparkles } from "lucide-react";
import { FacebookNavbar } from "@/components/layout/FacebookNavbar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { BackToHomeBar, BackToHomeCTA } from "@/components/layout/BackToHome";
import { visibleConnections, formatGifts } from "./connectorGifts";

const milestoneKey: Record<string, string> = {
  profile_complete: "cgpMilestoneProfile",
  first_contribution: "cgpMilestoneFirst",
  level_1: "cgpMilestoneLevel1",
  active_30d: "cgpMilestoneActive30",
};

export default function ConnectorGivenPage() {
  const { t } = useLanguage();
  const { userId } = useCurrentUser();
  // /:username/connections shows that user's official Connections;
  // /connector/given (no username) keeps showing the signed-in user's own.
  const { username } = useParams<{ username?: string }>();
  const { data: owner, isLoading: ownerLoading } =
    useConnectorOwnerByUsername(username);
  const targetUserId = username ? owner?.id : userId ?? undefined;
  const { data: items = [], isLoading: itemsLoading } = useUsersIConnect(
    targetUserId,
    { confirmedOnly: !!username }
  );
  const isLoading = (!!username && ownerLoading) || itemsLoading;

  if (username && !ownerLoading && !owner) {
    return (
      <div className="min-h-screen overflow-hidden">
        <FacebookNavbar />
        <main data-app-scroll className="app-main app-pb-nav">
          <div className="container max-w-2xl py-6 px-4 space-y-4 pb-32">
            <BackToHomeBar />
            <p className="text-muted-foreground text-center py-10">
              Không tìm thấy người dùng @{username}
            </p>
            <BackToHomeCTA />
          </div>
        </main>
        <MobileBottomNav />
      </div>
    );
  }

  if (!username && !userId) {
    return (
      <div className="min-h-screen overflow-hidden">
        <FacebookNavbar />
        <main data-app-scroll className="app-main app-pb-nav">
          <div className="container max-w-2xl py-6 px-4 space-y-4 pb-32">
            <BackToHomeBar />
            <p className="text-muted-foreground text-center py-10">{t('cgpLogin')}</p>
            <BackToHomeCTA />
          </div>
        </main>
        <MobileBottomNav />
      </div>
    );
  }

  const visibleItems = visibleConnections(items);
  // Header counts only what is shown: real users with a username,
  // excluding LoveHUB/house/wallet accounts and under-10.000-CAMLY gifts.
  const totalBase = visibleItems.length * 10;
  const totalGrowth = visibleItems.reduce(
    (s, it) => s + (it.growth_events ?? []).reduce((a: number, e: any) => a + (e.score_delta ?? 0), 0),
    0
  );

  return (
    <div className="min-h-screen overflow-hidden">
      <FacebookNavbar />
      <main data-app-scroll className="app-main app-pb-nav">
        <div className="container max-w-2xl py-4 px-4 pb-32 space-y-4">
          <BackToHomeBar />
          <header className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm">
              <Sparkles className="w-4 h-4" />
              Connector Hall
            </div>
            <h1 className="text-2xl font-bold">{t('cgpTitle')}</h1>
            <p className="text-sm text-muted-foreground">
          {username && (
            <span className="font-semibold text-foreground">@{owner?.username ?? username} · </span>
          )}
          {t('cgpTotalPrefix')}<span className="font-semibold text-foreground">{visibleItems.length}</span>{t('cgpLsReceived')}{" "}
          <span className="font-semibold text-primary">+{totalBase + totalGrowth}</span>
        </p>
      </header>

      {isLoading && (
        <div className="space-y-3" aria-busy="true" aria-label={t('cgpLoading')}>
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-4">
              <div className="flex items-center gap-3 animate-pulse">
                <div className="w-12 h-12 rounded-full bg-muted shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/5 rounded bg-muted" />
                  <div className="h-3 w-3/5 rounded bg-muted" />
                  <div className="h-3 w-1/2 rounded bg-muted" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {!isLoading && visibleItems.length === 0 && (
        <Card className="p-6 text-center space-y-2">
          <p className="text-muted-foreground">
            {username ? "Chưa có Connections nào." : t('cgpEmpty')}
          </p>
          {!username && (
            <Link to="/donations" className="text-primary text-sm underline">{t('cgpGoDonations')}</Link>
          )}
        </Card>
      )}

      <div className="space-y-3">
        {visibleItems.map((it: any) => (
          <Card key={it.id} className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              {it.new_user?.username ? (
                <Link
                  to={`/${it.new_user.profile_username ?? it.new_user.username}`}
                  className="flex min-w-0 flex-1 items-center gap-3 touch-manipulation"
                >
                  <Avatar className="w-12 h-12 shrink-0">
                    <AvatarImage src={it.new_user?.avatar_url ?? undefined} referrerPolicy="no-referrer" loading="lazy" decoding="async" />
                    <AvatarFallback>{(it.new_user?.display_name ?? it.new_user?.username ?? "?").slice(0, 1)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate hover:underline">
                      {it.new_user?.display_name || it.new_user?.full_name || it.new_user?.username || "User"}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      @{it.new_user?.username} · {new Date(it.matched_at).toLocaleDateString("vi-VN")}
                    </div>
                  </div>
                </Link>
              ) : (
                <>
                  <Avatar className="w-12 h-12 shrink-0">
                    <AvatarImage src={it.new_user?.avatar_url ?? undefined} referrerPolicy="no-referrer" loading="lazy" decoding="async" />
                    <AvatarFallback>{(it.new_user?.display_name ?? it.new_user?.username ?? "?").slice(0, 1)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">
                      {it.new_user?.display_name || it.new_user?.full_name || it.new_user?.username || "User"}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {new Date(it.matched_at).toLocaleDateString("vi-VN")}
                    </div>
                  </div>
                </>
              )}
              <Badge variant="secondary" className="shrink-0">+10 base</Badge>
            </div>

            <div className="text-sm text-muted-foreground">
              {Number(it.amount) > 0
                    ? `Tặng: ${formatGifts(it.gifts) || `${Number(it.amount).toLocaleString("vi-VN")} ${it.token_symbol}`}`
                    : "Tự chọn Connector"}
            </div>

            {(it.growth_events ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1">
                {it.growth_events.map((e: any) => (
                  <Badge key={e.milestone} variant="outline" className="text-xs">
                    {milestoneKey[e.milestone] ? t(milestoneKey[e.milestone]) : e.milestone} +{e.score_delta}
                  </Badge>
                ))}
              </div>
            )}
          </Card>
        ))}
          </div>

          <BackToHomeCTA />
        </div>
      </main>
      <MobileBottomNav />
    </div>
  );
}
