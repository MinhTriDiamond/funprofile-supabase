import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowUp, Share2, BadgeDollarSign, Coins, Gift, Users, Video, Calendar, Heart, Send } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { GiftBreakdownDialog } from './GiftBreakdownDialog';
import { useGiftBreakdown } from '@/hooks/useGiftBreakdown';

interface CoverHonorBoardProps {
  userId: string;
  username: string;
  avatarUrl?: string;
}

export const CoverHonorBoard = ({ userId, username, avatarUrl }: CoverHonorBoardProps) => {
  const { t, language } = useLanguage();
  
  const [breakdownDir, setBreakdownDir] = useState<'sent' | 'received' | null>(null);
  const { data: sentBreakdown } = useGiftBreakdown(userId, 'sent');
  const { data: receivedBreakdown } = useGiftBreakdown(userId, 'received');

  // Use dedicated RPC that includes banned users' data
  const { data: honorData, isLoading: loading } = useQuery({
    queryKey: ['honor-stats', userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_user_honor_stats', { p_user_id: userId });
      if (error) throw error;
      return data?.[0] || null;
    },
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    placeholderData: (prev) => prev,
  });

  const stats = {
    posts_count: Number(honorData?.actual_posts_count) || Number(honorData?.posts_count) || 0,
    comments_count: Number(honorData?.actual_comments_count) || Number(honorData?.comments_count) || 0,
    reactions_on_posts: Number(honorData?.actual_reactions_count) || Number(honorData?.reactions_on_posts) || 0,
    shares_count: Number(honorData?.actual_shares_count) || Number(honorData?.shares_count) || 0,
    friends_count: Number(honorData?.actual_friends_count) || Number(honorData?.friends_count) || 0,
    livestreams_count: Number(honorData?.livestreams_count) || 0,
    claimable: Math.max(0, (Number(honorData?.total_reward) || 0) - (Number(honorData?.claimed_amount) || 0)),
    claimed: Number(honorData?.claimed_amount) || 0,
    today_reward: Number(honorData?.today_reward) || 0,
    total_reward: Number(honorData?.total_reward) || 0,
  };

  const formatNumber = (num: number): string => {
    return num.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US');
  };

  if (loading && !honorData) {
    return (
      <div className="w-full h-full">
        <Skeleton className="h-full min-h-[150px] lg:min-h-[240px] w-full rounded-2xl" />
      </div>
    );
  }

  // Helper to get font size based on number of digits
  const getValueFontSize = (value: number): string => {
    const digits = formatNumber(value).length;
    if (digits <= 4) return 'text-[19px] min-[420px]:max-[639px]:text-[18px] sm:text-[13px] lg:text-base';
    if (digits <= 6) return 'text-[19px] min-[420px]:max-[639px]:text-[18px] sm:text-xs lg:text-sm';
    if (digits <= 8) return 'text-[19px] min-[420px]:max-[639px]:text-[18px] sm:text-[11px] lg:text-[13px]';
    return 'text-[19px] min-[420px]:max-[639px]:text-[18px] sm:text-[10px] lg:text-xs';
  };

  // Helper to capitalize first letter only
  const capitalizeFirst = (str: string) => str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();

  const StatRow = ({ icon, label, value, displayValue, onClick }: { icon: React.ReactNode; label: string; value: number; displayValue?: string; onClick?: () => void }) => (
    <div
      onClick={onClick}
      className="flex w-full h-full min-w-0 min-h-0 box-border items-center justify-between gap-0.5 py-0.5 sm:py-1 lg:py-2 px-1.5 sm:px-2 lg:px-4 rounded-full sm:rounded-full lg:rounded-full bg-gradient-to-b from-[#1a7d45] via-[#166534] to-[#0d4a2a] backdrop-blur-sm border-2 lg:border-[3px] border-[#D4AF37] shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] overflow-hidden transition-all duration-300 hover:scale-[1.02] cursor-pointer"
    >
      <div className="flex items-center gap-1 sm:gap-2 flex-1 min-w-0 overflow-hidden">
        <div className="text-[#F5E6C8] flex-shrink-0">
          {icon}
        </div>
        <span 
          className="text-[#F5E6C8] text-[20px] min-[420px]:max-[639px]:text-[19px] sm:text-[10px] lg:text-[13px] leading-none tracking-tight lg:tracking-wide whitespace-nowrap font-semibold sm:font-medium"
        >
          {capitalizeFirst(label)}
        </span>
      </div>
      <span 
        className={`text-[#FFD700] ${getValueFontSize(value)} tabular-nums flex-shrink-0 ml-1 lg:ml-2 font-bold whitespace-nowrap`}
      >
        {displayValue ?? formatNumber(value)}
      </span>
    </div>
  );

  const formatUsd = (n: number) =>
    '$' + n.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 });

  return (
    <>
      {/* Desktop: Inline block for profile info section - aligned to right */}
      <div className="w-full h-full flex">
        {/* Main Container - Glassmorphism with green gradient matching homepage */}
        <div 
          className="rounded-2xl overflow-hidden bg-white/95 backdrop-blur-xl shadow-xl w-full h-full"
          style={{
            border: '3px solid transparent',
            backgroundImage: 'linear-gradient(white, white), linear-gradient(135deg, #22c55e 0%, #4ade80 25%, #22c55e 50%, #16a34a 75%, #22c55e 100%)',
            backgroundOrigin: 'border-box',
            backgroundClip: 'padding-box, border-box',
            boxShadow: '0 8px 32px rgba(13, 74, 42, 0.35), 0 0 18px rgba(212, 175, 55, 0.45)'
          }}
        >
          <div className="p-2 sm:p-2 lg:p-4 flex flex-col h-full min-h-0">
            {/* Header - Logo, Title, Avatar */}
            <div className="text-center mb-0.5 sm:mb-1 lg:mb-3 shrink-0">
              <div className="flex items-center justify-center gap-2">
                {/* FUN Profile Logo */}
                <img 
                  src="/fun-profile-logo-40.webp" 
                  alt="FUN Profile" 
                  className="w-10 h-10 min-[420px]:max-[639px]:w-9 min-[420px]:max-[639px]:h-9 sm:w-6 sm:h-6 lg:w-10 lg:h-10 rounded-full border-2 border-[#D4AF37] shadow-[0_0_14px_rgba(212,175,55,0.7)]"
                />
                <h1 
                  className="text-[25px] min-[420px]:max-[639px]:text-[23px] sm:text-[15px] lg:text-[22px] whitespace-nowrap tracking-wider uppercase leading-none font-black"
                  style={{
                    fontFamily: "'Playfair Display', Georgia, serif",
                    background: 'linear-gradient(90deg, #FF6B9D 0%, #C44FE2 15%, #7B68EE 30%, #00CED1 50%, #98FB98 70%, #FFFF00 85%, #FFB347 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                    filter: 'drop-shadow(1px 1px 0px rgba(255,255,255,0.5)) drop-shadow(0 0 8px rgba(255, 182, 193, 0.5))',
                  }}
                >
                  HONOR BOARD
                </h1>
                {/* User Avatar */}
                <Avatar className="w-10 h-10 min-[420px]:max-[639px]:w-9 min-[420px]:max-[639px]:h-9 sm:w-6 sm:h-6 lg:w-10 lg:h-10 border-2 border-[#D4AF37] shadow-[0_0_14px_rgba(212,175,55,0.7)]">
                  <AvatarImage src={avatarUrl} sizeHint="sm" />
                  <AvatarFallback className="bg-gradient-to-br from-green-600 to-green-800 text-white font-bold text-sm">
                    {username?.[0]?.toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
              </div>
            </div>

            {/* Bốn hàng ô gọn, dàn đều hết chiều cao bảng cho cân đối.
                Thứ tự cột như mẫu Ái Vân chốt: trái Bài viết/Bạn bè/Hôm nay/Tổng tặng,
                phải Còn claim được/Đã claim/Tổng thưởng/Tổng nhận. */}
            <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] grid-rows-[repeat(4,minmax(0,1fr))] grid-flow-col [&>*]:w-full [&>*]:h-full [&>*]:min-w-0 [&>*]:box-border gap-x-1 sm:gap-x-1.5 lg:gap-x-2.5 gap-y-0.5 sm:gap-y-1 lg:gap-y-2 flex-1 min-h-0 max-sm:flex-none max-sm:[grid-template-columns:calc(min(128px,36vw)/0.54)_calc(min(128px,36vw)/0.54)] max-sm:[grid-template-rows:repeat(4,calc(30px/0.54))] min-[420px]:max-[639px]:[grid-template-columns:calc(min(128px,36vw)/0.6)_calc(min(128px,36vw)/0.6)] min-[420px]:max-[639px]:[grid-template-rows:repeat(4,calc(30px/0.6))] sm:[grid-template-columns:repeat(2,minmax(0,1fr))] sm:[grid-template-rows:repeat(4,minmax(0,1fr))]">
              <StatRow icon={<ArrowUp className="w-5 h-5 min-[420px]:max-[639px]:w-[18px] min-[420px]:max-[639px]:h-[18px] sm:w-3 sm:h-3 lg:w-[18px] lg:h-[18px]" />} label={t('posts')} value={stats.posts_count} />
              <StatRow icon={<Users className="w-5 h-5 min-[420px]:max-[639px]:w-[18px] min-[420px]:max-[639px]:h-[18px] sm:w-3 sm:h-3 lg:w-[18px] lg:h-[18px]" />} label={t('friends')} value={stats.friends_count} />
              <StatRow icon={<Calendar className="w-5 h-5 min-[420px]:max-[639px]:w-[18px] min-[420px]:max-[639px]:h-[18px] sm:w-3 sm:h-3 lg:w-[18px] lg:h-[18px]" />} label={t('walletToday')} value={stats.today_reward} />
              <StatRow
                icon={<Send className="w-5 h-5 min-[420px]:max-[639px]:w-[18px] min-[420px]:max-[639px]:h-[18px] sm:w-3 sm:h-3 lg:w-[18px] lg:h-[18px]" />}
                label={t('totalSent')}
                value={sentBreakdown?.totalUsd || 0}
                displayValue={sentBreakdown?.pricesUnavailable ? 'Chưa có giá' : formatUsd(sentBreakdown?.totalUsd || 0)}
                onClick={() => setBreakdownDir('sent')}
              />
              <StatRow icon={<Gift className="w-5 h-5 min-[420px]:max-[639px]:w-[18px] min-[420px]:max-[639px]:h-[18px] sm:w-3 sm:h-3 lg:w-[18px] lg:h-[18px]" />} label={t('walletClaimable')} value={stats.claimable} />
              <StatRow icon={<Coins className="w-5 h-5 min-[420px]:max-[639px]:w-[18px] min-[420px]:max-[639px]:h-[18px] sm:w-3 sm:h-3 lg:w-[18px] lg:h-[18px]" />} label={t('walletClaimed')} value={stats.claimed} />
              <StatRow icon={<BadgeDollarSign className="w-5 h-5 min-[420px]:max-[639px]:w-[18px] min-[420px]:max-[639px]:h-[18px] sm:w-3 sm:h-3 lg:w-[18px] lg:h-[18px]" />} label={t('totalReward')} value={stats.total_reward} />
              <StatRow
                icon={<Heart className="w-5 h-5 min-[420px]:max-[639px]:w-[18px] min-[420px]:max-[639px]:h-[18px] sm:w-3 sm:h-3 lg:w-[18px] lg:h-[18px]" />}
                label={t('totalReceived')}
                value={receivedBreakdown?.totalUsd || 0}
                displayValue={receivedBreakdown?.pricesUnavailable ? 'Chưa có giá' : formatUsd(receivedBreakdown?.totalUsd || 0)}
                onClick={() => setBreakdownDir('received')}
              />
            </div>
          </div>
        </div>
      </div>

      {breakdownDir && (
        <GiftBreakdownDialog
          userId={userId}
          direction={breakdownDir}
          open={!!breakdownDir}
          onOpenChange={(o) => !o && setBreakdownDir(null)}
        />
      )}
    </>
  );
};

// Standalone Mobile Stats component for use in bottom sheet
interface MobileStatsProps {
  userId: string;
  username: string;
  avatarUrl?: string;
}

export const MobileStats = ({ userId, username, avatarUrl }: MobileStatsProps) => {
  const { t, language } = useLanguage();
  const [breakdownDir, setBreakdownDir] = useState<'sent' | 'received' | null>(null);
  const { data: sentBreakdown } = useGiftBreakdown(userId, 'sent');
  const { data: receivedBreakdown } = useGiftBreakdown(userId, 'received');

  const { data: honorData, isLoading: loading } = useQuery({
    queryKey: ['honor-stats', userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_user_honor_stats', { p_user_id: userId });
      if (error) throw error;
      return data?.[0] || null;
    },
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    placeholderData: (prev) => prev,
  });

  const stats = {
    posts_count: Number(honorData?.actual_posts_count) || Number(honorData?.posts_count) || 0,
    comments_count: Number(honorData?.actual_comments_count) || Number(honorData?.comments_count) || 0,
    reactions_on_posts: Number(honorData?.actual_reactions_count) || Number(honorData?.reactions_on_posts) || 0,
    shares_count: Number(honorData?.actual_shares_count) || Number(honorData?.shares_count) || 0,
    friends_count: Number(honorData?.actual_friends_count) || Number(honorData?.friends_count) || 0,
    livestreams_count: Number(honorData?.livestreams_count) || 0,
    claimable: Math.max(0, (Number(honorData?.total_reward) || 0) - (Number(honorData?.claimed_amount) || 0)),
    claimed: Number(honorData?.claimed_amount) || 0,
    today_reward: Number(honorData?.today_reward) || 0,
    total_reward: Number(honorData?.total_reward) || 0,
  };

  const formatNumber = (num: number): string => num.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US');
  
  // Helper to get font size based on number of digits for mobile
  const getValueFontSize = (value: number): string => {
    const digits = formatNumber(value).length;
    return 'text-[13px]';
  };

  // Mobile stat cell with auto-scaling font - matching homepage green style
  const MobileStatCell = ({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) => (
    <div className="w-full h-full min-w-0 box-border bg-gradient-to-b from-[#1a7d45] via-[#166534] to-[#0d4a2a] rounded-full py-1 px-2 border-2 border-[#D4AF37] shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] overflow-hidden transition-all duration-300 hover:scale-[1.02]">
      <div className="mx-auto text-[#F5E6C8] mb-0.5 flex justify-center">{icon}</div>
      <div className={`text-[#FFD700] ${getValueFontSize(value)} tabular-nums whitespace-nowrap font-extrabold`}>{formatNumber(value)}</div>
      <div className="text-[#F5E6C8]/90 text-[10px] uppercase leading-none whitespace-nowrap font-bold">{label}</div>
    </div>
  );

  // Mobile total row with auto-scaling font - matching homepage green style
  const MobileTotalRow = ({ icon, label, value, displayValue, onClick }: { icon: React.ReactNode; label: string; value: number; displayValue?: string; onClick?: () => void }) => (
    <div
      onClick={onClick}
      className={`bg-gradient-to-b from-[#1a7d45] via-[#166534] to-[#0d4a2a] rounded-full py-0.5 px-2 border-2 border-[#D4AF37] shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] flex flex-row items-center justify-between gap-1 overflow-hidden transition-all duration-300 hover:scale-[1.02] ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center gap-1 min-w-0">
        <div className="text-[#F5E6C8] flex-shrink-0">{icon}</div>
        <span className="text-[#F5E6C8] text-[11px] leading-none whitespace-nowrap font-semibold">{label}</span>
      </div>
      <span className={`text-[#FFD700] ${getValueFontSize(value)} tabular-nums font-extrabold leading-none whitespace-nowrap`}>{displayValue ?? formatNumber(value)}</span>
    </div>
  );

  const formatUsd = (n: number) =>
    '$' + n.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 });

  if (loading && !honorData) {
    return (
      <div className="w-full h-full">
        <Skeleton className="h-full min-h-[180px] w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="w-full h-full">
      <div 
        className="rounded-2xl overflow-hidden bg-white/95 backdrop-blur-xl shadow-xl h-full"
        style={{
          border: '3px solid transparent',
          backgroundImage: 'linear-gradient(white, white), linear-gradient(135deg, #22c55e 0%, #4ade80 25%, #22c55e 50%, #16a34a 75%, #22c55e 100%)',
          backgroundOrigin: 'border-box',
          backgroundClip: 'padding-box, border-box',
          boxShadow: '0 8px 28px rgba(13, 74, 42, 0.30), 0 0 16px rgba(212, 175, 55, 0.45)'
        }}
      >
        <div className="p-2 flex flex-col h-full">
          {/* Header - Logo, Title, Avatar - matching desktop */}
          <div className="text-center mb-0.5">
            <div className="flex items-center justify-center gap-2">
              <img 
                src="/fun-profile-logo-40.webp" 
                alt="FUN Profile" 
                className="w-6 h-6 rounded-full border-2 border-[#D4AF37] shadow-[0_0_14px_rgba(212,175,55,0.7)]"
              />
              <h1 
                className="text-[15px] tracking-wide uppercase leading-none font-black"
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  background: 'linear-gradient(90deg, #FF6B9D 0%, #C44FE2 15%, #7B68EE 30%, #00CED1 50%, #98FB98 70%, #FFFF00 85%, #FFB347 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                  filter: 'drop-shadow(1px 1px 0px rgba(255,255,255,0.5)) drop-shadow(0 0 8px rgba(255, 182, 193, 0.5))',
                }}
              >
                HONOR BOARD
              </h1>
              <Avatar className="w-6 h-6 border-2 border-[#D4AF37] shadow-[0_0_14px_rgba(212,175,55,0.7)]">
                <AvatarImage src={avatarUrl} sizeHint="sm" />
                <AvatarFallback className="bg-gradient-to-br from-green-600 to-green-800 text-white font-bold text-xs">
                  {username?.[0]?.toUpperCase() || 'U'}
                </AvatarFallback>
              </Avatar>
            </div>
          </div>
          
          {/* Bốn hàng ô gọn, dàn đều hết chiều cao bảng trên ảnh bìa,
              thứ tự cột như máy tính */}
          <div className="grid grid-cols-[min(128px,36vw)_min(128px,36vw)] grid-rows-[repeat(4,30px)] grid-flow-col gap-x-1 gap-y-1 min-h-0 [&>*]:w-full [&>*]:h-full [&>*]:min-w-0 [&>*]:box-border mx-auto">
            <MobileTotalRow icon={<ArrowUp className="w-3 h-3" />} label={t('posts')} value={stats.posts_count} />
            <MobileTotalRow icon={<Users className="w-3 h-3" />} label={t('friends')} value={stats.friends_count} />
            <MobileTotalRow icon={<Calendar className="w-3 h-3" />} label={t('walletToday')} value={stats.today_reward} />
            <MobileTotalRow
              icon={<Send className="w-3 h-3" />}
              label={t('totalSent')}
              value={sentBreakdown?.totalUsd || 0}
              displayValue={sentBreakdown?.pricesUnavailable ? 'Chưa có giá' : formatUsd(sentBreakdown?.totalUsd || 0)}
              onClick={() => setBreakdownDir('sent')}
            />
            <MobileTotalRow icon={<Gift className="w-3 h-3" />} label={t('walletClaimable')} value={stats.claimable} />
            <MobileTotalRow icon={<Coins className="w-3 h-3" />} label={t('walletClaimed')} value={stats.claimed} />
            <MobileTotalRow icon={<BadgeDollarSign className="w-3 h-3" />} label={t('totalReward')} value={stats.total_reward} />
            <MobileTotalRow
              icon={<Heart className="w-3 h-3" />}
              label={t('totalReceived')}
              value={receivedBreakdown?.totalUsd || 0}
              displayValue={receivedBreakdown?.pricesUnavailable ? 'Chưa có giá' : formatUsd(receivedBreakdown?.totalUsd || 0)}
              onClick={() => setBreakdownDir('received')}
            />
          </div>
        </div>
      </div>

      {breakdownDir && (
        <GiftBreakdownDialog
          userId={userId}
          direction={breakdownDir}
          open={!!breakdownDir}
          onOpenChange={(o) => !o && setBreakdownDir(null)}
        />
      )}
    </div>
  );
};
