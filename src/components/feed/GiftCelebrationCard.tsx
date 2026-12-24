import { GiftMessageContent } from '@/components/donations/GiftMessageContent';
import { useState, useRef, useEffect, useCallback, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAbsolutePostShareUrl } from '@/lib/slug';
import { getAvatarUrl } from '@/lib/imageTransform';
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
  ExternalLink, MessageCircle, Share2, ArrowRight, Clock,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useWalletLabelMap } from '@/hooks/useExternalWalletLabels';
import camlyCoinImg from '@/assets/camly-coin.png';
import funMoneyCoinImg from '@/assets/fun-money-coin.png';
import btcLogoImg from '@/assets/tokens/btc-logo.png';
import giftCardTopB64 from '@/assets/donations/giftcard-emerald-top.b64.txt?raw';
import giftCardBottomB64 from '@/assets/donations/giftcard-emerald-bottom.b64.txt?raw';

// Clean decoration plates made from the sample image with every sample
// avatar, name, amount, message, time, logo and button removed.
// All words and data on the card render from the real transaction.
const GIFT_CARD_TOP = `data:image/webp;base64,${giftCardTopB64}`;
const GIFT_CARD_BOTTOM = `data:image/webp;base64,${giftCardBottomB64}`;

// Start fetching the three real coin logos as soon as this chunk loads,
// so the bottom row never sits as empty gold rings while cards render.
if (typeof window !== 'undefined') {
  [btcLogoImg, camlyCoinImg, funMoneyCoinImg].forEach((src) => {
    const img = new Image();
    img.src = src;
  });
}

// Real profile photo when avatar_url exists; the initial letter is only a
// fallback for a genuinely missing or broken photo. A plain eager <img>
// shows the photo as soon as it arrives instead of holding the letter
// behind a loading gate.
//
// referrerPolicy="no-referrer" is required: media.fun.rich hotlink
// protection answers 403 when the Referer is a preview domain
// (*.pages.dev) while the same avatar URL loads fine with no Referer
// (and from fun.rich). The gift receipt/modal avatars already load this
// way. If the transformed URL still fails, retry the original avatar_url
// once before falling back to the letter.
const GiftAvatar = ({ src, fallback, onClick }: { src: string; fallback: string; onClick: () => void }) => {
  const transformedSrc = src ? getAvatarUrl(src, 'md') : '';
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { setAttempt(0); }, [src]);
  const currentSrc = attempt === 0 ? transformedSrc : attempt === 1 && src !== transformedSrc ? src : '';
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-full bg-emerald-700 ring-[3px] ring-amber-300 shadow-[0_2px_10px_rgba(0,0,0,0.35)] @[600px]:h-[72px] @[600px]:w-[72px]"
    >
      {currentSrc ? (
        <img
          src={currentSrc}
          alt=""
          loading="eager"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setAttempt((value) => (value === 0 && src !== transformedSrc ? 1 : 2))}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-lg font-bold text-white">{fallback}</span>
      )}
    </button>
  );
};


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
  const senderAvatarUrl = isExternalGift ? '' : (actualSenderProfile?.avatar_url || (isTreasurySender ? '/fun-profile-treasury-logo.jpg' : ''));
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


  return (
    <PostCommentSpotlight open={showComments} onOpenChange={setShowComments} author={senderDisplayName}>
      {(body, composer) => <RetainedPostContent target={body} fillTarget>
    <div
      ref={cardRef}
      className={`@container overflow-hidden relative bg-emerald-950 ${showComments ? 'h-full rounded-none' : `mb-3 rounded-[18px] animate-fade-in ${isNew ? 'animate-pulse' : ''}`}`}
      style={{
        border: isNew ? '2px solid rgba(212, 175, 55, 0.85)' : '1px solid rgba(212, 175, 55, 0.55)',
        boxShadow: isNew
          ? '0 0 25px rgba(212, 175, 55, 0.45), 0 4px 20px rgba(0,0,0,0.25)'
          : isHighlighted
            ? '0 0 20px rgba(6,95,70,0.55), 0 4px 20px rgba(0,0,0,0.22)'
            : '0 2px 12px rgba(0,0,0,0.18)',
      }}
    >
      <div data-spotlight-scroll className={showComments ? 'relative h-full overflow-y-auto overscroll-contain [overflow-anchor:none]' : undefined}>
      {/* Top zone: kingdom scene, avatars, emerald banner */}
      <div className="relative h-[224px] @[420px]:aspect-[20/9] @[420px]:h-auto @[420px]:max-h-[320px]">
        <img src={GIFT_CARD_TOP} alt="" aria-hidden draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-fill select-none" />
        {isNew && (
          <div className="absolute top-2 right-2 z-10 bg-yellow-400 text-emerald-900 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg">
            {t('gccNewBadge')}
          </div>
        )}
        <ArrowRight aria-hidden className="absolute left-[35%] @[600px]:left-[38%] top-[15%] z-10 h-6 w-6 @[600px]:h-7 @[600px]:w-7 text-amber-500 drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]" strokeWidth={3} />
        <div className="absolute inset-x-0 top-0 z-10 grid grid-cols-[1fr_72px_1fr] @[600px]:grid-cols-[1fr_120px_1fr] items-start px-2 pt-4 @[600px]:pt-6">
          <div className="flex min-w-0 flex-col items-center">
            <GiftAvatar
              src={senderAvatarUrl}
              fallback={isExternalGift ? '🌐' : (senderDisplayName[0]?.toUpperCase() || '?')}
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
            />
            <button className="mt-1.5 min-w-0 max-w-full cursor-pointer rounded-2xl bg-white/60 px-2.5 py-1 text-center shadow-[0_1px_6px_rgba(6,95,70,0.18)] ring-1 ring-white/50 backdrop-blur-[2px]" onClick={() => {
              if (isExternalGift && externalSenderAddress) {
                const explorerAddr = isBtcGift
                  ? getExplorerAddressUrl(externalSenderAddress, BTC_MAINNET)
                  : `https://bscscan.com/address/${externalSenderAddress}`;
                window.open(explorerAddr, '_blank');
              } else if (senderNavigateId) {
                navigate(`/profile/${senderNavigateId}`);
              }
            }}>
              <div className="truncate text-sm @[600px]:text-base font-extrabold leading-tight text-emerald-950 [text-shadow:0_1px_3px_rgba(255,255,255,0.95),0_0_8px_rgba(255,255,255,0.8)] hover:underline">{senderDisplayName}</div>
              {isExternalGift ? (
                <div className="truncate text-xs font-semibold leading-tight text-emerald-900 [text-shadow:0_1px_3px_rgba(255,255,255,0.95)] hover:underline">{shortenAddr(externalSenderAddress || '')}</div>
              ) : senderUsername && senderUsername !== 'FUN Profile Treasury' ? (
                <div className="truncate text-xs font-semibold leading-tight text-emerald-900 [text-shadow:0_1px_3px_rgba(255,255,255,0.95)] hover:underline">@{senderUsername}</div>
              ) : null}
            </button>
          </div>

          <div aria-hidden />

          <div className="flex min-w-0 flex-col items-center">
            <GiftAvatar
              src={recipientProfile?.avatar_url || ''}
              fallback={recipientDisplayName[0]?.toUpperCase() || '?'}
              onClick={() => { if (post.gift_recipient_id) navigate(`/profile/${post.gift_recipient_id}`); }}
            />
            <button className="mt-1.5 min-w-0 max-w-full cursor-pointer rounded-2xl bg-white/60 px-2.5 py-1 text-center shadow-[0_1px_6px_rgba(6,95,70,0.18)] ring-1 ring-white/50 backdrop-blur-[2px]" onClick={() => post.gift_recipient_id && navigate(`/profile/${post.gift_recipient_id}`)}>
              <div className="truncate text-sm @[600px]:text-base font-extrabold leading-tight text-emerald-950 [text-shadow:0_1px_3px_rgba(255,255,255,0.95),0_0_8px_rgba(255,255,255,0.8)] hover:underline">{recipientDisplayName}</div>
              {recipientUsername && recipientUsername !== 'User' && (
                <div className="truncate text-xs font-semibold leading-tight text-emerald-900 [text-shadow:0_1px_3px_rgba(255,255,255,0.95)] hover:underline">@{recipientUsername}</div>
              )}
            </button>
          </div>
        </div>

        {/* Banner line over the empty emerald band in the plate */}
        <div className="absolute inset-x-[6%] @[600px]:inset-x-[8%] bottom-[7%] z-10 flex min-h-[13%] items-center justify-center">
          <p className="text-center text-[12.5px] @[600px]:text-base font-bold leading-[1.2] text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.45)] [text-wrap:balance]">
            {isTreasurySender ? (
              <>🎉 <span className="cursor-pointer hover:underline" onClick={() => post.gift_recipient_id && navigate(`/profile/${post.gift_recipient_id}`)}>{recipientDisplayName}</span> {t('giftReceivedReward')}{' '}
                <span className="whitespace-nowrap text-amber-300 tabular-nums">{amount} {tokenLabel}</span>{' '}
                {t('giftFrom')} <span className="whitespace-nowrap"><span className="cursor-pointer hover:underline" onClick={() => senderNavigateId && navigate(`/profile/${senderNavigateId}`)}>{senderDisplayName}</span> ❤️</span></>
            ) : (
              <>🎉 {isExternalGift && externalSenderAddress ? (
                <span className="cursor-pointer hover:underline" onClick={() => window.open(isBtcGift ? getExplorerAddressUrl(externalSenderAddress!, BTC_MAINNET) : `https://bscscan.com/address/${externalSenderAddress}`, '_blank')}>{senderDisplayName}</span>
              ) : (
                <span className="cursor-pointer hover:underline" onClick={() => senderNavigateId && navigate(`/profile/${senderNavigateId}`)}>{senderDisplayName}</span>
              )} {t('giftSentTo')}{' '}
                <span className="whitespace-nowrap text-amber-300 tabular-nums">{amount} {tokenLabel}</span>{' '}
                {t('giftTo')} <span className="whitespace-nowrap"><span className="cursor-pointer hover:underline" onClick={() => post.gift_recipient_id && navigate(`/profile/${post.gift_recipient_id}`)}>{recipientDisplayName}</span> ❤️</span></>
            )}
          </p>
        </div>
      </div>

      {/* Middle zone: blessing message, height follows the real text */}
      {post.gift_message ? (
        <div className="bg-[linear-gradient(180deg,#046c3a_0%,#065f46_100%)] px-3 py-2.5 @[600px]:px-4">
          <div className="rounded-2xl border border-amber-300/90 bg-[#fffdf2] px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_rgba(0,0,0,0.18)]">
            <GiftMessageContent message={post.gift_message} className={showFullMessage ? 'text-[14.5px] @[600px]:text-[15px] leading-relaxed text-emerald-950' : 'text-[14.5px] @[600px]:text-[15px] leading-relaxed text-emerald-950 line-clamp-3'} />
            {(post.gift_message.length > 120 || post.gift_message.includes('\n')) && (
              <button type="button" onClick={() => setShowFullMessage(value => !value)} className="mt-1.5 text-sm font-bold text-emerald-800 hover:underline">
                {showFullMessage ? t('collapseText') : t('showMoreText')} {showFullMessage ? '▲' : '▼'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div aria-hidden className="h-2 bg-[#046c3a]" />
      )}

      {/* Reactions summary */}
      <div className="bg-[#065f46] px-4 [&_.text-muted-foreground]:text-emerald-50 [&_.text-sm]:text-emerald-50 [&_.border-card]:border-transparent">
        <ReactionSummary
          postId={post.id}
          reactions={reactionCounts}
          totalCount={likeCount}
          commentCount={commentCount}
          shareCount={shareCount}
          onCommentClick={openComments}
        />
      </div>

      {/* Bottom zone: crystals, real coin logos, time, transaction, actions */}
      <div className="relative h-[168px] @[600px]:h-[192px]">
        <img src={GIFT_CARD_BOTTOM} alt="" aria-hidden draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-fill select-none" />
        <div className="relative flex h-full flex-col justify-between px-3 py-2.5 @[600px]:px-4">
          <div className="flex items-center justify-between text-xs @[600px]:text-sm font-semibold text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]">
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-950/50 px-2.5 py-1 ring-1 ring-white/25 backdrop-blur-[2px]">
              <Clock className="h-4 w-4" aria-hidden />
              {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: dateLocale })}
            </span>
            {post.tx_hash && (
              <a
                href={scanUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-full bg-emerald-950/50 px-2.5 py-1 text-white ring-1 ring-white/25 backdrop-blur-[2px] transition-colors hover:text-amber-200"
              >
                <ExternalLink className="h-4 w-4" aria-hidden />
                {t('viewTransaction')}
              </a>
            )}
          </div>

          <div className="flex items-end justify-center gap-3 @[600px]:gap-5" aria-hidden>
            <img src={btcLogoImg} alt="" draggable={false} loading="eager" decoding="async" fetchPriority="high" className="h-11 w-11 @[600px]:h-14 @[600px]:w-14 rounded-full bg-emerald-800 object-cover ring-2 ring-amber-300/90 shadow-[0_2px_10px_rgba(0,0,0,0.4)]" />
            <img src={camlyCoinImg} alt="" draggable={false} loading="eager" decoding="async" fetchPriority="high" className="h-14 w-14 @[600px]:h-[72px] @[600px]:w-[72px] rounded-full bg-emerald-800 object-cover ring-2 ring-amber-300 shadow-[0_2px_12px_rgba(0,0,0,0.45)]" />
            <img src={funMoneyCoinImg} alt="" draggable={false} loading="eager" decoding="async" fetchPriority="high" className="h-11 w-11 @[600px]:h-14 @[600px]:w-14 rounded-full bg-emerald-800 object-cover ring-2 ring-amber-300/90 shadow-[0_2px_10px_rgba(0,0,0,0.4)]" />
          </div>

          <div className="grid grid-cols-3 gap-2 @[600px]:gap-3">
            <div className="flex overflow-hidden rounded-full border border-amber-400/80 bg-[linear-gradient(180deg,#fffdf2_0%,#fef3c7_100%)] text-emerald-950 shadow-[0_2px_8px_rgba(0,0,0,0.3)] [&_button]:font-bold">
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
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-amber-400/80 bg-[linear-gradient(180deg,#fffdf2_0%,#fef3c7_100%)] px-2 text-emerald-950 shadow-[0_2px_8px_rgba(0,0,0,0.3)] transition-colors hover:bg-amber-100"
            >
              <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
              <span className="text-sm @[600px]:text-base font-bold">{t('comment')}</span>
            </button>
            <button
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-amber-400/80 bg-[linear-gradient(180deg,#fffdf2_0%,#fef3c7_100%)] px-2 text-emerald-950 shadow-[0_2px_8px_rgba(0,0,0,0.3)] transition-colors hover:bg-amber-100"
              onClick={() => {
                navigator.clipboard.writeText(getAbsolutePostShareUrl(post));
              }}
            >
              <Share2 className="h-[18px] w-[18px]" aria-hidden />
              <span className="text-sm @[600px]:text-base font-bold">{t('share')}</span>
            </button>
          </div>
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
