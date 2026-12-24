import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowUp, Share2, BadgeDollarSign, Coins, Gift, Users, Video, Calendar, Heart, Send } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { GiftBreakdownDialog } from './GiftBreakdownDialog';
import { useGiftBreakdown } from '@/hooks/useGiftBreakdown';


// Trang trí Honor Board theo mẫu vương quốc 5D mới (13:44 24/12): lâu đài mái
// vòm vàng, thác nước hai bên, sóng ánh sáng vàng, hoa sen trắng/pha lê.
// Chỉ là lớp nền sạch vẽ bằng SVG (không chữ/số mẫu), tách riêng khỏi dữ
// liệu động; slice để không kéo giãn/bóp méo họa tiết ở mọi khung.
const HonorBoardDecor = () => (
  <svg
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 h-full w-full"
    viewBox="0 0 540 320"
    preserveAspectRatio="xMidYMid slice"
  >
    <defs>
      <linearGradient id="hb-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffe9a8" />
        <stop offset="55%" stopColor="#e8b93e" />
        <stop offset="100%" stopColor="#b8860b" />
      </linearGradient>
      <linearGradient id="hb-falls" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#bfe9ff" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#5ec8e6" stopOpacity="0.15" />
      </linearGradient>
      <radialGradient id="hb-glow" cx="50%" cy="0%" r="75%">
        <stop offset="0%" stopColor="#fff6d8" stopOpacity="0.95" />
        <stop offset="55%" stopColor="#fff6d8" stopOpacity="0.25" />
        <stop offset="100%" stopColor="#fff6d8" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="540" height="320" fill="url(#hb-glow)" />
    {/* Lâu đài mái vòm vàng hai góc trên */}
    {[0, 1].map((side) => (
      <g key={side} transform={side ? 'translate(540,0) scale(-1,1)' : undefined} opacity="0.85">
        <path d="M18 92 L18 52 L26 52 L26 40 L32 28 L38 40 L38 52 L46 52 L46 92 Z" fill="#fdf6e0" stroke="url(#hb-gold)" strokeWidth="1.6" />
        <path d="M52 96 L52 58 Q52 34 74 30 Q96 34 96 58 L96 96 Z" fill="#fffaf0" stroke="url(#hb-gold)" strokeWidth="1.8" />
        <path d="M50 58 Q74 22 98 58 Q74 46 50 58 Z" fill="url(#hb-gold)" />
        <rect x="72" y="14" width="4" height="16" rx="2" fill="url(#hb-gold)" />
        <circle cx="74" cy="12" r="4" fill="url(#hb-gold)" />
        <path d="M104 92 L104 48 L112 48 L112 36 L118 24 L124 36 L124 48 L132 48 L132 92 Z" fill="#fdf6e0" stroke="url(#hb-gold)" strokeWidth="1.6" />
        <rect x="66" y="66" width="7" height="14" rx="3.5" fill="#7fd4f2" opacity="0.8" />
        <rect x="78" y="66" width="7" height="14" rx="3.5" fill="#7fd4f2" opacity="0.8" />
        {/* Thác nước */}
        <path d="M30 96 Q34 140 28 178 L52 178 Q46 140 50 96 Z" fill="url(#hb-falls)" />
        <path d="M92 98 Q96 142 90 178 L112 178 Q106 142 110 98 Z" fill="url(#hb-falls)" opacity="0.8" />
        {/* Cây xanh quanh lâu đài */}
        <circle cx="24" cy="104" r="13" fill="#2fae5f" opacity="0.55" />
        <circle cx="128" cy="102" r="15" fill="#1e9e52" opacity="0.5" />
        <circle cx="70" cy="108" r="11" fill="#35b96a" opacity="0.45" />
      </g>
    ))}
    {/* Sóng ánh sáng vàng phía dưới */}
    <path d="M-10 286 Q90 258 180 282 T370 282 T550 274" fill="none" stroke="#ffd94d" strokeWidth="3" opacity="0.75" strokeLinecap="round" />
    <path d="M-10 300 Q110 274 220 296 T450 294 T550 288" fill="none" stroke="#e8b93e" strokeWidth="2" opacity="0.55" strokeLinecap="round" />
    <path d="M-10 268 Q130 246 270 266 T550 258" fill="none" stroke="#fff0b3" strokeWidth="2" opacity="0.6" strokeLinecap="round" />
    {/* Hoa sen trắng/pha lê hai góc dưới */}
    {[0, 1].map((side) => (
      <g key={side} transform={side ? 'translate(540,0) scale(-1,1)' : undefined}>
        <g transform="translate(38,292)">
          <path d="M0 0 Q-26 -6 -34 -26 Q-14 -24 0 -8 Q14 -24 34 -26 Q26 -6 0 0 Z" fill="#ffffff" stroke="#e8b93e" strokeWidth="1.6" opacity="0.95" />
          <path d="M0 2 Q-12 -16 0 -34 Q12 -16 0 2 Z" fill="#fff8e6" stroke="#e8b93e" strokeWidth="1.6" />
          <path d="M-4 2 Q-22 -8 -24 -22 Q-10 -16 -2 -4 Z" fill="#eaf7ff" stroke="#d9b64a" strokeWidth="1.2" />
          <path d="M4 2 Q22 -8 24 -22 Q10 -16 2 -4 Z" fill="#eaf7ff" stroke="#d9b64a" strokeWidth="1.2" />
        </g>
        {/* Pha lê xanh ngọc cạnh sen */}
        <path d="M86 306 L96 272 L106 306 Z" fill="#35d07f" opacity="0.65" stroke="#bff5d6" strokeWidth="1.2" />
        <path d="M104 308 L112 282 L120 308 Z" fill="#1eb872" opacity="0.55" stroke="#bff5d6" strokeWidth="1" />
      </g>
    ))}
    {/* Tia sáng lấp lánh */}
    {[[150, 42], [270, 26], [392, 42], [96, 210], [446, 210], [270, 300]].map(([cx, cy], i) => (
      <path
        key={i}
        d={`M${cx} ${cy - 9} L${cx + 2.4} ${cy - 2.4} L${cx + 9} ${cy} L${cx + 2.4} ${cy + 2.4} L${cx} ${cy + 9} L${cx - 2.4} ${cy + 2.4} L${cx - 9} ${cy} L${cx - 2.4} ${cy - 2.4} Z`}
        fill="#ffdf6b"
        opacity="0.85"
      />
    ))}
  </svg>
);

// Nền bảng: trời sáng vương quốc ở trên, ngọc trai ở giữa, xanh ngọc sáng ở
// dưới như mẫu; viền vàng kim loại. Kích thước khung giữ nguyên.
const honorBoardStyle: React.CSSProperties = {
  border: '3px solid transparent',
  backgroundImage:
    'radial-gradient(120% 90% at 50% 0%, rgba(255,246,216,0.95) 0%, rgba(255,246,216,0) 55%), linear-gradient(180deg, #cdeffd 0%, #eaf9ff 22%, #fff8e6 46%, #e6f7e3 72%, #b9ecc9 100%), linear-gradient(135deg, #f6d365 0%, #b8860b 28%, #ffe9a8 52%, #c9971c 76%, #f6d365 100%)',
  backgroundOrigin: 'border-box',
  backgroundClip: 'padding-box, padding-box, border-box',
  boxShadow: '0 8px 32px rgba(6, 95, 46, 0.35), 0 0 20px rgba(232, 185, 62, 0.55), inset 0 0 0 1.5px rgba(212,175,55,0.65)',
};

// Ô số liệu: dải xanh ngọc kim loại bo tròn viền vàng như dải banner trong mẫu.
const honorCellStyle: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(180deg, #3ecf74 0%, #159a4c 34%, #077a38 52%, #055c2b 78%, #0a7a3c 100%)',
  boxShadow:
    'inset 0 1.5px 0 rgba(255,255,255,0.45), inset 0 -6px 10px rgba(0,40,18,0.35), 0 2px 8px rgba(6,95,46,0.35), 0 0 10px rgba(232,185,62,0.35)',
};

const honorTitleStyle: React.CSSProperties = {
  fontFamily: "'Playfair Display', Georgia, serif",
  background: 'linear-gradient(90deg, #065f2e 0%, #0e9e52 30%, #c9971c 55%, #e8b93e 72%, #065f2e 100%)',
  WebkitBackgroundClip: 'text',
  WebkitTextFillColor: 'transparent',
  backgroundClip: 'text',
  filter: 'drop-shadow(0 1px 0 rgba(255,255,255,0.85)) drop-shadow(0 0 7px rgba(255,217,77,0.55))',
};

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

  if (loading) {
    return (
      <div className="w-full h-full">
        <Skeleton className="h-full min-h-[150px] lg:min-h-[240px] w-full rounded-2xl bg-[#b9ecc9]" />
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
      style={honorCellStyle}
      className="flex w-full h-full min-w-0 min-h-0 box-border items-center justify-between gap-0.5 py-0.5 sm:py-1 lg:py-2 px-1.5 sm:px-2 lg:px-4 rounded-full sm:rounded-full lg:rounded-full border-2 lg:border-[3px] border-[#E8B93E] overflow-hidden transition-all duration-300 hover:scale-[1.02] cursor-pointer"
    >
      <div className="flex items-center gap-1 sm:gap-2 flex-1 min-w-0 overflow-hidden">
        <div className="text-[#FFF6D8] flex-shrink-0">
          {icon}
        </div>
        <span 
          className="text-[#FFF6D8] text-[20px] min-[420px]:max-[639px]:text-[19px] sm:text-[10px] lg:text-[13px] leading-none tracking-tight lg:tracking-wide whitespace-nowrap font-semibold sm:font-medium"
        >
          {capitalizeFirst(label)}
        </span>
      </div>
      <span 
        className={`text-[#FFD94D] [text-shadow:0_1px_2px_rgba(0,40,18,0.55)] ${getValueFontSize(value)} tabular-nums flex-shrink-0 ml-1 lg:ml-2 font-bold whitespace-nowrap`}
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
          className="relative rounded-2xl overflow-hidden shadow-xl w-full h-full"
          style={honorBoardStyle}
        >
          <HonorBoardDecor />
          <div className="relative p-2 sm:p-2 lg:p-4 flex flex-col h-full min-h-0">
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
                  style={honorTitleStyle}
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
    <div style={honorCellStyle}
      className="w-full h-full min-w-0 box-border rounded-full py-1 px-2 border-2 border-[#E8B93E] overflow-hidden transition-all duration-300 hover:scale-[1.02]">
      <div className="mx-auto text-[#FFF6D8] mb-0.5 flex justify-center">{icon}</div>
      <div className={`text-[#FFD94D] [text-shadow:0_1px_2px_rgba(0,40,18,0.55)] ${getValueFontSize(value)} tabular-nums whitespace-nowrap font-extrabold`}>{formatNumber(value)}</div>
      <div className="text-[#FFF6D8]/90 text-[10px] uppercase leading-none whitespace-nowrap font-bold">{label}</div>
    </div>
  );

  // Mobile total row with auto-scaling font - matching homepage green style
  const MobileTotalRow = ({ icon, label, value, displayValue, onClick }: { icon: React.ReactNode; label: string; value: number; displayValue?: string; onClick?: () => void }) => (
    <div
      onClick={onClick}
      style={honorCellStyle}
      className={`rounded-full py-0.5 px-2 border-2 border-[#E8B93E] flex flex-row items-center justify-between gap-1 overflow-hidden transition-all duration-300 hover:scale-[1.02] ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center gap-1 min-w-0">
        <div className="text-[#FFF6D8] flex-shrink-0">{icon}</div>
        <span className="text-[#FFF6D8] text-[11px] leading-none whitespace-nowrap font-semibold">{label}</span>
      </div>
      <span className={`text-[#FFD94D] [text-shadow:0_1px_2px_rgba(0,40,18,0.55)] ${getValueFontSize(value)} tabular-nums font-extrabold leading-none whitespace-nowrap`}>{displayValue ?? formatNumber(value)}</span>
    </div>
  );

  const formatUsd = (n: number) =>
    '$' + n.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 });

  if (loading) {
    return (
      <div className="w-full h-full">
        <Skeleton className="h-full min-h-[180px] w-full rounded-2xl bg-[#b9ecc9]" />
      </div>
    );
  }

  return (
    <div className="w-full h-full">
      <div 
        className="relative rounded-2xl overflow-hidden shadow-xl h-full"
        style={honorBoardStyle}
      >
        <HonorBoardDecor />
        <div className="relative p-2 flex flex-col h-full">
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
                style={honorTitleStyle}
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
