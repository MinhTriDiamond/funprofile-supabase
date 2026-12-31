import { GiftMessageContent, displayGiftMessage } from '@/components/donations/GiftMessageContent';
import { useState, useRef, useEffect, useCallback, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAbsolutePostShareUrl } from '@/lib/slug';
import { getAvatarUrl } from '@/lib/imageTransform';
import { useLanguage } from '@/i18n/LanguageContext';
import { CommentSection } from './CommentSection';
import { PostCommentSpotlight } from './PostCommentSpotlight';
import { RetainedPostContent } from './RetainedPostContent';
import { ReactionButton } from './ReactionButton';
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
// Official FUN Profile logo (256px webp in public/, same asset the
// navbar/auth screens use at large size). It sits in the centre of the
// bottom logo row, larger than the CAMLY coin and FUN Money beside it.
const funProfileLogoImg = '/fun-profile-logo-128.webp';
import giftCardTopB64 from '@/assets/donations/giftcard-emerald-top.b64.txt?raw';

// Clean decoration plates: top plate rebuilt from Ai Van's 00:37
// luxury sample (golden crystal-heart castles, rainbows, waterfalls,
// centre golden gift box with emerald heart and sunburst) with both
// sample avatars, names, usernames and the arrow removed; bottom
// plate from the earlier sample. Every sample amount, message,
// time, logo and button is likewise absent from the plates.
// All words and data on the card render from the real transaction.
const GIFT_CARD_TOP = `data:image/webp;base64,${giftCardTopB64}`;

// Start fetching the three real logos as soon as this chunk loads,
// so the bottom row never sits as empty gold rings while cards render.
if (typeof window !== 'undefined') {
  [camlyCoinImg, funProfileLogoImg, funMoneyCoinImg].forEach((src) => {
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

// Ai Van 26/12 00:32: thoi gian ngan gon (1 gio), chu trang ro net.
const shortTimeAgo = (iso: string, language: string) => {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const minutes = Math.floor(diffMs / 60000);
  const vi = language === 'vi';
  if (minutes < 1) return vi ? 'vừa xong' : 'now';
  if (minutes < 60) return vi ? `${minutes} phút` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return vi ? `${hours} giờ` : `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return vi ? `${days} ngày` : `${days}d`;
  const months = Math.floor(days / 30);
  if (months < 12) return vi ? `${months} tháng` : `${months}mo`;
  const years = Math.floor(months / 12);
  return vi ? `${years} năm` : `${years}y`;
};

const GiftAvatar = ({ src, fallback, onClick, glowDelay = '0s' }: { src: string; fallback: string; onClick: () => void; glowDelay?: string }) => {
  const transformedSrc = src ? getAvatarUrl(src, 'md') : '';
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { setAttempt(0); }, [src]);
  const currentSrc = attempt === 0 ? transformedSrc : attempt === 1 && src !== transformedSrc ? src : '';
  return (
    <button
      type="button"
      onClick={onClick}
      className="gift-avatar-glow relative h-[clamp(52px,10cqw,118px)] w-[clamp(52px,10cqw,118px)] shrink-0 cursor-pointer overflow-hidden rounded-full p-[3.5px] [background:linear-gradient(135deg,#fff3b0_0%,#d4af37_28%,#fff8d6_50%,#b8860b_74%,#ffe98a_100%)]" style={{ animation: `gift-avatar-glow 3.2s ease-in-out ${glowDelay} infinite` }}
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
          className="h-full w-full rounded-full object-cover [filter:brightness(1.08)_saturate(1.12)]"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center rounded-full bg-emerald-700 text-[clamp(18px,2.6cqw,32px)] font-bold text-white">{fallback}</span>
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
  const cardRef = useRef<HTMLDivElement>(null);
  const hasPlayedRef = useRef(false);
  const hasConfettiFiredRef = useRef(false);
  const [showComments, setShowComments] = useState(false);
  const [hasOpenedComments, setHasOpenedComments] = useState(false);
  const openComments = () => { setHasOpenedComments(true); setShowComments(true); };
  const [commentCount, setCommentCount] = useState(initialStats?.commentCount || 0);
  const [likeCount, setLikeCount] = useState(initialStats?.reactions?.length || 0);
  const [currentReaction, setCurrentReaction] = useState<string | null>(null);
  const [, setReactionCounts] = useState<{ type: string; count: number }[]>([]);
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
  // Collapsed blessing measured to fill its last line right up to
  // "Xem them" (Ai Van 23:14, preview 3e78b4f5: line-clamp left a
  // big empty gap before the right-anchored button). Canvas word
  // wrap simulation at the real font/width picks the most words
  // that fit three lines with the button inline after the ellipsis,
  // so the last line runs full with no gap and no covered text.
  const messageBoxRef = useRef<HTMLDivElement>(null);
  const [collapsedMessage, setCollapsedMessage] = useState<string | null>(null);
  const displayMessage = post.gift_message ? displayGiftMessage(post.gift_message) : '';
  const flatMessage = displayMessage.replace(/\s*\n\s*/g, ' ');
  const messageIsLong = !!displayMessage && (displayMessage.length > 120 || displayMessage.includes('\n'));
  useEffect(() => {
    const el = messageBoxRef.current;
    if (!el || !messageIsLong || showFullMessage) { setCollapsedMessage(null); return; }
    const measure = () => {
      const width = el.clientWidth;
      if (!width) return;
      const cardWidth = cardRef.current?.clientWidth || width;
      const fontSize = Math.min(23, Math.max(13, cardWidth * 0.0175));
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const family = getComputedStyle(el).fontFamily || 'sans-serif';
      const buttonFontSize = Math.min(22, Math.max(13, cardWidth * 0.017));
      ctx.font = `800 ${buttonFontSize}px ${family}`;
      const buttonWidth = ctx.measureText(` ${t('showMoreText')} \u25bc`).width;
      ctx.font = `400 ${fontSize}px ${family}`;
      // Reserve the ellipsis too, plus a small safety buffer: the
      // rendered line is lastLine + "..." + " Xem them \u25bc", and
      // measuring only the button let the button wrap onto its own
      // row (preview 59964556).
      const reserve = buttonWidth + ctx.measureText('...').width + 12;
      const words = flatMessage.split(' ');
      const lines: string[] = [];
      let line = '';
      let used = 0;
      for (const word of words) {
        const trial = line ? `${line} ${word}` : word;
        const limit = lines.length === 2 ? width - reserve : width;
        if (ctx.measureText(trial).width <= limit || !line) { line = trial; used++; }
        else {
          lines.push(line);
          if (lines.length === 3) break;
          line = word; used++;
        }
      }
      if (lines.length < 3 && line && used >= words.length) { setCollapsedMessage(null); return; }
      if (lines.length < 3) lines.push(line);
      // Fill the last line right up to the reserve with the start
      // of the next word when a whole word would leave a gap
      // (Ai Van 23:14: full to Xem them, no empty space).
      if (used < words.length && lines.length === 3) {
        const lastWidth = ctx.measureText(lines[2]).width;
        let room = width - reserve - lastWidth;
        const next = words[used];
        let prefix = '';
        for (const ch of next) {
          const trial = prefix ? `${prefix}${ch}` : ` ${ch}`;
          if (ctx.measureText(trial).width > room) break;
          prefix += ch;
        }
        if (prefix.length >= 2) lines[2] = `${lines[2]} ${prefix}`;
      }
      setCollapsedMessage(`${lines.join(' ').trimEnd()}...`);
    };
    measure();
    if (document.fonts?.ready) document.fonts.ready.then(measure).catch(() => {});
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [flatMessage, messageIsLong, showFullMessage, t]);

  // Banner font scales with the sentence length so a wide card keeps the large
  // one-line mẫu look while long names/amounts step down instead of spilling
  // out of the emerald band; the band itself grows taller for two lines.
  const bannerText = isTreasurySender
    ? `🎉 ${recipientDisplayName} ${t('giftReceivedReward')} ${amount} ${tokenLabel} ${t('giftFrom')} ${senderDisplayName} ❤️`
    : `🎉 ${senderDisplayName} ${t('giftSentTo')} ${amount} ${tokenLabel} ${t('giftTo')} ${recipientDisplayName} ❤️`;
  const bannerChars = Math.max([...bannerText.replace(/️/g, '')].length, 1);
  const bannerFontSize = `clamp(11.5px, min(calc(2.45cqw + 1px), calc(${(150 / bannerChars).toFixed(3)}cqw + 1px)), 32px)`;


  // Ai Van 26/12 07:31: collapsed colour is already right; when the
  // message is opened in full (Xem them), the background flows by card
  // height instead - upper half lighter, only the lower half deepest
  // (Honor Board green at the foot), harmonious like her image, on
  // desktop and phone alike. Collapsed keeps the cqw-anchored gradient.
  return (
    <PostCommentSpotlight open={showComments} onOpenChange={setShowComments} author={senderDisplayName}>
      {(body, composer) => <RetainedPostContent target={body} fillTarget>
    <div
      ref={cardRef}
      className={`gift-card-root overflow-hidden relative ${showFullMessage ? 'bg-[linear-gradient(180deg,#b9e2f2_0%,#dff3e8_6%,#a8dcb0_13%,#57b877_24%,#2f9e5f_38%,#1a7d45_55%,#166534_74%,#0d4a2a_92%,#0d4a2a_100%)]' : 'bg-[linear-gradient(180deg,#b9e2f2_0cqw,#dff3e8_5cqw,#a8dcb0_8cqw,#2f9e5f_11cqw,#1a7d45_14cqw,#166534_17cqw,#0d4a2a_20cqw,#0d4a2a_100%)]'} ${showComments ? 'h-full rounded-none' : `mb-3 rounded-[18px] animate-fade-in ${isNew ? 'animate-pulse' : ''}`}`}
      style={{
        // Every cqw size on this card must resolve against the card's own
        // width. Tailwind v3's @container class does not emit container-type
        // in this build, so cqw fell back to the viewport width and the
        // decorative zones ballooned on desktop home columns (~400px card
        // in a wide window: top zone ~530px tall, scene stretched down).
        containerType: 'inline-size',
        // Ai Van 25/12 22:36: khong khung hay o nao ca, hoa quyen nhu 1 - no card border, no frame shadow.
        border: 'none',
        boxShadow: 'none',
      }}
    >
      <div data-spotlight-scroll className={showComments ? 'relative h-full overflow-y-auto overscroll-contain [overflow-anchor:none]' : undefined}>

      {/* Metallic emerald sheen (Ai Van 23:40, "xanh kim loai"):
          diagonal specular bands and soft jewel highlights over
          the blessing and bottom zones so the unified green reads
          as luxurious metallic emerald like the mau, never flat
          paint. Masked in below the sky scene, fully transparent
          edges, behind all text and logos. */}
      {/* Ai Van 16:55: hinh hai hoa, khung canh tan dan xuong
          vung chu, khong doan xanh le tach roi - soft mint/gold
          scenery light from the castle top carries down both
          sides through the blessing and bottom, and the root
          gradient now steps through mint and teal over a long
          run into a softer metallic emerald, so the whole card
          is one harmonious picture. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_52cqw_30cqw_at_6%_20cqw,rgba(205,245,190,0.07)_0%,transparent_72%),radial-gradient(ellipse_52cqw_30cqw_at_94%_20cqw,rgba(205,245,190,0.07)_0%,transparent_72%)]" />
      {/* Preview 47454556: trao gui/blessing still pale mint, white/gold words washed, expanded not one tone, Bitcoin small. Root gradient now reaches deep fresh old-background green (#276b36 at 20cqw, #1f6230 from 24cqw) right at the trao gui line and holds that one tone to the foot collapsed or expanded; mint side glows, waterfall light and sheen are gentler so words stay sharp; Bitcoin coins are larger and glow stronger, biggest on a BTC gift. */}
      {/* Ai Van 19:57: "van co net gach tren dau, chinh de hinh tu
          nhien nhu thac do xuong, dan dan dam dan, mau tuoi nang
          luong nhu nen cu" - soft vertical waterfall streams pour
          from the castle scene down through the trao gui line into
          the blessing, fading out as the fresh old green deepens
          gradually; no horizontal line anywhere. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[12cqw] h-[16cqw] opacity-25 [background:repeating-linear-gradient(90deg,transparent_0_14px,rgba(220,250,235,0.20)_18px,rgba(160,230,200,0.10)_24px,transparent_34px)] [mask-image:linear-gradient(180deg,transparent_0%,black_22%,black_55%,transparent_100%)]" />
      <span className="absolute left-[clamp(8px,1.2cqw,16px)] top-[clamp(10px,1.3cqw,16px)] z-20 flex items-center gap-1 px-2 py-1 text-[clamp(12px,1.4cqw,15px)] font-extrabold leading-none text-white">
        <Clock className="h-[clamp(12px,1.4cqw,16px)] w-[clamp(12px,1.4cqw,16px)] shrink-0" aria-hidden />
        <span className="truncate">{shortTimeAgo(post.created_at, language)}</span>
      </span>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_24%,rgba(170,255,170,0.07)_38%,rgba(255,232,160,0.05)_47%,rgba(120,230,140,0.06)_56%,transparent_70%)] [mask-image:linear-gradient(180deg,transparent_14cqw,black_24cqw,transparent_40cqw)]" />

      {/* One image, no box (Ai Van 01:08: "van thay o rieng biet,
          be muon hoa quyen nhu nam trong 1 hinh anh, ko thay o"):
          the blessing zone read as a separate flat dark-green
          rectangle cut across between the castle top and the
          waves/logo bottom. Root cause: the only scenery lived in
          the top and bottom plates, the middle sat on the root
          gradient plus a flat plateau wash behind the text. Now
          the bottom plate's gold waves, crystal light and water
          rise as one continuous scene layer behind the whole
          lower card under a long soft top mask, so the words lie
          inside the same picture. No flat layer, no plateau, no
          horizontal edge anywhere; expanded Xem them simply
          reveals more of the same scene.
          Ai Van 01:36: "xoa bo hinh mau vang trong cho nhan tin
          do cho hinh anh sang hon" - the gold light-wave ribbons
          across the blessing text are removed and the metallic
          sheen is emerald jewel light only; the bottom plate
          (gold waves by the logos) returns to its natural 25cqw
          height anchored at the bottom, so no gold picture runs
          behind the blessing words at any message length, while
          the deep metallic emerald root gradient, emerald sheen
          and continuous veil keep one luxurious seamless image. */}
      {/* Ai Van 01:50: "mac dinh cho nay la dai mau vang do, con
          tren do cho loi chuc la mau xanh la kim loai sang trong
          thoi nhe, don gian hai hoa" - the logo strip at the
          bottom is by default the bright gold light-wave band
          (her image-501021b2), and above it the blessing zone is
          simply luxurious metallic emerald, harmonious, with no
          gold picture behind the words. So the deepening veil
          now sits UNDER the bottom plate and fades out before
          the band: it deepens only the blessing zone, while the
          gold band plate paints over it at full strength with a
          soft top fade melting into the emerald above, no box
          and no hard edge between the two. */}
      {/* Ai Van 25/12 16:00: "tang mau xanh kim loai sang trong dam hon, nen vang de trang trong suot" - deeper luxurious metallic emerald through the trao gui/blessing zone, and the gold wave background around the logos becomes clear white transparent. White blessing words (normal weight) and gold Xem them read on the deep emerald; deep emerald action/time words read on the clear white bottom. One seamless picture, fresh and energetic, never glaring. */}
      {/* Ai Van 25/12 08:05: "nho chinh mau tuoi va nang luong"
          - fresh, energetic colour like the receipt, balanced:
          plate saturation lifted back up (0.78/0.72), sky and
          golden pearl stops freshened, blessing words a livelier
          emerald; brightness stays soft so nothing glares and
          nothing looks dull or washed out. */}
      {/* Ai Van 25/12 07:43: "nhin choi qua, muse chinh tong mau nhu hinh qua tang nay" - receipt tone sampled from image-0516b9ba.png: pearl cream #fef5d3 body, deep emerald #144f21 banner ribbon with gold-cream words, soft gold, gentle green; message words dark emerald #1d5c3f, normal weight, readable on the light pearl; Xem them amber-700. One seamless picture, no box, no cut line, never glaring. */}
      {/* Ai Van 02:39: "mau xanh dam ngay giua nhin ko dep lam,
          mau sac hai hoa, sang tu nhien va sang trong" - the heavy
          dark-green middle is lifted: root gradient through the
          blessing zone is now bright natural metallic emerald
          harmonising with the castle top and the gold band below,
          the deepening veil is only a whisper, and white words
          stay readable on their layered shadow. One seamless
          picture, no box, no cut line. */}
      {/* Preview 447ddb23 root cause of both straight cut lines:
          the root gradient used percentage stops, so its
          emerald-to-white transition landed wherever the total
          card height put it - straight across the logo row,
          half green half white - and the desaturated bottom
          plate's white water formed a second straight band at
          the foot. The background is now one plate anchored in
          cqw: sky melts into deep metallic emerald over the
          castle scene at the top, the emerald holds through the
          blessing at any message length, and a clear-white
          layer anchored to the bottom zone (below) melts up
          into the emerald across the empty gap above the logos,
          so the logo row sits wholly on clear white and no
          horizontal edge crosses the card anywhere. */}

      {/* Floating CAMLY + Bitcoin coins drifting gently around the card
          like the old interface (Ai Van 22:13). Decorative only:
          pointer-events-none, kept to the card edges so they never
          cover text, avatars, banner, blessing pill or buttons, and
          stilled when the device prefers reduced motion. The main
          logo row stays CAMLY - FUN Profile - FUN Money. */}
      {/* Ai Van 26/12 07:38: dien thoai van chua dep (image-3e74a3e5) - chi kho dien thoai nen theo chieu cao the, nua tren nhat nua duoi dam nhat hai hoa khong cung; may tinh giu nguyen. */}
      {/* Ai Van 26/12 07:10: ban nhat dai toan the khong dat - tra xanh Honor Board dep nhu 3431ab80, chi doan chuyen canh tren xuong dong trao gui mo dan mem mai (mask nhieu nac), dien thoai khong cung. */}
      {/* Ai Van 26/12 06:13: tat ca mau giong mau o Honor Board (#1a7d45 -> #166534 -> #0d4a2a), the gift van xanh mo o tren den xanh dam o duoi, hai hoa tu nhien khong doi mot mau phang. */}
      {/* Ai Van 26/12 00:26: dien thoai ten/@ bi cat va chim (image-db535b35) - kho the hep <=520px cot ten rong 44cqw, ten/@ xuong dong hien day du khong cat, ten trang @ xanh bac ha sang ro net tren nen xanh, khong nen o; may tinh giu nguyen xanh la dam. */}
      {/* Ai Van 25/12 23:24: hinh user phat sang chuyen dong - avatar glow breathes gold and floats gently, staggered sender/recipient, stilled on reduced motion. */}
      <style>{`@keyframes gift-coin-float{0%,100%{transform:translateY(0) rotate(-8deg)}50%{transform:translateY(-16px) rotate(9deg)}}@keyframes gift-avatar-glow{0%,100%{transform:translateY(0) scale(1);box-shadow:0 0 26px rgba(255,215,90,0.85),0 0 52px rgba(255,190,60,0.45)}50%{transform:translateY(-4px) scale(1.03);box-shadow:0 0 42px rgba(255,225,120,1),0 0 78px rgba(255,190,60,0.75)}}@media (prefers-reduced-motion:reduce){.gift-floating-coin,.gift-avatar-glow{animation:none!important}}@media (max-width:640px){.gift-card-root{background:linear-gradient(180deg,#a8d8ea 0%,#cdeeda 10%,#8fd09a 22%,#3da866 36%,#1f8a4c 52%,#166534 70%,#0d4a2a 86%,#083d22 100%)!important}}@container (max-width:520px){.gift-person-col{width:44cqw!important}.gift-person-btn{padding-left:2px!important;padding-right:2px!important}.gift-person-name{font-size:13.5px!important;line-height:1.15!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:anywhere;background-image:none!important;-webkit-text-fill-color:#065f46!important;color:#065f46!important}.gift-person-handle{font-size:11.5px!important;font-weight:800!important;line-height:1.15!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:anywhere;color:#047857!important}}`}</style>
      {/* Ai Van 25/12 20:39: chu trao gui trang, chi so tien + token vang, toan bo chu trang ro net; preview 09dc3461 coins sometimes covered name/line-end/Xem them and sat near avatar/time/logo, trao gui mint wash weak - both coin layers now sit BEHIND all words (z-[1], top zone/message/bottom z-[2]) so jumping coins never cover text, and the root green deepens earlier so the trao gui line sits on deep fresh green, white words sharp, only amount+token gold. */}
      {/* Ai Van 25/12 20:26: "giao dien cu btc va camly nhay nhu
          hinh 1, con hinh 2 muse lam ko co nhay nhu vay" - the old
          card (image-c62d1267) had many glowing gold Bitcoin +
          CAMLY coins scattered across the whole card body,
          jumping clearly; the new card only kept small half-clipped
          edge coins. This coin field restores the old scatter:
          larger glowing coins spread through the whole card,
          jumping continuously with staggered rhythms. It sits
          BEHIND the words (z-[1], blessing z-[2], avatars/logos/
          actions above), so no coin ever covers text, avatars,
          logos, time, Xem them or buttons, while the glow and
          jump stay clearly visible around and between the words
          exactly like the old interface. */}
      <div aria-hidden className="gift-coin-field pointer-events-none absolute inset-0 z-[1] overflow-hidden">
        {/* Ai Van 25/12 20:47 (image-308684bd): qua binh thuong dong CAMLY + FUN Money nhay rai khap; qua Bitcoin dong Bitcoin vang sang rai khap nhu mau cu. 20:50: CAMLY + FUN Money cung sang phat sang nhu Bitcoin. */}
        {isBtcGift ? (<span className="gift-floating-coin absolute left-[5%] top-[16%] h-[clamp(20px,2.6cqw,34px)] w-[clamp(20px,2.6cqw,34px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(12px,1.65cqw,23px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 3.8s ease-in-out infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute left-[5%] top-[16%] h-[clamp(20px,2.6cqw,34px)] w-[clamp(20px,2.6cqw,34px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 3.8s ease-in-out infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute right-[7%] top-[18%] flex h-[clamp(19px,2.4cqw,32px)] w-[clamp(19px,2.4cqw,32px)] items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(12px,1.7cqw,23px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.3s ease-in-out 0.5s infinite' }}>₿</span>) : (<img src={funMoneyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute right-[7%] top-[18%] h-[clamp(19px,2.4cqw,32px)] w-[clamp(19px,2.4cqw,32px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.3s ease-in-out 0.5s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute left-[13%] top-[30%] flex h-[clamp(16px,2.1cqw,30px)] w-[clamp(16px,2.1cqw,30px)] items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(10px,1.3cqw,18px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 3.5s ease-in-out 1.1s infinite' }}>₿</span>) : (<img src={funMoneyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute left-[13%] top-[30%] h-[clamp(16px,2.1cqw,30px)] w-[clamp(16px,2.1cqw,30px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 3.5s ease-in-out 1.1s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute right-[15%] top-[33%] h-[clamp(20px,2.6cqw,34px)] w-[clamp(20px,2.6cqw,34px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(13px,1.76cqw,24px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.6s ease-in-out 0.2s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute right-[15%] top-[33%] h-[clamp(20px,2.6cqw,34px)] w-[clamp(20px,2.6cqw,34px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.6s ease-in-out 0.2s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute left-[44%] top-[38%] h-[clamp(14px,1.9cqw,26px)] w-[clamp(14px,1.9cqw,26px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(8px,1.04cqw,14px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 3.9s ease-in-out 0.8s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute left-[44%] top-[38%] h-[clamp(14px,1.9cqw,26px)] w-[clamp(14px,1.9cqw,26px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 3.9s ease-in-out 0.8s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute left-[22%] top-[46%] h-[clamp(19px,2.5cqw,34px)] w-[clamp(19px,2.5cqw,34px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(10px,1.38cqw,19px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.1s ease-in-out 1.4s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute left-[22%] top-[46%] h-[clamp(19px,2.5cqw,34px)] w-[clamp(19px,2.5cqw,34px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.1s ease-in-out 1.4s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute right-[24%] top-[49%] flex h-[clamp(17px,2.3cqw,32px)] w-[clamp(17px,2.3cqw,32px)] items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(10px,1.4cqw,19px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 3.6s ease-in-out 0.4s infinite' }}>₿</span>) : (<img src={funMoneyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute right-[24%] top-[49%] h-[clamp(17px,2.3cqw,32px)] w-[clamp(17px,2.3cqw,32px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 3.6s ease-in-out 0.4s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute right-[45%] top-[58%] h-[clamp(15px,2cqw,28px)] w-[clamp(15px,2cqw,28px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(8px,1.10cqw,15px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.4s ease-in-out 1.7s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute right-[45%] top-[58%] h-[clamp(15px,2cqw,28px)] w-[clamp(15px,2cqw,28px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.4s ease-in-out 1.7s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute left-[9%] top-[60%] flex h-[clamp(19px,2.4cqw,32px)] w-[clamp(19px,2.4cqw,32px)] items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(12px,1.7cqw,24px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 3.7s ease-in-out 0.9s infinite' }}>₿</span>) : (<img src={funMoneyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute left-[9%] top-[60%] h-[clamp(19px,2.4cqw,32px)] w-[clamp(19px,2.4cqw,32px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 3.7s ease-in-out 0.9s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute right-[11%] top-[63%] h-[clamp(19px,2.4cqw,32px)] w-[clamp(19px,2.4cqw,32px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(11px,1.49cqw,21px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.2s ease-in-out 0.1s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute right-[11%] top-[63%] h-[clamp(19px,2.4cqw,32px)] w-[clamp(19px,2.4cqw,32px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.2s ease-in-out 0.1s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute left-[30%] top-[74%] h-[clamp(16px,2.1cqw,30px)] w-[clamp(16px,2.1cqw,30px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(9px,1.16cqw,16px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 3.4s ease-in-out 1.2s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute left-[30%] top-[74%] h-[clamp(16px,2.1cqw,30px)] w-[clamp(16px,2.1cqw,30px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 3.4s ease-in-out 1.2s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute right-[32%] top-[78%] flex h-[clamp(15px,2cqw,28px)] w-[clamp(15px,2cqw,28px)] items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(9px,1.2cqw,17px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4s ease-in-out 0.6s infinite' }}>₿</span>) : (<img src={funMoneyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute right-[32%] top-[78%] h-[clamp(15px,2cqw,28px)] w-[clamp(15px,2cqw,28px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4s ease-in-out 0.6s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute left-[3%] top-[82%] h-[clamp(17px,2.3cqw,32px)] w-[clamp(17px,2.3cqw,32px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(9px,1.26cqw,18px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 3.8s ease-in-out 1.5s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute left-[3%] top-[82%] h-[clamp(17px,2.3cqw,32px)] w-[clamp(17px,2.3cqw,32px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 3.8s ease-in-out 1.5s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute right-[3%] top-[86%] flex h-[clamp(16px,2.1cqw,30px)] w-[clamp(16px,2.1cqw,30px)] items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(10px,1.3cqw,18px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.5s ease-in-out 0.3s infinite' }}>₿</span>) : (<img src={funMoneyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute right-[3%] top-[86%] h-[clamp(16px,2.1cqw,30px)] w-[clamp(16px,2.1cqw,30px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.5s ease-in-out 0.3s infinite' }} />)}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
        {isBtcGift ? (<span className="gift-floating-coin absolute left-[0.5%] top-[22%] h-[clamp(19px,2.4cqw,32px)] w-[clamp(19px,2.4cqw,32px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(11px,1.54cqw,22px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.6s ease-in-out infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute left-[0.5%] top-[22%] h-[clamp(19px,2.4cqw,32px)] w-[clamp(19px,2.4cqw,32px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.6s ease-in-out infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute -left-[8px] top-[24%] flex h-[clamp(17px,2.2cqw,30px)] w-[clamp(17px,2.2cqw,30px)] items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(8px,1.1cqw,14px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 5s ease-in-out 1.3s infinite' }}>₿</span>) : (<img src={funMoneyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute -left-[8px] top-[24%] h-[clamp(17px,2.2cqw,30px)] w-[clamp(17px,2.2cqw,30px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 5s ease-in-out 1.3s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute right-[2%] top-[16%] h-[clamp(17px,2.2cqw,30px)] w-[clamp(17px,2.2cqw,30px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(9px,1.21cqw,16px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.2s ease-in-out 0.4s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute right-[2%] top-[16%] h-[clamp(17px,2.2cqw,30px)] w-[clamp(17px,2.2cqw,30px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.2s ease-in-out 0.4s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute left-[46%] top-[1%] h-[clamp(12px,1.5cqw,20px)] w-[clamp(12px,1.5cqw,20px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(7px,0.83cqw,11px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 5.8s ease-in-out 1s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute left-[46%] top-[1%] h-[clamp(12px,1.5cqw,20px)] w-[clamp(12px,1.5cqw,20px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 5.8s ease-in-out 1s infinite' }} />)}
        {/* Ai Van 25/12 18:33: dong tien bitcoin camly coin nhay nhu cu -
            glowing gold coins scattered around the whole card like the old
            image-1d5a6f8e, jumping gently forever (reduced-motion stills
            them). Half-clipped at the outer edges (preview 8a5b3fe6: the
            left coin at 0.8% covered the blessing's first letters,
            since text padding is only ~10px) so words, avatars,
            logos and the action row stay clear in every state. Bitcoin coins always show; on a BTC gift
            the big Bitcoin coin below glows larger, like the old card. */}
        {isBtcGift ? (<span className="gift-floating-coin absolute -left-[11px] top-[36%] flex h-[clamp(14px,1.9cqw,24px)] w-[clamp(14px,1.9cqw,24px)] items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(9px,1.2cqw,16px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.4s ease-in-out 0.3s infinite' }}>₿</span>) : (<img src={funMoneyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute -left-[11px] top-[36%] h-[clamp(14px,1.9cqw,24px)] w-[clamp(14px,1.9cqw,24px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.4s ease-in-out 0.3s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute -right-[15px] top-[46%] h-[clamp(13px,1.7cqw,21px)] w-[clamp(13px,1.7cqw,21px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(7px,0.94cqw,12px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 5.1s ease-in-out 0.9s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute -right-[15px] top-[46%] h-[clamp(13px,1.7cqw,21px)] w-[clamp(13px,1.7cqw,21px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 5.1s ease-in-out 0.9s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute -left-[10px] top-[58%] h-[clamp(13px,1.7cqw,22px)] w-[clamp(13px,1.7cqw,22px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(7px,0.94cqw,12px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.8s ease-in-out 1.5s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute -left-[10px] top-[58%] h-[clamp(13px,1.7cqw,22px)] w-[clamp(13px,1.7cqw,22px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.8s ease-in-out 1.5s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute -right-[14px] top-[68%] flex h-[clamp(13px,1.7cqw,22px)] w-[clamp(13px,1.7cqw,22px)] items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(8px,1.1cqw,14px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 5.6s ease-in-out 0.2s infinite' }}>₿</span>) : (<img src={funMoneyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute -right-[14px] top-[68%] h-[clamp(13px,1.7cqw,22px)] w-[clamp(13px,1.7cqw,22px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 5.6s ease-in-out 0.2s infinite' }} />)}
        {isBtcGift ? (<span className="gift-floating-coin absolute bottom-[2%] -left-[9px] h-[clamp(12px,1.5cqw,20px)] w-[clamp(12px,1.5cqw,20px)] flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd97a_0%,#f7931a_62%,#c46a08_100%)] text-[clamp(7px,0.83cqw,11px)] font-black leading-none text-white opacity-100 shadow-[0_0_44px_rgba(255,205,60,0.95),0_0_18px_rgba(255,215,90,1)] ring-1 ring-amber-200" style={{ animation: 'gift-coin-float 4.1s ease-in-out 1.1s infinite' }}>₿</span>) : (<img src={camlyCoinImg} alt="" draggable={false} className="gift-floating-coin absolute bottom-[2%] -left-[9px] h-[clamp(12px,1.5cqw,20px)] w-[clamp(12px,1.5cqw,20px)] rounded-full object-cover [filter:brightness(1.18)_saturate(1.3)] opacity-100 shadow-[0_0_28px_rgba(255,210,70,1)]" style={{ animation: 'gift-coin-float 4.1s ease-in-out 1.1s infinite' }} />)}
      </div>
      {/* Top zone: kingdom scene, avatars, emerald banner.
          The clean plate is 1400x350 (4:1), so it always renders at its
          natural height (25cqw) and is never stretched to the zone height:
          object-fill into a fixed-minimum-height zone stretched the scene
          more than 2x vertically on narrow cards (Ái Vân, 13:53). When the
          real avatar/name/banner content needs a taller zone than the
          plate, the extra height is a water-toned gradient continuing the
          scene below the plate, not a stretched image. */}
      {/* Ai Van 25/12 21:03: "cho tat ca dich xuong duoi chut nua
          de hinh tron hien thi user nhin dep hon, ko co nam sat
          mep o tren qua" - the whole top scene shifts down a
          little: plate, rainbow, arrow and both round avatars
          (0.8cqw -> 2.4cqw from the top edge) sit lower with air
          above the avatar circles, and the zone grows 26cqw ->
          27.6cqw so the trao gui line and blessing keep their
          room and the gift box stays whole. */}
      <div className="relative z-[2] h-[max(27.6cqw,158px)] overflow-hidden">
        {/* Ai Van 25/12 23:19: cho ten chua dep - no grey box behind name/@, green name/@ directly on the seamless scene, no frame/box. */}
        {/* Ai Van 25/12 22:26 + 22:46: gift box still not
            smaller, two users still not standing out - the box
            is baked into the centre of the top plate, so the
            plate renders clearly smaller (80% wide, centred,
            natural ratio, never stretched) and the box shrinks
            with the scene while both real avatars glow gold
            and keep their size, so the two users stand out
            first. */}
        {/* Ai Van 25/12 22:53: canh tren dau full tran sat vien ngoai, 2 goc trai phai - plate spans the full card width edge to edge (no side fade), gently compressed vertically so the baked gift box stays small and both glowing users stand out first. */}
        <img src={GIFT_CARD_TOP} alt="" aria-hidden draggable={false} decoding="async" className="absolute left-0 top-0 h-auto w-full origin-top select-none [filter:saturate(1.06)_brightness(1.02)_contrast(1.04)] [transform:scaleY(0.84)]" style={{ maskImage: 'linear-gradient(180deg,black 38%,rgba(0,0,0,0.82) 58%,rgba(0,0,0,0.55) 74%,rgba(0,0,0,0.28) 88%,transparent 100%)' }} />
        {/* Emerald scene continuation over the plate's baked banner band:
            the real banner sits in the scene like the mẫu, with no pale
            empty strip above or below it */}
        {/* Gentle rainbow arc (preview 4616402a: the plate rainbow was
            washed out / hidden behind avatars): soft pastel bands
            arching over the gift box, receipt-gentle, never glaring */}
        {/* Ai Van 16:52: khuc tren cho trao gui tu nhien, khong
            thay o vuong - the full-width continuation wash is
            removed entirely; the plate mask and the cqw root
            gradient melt the castle scene into the emerald with
            no band, box or square edge behind the trao gui words. */}
        {/* Preview 098ec3d0: the arc was still too faint, lost in
            the sunburst - it sat UNDER the cream continuation wash
            at 0.55 alpha x 0.70 opacity over a desaturated plate.
            Now it paints above that wash (still below the real
            avatars/names), wider and taller, with deeper pastel
            bands at near-full opacity, so the rainbow reads
            clearly at a normal glance yet stays soft and never
            glaring on the pearl receipt tone. */}
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-[-14.6cqw] h-[29cqw] w-[72cqw] -translate-x-1/2 rounded-full opacity-95 [background:radial-gradient(closest-side,transparent_60%,rgba(255,150,175,0.82)_64%,rgba(255,190,120,0.82)_68%,rgba(250,240,140,0.78)_72%,rgba(150,230,160,0.78)_76%,rgba(120,215,245,0.78)_80%,rgba(130,175,250,0.72)_84%,transparent_90%)] [mask-image:linear-gradient(180deg,black_60%,transparent_90%)]" />
        {isNew && (
          <div className="absolute top-2 right-2 z-10 bg-yellow-400 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg">
            {t('gccNewBadge')}
          </div>
        )}
        <ArrowRight aria-hidden className="absolute left-[38.5%] top-[13%] z-20 h-[clamp(16px,2.6cqw,34px)] w-[clamp(16px,2.6cqw,34px)] text-amber-500" strokeWidth={3.5} />
        <div className="absolute inset-0 z-10">
          <div className="gift-person-col absolute left-[29%] top-[2.4cqw] flex w-[min(27cqw,260px)] -translate-x-1/2 flex-col items-center">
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
            <button className="gift-person-btn mt-[0.35cqw] min-w-0 max-w-full cursor-pointer px-3 py-0.5 text-center" onClick={() => {
              if (isExternalGift && externalSenderAddress) {
                const explorerAddr = isBtcGift
                  ? getExplorerAddressUrl(externalSenderAddress, BTC_MAINNET)
                  : `https://bscscan.com/address/${externalSenderAddress}`;
                window.open(explorerAddr, '_blank');
              } else if (senderNavigateId) {
                navigate(`/profile/${senderNavigateId}`);
              }
            }}>
              <div className="gift-person-name truncate text-[clamp(13px,2.28cqw,28px)] font-black leading-tight hover:underline" style={{ backgroundImage: 'linear-gradient(180deg, #15803d 0%, #047857 48%, #065f46 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent', color: '#047857' }}>{senderDisplayName}</div>
              {isExternalGift ? (
                <div className="gift-person-handle truncate text-[clamp(10.5px,1.45cqw,17px)] font-black leading-tight hover:underline" style={{ color: '#065f46' }}>{shortenAddr(externalSenderAddress || '')}</div>
              ) : senderUsername && senderUsername !== 'FUN Profile Treasury' ? (
                <div className="gift-person-handle truncate text-[clamp(10.5px,1.45cqw,17px)] font-black leading-tight hover:underline" style={{ color: '#065f46' }}>@{senderUsername}</div>
              ) : null}
            </button>
          </div>

          <div className="gift-person-col absolute left-[71%] top-[2.4cqw] flex w-[min(27cqw,260px)] -translate-x-1/2 flex-col items-center">
            <GiftAvatar
              glowDelay="1.6s"
              src={recipientProfile?.avatar_url || ''}
              fallback={recipientDisplayName[0]?.toUpperCase() || '?'}
              onClick={() => { if (post.gift_recipient_id) navigate(`/profile/${post.gift_recipient_id}`); }}
            />
            <button className="gift-person-btn mt-[0.35cqw] min-w-0 max-w-full cursor-pointer px-3 py-0.5 text-center" onClick={() => post.gift_recipient_id && navigate(`/profile/${post.gift_recipient_id}`)}>
              <div className="gift-person-name truncate text-[clamp(13px,2.28cqw,28px)] font-black leading-tight hover:underline" style={{ backgroundImage: 'linear-gradient(180deg, #15803d 0%, #047857 48%, #065f46 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent', color: '#047857' }}>{recipientDisplayName}</div>
              {recipientUsername && recipientUsername !== 'User' && (
                <div className="gift-person-handle truncate text-[clamp(10.5px,1.45cqw,17px)] font-black leading-tight hover:underline" style={{ color: '#065f46' }}>@{recipientUsername}</div>
              )}
            </button>
          </div>
        </div>

        {/* Trao gui line with no box at all (Ai Van 22:54): the
            emerald band is gone, the words sit directly on the
            seamless scene with only an emerald glow behind the
            text itself, harmonious and natural, amount still gold.
            Preview 098ec3d0 root cause of the grey-green rectangle:
            the old glow was an 88%x190% ellipse inside a short
            15.5% box, so the gradient was still strong where the
            box (and the top zone's overflow-hidden) clipped it,
            drawing sharp horizontal edges above and below the
            words. Now the box is taller (30%) and the ellipse is
            smaller than the box on every side (76%x64%, centred
            low behind the words, fully transparent by 84% of its
            ray), so the glow dissolves completely inside its own
            area - no rectangle, no cut, one seamless picture,
            gold-cream words still clear on the emerald heart. */}
        <div className="absolute inset-x-0 bottom-0 z-10 flex min-h-[38%] items-end justify-center px-[clamp(8px,1.4cqw,20px)] pb-[clamp(3px,0.5cqw,8px)] pt-[clamp(3px,0.35cqw,6px)]">
          <p style={{ fontSize: bannerFontSize }} className="text-center font-bold leading-[1.15] text-white [text-wrap:balance]">
            {isTreasurySender ? (
              <>🎉 <span className="cursor-pointer font-black hover:underline" onClick={() => post.gift_recipient_id && navigate(`/profile/${post.gift_recipient_id}`)}>{recipientDisplayName}</span> {t('giftReceivedReward')}{' '}
                <span className="whitespace-nowrap text-[1.18em] font-black tracking-[0.01em] text-[#ffdf00] tabular-nums">{amount} {tokenLabel}</span>{' '}
                {t('giftFrom')} <span className="whitespace-nowrap"><span className="cursor-pointer font-black hover:underline" onClick={() => senderNavigateId && navigate(`/profile/${senderNavigateId}`)}>{senderDisplayName}</span> ❤️</span></>
            ) : (
              <>🎉 {isExternalGift && externalSenderAddress ? (
                <span className="cursor-pointer hover:underline" onClick={() => window.open(isBtcGift ? getExplorerAddressUrl(externalSenderAddress!, BTC_MAINNET) : `https://bscscan.com/address/${externalSenderAddress}`, '_blank')}>{senderDisplayName}</span>
              ) : (
                <span className="cursor-pointer font-black hover:underline" onClick={() => senderNavigateId && navigate(`/profile/${senderNavigateId}`)}>{senderDisplayName}</span>
              )} {t('giftSentTo')}{' '}
                <span className="whitespace-nowrap text-[1.18em] font-black tracking-[0.01em] text-[#ffdf00] tabular-nums">{amount} {tokenLabel}</span>{' '}
                {t('giftTo')} <span className="whitespace-nowrap"><span className="cursor-pointer font-black hover:underline" onClick={() => post.gift_recipient_id && navigate(`/profile/${post.gift_recipient_id}`)}>{recipientDisplayName}</span> ❤️</span></>
            )}
          </p>
        </div>
      </div>

      {/* Seamless melt from the castle top into the trao gui /
          blessing green (Ai Van 02:05 + 02:11 "van con dau cat
          ngang"): root cause of the remaining cut line was the
          top zone's overflow-hidden bottom edge - the scene
          continuation wash ended there at 0.96 alpha against the
          brighter root gradient below, and the old melt strip
          ended exactly on that same boundary. Now the plate mask
          finishes fading well inside the zone, the continuation
          wash stays translucent, and this melt layer straddles
          the boundary, peaking on it and dissolving 5cqw below
          it into the blessing zone, so no horizontal line or box
          edge separates the top picture from the words. */}

      {/* Middle zone: no box at all (Ai Van 22:58, "ko can co o"):
          the blessing is white text directly on the card's soft
          green seamless background, full width to the edges, with
          only a faint radial emerald wash behind the words so they
          stay readable; nothing cuts the scene into boxes */}
      {post.gift_message ? (
        <div className="relative z-[2] px-[clamp(4px,0.6cqw,8px)] pb-[clamp(2px,0.35cqw,4px)] pt-[clamp(4px,0.6cqw,7px)]">
          {/* Light wash spilling softly past the blessing zone into
              the banner above and the logo zone below (preview
              bbd0d282 root cause: the blessing sat on the root
              gradient alone, which deepened across the text into a
              flat dark band, while the bottom plate below is bright
              yellow-emerald; the plate's short top fade then drew a
              straight edge under the last line). The root gradient
              now stays bright emerald sampled from the bottom plate
              all the way through the text, this wash carries the
              plate's light up behind the words with fully
              transparent edges, and the plate mask fades over most
              of its height, so text zone and bottom are one tone
              with no band or edge. White text stays readable on
              its layered shadow. */}

          {/* Preview 9d55f24f: this wash (radial ellipse)
              was clipped into a straight-edged translucent band
              behind the trao gui line, still reading as a box.
              Removed entirely: trao gui and blessing words sit
              directly on the one cqw root gradient melting from
              the castle scene, natural top to bottom, readable
              on their text shadow. */}
          <div className="relative px-[clamp(6px,0.9cqw,12px)] pb-[clamp(3px,0.45cqw,6px)] pt-[clamp(5px,0.65cqw,8px)]">
            {/* Collapsed preview flattens paragraph breaks into spaces:
                with pre-wrap, a blank paragraph line could become the
                third clamped line and leave the ellipsis alone on its
                own row (profile, preview ea502ce4). Flattened, the
                ellipsis always ends a text line as in the mau. The
                expanded message keeps its original line structure */}
            {/* Xem them sits on the same line as the end of the
                collapsed text, never on its own row (Ai Van 22:13),
                but it must never cover the last characters
                (preview 752f5f04: the absolute button hid a final
                word). A floated spacer reserves exactly the
                button's width on the last clamped line only
                (shape-outside keeps the first two lines full
                width), so the ellipsis ends clear of the button
                with a visible gap and no fade covers any
                text. Thu gon reserves the same width at the end
                of the expanded text. */}
            <div ref={messageBoxRef} className="relative">
              {showFullMessage ? (
                <>
                  <GiftMessageContent message={displayMessage} className="inline text-[clamp(13px,1.75cqw,23px)] font-normal leading-[1.32] text-white" />
                  {messageIsLong && (
                    <button type="button" onClick={() => setShowFullMessage(false)} className="whitespace-nowrap pl-[clamp(6px,0.8cqw,12px)] text-[clamp(13px,1.7cqw,22px)] font-extrabold leading-[1.32] text-white hover:underline">
                      {t('collapseText')} {'\u25b2'}
                    </button>
                  )}
                </>
              ) : collapsedMessage ? (
                <p className="text-[clamp(13px,1.75cqw,23px)] font-normal leading-[1.32] text-white">
                  {collapsedMessage}{' '}
                  <button type="button" onClick={() => setShowFullMessage(true)} className="whitespace-nowrap text-[clamp(13px,1.7cqw,22px)] font-extrabold leading-[1.32] text-white hover:underline">
                    {t('showMoreText')} {'\u25bc'}
                  </button>
                </p>
              ) : (
                <GiftMessageContent message={flatMessage} className="text-[clamp(13px,1.75cqw,23px)] font-normal leading-[1.32] text-white line-clamp-3" />
              )}
            </div>
          </div>
        </div>
      ) : (
        <div aria-hidden className="h-1" />
      )}

      {/* Bottom zone: crystals, CAMLY coin / FUN Profile / FUN Money logos, time, transaction, actions.
          Same rule as the top zone: the 1400x350 plate renders at natural
          height (25cqw) centred in the zone, never object-fill stretched.
          A taller narrow-card zone gets emerald gradient above/below the
          plate; a wider card crops only the plate's outer emerald/water
          edges, so crystals and gold waves keep their true shape. */}
      {/* Min-height, never a fixed height: logo row + reaction row +
          action row must always fit in full. A fixed height squeezed
          the reaction row under the Thích button on normal/narrow
          cards (preview 6a4f2b66); the zone now grows with its real
          content and the plate keeps its natural ratio at the bottom */}
      {/* No background of its own either: the root gradient runs
          unbroken from the sky at the top to the teal water at the
          bottom, and the plate's flat dark-green top fades in under
          a long soft mask, so the blessing zone and logo zone melt
          into each other with no band, line or box edge (Ai Van
          21:57) */}
      <div className="relative">
        {/* Plate anchored to the bottom so the water and gold waves
            stay in frame; the two big white corner lotus are removed
            from the plate itself (Ai Van 22:53), the corners now
            continue as emerald water and light waves with no seam.
            The top of the plate fades out (mask) into the zone
            gradient above it instead of ending in a straight edge */}

        {/* Soft radial glow behind the logos only (no straight-edged
            wash): melts the upright blue crystal tips beside the
            logos into a soft glowing lotus, as in the mau, instead
            of spiky petals. Decoration only, behind all content */}

        {/* Clear-white bottom (Ai Van 16:00) melting up into the
            deep emerald across the empty gap above the logos:
            the layer starts 6cqw above this zone, still nearly
            transparent at the blessing's last line, and reaches
            full white before the logo row, so logos, reactions,
            actions and time sit wholly on clear white with no
            cut line and no half-green logo row (447ddb23). */}
        {/* Ai Van 16:50: "cho o duoi xanh nhu cho noi dung tang
            qua luon" - the whole bottom is the same deep metallic
            emerald as the blessing, one seamless tone, no cut;
            the old gold background stays clear white transparent
            only as a soft halo around the logo row on that green,
            dissolving fully at its edges. */}
        {/* Preview a2350505 root cause: that clear-white halo was
            one full-width 18cqw box whose radial gradient was
            still ~0.1 alpha where the box bottom clipped it, so a
            pale horizontal band edge ran straight across the logo
            row, the foot read lighter than the blessing green,
            and white Thich/Binh luan/Chia se words sat on the
            bright halo centre with no contrast (Binh luan under
            the centre logo worst). The full-width halo is gone:
            the foot is the same metallic emerald as the blessing
            (root gradient #0a5f3e to 100%), and clear white
            transparent now lives only as three equal soft halos,
            one behind each logo, dissolving fully inside their
            own round area - even, soft, no band, no edge. */}
        {/* Preview 8d8abec6: expanded read deep and clear, but the
            collapsed card is short, so its foot landed in the pale
            part of the height-scaled background - silvery light
            green, a horizontal edge under the logos, white
            Thich/Binh luan/Chia se washed out. The deep metallic
            emerald is now anchored to the foot itself: this layer
            rises 16cqw above the bottom zone, fully transparent at
            its top, melting through the blessing's last lines
            (which paint above it) and solid #0a5f3e from the logo
            row down, at every card height - collapsed, expanded,
            short or long message, one tone, no edge. */}
        {/* Preview 9d55f24f: that foot layer (solid
            at 88%) drew the faint horizontal line under the logo
            row. Removed entirely: the root gradient already
            reaches solid #2a6b3a at 38cqw and holds to 100%, so
            the foot is one tone with the blessing at every card
            height with no layer edge anywhere. */}
        <div className="relative z-[2] flex flex-col justify-end gap-0 px-[clamp(12px,2.4cqw,28px)] pb-[clamp(4px,0.7cqw,9px)] pt-[clamp(8px,1.6cqw,20px)]">
          {/* Ai Van 25/12 22:36: 3 logo CAMLY / FUN Profile /
              FUN Money khong phat sang, khong nhay nua - still,
              sharp, no glow halo, no ring, on the one picture. */}
          <div className="relative flex items-end justify-center gap-[clamp(10px,2.4cqw,32px)]" aria-hidden>
            <span className="relative flex shrink-0">
              <img src={camlyCoinImg} alt="" draggable={false} loading="eager" decoding="async" fetchPriority="high" className="relative h-[clamp(36px,6.3cqw,92px)] w-[clamp(36px,6.3cqw,92px)] rounded-full bg-emerald-800 object-cover" />
            </span>
            <span className="relative flex shrink-0">
              <img src={funProfileLogoImg} alt="" draggable={false} loading="eager" decoding="async" fetchPriority="high" className="relative h-[clamp(46px,7.8cqw,114px)] w-[clamp(46px,7.8cqw,114px)] rounded-full bg-emerald-800 object-cover" />
            </span>
            <span className="relative flex shrink-0">
              <img src={funMoneyCoinImg} alt="" draggable={false} loading="eager" decoding="async" fetchPriority="high" className="relative h-[clamp(36px,6.3cqw,92px)] w-[clamp(36px,6.3cqw,92px)] rounded-full bg-emerald-800 object-cover" />
            </span>
          </div>

          {/* Ai Van 20:52+20:59: so nguoi tha tim/like nam ngay canh chu Thich mot hang (3 ghi 3), bo hang so rieng phia tren Thich; so binh luan/chia se canh nut tuong ung. */}

          {/* Flat action row, no buttons at all (Ai Van 22:36, image
              image-1f8ba692.png): Thich / Binh luan / Chia se are
              plain icon + text directly on the card background,
              evenly spaced, readable and tappable. The image also
              shows a gold "Tang qua" item, but that action is not
              part of this card: the normal post footer carries it
              via DonationButton with the post author's wallet data,
              which GiftCelebrationCard does not receive (its
              profiles carry no wallet addresses, and gift-giving
              here would need a chosen recipient), so no gift logic
              is invented here and the row keeps the three real
              actions. Reaction row above, time / View transaction
              close below, as already agreed. */}
          {/* Contrast on the pearl receipt tone: all three labels
              are deep emerald now, readable directly on the card
              with only a soft text/icon shadow. Preview 098ec3d0:
              the old cream radial wash behind this row was a
              92%x210% ellipse clipped by the short row box, which
              drew a bright horizontal streak right above
              Thich/Binh luan/Chia se - the wash is removed
              entirely, so no band or cut crosses the card here. */}
          <div className="mt-[clamp(3px,0.6cqw,8px)] mx-[clamp(8px,2.5cqw,40px)] grid grid-cols-4 items-center text-white">
            <div className="flex h-[clamp(36px,3.2cqw,44px)] items-center justify-center text-white [&_button]:font-bold [&_button]:h-full [&_button]:py-0 [&>div]:h-full [&>div]:w-full [&>div>button]:min-h-0 [&>div>button]:h-full [&>div>button]:w-full [&>div>button]:gap-1.5 [&>div>button]:rounded-md [&>div>button]:bg-transparent [&>div>button]:text-white [&>div>button:hover]:bg-white/20 [&>div>button]:text-[length:clamp(12px,1.35cqw,16px)] [&_svg]:h-[clamp(16px,1.7cqw,20px)] [&_svg]:w-[clamp(16px,1.7cqw,20px)]">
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
              className="flex h-[clamp(36px,3.2cqw,44px)] items-center justify-center gap-1.5 rounded-md bg-transparent px-2 text-white transition-colors hover:bg-white/20"
            >
              <MessageCircle className="h-[clamp(16px,1.7cqw,20px)] w-[clamp(16px,1.7cqw,20px)]" aria-hidden />
              <span className="whitespace-nowrap text-[clamp(12px,1.35cqw,16px)] font-bold leading-none">{t('comment')}</span>
              {commentCount > 0 && <span className="whitespace-nowrap text-[clamp(12px,1.35cqw,16px)] font-bold leading-none tabular-nums">{commentCount}</span>}
            </button>
            <button
              className="flex h-[clamp(36px,3.2cqw,44px)] items-center justify-center gap-1.5 rounded-md bg-transparent px-2 text-white transition-colors hover:bg-white/20"
              onClick={() => {
                navigator.clipboard.writeText(getAbsolutePostShareUrl(post));
              }}
            >
              <Share2 className="h-[clamp(16px,1.7cqw,20px)] w-[clamp(16px,1.7cqw,20px)]" aria-hidden />
              <span className="whitespace-nowrap text-[clamp(12px,1.35cqw,16px)] font-bold leading-none">{t('share')}</span>
              {shareCount > 0 && <span className="whitespace-nowrap text-[clamp(12px,1.35cqw,16px)] font-bold leading-none tabular-nums">{shareCount}</span>}
            </button>
            {post.tx_hash ? (
              <a href={scanUrl} target="_blank" rel="noopener noreferrer" className="flex h-[clamp(36px,3.2cqw,44px)] items-center justify-center gap-1.5 rounded-md bg-transparent px-1 text-white transition-colors hover:bg-white/20">
                <ExternalLink className="h-[clamp(15px,1.6cqw,19px)] w-[clamp(15px,1.6cqw,19px)] shrink-0" aria-hidden />
                <span className="whitespace-nowrap text-[clamp(12px,1.35cqw,16px)] font-bold leading-none">{t('viewTransaction')}</span>
              </a>
            ) : <span aria-hidden />}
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
