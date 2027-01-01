import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import { useLanguage } from '@/i18n/LanguageContext';
import { Users, Video, BadgeDollarSign, Coins, Gift, HandHeart, LucideIcon } from 'lucide-react';
import { formatNumber } from '@/lib/formatters';
import { useTokenPrices } from '@/hooks/useTokenPrices';

import camlyLogo from '@/assets/tokens/camly-logo.webp';
import { ClaimHistoryModal } from './ClaimHistoryModal';
import { CountUp } from './CountUp';
import { NewMembersModal } from './NewMembersModal';
import { ContentStatsModal, ContentStatsType } from './ContentStatsModal';
import { GlobalGiftStatsModal, GlobalGiftDirection } from './GlobalGiftStatsModal';

interface AppStats {
  totalUsers: number;
  totalRewards: number;
  totalCamlyClaimed: number;
  totalVideosCombined: number;
  totalSentUsd: number;
  totalReceivedUsd: number;
}

const fmtInt = (n: number) => formatNumber(Math.round(n));

type ModalType = 'members' | 'claimed' | 'videos' | 'gifts_sent' | 'gifts_received' | 'wallet_flow' | null;

function formatCompactUsd(n: number): string {
  if (!n || !isFinite(n)) return '$0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `$${(n / 1_000).toFixed(2)}K`;
  return `$${n.toFixed(2)}`;
}

const HONOR_STATS_CACHE_KEY = 'fun-honor-board-stats-v1';

function readHonorStatsCache(): AppStats | undefined {
  try {
    const raw = localStorage.getItem(HONOR_STATS_CACHE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<AppStats>;
    const stats = {
      totalUsers: Number(parsed.totalUsers) || 0,
      totalRewards: Number(parsed.totalRewards) || 0,
      totalCamlyClaimed: Number(parsed.totalCamlyClaimed) || 0,
      totalVideosCombined: Number(parsed.totalVideosCombined) || 0,
      totalSentUsd: Number(parsed.totalSentUsd) || 0,
      totalReceivedUsd: Number(parsed.totalReceivedUsd) || 0,
    };
    return stats.totalUsers > 0 ? stats : undefined;
  } catch { return undefined; }
}

function writeHonorStatsCache(stats: AppStats) {
  try { localStorage.setItem(HONOR_STATS_CACHE_KEY, JSON.stringify(stats)); } catch { /* bỏ qua nếu trình duyệt chặn lưu trữ */ }
}

export const AppHonorBoard = memo(() => {
  const { t, language } = useLanguage();
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const { data: prices } = useTokenPrices();

  // Chỉ dùng giá thật — KHÔNG fallback số bịa
  const priceMap = (() => {
    const out: Record<string, number> = {};
    for (const [sym, v] of Object.entries(prices ?? {})) {
      if (v && typeof v.usd === 'number') out[sym] = v.usd;
    }
    // Aliases for wrapped tokens
    if (out.BTC && !out.BTCB) out.BTCB = out.BTC;
    if (out.BTC && !out.WBTC) out.WBTC = out.BTC;
    if (out.BNB && !out.WBNB) out.WBNB = out.BNB;
    if (out.ETH && !out.WETH) out.WETH = out.ETH;
    return out;
  })();

  const pricesUnavailable = Object.keys(priceMap).length === 0;
  const priceKey = JSON.stringify(priceMap);

  const { data: stats, isLoading, isError, refetch } = useQuery({
    // Khóa ổn định: giá token về sau không được hủy/gọi lại RPC nặng từ đầu.
    queryKey: ['app-honor-board-stats'],
    queryFn: async (): Promise<AppStats> => {
      const { data, error } = await Promise.race([
        supabase.rpc('get_app_stats', { p_prices: priceMap }),
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('HONOR_STATS_TIMEOUT')), 45000)),
      ]);
      if (error) throw error;
      const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null ?? {};
      const nextStats = {
        totalUsers: Number(row.total_users) || 0,
        totalRewards: Number(row.total_rewards) || 0,
        totalCamlyClaimed: Number(row.total_camly_claimed) || 0,
        totalVideosCombined: Number(row.total_videos_combined) || 0,
        totalSentUsd: Number(row.total_sent_usd) || 0,
        totalReceivedUsd: Number(row.total_received_usd) || 0,
      };
      writeHonorStatsCache(nextStats);
      return nextStats;
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    placeholderData: (prev) => prev ?? readHonorStatsCache(),
    retry: 2,
    retryDelay: 2000,
  });

  const pricedStatsKeyRef = useRef('');
  useEffect(() => {
    if (!stats || pricesUnavailable || pricedStatsKeyRef.current === priceKey) return;
    pricedStatsKeyRef.current = priceKey;
    void refetch();
  }, [priceKey, pricesUnavailable, refetch, stats]);


  type StatItem = {
    icon: LucideIcon;
    label: string;
    value: number;
    format: (n: number) => string;
    showCamlyLogo?: boolean;
    modalType: ModalType;
    usdBased?: boolean;
  };

  const statItems: StatItem[] = useMemo(() => [
    {
      icon: Users,
      label: t('totalUsers'),
      value: stats?.totalUsers || 0,
      format: fmtInt,
      modalType: 'members',
    },
    {
      icon: Video,
      label: t('totalVideosCombined'),
      value: stats?.totalVideosCombined || 0,
      format: fmtInt,
      modalType: 'videos',
    },
    {
      icon: Gift,
      label: t('globalTotalSent'),
      value: stats?.totalSentUsd || 0,
      format: formatCompactUsd,
      modalType: 'gifts_sent',
      usdBased: true,
    },
    {
      icon: HandHeart,
      label: t('globalTotalReceived'),
      value: stats?.totalReceivedUsd || 0,
      format: formatCompactUsd,
      modalType: 'gifts_received',
      usdBased: true,
    },
    {
      icon: BadgeDollarSign,
      label: t('totalRewards'),
      value: stats?.totalRewards || 0,
      format: fmtInt,
      showCamlyLogo: true,
      modalType: null,
    },
    {
      icon: Coins,
      label: t('totalCamlyClaimed'),
      value: stats?.totalCamlyClaimed || 0,
      format: fmtInt,
      showCamlyLogo: true,
      modalType: 'claimed',
    },
  ], [t, stats, pricesUnavailable]);

  // Mọi hook phải chạy trước lệnh return sớm. Trước đây useMemo nằm sau
  // trạng thái loading nên khi dữ liệu về, React lỗi thứ tự hook và khung
  // bảo vệ ẩn mất toàn bộ cột phải.
  if ((isLoading || (!stats && !isError)) && !stats) {
    return (
      <div className="rounded-2xl overflow-hidden border-2 border-gold/60 bg-card shadow-lg p-3" aria-busy="true">
        <Skeleton className="mx-auto mb-3 h-8 w-44" />
        <div className="grid grid-cols-1 gap-2">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="flex h-11 items-center rounded-full border-[3px] border-[#D4AF37] bg-gradient-to-b from-[#1a7d45] via-[#166534] to-[#0d4a2a] px-4">
              <Skeleton className="h-3 w-2/3 bg-white/25" />
              <Skeleton className="ml-auto h-3 w-14 bg-[#FFD700]/50" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isError && !stats) {
    return (
      <div className="rounded-2xl overflow-hidden border-2 border-gold/60 bg-card shadow-lg p-4 text-center">
        <h3 className="mb-2 text-xl font-black uppercase tracking-wider text-emerald-800">Honor Board</h3>
        <div className="mb-3 grid grid-cols-1 gap-2" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="flex h-11 items-center rounded-full border-[3px] border-[#D4AF37] bg-gradient-to-b from-[#1a7d45] via-[#166534] to-[#0d4a2a] px-4">
              <Skeleton className="h-3 w-2/3 bg-white/25" />
              <Skeleton className="ml-auto h-3 w-14 bg-[#FFD700]/50" />
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {language === 'vi' ? 'Chưa tải được số liệu Honor Board.' : 'Honor Board data could not be loaded yet.'}
        </p>
        <button type="button" onClick={() => refetch()} className="mt-3 rounded-full bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800">
          {language === 'vi' ? 'Tải lại' : 'Reload'}
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden border-2 border-gold/60 bg-card shadow-lg">
      <div className="relative p-3 space-y-3">
        {/* Header */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            <img 
              src="/fun-profile-logo-40.webp" 
              alt="Fun Profile Web3" 
              width={40} 
              height={40} 
              className="w-10 h-10 rounded-full border border-gold/50" 
            />
            <h3 
              className="font-black text-[22px] tracking-wider uppercase"
              style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                background: 'linear-gradient(90deg, #FF3B3B 0%, #FF7A1A 15%, #FFC700 30%, #8BD600 45%, #00C853 58%, #00BCD4 72%, #2979FF 85%, #8E24AA 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Honor Board
            </h3>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 gap-2">
          {statItems.map((item, index) => (
            <div 
              key={item.label} 
              className="flex items-center gap-3 py-2.5 px-4 rounded-full bg-gradient-to-b from-[#1a7d45] via-[#166534] to-[#0d4a2a] border-[3px] border-[#D4AF37] transition-[transform,box-shadow] duration-300 hover:scale-[1.02] cursor-pointer ring-2 ring-transparent hover:ring-[#FFD700]/50"
              onClick={() => item.modalType && setActiveModal(item.modalType)}
            >
              <div className="p-1.5 rounded-full bg-white/10 shrink-0">
                <item.icon className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 flex items-center justify-between gap-2 min-w-0 overflow-hidden">
                <span className="text-white text-[10px] sm:text-xs uppercase font-extrabold truncate flex-shrink min-w-0 underline decoration-dotted underline-offset-2">
                  {item.label}
                </span>
                <span className="text-[#FFD700] font-bold text-[11px] sm:text-sm flex items-center gap-1 flex-shrink-0">
                  {item.usdBased && pricesUnavailable ? (
                    <span
                      className="text-white text-[10px] font-bold whitespace-nowrap"
                      title={t('ahbNoPriceTitle')}
                    >
                      {t('ahbNoPrice')}
                    </span>
                  ) : (
                    <CountUp value={item.value} format={item.format} duration={2000} animateOnMount={false} className="tabular-nums" />
                  )}
                  {item.showCamlyLogo && (
                    <img 
                      src={camlyLogo} 
                      alt="CAMLY" 
                      className="w-4 h-4 inline-block flex-shrink-0" 
                    />
                  )}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Wallet Flow reference link */}
        <button
          type="button"
          onClick={() => setActiveModal('wallet_flow')}
          className="w-full text-center text-[10px] sm:text-xs text-white font-bold hover:text-[#FFD700] underline decoration-dotted underline-offset-2 transition-colors pt-1"
        >
          {t('globalWalletFlowLink')}
        </button>

        {/* Modals */}
        <NewMembersModal open={activeModal === 'members'} onOpenChange={(o) => !o && setActiveModal(null)} />
        <ClaimHistoryModal open={activeModal === 'claimed'} onOpenChange={(o) => !o && setActiveModal(null)} />
        {activeModal === 'videos' && (
          <ContentStatsModal
            open={true}
            onOpenChange={(o) => !o && setActiveModal(null)}
            type={'posts' as ContentStatsType}
            title={t('totalVideosCombined')}
            icon={Video}
          />
        )}
        {(activeModal === 'gifts_sent' || activeModal === 'gifts_received') && (
          <GlobalGiftStatsModal
            open={true}
            onOpenChange={(o) => !o && setActiveModal(null)}
            direction={(activeModal === 'gifts_sent' ? 'sent' : 'received') as GlobalGiftDirection}
            totalUsd={activeModal === 'gifts_sent' ? (stats?.totalSentUsd || 0) : (stats?.totalReceivedUsd || 0)}
          />
        )}
        {activeModal === 'wallet_flow' && (
          <GlobalGiftStatsModal
            open={true}
            onOpenChange={(o) => !o && setActiveModal(null)}
            direction={'received' as GlobalGiftDirection}
            totalUsd={0}
            mode="flow"
          />
        )}
      </div>
    </div>
  );
});

AppHonorBoard.displayName = 'AppHonorBoard';
