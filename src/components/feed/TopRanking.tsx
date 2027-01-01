import { useEffect, useState, memo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Landmark, Sparkles, Users } from "lucide-react";
import { useLanguage } from '@/i18n/LanguageContext';

interface LightCommunityMember {
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string;
  light_level: string;
  light_emoji: string;
  trend: string;
  trend_emoji: string;
}


const getLevelStyle = (level: string) => {
  switch (level) {
    case "Light Architect": return "border-yellow-400 text-yellow-600 bg-yellow-50";
    case "Light Guardian": return "border-rose-400 text-rose-600 bg-rose-50";
    case "Light Builder": return "border-emerald-400 text-emerald-600 bg-emerald-50";
    case "Light Sprout": return "border-sky-400 text-sky-600 bg-sky-50";
    default: return "border-stone-300 text-stone-500 bg-stone-50";
  }
};

const LIGHT_COMMUNITY_CACHE_KEY = "fun-light-community-v1";

function readLightCommunityCache(): LightCommunityMember[] | null {
  try {
    const raw = localStorage.getItem(LIGHT_COMMUNITY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed as LightCommunityMember[] : null;
  } catch { return null; }
}

let cachedMembers: LightCommunityMember[] | null = readLightCommunityCache();

export const TopRanking = memo(() => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [members, setMembers] = useState<LightCommunityMember[]>(cachedMembers ?? []);
  const [loading, setLoading] = useState(cachedMembers === null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    fetchLightCommunity();
  }, []);

  const fetchLightCommunity = async () => {
    setLoadError(false);
    // RPC khách trả dữ liệu thật nhưng có lúc mất hơn 10 giây khi hệ thống
    // bận; chờ đủ lâu và thử lại thay vì báo trống dữ liệu.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const { data, error } = await Promise.race([
          supabase.rpc("get_light_community", { p_limit: 10 }),
          new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("LIGHT_COMMUNITY_TIMEOUT")), 45000)),
        ]);
        if (error) throw error;
        const next = (data ?? []) as LightCommunityMember[];
        cachedMembers = next;
        setMembers(next);
        if (next.length > 0) {
          try { localStorage.setItem(LIGHT_COMMUNITY_CACHE_KEY, JSON.stringify(next)); } catch { /* bỏ qua nếu trình duyệt chặn lưu trữ */ }
        }
        setLoading(false);
        return;
      } catch (error) {
        console.error("Error fetching light community:", error);
        if (attempt < 2) await new Promise((resolve) => window.setTimeout(resolve, 2000));
      }
    }
    setLoadError(true);
    setLoading(false);
  };

  const handleUserClick = (userId: string) => {
    navigate(`/profile/${userId}`);
  };

  if (loading && members.length === 0) {
    return (
      <div className="rounded-2xl overflow-hidden border bg-card shadow-sm p-4" aria-busy="true">
        <Skeleton className="mx-auto mb-3 h-6 w-44" />
        <div className="space-y-2">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="flex items-center gap-3 rounded-xl border bg-card p-3 shadow-sm">
              <Skeleton className="h-8 w-8 rounded-full" />
              <div className="flex-1 space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-3 w-16" /></div>
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden border bg-card shadow-sm">
      <div className="p-4 space-y-3">
        {/* Header */}
        <div className="text-center space-y-1">
          <div className="flex items-center justify-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h2
              className="text-[18px] font-black tracking-wider uppercase"
              style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                background: 'linear-gradient(90deg, #FF6B9D 0%, #C44FE2 15%, #7B68EE 30%, #00CED1 50%, #98FB98 70%, #FFFF00 85%, #FFB347 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              LIGHT COMMUNITY
            </h2>
            <Users className="w-4 h-4 text-emerald-500" />
          </div>
        </div>

        {/* Members list */}
        <div className="space-y-2">
          {members.map((member) => (
            <div
              key={member.user_id}
              onClick={() => handleUserClick(member.user_id)}
              className="flex items-center gap-2.5 p-3 bg-card rounded-xl border shadow-sm hover:shadow-md transition-shadow cursor-pointer"
            >
              {/* Light emoji */}
              <div className="w-8 h-8 flex items-center justify-center text-sm shrink-0">
                {member.light_level === "Light Architect" ? (
                  <Landmark className="w-4 h-4 text-emerald-600" />
                ) : (
                  member.light_emoji
                )}
              </div>

              {/* Avatar */}
              <Avatar className="w-8 h-8 shrink-0">
                <AvatarImage src={member.avatar_url} />
                <AvatarFallback className="text-xs bg-muted">
                  {member.username?.[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>

              {/* Name + username */}
              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-semibold text-xs truncate">
                  {member.display_name || member.username}
                </span>
                <span className="text-[11px] text-muted-foreground truncate">
                  @{member.username}
                </span>
              </div>

              {/* Light Level badge */}
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${getLevelStyle(member.light_level)}`}>
                {member.light_level}
              </span>
              <span className="text-xs shrink-0" title={member.trend}>
                {member.trend_emoji}
              </span>
            </div>
          ))}
          {members.length === 0 && (
            <div className="text-center py-4 text-muted-foreground text-sm">
              <p>{loadError ? 'Chưa tải được Light Community.' : t('noCommunityData')}</p>
              {loadError && (
                <button type="button" onClick={() => { setLoading(true); void fetchLightCommunity(); }} className="mt-3 rounded-full bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800">
                  Tải lại
                </button>
              )}
            </div>
          )}
        </div>

        {/* CTA Button */}
        <Button
          onClick={() => navigate("/leaderboard")}
          variant="outline"
          className="w-full mt-1 font-semibold transition-colors group"
        >
          {t('trkExploreCommunity')}
          <ChevronRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
        </Button>
      </div>
    </div>
  );
});

TopRanking.displayName = "TopRanking";
