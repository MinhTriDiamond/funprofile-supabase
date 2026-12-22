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
  ExternalLink, MessageCircle, Share2, ArrowRight,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useWalletLabelMap } from '@/hooks/useExternalWalletLabels';
import kingdomTopB64 from '@/assets/feed/kingdom-top.b64.txt?raw';
import kingdomBottomB64 from '@/assets/feed/kingdom-bottom.b64.txt?raw';
import kingdomGiftB64 from '@/assets/feed/kingdom-gift.b64.txt?raw';
import kingdomBowB64 from '@/assets/feed/kingdom-bow.b64.txt?raw';

const KINGDOM_TOP = `data:image/webp;base64,${kingdomTopB64}`;
const KINGDOM_BOTTOM = `data:image/webp;base64,${kingdomBottomB64}`;
const KINGDOM_GIFT = `data:image/webp;base64,${kingdomGiftB64}`;
const KINGDOM_BOW = `data:image/webp;base64,${kingdomBowB64}`;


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
  const handleSenderClick = () => {
    if (isExternalGift && externalSenderAddress) {
      const explorerAddr = isBtcGift
        ? getExplorerAddressUrl(externalSenderAddress, BTC_MAINNET)
        : `https://bscscan.com/address/${externalSenderAddress}`;
      window.open(explorerAddr, '_blank');
    } else if (senderNavigateId) {
      navigate(`/profile/${senderNavigateId}`);
    }
  };
  const handleRecipientClick = () => {
    if (post.gift_recipient_id) navigate(`/profile/${post.gift_recipient_id}`);
  };


  return (
    <PostCommentSpotlight open={showComments} onOpenChange={setShowComments} author={senderDisplayName}>
      {(body, composer) => <RetainedPostContent target={body} fillTarget>
    <div
      ref={cardRef}
      className={`overflow-hidden relative ${showComments ? 'h-full rounded-none' : `mb-3 rounded-2xl animate-fade-in ${isNew ? 'animate-pulse' : ''}`}`}
      style={{
        background: 'linear-gradient(180deg, #bfe9ff 0%, #eaf9ff 18%, #fffdf2 42%, #fffef9 68%, #d9f6e8 100%)',
        border: isNew
          ? '2px solid rgba(212, 175, 55, 0.95)'
          : '2px solid rgba(212, 175, 55, 0.85)',
        boxShadow: isNew
          ? '0 0 25px rgba(212, 175, 55, 0.4), 0 0 50px rgba(212, 175, 55, 0.2), inset 0 1px 0 rgba(255,255,255,0.1)'
          : isHighlighted
            ? '0 0 20px rgba(6,95,70,0.5), 0 4px 20px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.08)'
            : '0 2px 10px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
    >
      <div data-spotlight-scroll className={showComments ? 'relative h-full overflow-y-auto overscroll-contain [overflow-anchor:none]' : undefined}>
      {/* "New" badge */}
      {isNew && (
        <div className="absolute top-2 right-2 z-10 bg-yellow-400 text-emerald-900 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg">
          {t('gccNewBadge')}
        </div>
      )}

      {/* Kingdom top scene with real title pill covering baked title */}
      <div className="relative">
        <img src={KINGDOM_TOP} alt="" aria-hidden="true" className="block h-auto w-full" style={{ filter: 'saturate(1.15)', WebkitMaskImage: 'linear-gradient(to bottom, black 72%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 72%, transparent 100%)' }} />
        <div className="absolute left-1/2 top-[16%] -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-amber-300 px-4 py-1 sm:px-8 sm:py-1.5" style={{ background: 'linear-gradient(180deg,#0a7a3d,#065f2e)', boxShadow: '0 2px 10px rgba(6,95,46,0.35), inset 0 1px 0 rgba(255,255,255,0.35)' }}>
          <span className="font-serif font-bold text-amber-200" style={{ fontSize: 'clamp(13px, 3.4vw, 22px)', textShadow: '0 1px 2px rgba(0,0,0,0.35)' }}>🎁 {t('giftCelebration')}</span>
        </div>
      </div>

      {/* Main content */}
      <div className="relative px-3 pb-1 pt-1 sm:px-5">
        {/* Avatars row */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-1">
          <div className="flex min-w-0 flex-col items-center">
            <Avatar className="h-16 w-16 cursor-pointer ring-[3px] ring-amber-400 sm:h-20 sm:w-20" onClick={handleSenderClick}>
              <AvatarImage src={senderAvatarUrl} />
              <AvatarFallback className="bg-emerald-700 text-white">
                {isExternalGift ? '🌐' : senderDisplayName[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <button className="mt-1 max-w-full cursor-pointer text-center" onClick={handleSenderClick}>
              <div className="truncate text-sm font-bold text-emerald-900 hover:underline sm:text-base">{senderDisplayName}</div>
              {isExternalGift ? (
                <div className="truncate text-xs text-emerald-800/80 hover:underline">{shortenAddr(externalSenderAddress || '')}</div>
              ) : senderUsername && senderUsername !== 'FUN Profile Treasury' ? (
                <div className="truncate text-xs text-emerald-800/80 hover:underline">@{senderUsername}</div>
              ) : null}
            </button>
          </div>

          <div className="flex items-center gap-1 pt-5 sm:pt-7">
            <ArrowRight className="h-5 w-5 shrink-0 text-amber-600" />
            <span className="block h-12 w-20 overflow-hidden sm:h-14 sm:w-24" aria-hidden="true">
              <img src={KINGDOM_GIFT} alt="" className="h-auto w-full -translate-y-[18%]" style={{ filter: 'saturate(1.15)', WebkitMaskImage: 'radial-gradient(ellipse 72% 72% at 50% 50%, black 55%, transparent 98%)', maskImage: 'radial-gradient(ellipse 72% 72% at 50% 50%, black 55%, transparent 98%)' }} />
            </span>
          </div>

          <div className="flex min-w-0 flex-col items-center">
            <Avatar className="h-16 w-16 cursor-pointer ring-[3px] ring-amber-400 sm:h-20 sm:w-20" onClick={handleRecipientClick}>
              <AvatarImage src={recipientProfile?.avatar_url || ''} />
              <AvatarFallback className="bg-emerald-700 text-white">
                {recipientDisplayName[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <button className="mt-1 max-w-full cursor-pointer text-center" onClick={handleRecipientClick}>
              <div className="truncate text-sm font-bold text-emerald-900 hover:underline sm:text-base">{recipientDisplayName}</div>
              {recipientUsername && recipientUsername !== 'User' && (
                <div className="truncate text-xs text-emerald-800/80 hover:underline">@{recipientUsername}</div>
              )}
            </button>
          </div>
        </div>

        {/* Emerald ribbon with gold bows */}
        <div className="relative mt-3 rounded-md px-10 py-2.5 text-center sm:px-16" style={{ background: 'linear-gradient(180deg,#0a8a44 0%,#06703a 55%,#045c2e 100%)', borderTop: '2px solid #e7c26a', borderBottom: '2px solid #e7c26a', boxShadow: '0 3px 10px rgba(6,95,46,0.3)' }}>
          <img src={KINGDOM_BOW} alt="" aria-hidden="true" className="absolute -left-1 top-1/2 h-14 w-14 -translate-y-1/2 object-cover object-left sm:h-[72px] sm:w-[72px]" style={{ WebkitMaskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, black 52%, transparent 98%)', maskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, black 52%, transparent 98%)' }} />
          <img src={KINGDOM_BOW} alt="" aria-hidden="true" className="absolute -right-1 top-1/2 h-14 w-14 -translate-y-1/2 -scale-x-100 object-cover object-left sm:h-[72px] sm:w-[72px]" style={{ WebkitMaskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, black 52%, transparent 98%)', maskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, black 52%, transparent 98%)' }} />
          <p className="relative font-serif font-bold leading-snug text-white" style={{ fontSize: 'clamp(13px, 3.2vw, 19px)', textShadow: '0 1px 3px rgba(0,0,0,0.35)' }}>
            {isTreasurySender ? (
              <>🎉 <span className="cursor-pointer hover:underline" onClick={handleRecipientClick}>{recipientDisplayName}</span> {t('giftReceivedReward')}{' '}
                <span className="text-amber-300">{amount} {tokenLabel}</span>{' '}
                {t('giftFrom')} <span className="cursor-pointer hover:underline" onClick={handleSenderClick}>{senderDisplayName}</span> ❤️</>
            ) : (
              <>🎉 <span className="cursor-pointer hover:underline" onClick={handleSenderClick}>{senderDisplayName}</span> {t('giftSentTo')}{' '}
                <span className="text-amber-300">{amount} {tokenLabel}</span>{' '}
                {t('giftTo')} <span className="cursor-pointer hover:underline" onClick={handleRecipientClick}>{recipientDisplayName}</span> ❤️</>
            )}
          </p>
        </div>

        {/* Pearl message box */}
        {post.gift_message && (
          <div className="mt-3 rounded-2xl border border-amber-300/90 px-4 pb-5 pt-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_rgba(180,130,40,0.12)]" style={{ background: 'linear-gradient(180deg,#fffef8,#fff8e6)' }}>
            <GiftMessageContent message={post.gift_message} className={showFullMessage ? 'text-sm text-emerald-950' : 'text-sm text-emerald-950 line-clamp-3'} />
            {(post.gift_message.length > 120 || post.gift_message.includes('\n')) && (
              <button type="button" onClick={() => setShowFullMessage(value => !value)} className="mt-2 text-xs font-semibold text-emerald-800 hover:underline">
                {showFullMessage ? t('collapseText') : t('showMoreText')} {showFullMessage ? '▲' : '▼'}
              </button>
            )}
          </div>
        )}

        {/* Crystal gift centre + time / transaction */}
        <div className="relative mt-3 flex h-16 items-end justify-between gap-2 text-xs text-emerald-900 sm:h-20 sm:text-sm">
          <span className="pb-1">
            {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: dateLocale })}
          </span>
          <span className="pointer-events-none absolute bottom-0 left-1/2 block h-16 w-32 -translate-x-1/2 overflow-hidden sm:h-20 sm:w-40" aria-hidden="true">
            <img src={KINGDOM_GIFT} alt="" className="h-auto w-full -translate-y-[16%]" style={{ filter: 'saturate(1.15)', WebkitMaskImage: 'radial-gradient(ellipse 74% 74% at 50% 50%, black 55%, transparent 98%)', maskImage: 'radial-gradient(ellipse 74% 74% at 50% 50%, black 55%, transparent 98%)' }} />
          </span>
          {post.tx_hash ? (
            <a href={scanUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 pb-1 font-medium text-emerald-900 transition-colors hover:text-emerald-700">
              <ExternalLink className="h-3.5 w-3.5" />
              {t('viewTransaction')}
            </a>
          ) : <span />}
        </div>
      </div>

      {/* Reactions Summary */}
        <div className="relative [&_.border-card]:border-transparent">
        <ReactionSummary
          postId={post.id}
          reactions={reactionCounts}
          totalCount={likeCount}
          commentCount={commentCount}
          shareCount={shareCount}
          onCommentClick={openComments}
        />
      </div>

      {/* Action Buttons over lotus + water scene; opaque pearl pills cover baked buttons */}
      <div className="relative">
        <img src={KINGDOM_BOTTOM} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-bottom" style={{ filter: 'saturate(1.15)' }} />
        <div aria-hidden="true" className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(255,254,246,0.97) 0%, rgba(240,253,244,0.97) 55%, rgba(204,251,241,0.97) 100%)', WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)', maskImage: 'linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)' }} />
        <div className="relative flex items-center gap-2 px-10 py-4 sm:gap-3 sm:px-16 [&>*]:min-w-0 [&>*]:flex-1">
          <div className="flex items-center justify-center rounded-full border border-amber-300 shadow-[0_2px_6px_rgba(180,130,40,0.25)] [&_button]:w-full [&_button]:justify-center [&_button]:rounded-full [&_button]:text-emerald-900" style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)' }}>
            <ReactionButton
              postId={post.id}
              currentUserId={currentUserId}
              initialReaction={currentReaction}
              likeCount={likeCount}
              onReactionChange={handleReactionChange}
            />
          </div>
          <button
            onClick={openComments}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-amber-300 text-emerald-900 shadow-[0_2px_6px_rgba(180,130,40,0.25)] transition-colors hover:brightness-105"
            style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)' }}
          >
            <MessageCircle className="h-[18px] w-[18px] shrink-0" />
            <span className="truncate font-medium text-sm">{t('comment')}</span>
          </button>
          <button
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-amber-300 text-emerald-900 shadow-[0_2px_6px_rgba(180,130,40,0.25)] transition-colors hover:brightness-105"
            style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)' }}
            onClick={() => {
              navigator.clipboard.writeText(getAbsolutePostShareUrl(post));
            }}
          >
            <Share2 className="h-[18px] w-[18px] shrink-0" />
            <span className="truncate font-medium text-sm">{t('share')}</span>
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
