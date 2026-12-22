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
  ExternalLink, MessageCircle, Share2,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useWalletLabelMap } from '@/hooks/useExternalWalletLabels';
import kingdomTopB64 from '@/assets/feed/kingdom2-top.b64.txt?raw';
import kingdomMidB64 from '@/assets/feed/kingdom2-mid.b64.txt?raw';
import kingdomBottomB64 from '@/assets/feed/kingdom2-bottom.b64.txt?raw';

// Vương quốc Ánh sáng 5D — background split into 3 independent zones
// (Top scenery / Middle ribbon / Bottom crystal) so the message area in
// normal flow can grow/shrink without distorting the decoration.
const KINGDOM_TOP = `data:image/webp;base64,${kingdomTopB64}`;
const KINGDOM_MID = `data:image/webp;base64,${kingdomMidB64}`;
const KINGDOM_BOTTOM = `data:image/webp;base64,${kingdomBottomB64}`;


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


  // Text sits directly on the mẫu image: soft white halo only, no pills/boxes.
  const halo = { textShadow: '0 1px 2px rgba(255,255,255,0.95), 0 0 6px rgba(255,255,255,0.85)' } as const;

  return (
    <PostCommentSpotlight open={showComments} onOpenChange={setShowComments} author={senderDisplayName}>
      {(body, composer) => <RetainedPostContent target={body} fillTarget>
    <div
      ref={cardRef}
      className={`relative ${showComments ? 'h-full' : 'mb-3 animate-fade-in'}`}
      style={{ containerType: 'inline-size' }}
    >
      <div data-spotlight-scroll className={showComments ? 'relative h-full overflow-y-auto overscroll-contain [overflow-anchor:none]' : undefined}>
      {/* 3-zone kingdom card: Top / Middle (auto height) / Bottom */}
      <div
        className={`relative w-full overflow-hidden bg-[#fffdf4] ${showComments ? 'rounded-none' : 'rounded-2xl'} ${isNew && !showComments ? 'animate-pulse' : ''}`}
        style={{
          border: '1px solid rgba(212,175,55,0.55)',
          boxShadow: isHighlighted
            ? '0 0 16px rgba(231,194,106,0.55), 0 2px 8px rgba(0,0,0,0.12)'
            : '0 1px 6px rgba(0,0,0,0.10)',
        }}
      >
        {/* ── TOP: kingdom scenery, avatars + names ── */}
        <div className="relative w-full" style={{ aspectRatio: '1637 / 335' }}>
          <img src={KINGDOM_TOP} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" style={{ WebkitMaskImage: 'linear-gradient(to bottom, black 88%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 88%, transparent 100%)' }} />
          {isNew && (
            <div className="absolute right-[1.5%] top-[4%] z-10 rounded-full bg-yellow-400 px-2 py-0.5 font-bold text-emerald-900 shadow-lg" style={{ fontSize: 'clamp(8px, 1.6cqw, 11px)' }}>
              {t('gccNewBadge')}
            </div>
          )}
          {/* Sender */}
          <div className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: '35.1%', top: '17%', width: '26%' }}>
            <Avatar className="aspect-square h-auto w-[42%] cursor-pointer ring-2 ring-amber-300/90 shadow" onClick={handleSenderClick}>
              <AvatarImage src={senderAvatarUrl} />
              <AvatarFallback className="text-emerald-800" style={{ background: 'linear-gradient(145deg,#eaf7ee 0%,#bfe3c8 55%,#8fc7a2 100%)', fontSize: 'clamp(12px, 3cqw, 22px)' }}>
                {isExternalGift ? '🌐' : senderDisplayName[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <button className="mt-[3%] max-w-full cursor-pointer text-center" style={halo} onClick={handleSenderClick}>
              <div className="truncate font-bold leading-tight text-emerald-900" style={{ fontSize: 'clamp(10px, 2.5cqw, 19px)' }}>{senderDisplayName}</div>
              {isExternalGift ? (
                <div className="truncate leading-tight text-emerald-800/90" style={{ fontSize: 'clamp(8px, 1.9cqw, 15px)' }}>{shortenAddr(externalSenderAddress || '')}</div>
              ) : senderUsername && senderUsername !== 'FUN Profile Treasury' ? (
                <div className="truncate leading-tight text-emerald-800/90" style={{ fontSize: 'clamp(8px, 1.9cqw, 15px)' }}>@{senderUsername}</div>
              ) : null}
            </button>
          </div>
          {/* Recipient */}
          <div className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: '64.9%', top: '17%', width: '26%' }}>
            <Avatar className="aspect-square h-auto w-[42%] cursor-pointer ring-2 ring-amber-300/90 shadow" onClick={handleRecipientClick}>
              <AvatarImage src={recipientProfile?.avatar_url || ''} />
              <AvatarFallback className="text-emerald-800" style={{ background: 'linear-gradient(145deg,#eaf7ee 0%,#bfe3c8 55%,#8fc7a2 100%)', fontSize: 'clamp(12px, 3cqw, 22px)' }}>
                {recipientDisplayName[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <button className="mt-[3%] max-w-full cursor-pointer text-center" style={halo} onClick={handleRecipientClick}>
              <div className="truncate font-bold leading-tight text-emerald-900" style={{ fontSize: 'clamp(10px, 2.5cqw, 19px)' }}>{recipientDisplayName}</div>
              {recipientUsername && recipientUsername !== 'User' && (
                <div className="truncate leading-tight text-emerald-800/90" style={{ fontSize: 'clamp(8px, 1.9cqw, 15px)' }}>@{recipientUsername}</div>
              )}
            </button>
          </div>
        </div>

        {/* ── MIDDLE: ribbon sentence on bow strip ── */}
        <div className="relative w-full" style={{ aspectRatio: '1637 / 125' }}>
          <img src={KINGDOM_MID} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" style={{ WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 14%, black 88%, transparent 100%)', maskImage: 'linear-gradient(to bottom, transparent 0%, black 14%, black 88%, transparent 100%)' }} />
          <div className="absolute inset-0 flex items-center justify-center" style={{ padding: '0 13%' }}>
            <p className="truncate text-center font-serif font-bold leading-tight text-emerald-900" style={{ fontSize: 'clamp(10px, 2.7cqw, 21px)' }}>
              {isTreasurySender ? (
                <>🎉 <span className="cursor-pointer no-underline" onClick={handleRecipientClick}>{recipientDisplayName}</span> {t('giftReceivedReward')}{' '}
                  <span className="text-amber-700" style={{ fontFamily: 'inherit', fontSize: '1em', fontWeight: 'inherit', lineHeight: 'inherit', fontVariantNumeric: 'lining-nums tabular-nums', verticalAlign: 'baseline', letterSpacing: 'normal' }}>{amount} {tokenLabel}</span>{' '}
                  {t('giftFrom')} <span className="cursor-pointer no-underline" onClick={handleSenderClick}>{senderDisplayName}</span> ❤️</>
              ) : (
                <>🎉 <span className="cursor-pointer no-underline" onClick={handleSenderClick}>{senderDisplayName}</span> {t('giftSentTo')}{' '}
                  <span className="text-amber-700" style={{ fontFamily: 'inherit', fontSize: '1em', fontWeight: 'inherit', lineHeight: 'inherit', fontVariantNumeric: 'lining-nums tabular-nums', verticalAlign: 'baseline', letterSpacing: 'normal' }}>{amount} {tokenLabel}</span>{' '}
                  {t('giftTo')} <span className="cursor-pointer no-underline" onClick={handleRecipientClick}>{recipientDisplayName}</span> ❤️</>
              )}
            </p>
          </div>
        </div>

        {/* ── MIDDLE: message, auto height ── */}
        <div style={{ padding: '0.5cqw 4.5% 0' }}>
          {post.gift_message ? (
            <div
              className="rounded-2xl"
              style={{
                border: '1px solid rgba(212,175,55,0.65)',
                background: 'linear-gradient(180deg,#fffef9 0%,#fff9ea 100%)',
                boxShadow: 'inset 0 0 0 3px rgba(255,255,255,0.7), 0 1px 4px rgba(180,140,40,0.10)',
                padding: '2.2cqw 3cqw',
              }}
            >
              <div style={{ fontSize: 'clamp(11px, 2.6cqw, 19px)', lineHeight: 1.45 }}>
                <GiftMessageContent message={post.gift_message} className={showFullMessage ? 'text-emerald-950' : 'text-emerald-950 line-clamp-3'} />
              </div>
              {(post.gift_message.length > 120 || post.gift_message.includes('\n')) && (
                <button type="button" onClick={() => setShowFullMessage(value => !value)} className="mt-[0.8cqw] font-semibold leading-tight text-emerald-800 hover:underline" style={{ fontSize: 'clamp(9px, 2cqw, 15px)' }}>
                  {showFullMessage ? t('collapseText') : t('showMoreText')} {showFullMessage ? '▲' : '▼'}
                </button>
              )}
            </div>
          ) : null}
          {/* Time / Xem giao dịch */}
          <div className="flex items-center justify-between" style={{ padding: '1.6cqw 1.5% 0.4cqw' }}>
            <span className="font-medium text-emerald-900" style={{ fontSize: 'clamp(9px, 2.1cqw, 16px)' }}>
              {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: dateLocale })}
            </span>
            {post.tx_hash && (
              <a href={scanUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-[0.4cqw] font-medium text-emerald-900 transition-colors hover:text-emerald-700" style={{ fontSize: 'clamp(9px, 2.1cqw, 16px)' }}>
                <ExternalLink style={{ width: '1.8cqw', height: '1.8cqw', minWidth: 11, minHeight: 11 }} />
                {t('viewTransaction')}
              </a>
            )}
          </div>
        </div>

        {/* ── BOTTOM: crystal/diamond + buttons ── */}
        <div className="relative w-full" style={{ aspectRatio: '1637 / 205' }}>
          <img src={KINGDOM_BOTTOM} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" style={{ WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 16%)', maskImage: 'linear-gradient(to bottom, transparent 0%, black 16%)' }} />
          <div className="absolute left-1/2 flex -translate-x-1/2 items-stretch" style={{ top: '39%', width: '76%', height: '40%', gap: '2.5%' }}>
            <div className="flex min-w-0 flex-1 items-center justify-center [&_button]:h-full [&_button]:w-full [&_button]:justify-center [&_button]:rounded-full [&_button]:bg-transparent [&_button]:text-emerald-900 [&_button]:[font-size:inherit]" style={{ fontSize: 'clamp(10px, 2.3cqw, 17px)' }}>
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
              className="flex min-w-0 flex-1 items-center justify-center gap-[0.6cqw] rounded-full font-medium text-emerald-900 transition-colors hover:brightness-105"
              style={{ fontSize: 'clamp(10px, 2.3cqw, 17px)' }}
            >
              <MessageCircle style={{ width: '2.4cqw', height: '2.4cqw', minWidth: 13, minHeight: 13 }} className="shrink-0" />
              <span className="truncate">{t('comment')}</span>
            </button>
            <button
              className="flex min-w-0 flex-1 items-center justify-center gap-[0.6cqw] rounded-full font-medium text-emerald-900 transition-colors hover:brightness-105"
              style={{ fontSize: 'clamp(10px, 2.3cqw, 17px)' }}
              onClick={() => {
                navigator.clipboard.writeText(getAbsolutePostShareUrl(post));
              }}
            >
              <Share2 style={{ width: '2.4cqw', height: '2.4cqw', minWidth: 13, minHeight: 13 }} className="shrink-0" />
              <span className="truncate">{t('share')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Reactions summary below the mẫu card */}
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
