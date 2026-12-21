import { GiftMessageContent } from '@/components/donations/GiftMessageContent';
import { useState, useRef, useEffect, useCallback, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAbsolutePostShareUrl } from '@/lib/slug';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { formatDistanceToNow } from 'date-fns';
import { useLanguage } from '@/i18n/LanguageContext';
import { useDateLocale } from '@/hooks/useDateLocale';
import { CommentSection } from './CommentSection';
import { PostCommentSpotlight } from './PostCommentSpotlight';
import { RetainedPostContent } from './RetainedPostContent';
import { ReactionButton } from './ReactionButton';
import { ReactionSummary } from './ReactionSummary';
import { getBscScanTxUrl } from '@/lib/bscScanHelpers';
import { getExplorerTxUrl, getExplorerAddressUrl, BTC_MAINNET } from '@/lib/chainTokenMapping';
import { getGiftTokenLabel } from '@/lib/giftTokenLabel';
import { playCelebrationMusic } from '@/lib/celebrationSounds';
import confetti from 'canvas-confetti';
import {
  ExternalLink, MessageCircle, Share2, Sparkles, Gift, ArrowRight,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useWalletLabelMap } from '@/hooks/useExternalWalletLabels';
import camlyCoinImg from '@/assets/camly-coin.png';
import funMoneyCoinImg from '@/assets/fun-money-coin.png';
import btcLogoImg from '@/assets/tokens/btc-logo.png';
import giftBannerBlueB64 from '@/assets/feed/gift-banner-blue.b64.txt?raw';
import giftBannerEmeraldB64 from '@/assets/feed/gift-banner-emerald.b64.txt?raw';
import giftFootBlueB64 from '@/assets/feed/gift-foot-blue.b64.txt?raw';
import giftFootEmeraldB64 from '@/assets/feed/gift-foot-emerald.b64.txt?raw';
import giftFullBlueB64 from '@/assets/feed/gift-full-blue.b64.txt?raw';
import giftFullEmeraldB64 from '@/assets/feed/gift-full-emerald.b64.txt?raw';

const FLOATING_COINS = [
  // Hàng trên
  { top: '5%', left: '3%', size: 18, delay: '0s', anim: 'animate-float-coin' },
  { top: '8%', left: '25%', size: 14, delay: '0.7s', anim: 'animate-sparkle-coin' },
  { top: '3%', left: '50%', size: 20, delay: '1.3s', anim: 'animate-float-coin' },
  { top: '10%', right: '8%', size: 24, delay: '0.5s', anim: 'animate-sparkle-coin' },
  // Hàng giữa trên
  { top: '25%', left: '8%', size: 16, delay: '1.8s', anim: 'animate-sparkle-coin' },
  { top: '30%', left: '40%', size: 12, delay: '0.3s', anim: 'animate-float-coin' },
  { top: '28%', right: '5%', size: 22, delay: '2.2s', anim: 'animate-float-coin' },
  // Hàng giữa
  { top: '45%', left: '3%', size: 16, delay: '1s', anim: 'animate-float-coin' },
  { top: '50%', left: '60%', size: 14, delay: '1.5s', anim: 'animate-sparkle-coin' },
  { top: '48%', right: '10%', size: 18, delay: '0.2s', anim: 'animate-float-coin' },
  // Hàng giữa dưới
  { top: '60%', left: '15%', size: 20, delay: '1.2s', anim: 'animate-sparkle-coin' },
  { top: '65%', left: '75%', size: 16, delay: '2s', anim: 'animate-float-coin' },
  // Hàng dưới
  { top: '75%', left: '5%', size: 18, delay: '0.8s', anim: 'animate-float-coin' },
  { top: '78%', left: '35%', size: 22, delay: '1.6s', anim: 'animate-sparkle-coin' },
  { top: '80%', right: '12%', size: 26, delay: '2s', anim: 'animate-sparkle-coin' },
  { top: '85%', left: '55%', size: 14, delay: '0.4s', anim: 'animate-float-coin' },
];

interface GiftProfile {
  username: string;
  display_name?: string | null;
  avatar_url: string | null;
}

interface PostStats {
  reactions: { id: string; user_id: string; type: string }[];
  commentCount: number;
  shareCount: number;
}

interface GiftCelebrationCardProps {
  post: {
    id: string;
    slug?: string | null;
    public_id?: string | null;
    share_code?: string | null;
    content: string;
    created_at: string;
    user_id: string;
    gift_sender_id?: string | null;
    gift_recipient_id?: string | null;
    gift_token?: string | null;
    gift_amount?: string | null;
    gift_message?: string | null;
    tx_hash?: string | null;
    is_highlighted?: boolean;
    highlight_expires_at?: string | null;
    metadata?: Record<string, unknown>;
    profiles: {
      username: string;
      display_name?: string | null;
      avatar_url: string | null;
    };
    recipientProfile?: GiftProfile | null;
    senderProfile?: GiftProfile | null;
  };
  currentUserId: string;
  onPostDeleted: () => void;
  initialStats?: PostStats;
  disableRealtime?: boolean;
  disableEffects?: boolean;
}

const GiftCelebrationCardComponent = ({
  post,
  currentUserId,
  onPostDeleted,
  initialStats,
  disableRealtime = false,
  disableEffects = false,
}: GiftCelebrationCardProps) => {
  // "New" glow effect for posts < 60s old
  const [isNew, setIsNew] = useState(() => {
    const diff = Date.now() - new Date(post.created_at).getTime();
    return diff < 60000;
  });

  useEffect(() => {
    if (!isNew) return;
    const remaining = 60000 - (Date.now() - new Date(post.created_at).getTime());
    if (remaining <= 0) { setIsNew(false); return; }
    const timer = setTimeout(() => setIsNew(false), remaining);
    return () => clearTimeout(timer);
  }, [isNew, post.created_at]);
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const dateLocale = useDateLocale();
  const cardRef = useRef<HTMLDivElement>(null);
  const hasPlayedRef = useRef(false);
  const hasConfettiFiredRef = useRef(false);
  const [showComments, setShowComments] = useState(false);
  const [hasOpenedComments, setHasOpenedComments] = useState(false);
  const openComments = () => { setHasOpenedComments(true); setShowComments(true); };
  const [commentCount, setCommentCount] = useState(initialStats?.commentCount || 0);
  const [likeCount, setLikeCount] = useState(initialStats?.reactions?.length || 0);
  const [currentReaction, setCurrentReaction] = useState<string | null>(null);
  const [reactionCounts, setReactionCounts] = useState<{ type: string; count: number }[]>([]);
  const [shareCount, setShareCount] = useState(initialStats?.shareCount || 0);
  // Use pre-fetched profiles from hook (no loading state / flash of "User")
  const [recipientProfile, setRecipientProfile] = useState(post.recipientProfile || null);
  const [senderProfile, setSenderProfile] = useState(post.senderProfile || null);

  // Check if sender is different from post author (e.g. Treasury claim)
  const isTreasurySender = post.gift_sender_id && post.gift_sender_id !== post.user_id;

  // Check if this is an external wallet gift (no sender_id, metadata has is_external)
  const postMeta = post.metadata;
  const isExternalGift = !post.gift_sender_id && postMeta?.is_external === true;
  const externalSenderAddress = isExternalGift ? (postMeta?.sender_address as string) : null;
  const externalSenderName = isExternalGift ? (postMeta?.sender_name as string) : null;

  // Resolve external wallet label from admin-managed labels
  const walletLabelMap = useWalletLabelMap();
  const resolvedExternalLabel = externalSenderAddress
    ? walletLabelMap.get(externalSenderAddress.toLowerCase()) || externalSenderName
    : externalSenderName;

  const isHighlighted = post.is_highlighted && post.highlight_expires_at && new Date(post.highlight_expires_at) > new Date();

  // Fallback: fetch profiles if pre-fetched data is missing (e.g. realtime new post)
  useEffect(() => {
    if (recipientProfile || !post.gift_recipient_id) return;
    supabase
      .from('public_profiles')
      .select('username, display_name, avatar_url')
      .eq('id', post.gift_recipient_id)
      .single()
      .then(({ data }) => { if (data) setRecipientProfile(data); });
  }, [post.gift_recipient_id, recipientProfile]);

  useEffect(() => {
    if (senderProfile || !isTreasurySender) return;
    supabase
      .from('public_profiles')
      .select('username, display_name, avatar_url')
      .eq('id', post.gift_sender_id!)
      .single()
      .then(({ data }) => { if (data) setSenderProfile(data); });
  }, [isTreasurySender, post.gift_sender_id, senderProfile]);

  // Process initial stats
  useEffect(() => {
    if (initialStats) {
      setLikeCount(initialStats.reactions.length);
      setCommentCount(initialStats.commentCount);
      setShareCount(initialStats.shareCount);
      const userReaction = initialStats.reactions.find(r => r.user_id === currentUserId);
      setCurrentReaction(userReaction?.type || null);
      const counts: Record<string, number> = {};
      initialStats.reactions.forEach(r => { counts[r.type] = (counts[r.type] || 0) + 1; });
      setReactionCounts(Object.entries(counts).map(([type, count]) => ({ type, count })));
    }
  }, [initialStats, currentUserId]);

  // Sound + confetti on first appearance (single observer, no scroll-back)
  useEffect(() => {
    if (disableEffects) return;

    const isMobile = window.innerWidth < 768;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting) {
          if (!hasPlayedRef.current) {
            const audio = playCelebrationMusic('rich-1');
            if (audio) {
              audio.volume = 0.3;
              hasPlayedRef.current = true;
            }
          }

          // Skip confetti on mobile to save resources
          if (!hasConfettiFiredRef.current && !isMobile) {
            hasConfettiFiredRef.current = true;
            const rect = cardRef.current?.getBoundingClientRect();
            if (rect) {
              const x = (rect.left + rect.width / 2) / window.innerWidth;
              const y = (rect.top + rect.height / 4) / window.innerHeight;
              confetti({
                particleCount: 40,
                spread: 55,
                origin: { x, y },
                zIndex: 9998,
                disableForReducedMotion: true,
                colors: ['#FFD700', '#10b981', '#ef4444', '#3b82f6', '#f97316'],
              });
            }
          }

          observer.disconnect();
        }
      },
      { threshold: 0.5 }
    );

    if (cardRef.current) observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [disableEffects]);

  const handleReactionChange = useCallback((newCount: number, newReaction: string | null) => {
    setLikeCount(newCount);
    setCurrentReaction(newReaction);
  }, []);

  const rawAmount = post.gift_amount ? Number(post.gift_amount) : 0;
  const amountLocale = language === 'vi' ? 'vi-VN' : 'en-US';
  const amount = rawAmount === 0 ? '0' : rawAmount < 1 ? rawAmount.toLocaleString(amountLocale, { maximumFractionDigits: 8 }) : rawAmount.toLocaleString(amountLocale, { maximumFractionDigits: 6 });
  const token = post.gift_token || 'FUN';
  const metadataChainId = typeof postMeta?.chain_id === 'number'
    ? postMeta.chain_id
    : typeof postMeta?.chain_id === 'string'
      ? Number(postMeta.chain_id)
      : null;
  const [giftChainId, setGiftChainId] = useState<number | null>(Number.isFinite(metadataChainId) ? metadataChainId : null);
  const tokenLabel = getGiftTokenLabel(token, giftChainId);
  const isBtcGift = token === 'BTC' || (post.metadata as Record<string, unknown>)?.chain_family === 'bitcoin';

  useEffect(() => {
    if (token !== 'BNB' || giftChainId != null || !post.tx_hash) return;
    let cancelled = false;
    supabase
      .from('donations')
      .select('chain_id')
      .eq('tx_hash', post.tx_hash)
      .limit(1)
      .then(({ data }) => {
        const chainId = Number((data?.[0] as any)?.chain_id);
        if (!cancelled && Number.isFinite(chainId)) setGiftChainId(chainId);
      });
    return () => { cancelled = true; };
  }, [giftChainId, post.tx_hash, token]);
  // For external gifts, show external wallet info
  const shortenAddr = (addr: string) => addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : '0x...';
  const actualSenderProfile = isExternalGift ? null : (isTreasurySender ? senderProfile : post.profiles);
  const senderDisplayName = isExternalGift
    ? (resolvedExternalLabel || shortenAddr(externalSenderAddress || ''))
    : (actualSenderProfile?.display_name || actualSenderProfile?.username || 'FUN Profile Treasury');
  const senderUsername = isExternalGift
    ? shortenAddr(externalSenderAddress || '')
    : (actualSenderProfile?.username || 'FUN Profile Treasury');
  const senderAvatarUrl = isExternalGift ? '' : (actualSenderProfile?.avatar_url || '/fun-profile-treasury-logo.jpg');
  const senderNavigateId = isExternalGift ? null : (isTreasurySender ? post.gift_sender_id : post.user_id);

  // Parse recipient name from post content as fallback when gift_recipient_id is null
  const parseRecipientFromContent = (): string | null => {
    if (!post.content) return null;
    // Content format: "🎉 @sender đã trao gửi X TOKEN cho @<recipient có thể nhiều từ> ❤️"
    // Lấy mọi ký tự sau "cho @" cho đến ❤️ hoặc xuống dòng, rồi trim
    const match = post.content.match(/cho @([^\n❤]+)/);
    return match ? match[1].trim() : null;
  };
  const fallbackRecipientName = parseRecipientFromContent();

  const recipientDisplayName = recipientProfile?.display_name || recipientProfile?.username || fallbackRecipientName || t('recipientLabel');
  const recipientUsername = recipientProfile?.username || fallbackRecipientName || 'recipient';

  const scanUrl = post.tx_hash
    ? (isBtcGift ? getExplorerTxUrl(post.tx_hash, BTC_MAINNET) : giftChainId != null ? getExplorerTxUrl(post.tx_hash, giftChainId) : getBscScanTxUrl(post.tx_hash, token))
    : '#';
  const [showFullMessage, setShowFullMessage] = useState(false);
  const isEmeraldVariant = [...post.id].reduce((a,c)=>a+c.charCodeAt(0),0) % 2 === 1;


  return (
    <PostCommentSpotlight open={showComments} onOpenChange={setShowComments} author={senderDisplayName}>
      {(body, composer) => <RetainedPostContent target={body} fillTarget>
    <div
      ref={cardRef}
      className={`overflow-hidden relative ${showComments ? 'h-full rounded-none' : `mb-3 rounded-xl animate-fade-in ${isNew ? 'animate-pulse' : ''}`}`}
      style={{
        background: 'linear-gradient(180deg, #fffdf4 0%, #fdf6df 55%, #f7ecc8 100%)',
        border: isNew
          ? '2px solid rgba(212, 175, 55, 0.7)'
          : '1px solid rgba(212, 175, 55, 0.4)',
        boxShadow: isNew
          ? '0 0 25px rgba(212, 175, 55, 0.4), 0 0 50px rgba(212, 175, 55, 0.2), inset 0 1px 0 rgba(255,255,255,0.1)'
          : isHighlighted
            ? '0 0 20px rgba(6,95,70,0.5), 0 4px 20px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.08)'
            : '0 2px 10px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
    >
      <div data-spotlight-scroll className={showComments ? 'relative h-full overflow-y-auto overscroll-contain [overflow-anchor:none]' : undefined}>
      {/* Metallic overlay */}
      <div className="absolute inset-0 pointer-events-none z-0" style={{
        background: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 40%, rgba(255,255,255,0.12) 55%, rgba(255,255,255,0.03) 70%, rgba(255,255,255,0.06) 100%)',
      }} />
      <img src={`data:image/webp;base64,${(isEmeraldVariant ? giftFullEmeraldB64 : giftFullBlueB64).trim()}`} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover object-top opacity-35 pointer-events-none z-0" />
      {/* Floating coins - BTC uses BTC coins, others use CAMLY/FUN */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        {FLOATING_COINS.map((coin, i) => (
          <div
            key={i}
            className={`absolute ${coin.anim} ${i >= 8 ? 'hidden sm:block' : ''}`}
            style={{
              top: coin.top,
              left: coin.left,
              right: (coin as any).right,
              width: isBtcGift ? coin.size * 2 : coin.size,
              height: isBtcGift ? coin.size * 2 : coin.size,
              animationDelay: coin.delay,
            }}
          >
            {/* Golden glow ring behind coin */}
            <span
              className="absolute inset-0 -m-[60%] rounded-full animate-glow-pulse"
              style={{
                background: isBtcGift
                  ? (i % 2 === 0
                    ? 'radial-gradient(circle, rgba(255,165,0,0.6) 0%, rgba(255,140,0,0.3) 35%, transparent 70%)'
                    : 'radial-gradient(circle, rgba(255,165,0,0.4) 0%, rgba(255,140,0,0.15) 40%, transparent 70%)')
                  : (i % 2 === 0
                    ? 'radial-gradient(circle, rgba(255,215,0,0.6) 0%, rgba(255,200,0,0.3) 35%, transparent 70%)'
                    : 'radial-gradient(circle, rgba(255,215,0,0.4) 0%, rgba(255,200,0,0.15) 40%, transparent 70%)'),
              }}
            />
            <img
              src={isBtcGift ? btcLogoImg : (i % 2 === 0 ? camlyCoinImg : funMoneyCoinImg)}
              alt=""
              className="w-full h-full rounded-full relative"
              style={{
                filter: isBtcGift
                  ? 'brightness(1.3) drop-shadow(0 0 10px rgba(255,165,0,0.8)) drop-shadow(0 0 20px rgba(255,165,0,0.4))'
                  : (i % 2 === 0
                    ? 'brightness(1.5) drop-shadow(0 0 12px rgba(255,215,0,1)) drop-shadow(0 0 24px rgba(255,215,0,0.6))'
                    : 'brightness(1.2) drop-shadow(0 0 8px rgba(255,215,0,0.8)) drop-shadow(0 0 16px rgba(255,215,0,0.4))'),
              }}
            />
          </div>
        ))}
      </div>

      {/* "New" badge */}
      {isNew && (
        <div className="absolute top-2 right-2 z-10 bg-yellow-400 text-emerald-900 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg">
          {t('gccNewBadge')}
        </div>
      )}

      {/* Highlighted badge */}

      {/* Castle banner - mau gift card Ai Van chot 21/12 */}
      <div className="relative h-32 sm:h-36 overflow-hidden">
        <img src={`data:image/webp;base64,${(isEmeraldVariant ? giftBannerEmeraldB64 : giftBannerBlueB64).trim()}`} alt="" className="absolute inset-0 w-full h-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#0d4a2a]/70" />
        <div className="absolute top-2 left-3 text-left text-[13px] sm:text-sm font-extrabold tracking-wide text-yellow-200" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
          🎁 Khoảnh Khắc Trao Quà
        </div>
      </div>

      {/* Main content */}
      <div className="p-3 pt-2 relative z-10 -mt-20 sm:-mt-24">
        {/* Avatars row */}
        <div className="flex items-center justify-center gap-2 mb-2">
          <div className="flex flex-col items-center">
            <Avatar
              className="w-12 h-12 ring-2 ring-[#D4AF37] shadow-lg cursor-pointer"
              onClick={() => {
                if (isExternalGift && externalSenderAddress) {
                  const explorerAddr = isBtcGift
                    ? getExplorerAddressUrl(externalSenderAddress, BTC_MAINNET)
                    : `https://bscscan.com/address/${externalSenderAddress}`;
                  window.open(explorerAddr, '_blank');
                } else if (senderNavigateId) {
                  navigate(`/profile/${senderNavigateId}`);
                }
              }}
            >
              <AvatarImage src={senderAvatarUrl} />
              <AvatarFallback className="bg-emerald-700 text-white">
                {isExternalGift ? '🌐' : senderDisplayName[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <button className="text-center mt-1 cursor-pointer" onClick={() => {
              if (isExternalGift && externalSenderAddress) {
                const explorerAddr = isBtcGift
                  ? getExplorerAddressUrl(externalSenderAddress, BTC_MAINNET)
                  : `https://bscscan.com/address/${externalSenderAddress}`;
                window.open(explorerAddr, '_blank');
              } else if (senderNavigateId) {
                navigate(`/profile/${senderNavigateId}`);
              }
            }}>
              <div className="text-sm font-bold text-white truncate max-w-[150px] hover:underline">{senderDisplayName}</div>
              {isExternalGift ? (
                <div className="text-[11px] text-white/85 truncate max-w-[150px] hover:underline">{shortenAddr(externalSenderAddress || '')}</div>
              ) : senderUsername && senderUsername !== 'FUN Profile Treasury' ? (
                <div className="text-[11px] text-white/85 truncate max-w-[150px] hover:underline">@{senderUsername}</div>
              ) : null}
            </button>
          </div>

          <div className="flex items-center gap-1">
            <ArrowRight className="w-5 h-5 text-yellow-300" />
            <Gift className="w-5 h-5 text-yellow-300" />
          </div>

          <div className="flex flex-col items-center">
            <Avatar
              className="w-12 h-12 ring-2 ring-[#D4AF37] shadow-lg cursor-pointer"
              onClick={() => post.gift_recipient_id && navigate(`/profile/${post.gift_recipient_id}`)}
            >
              <AvatarImage src={recipientProfile?.avatar_url || ''} />
              <AvatarFallback className="bg-emerald-700 text-white">
                {recipientDisplayName[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <button className="text-center mt-1 cursor-pointer" onClick={() => post.gift_recipient_id && navigate(`/profile/${post.gift_recipient_id}`)}>
              <div className="text-sm font-bold text-white truncate max-w-[150px] hover:underline">{recipientDisplayName}</div>
              {recipientUsername && recipientUsername !== 'User' && (
                <div className="text-[11px] text-white/85 truncate max-w-[150px] hover:underline">@{recipientUsername}</div>
              )}
            </button>
          </div>
        </div>

        {/* Main text */}
        <div className="text-center mb-2 mx-auto max-w-[96%] rounded-full px-6 py-1.5 relative border border-[#D4AF37]/70" style={{ background: 'linear-gradient(90deg, rgba(13,74,42,0.85), rgba(26,125,69,0.9), rgba(13,74,42,0.85))' }}>
          <p className="text-sm sm:text-base font-bold text-white leading-snug" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.3)' }}>
            {isTreasurySender ? (
              <>🎉 <span className="cursor-pointer hover:underline" onClick={() => post.gift_recipient_id && navigate(`/profile/${post.gift_recipient_id}`)}>{recipientDisplayName}</span> {t('giftReceivedReward')}{' '}
                <span className="text-yellow-300">{amount} {tokenLabel}</span>{' '}
                {t('giftFrom')} <span className="cursor-pointer hover:underline" onClick={() => senderNavigateId && navigate(`/profile/${senderNavigateId}`)}>{senderDisplayName}</span> ❤️</>
            ) : (
              <>🎉 {isExternalGift && externalSenderAddress ? (
                <span className="cursor-pointer hover:underline" onClick={() => window.open(isBtcGift ? getExplorerAddressUrl(externalSenderAddress!, BTC_MAINNET) : `https://bscscan.com/address/${externalSenderAddress}`, '_blank')}>{senderDisplayName}</span>
              ) : (
                <span className="cursor-pointer hover:underline" onClick={() => senderNavigateId && navigate(`/profile/${senderNavigateId}`)}>{senderDisplayName}</span>
              )} {t('giftSentTo')}{' '}
                <span className="text-yellow-300">{amount} {tokenLabel}</span>{' '}
                {t('giftTo')} <span className="cursor-pointer hover:underline" onClick={() => post.gift_recipient_id && navigate(`/profile/${post.gift_recipient_id}`)}>{recipientDisplayName}</span> ❤️</>
            )}
          </p>
        </div>

        {/* Preserve message paragraphs and optional emphasis. */}
        {post.gift_message && (
          <div className="rounded-lg px-2 py-1.5 mb-2">
            <GiftMessageContent message={post.gift_message} className={showFullMessage ? 'text-sm text-emerald-950' : 'text-sm text-emerald-950 line-clamp-3'} />
            {(post.gift_message.length > 120 || post.gift_message.includes('\n')) && (
              <button type="button" onClick={() => setShowFullMessage(value => !value)} className="mt-2 text-xs font-medium text-gold hover:underline">
                {showFullMessage ? t('collapseText') : t('showMoreText')} {showFullMessage ? '▲' : '▼'}
              </button>
            )}
          </div>
        )}



        {/* Time + BscScan */}
        <div className="flex items-center justify-between text-xs text-emerald-900/70 mb-2">
          <span>
            {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: dateLocale })}
          </span>
          {post.tx_hash && (
            <a
              href={scanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-emerald-800 hover:text-emerald-600 transition-colors font-medium"
            >
              <ExternalLink className="w-3 h-3" />
              {t('viewTransaction')}
            </a>
          )}
        </div>
      </div>

      <div className="flex justify-center -mt-2 mb-0 pointer-events-none" aria-hidden="true">
        <img src={`data:image/webp;base64,${(isEmeraldVariant ? giftFootEmeraldB64 : giftFootBlueB64).trim()}`} alt="" className="h-20 sm:h-24 object-contain drop-shadow-[0_0_18px_rgba(212,175,55,0.65)]" />
      </div>

      {/* Reactions Summary */}
        <div className="bg-black/10 [&_.text-muted-foreground]:text-white/70 [&_.text-sm]:text-white/70 [&_.border-card]:border-transparent">
        <ReactionSummary
          postId={post.id}
          reactions={reactionCounts}
          totalCount={likeCount}
          commentCount={commentCount}
          shareCount={shareCount}
          onCommentClick={openComments}
        />
      </div>

      {/* Action Buttons */}
      <div className="border-t border-white/10 mx-2 bg-card rounded-md">
        <div className="flex items-center py-0.5">
          <ReactionButton
            postId={post.id}
            currentUserId={currentUserId}
            initialReaction={currentReaction}
            likeCount={likeCount}
            onReactionChange={handleReactionChange}
          />
          <button
            onClick={openComments}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 min-h-[40px] rounded-lg transition-colors hover:bg-secondary text-muted-foreground"
          >
            <MessageCircle className="w-[18px] h-[18px]" />
            <span className="font-medium text-sm">{t('comment')}</span>
          </button>
          <button
            className="flex-1 flex items-center justify-center gap-1.5 py-2 min-h-[40px] rounded-lg transition-colors hover:bg-secondary text-muted-foreground"
            onClick={() => {
              navigator.clipboard.writeText(getAbsolutePostShareUrl(post));
            }}
          >
            <Share2 className="w-[18px] h-[18px]" />
            <span className="font-medium text-sm">{t('share')}</span>
          </button>
        </div>
      </div>

      {/* Comments */}
      {hasOpenedComments && (
        <div data-post-comments hidden={!showComments} className="relative border-t border-border px-4 py-3 bg-card text-card-foreground">
          <CommentSection
            postId={post.id}
            onCommentAdded={() => setCommentCount(prev => prev + 1)}
            disableRealtime={disableRealtime || !showComments}
            composerContainer={composer}
            spotlight={showComments}
          />
        </div>
      )}
      </div>
    </div>
      </RetainedPostContent>}
    </PostCommentSpotlight>
  );
};

export const GiftCelebrationCard = memo(GiftCelebrationCardComponent);
GiftCelebrationCard.displayName = 'GiftCelebrationCard';
