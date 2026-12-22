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
import kingdomFullB64 from '@/assets/feed/kingdom-full.b64.txt?raw';

// Ái Vân's mẫu image itself is the card background, shown exactly as sent.
// Dynamic data is overlaid by % position, covering the baked counterparts.
const KINGDOM_FULL = `data:image/webp;base64,${kingdomFullB64}`;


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


  const namePill = {
    background: 'rgba(255,254,246,0.88)',
    backdropFilter: 'blur(2px)',
    textShadow: '0 1px 0 rgba(255,255,255,0.9)',
  } as const;

  return (
    <PostCommentSpotlight open={showComments} onOpenChange={setShowComments} author={senderDisplayName}>
      {(body, composer) => <RetainedPostContent target={body} fillTarget>
    <div
      ref={cardRef}
      className={`relative ${showComments ? 'h-full' : 'mb-3 animate-fade-in'}`}
      style={{ containerType: 'inline-size' }}
    >
      <div data-spotlight-scroll className={showComments ? 'relative h-full overflow-y-auto overscroll-contain [overflow-anchor:none]' : undefined}>
      {/* Mẫu image as the whole card, exact aspect 1637/960 */}
      <div
        className={`relative w-full overflow-hidden ${showComments ? 'rounded-none' : 'rounded-2xl'} ${isNew && !showComments ? 'animate-pulse' : ''}`}
        style={{
          aspectRatio: '1637 / 960',
          boxShadow: isHighlighted
            ? '0 0 20px rgba(6,95,70,0.5), 0 4px 20px rgba(0,0,0,0.2)'
            : '0 2px 10px rgba(0,0,0,0.15)',
        }}
      >
        <img src={KINGDOM_FULL} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" style={{ filter: 'saturate(1.08)' }} />

        {isNew && (
          <div className="absolute right-[1.5%] top-[1.5%] z-10 rounded-full bg-yellow-400 px-2 py-0.5 font-bold text-emerald-900 shadow-lg" style={{ fontSize: 'clamp(8px, 1.6cqw, 11px)' }}>
            {t('gccNewBadge')}
          </div>
        )}

        {/* Sender avatar + name over baked sender (centre ~34.5%, 19%) */}
        <div className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: '34.5%', top: '10.5%', width: '24%' }}>
          <Avatar className="aspect-square h-auto w-[34%] cursor-pointer ring-[3px] ring-amber-400" onClick={handleSenderClick}>
            <AvatarImage src={senderAvatarUrl} />
            <AvatarFallback className="bg-emerald-700 text-white" style={{ fontSize: 'clamp(12px, 3cqw, 22px)' }}>
              {isExternalGift ? '🌐' : senderDisplayName[0]?.toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <button className="mt-[2%] max-w-full cursor-pointer rounded-full px-[6%] py-[1%] text-center" style={namePill} onClick={handleSenderClick}>
            <div className="truncate font-bold leading-tight text-emerald-900 hover:underline" style={{ fontSize: 'clamp(10px, 2.5cqw, 19px)' }}>{senderDisplayName}</div>
            {isExternalGift ? (
              <div className="truncate leading-tight text-emerald-800/90 hover:underline" style={{ fontSize: 'clamp(8px, 1.9cqw, 15px)' }}>{shortenAddr(externalSenderAddress || '')}</div>
            ) : senderUsername && senderUsername !== 'FUN Profile Treasury' ? (
              <div className="truncate leading-tight text-emerald-800/90 hover:underline" style={{ fontSize: 'clamp(8px, 1.9cqw, 15px)' }}>@{senderUsername}</div>
            ) : null}
          </button>
        </div>

        {/* Recipient avatar + name over baked recipient (centre ~65.5%, 19%) */}
        <div className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: '65.5%', top: '10.5%', width: '24%' }}>
          <Avatar className="aspect-square h-auto w-[34%] cursor-pointer ring-[3px] ring-amber-400" onClick={handleRecipientClick}>
            <AvatarImage src={recipientProfile?.avatar_url || ''} />
            <AvatarFallback className="bg-emerald-700 text-white" style={{ fontSize: 'clamp(12px, 3cqw, 22px)' }}>
              {recipientDisplayName[0]?.toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <button className="mt-[2%] max-w-full cursor-pointer rounded-full px-[6%] py-[1%] text-center" style={namePill} onClick={handleRecipientClick}>
            <div className="truncate font-bold leading-tight text-emerald-900 hover:underline" style={{ fontSize: 'clamp(10px, 2.5cqw, 19px)' }}>{recipientDisplayName}</div>
            {recipientUsername && recipientUsername !== 'User' && (
              <div className="truncate leading-tight text-emerald-800/90 hover:underline" style={{ fontSize: 'clamp(8px, 1.9cqw, 15px)' }}>@{recipientUsername}</div>
            )}
          </button>
        </div>

        {/* Emerald ribbon text over baked ribbon (~38.5% height, bows stay visible) */}
        <div
          className="absolute left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md text-center"
          style={{
            top: '39.5%', width: '82%', height: '8.5%',
            boxShadow: '0 0 0 0.7cqw rgba(4,92,46,0.45), 0 2px 8px rgba(4,92,46,0.35)',
            background: 'linear-gradient(180deg,#0a8a44 0%,#06703a 55%,#045c2e 100%)',
            borderTop: '2px solid #e7c26a', borderBottom: '2px solid #e7c26a',
            padding: '0 2%',
          }}
        >
          <p className="truncate font-serif font-bold leading-tight text-white" style={{ fontSize: 'clamp(10px, 2.7cqw, 21px)', textShadow: '0 1px 3px rgba(0,0,0,0.35)' }}>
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

        {/* Pearl message box over baked message (~44-66% height) */}
        <div
          className="absolute left-1/2 flex -translate-x-1/2 flex-col overflow-hidden rounded-[1.2cqw] border border-amber-300/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
          style={{
            top: '44%', width: '91%', height: '23%',
            background: 'linear-gradient(180deg,#fffef8,#fff8e6)',
            padding: '1.2% 2.4%',
          }}
        >
          {post.gift_message ? (
            <>
              <div className="min-h-0" style={{ fontSize: 'clamp(10px, 2.35cqw, 18px)', lineHeight: 1.45 }}>
                <GiftMessageContent message={post.gift_message} className={showFullMessage ? 'max-h-[8.5cqw] overflow-y-auto text-emerald-950' : 'text-emerald-950 line-clamp-2'} />
              </div>
              {(post.gift_message.length > 120 || post.gift_message.includes('\n')) && (
                <button type="button" onClick={() => setShowFullMessage(value => !value)} className="mt-[0.6cqw] shrink-0 self-start rounded-full px-[1cqw] py-[0.2cqw] font-semibold leading-tight text-emerald-800 hover:underline" style={{ fontSize: 'clamp(9px, 2cqw, 15px)', background: 'rgba(255,254,246,0.95)' }}>
                  {showFullMessage ? t('collapseText') : t('showMoreText')} {showFullMessage ? '▲' : '▼'}
                </button>
              )}
            </>
          ) : null}
        </div>

        {/* Soft cream backdrop bands guarantee baked time/transaction text never peeks;
            two side bands only, so the baked crystal gift in the centre stays visible */}
        <div aria-hidden className="pointer-events-none absolute" style={{ left: '3%', top: '69%', width: '36%', height: '10.5%', background: 'linear-gradient(180deg,rgba(255,254,246,0.96),rgba(255,248,230,0.96))', WebkitMaskImage: 'radial-gradient(ellipse 90% 90% at 50% 50%, black 55%, transparent 98%)', maskImage: 'radial-gradient(ellipse 90% 90% at 50% 50%, black 55%, transparent 98%)' }} />
        <div aria-hidden className="pointer-events-none absolute" style={{ right: '3%', top: '69%', width: '36%', height: '10.5%', background: 'linear-gradient(180deg,rgba(255,254,246,0.96),rgba(255,248,230,0.96))', WebkitMaskImage: 'radial-gradient(ellipse 90% 90% at 50% 50%, black 55%, transparent 98%)', maskImage: 'radial-gradient(ellipse 90% 90% at 50% 50%, black 55%, transparent 98%)' }} />

        {/* Time left / Xem giao dịch right sitting exactly over baked text (~70.5-77.5% height) */}
        <span className="absolute flex items-center rounded-full px-[1.8%] font-medium text-emerald-900" style={{ left: '5.5%', top: '70.5%', height: '7%', background: '#fffef6', boxShadow: '0 1px 4px rgba(180,130,40,0.2)', fontSize: 'clamp(9px, 2.1cqw, 16px)' }}>
          {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: dateLocale })}
        </span>
        {post.tx_hash && (
          <a href={scanUrl} target="_blank" rel="noopener noreferrer" className="absolute flex items-center gap-[0.4cqw] rounded-full px-[1.8%] font-medium text-emerald-900 transition-colors hover:text-emerald-700" style={{ right: '5.5%', top: '70.5%', height: '7%', background: '#fffef6', boxShadow: '0 1px 4px rgba(180,130,40,0.2)', fontSize: 'clamp(9px, 2.1cqw, 16px)' }}>
            <ExternalLink style={{ width: '1.8cqw', height: '1.8cqw', minWidth: 11, minHeight: 11 }} />
            {t('viewTransaction')}
          </a>
        )}

        {/* Three pearl pills over baked buttons (~90% height) */}
        <div className="absolute left-1/2 flex -translate-x-1/2 items-stretch" style={{ top: '84.5%', width: '76%', height: '9%', gap: '2.5%' }}>
          <div className="flex min-w-0 flex-1 items-center justify-center rounded-full border border-amber-300 shadow-[0_2px_6px_rgba(180,130,40,0.25)] [&_button]:h-full [&_button]:w-full [&_button]:justify-center [&_button]:rounded-full [&_button]:text-emerald-900" style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)' }}>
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
            className="flex min-w-0 flex-1 items-center justify-center gap-[0.6cqw] rounded-full border border-amber-300 font-medium text-emerald-900 shadow-[0_2px_6px_rgba(180,130,40,0.25)] transition-colors hover:brightness-105"
            style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)', fontSize: 'clamp(10px, 2.3cqw, 17px)' }}
          >
            <MessageCircle style={{ width: '2.4cqw', height: '2.4cqw', minWidth: 13, minHeight: 13 }} className="shrink-0" />
            <span className="truncate">{t('comment')}</span>
          </button>
          <button
            className="flex min-w-0 flex-1 items-center justify-center gap-[0.6cqw] rounded-full border border-amber-300 font-medium text-emerald-900 shadow-[0_2px_6px_rgba(180,130,40,0.25)] transition-colors hover:brightness-105"
            style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)', fontSize: 'clamp(10px, 2.3cqw, 17px)' }}
            onClick={() => {
              navigator.clipboard.writeText(getAbsolutePostShareUrl(post));
            }}
          >
            <Share2 style={{ width: '2.4cqw', height: '2.4cqw', minWidth: 13, minHeight: 13 }} className="shrink-0" />
            <span className="truncate">{t('share')}</span>
          </button>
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
