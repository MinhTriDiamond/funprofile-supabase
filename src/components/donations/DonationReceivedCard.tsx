import { CollapsibleGiftMessage } from './CollapsibleGiftMessage';
import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DonationCelebration } from './DonationCelebration';
import { getBscScanTxUrl } from '@/lib/bscScanHelpers';
import { getChainDisplayName, getExplorerTxUrl } from '@/lib/chainTokenMapping';
import { getGiftTokenBaseSymbol } from '@/lib/giftTokenLabel';
import { format } from 'date-fns';
import { vi, enUS } from 'date-fns/locale';
import {
  ExternalLink,
  Heart,
  Copy,
  ArrowRight,
  ArrowLeft,
  Calendar,
  Tag,
  Network,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import camlyLogo from '@/assets/tokens/camly-coin-rainbow.png';
import { RichTextOverlay } from './RichTextOverlay';
import { giftAmountFontSize } from './giftAmountFontSize';
import { playCelebrationMusic, stopCelebrationMusic } from '@/lib/celebrationSounds';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/i18n/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import receiptTopB64 from '@/assets/donations/receipt2-top.b64.txt?raw';
import receiptTopFullB64 from '@/assets/donations/receipt2-topfull.b64.txt?raw';
import receiptBannerB64 from '@/assets/donations/receipt2-banner.b64.txt?raw';
import receiptGiftB64 from '@/assets/donations/receipt2-gift.b64.txt?raw';
import receiptLotusLeftB64 from '@/assets/donations/receipt2-lotus-left.b64.txt?raw';
import receiptLotusRightB64 from '@/assets/donations/receipt2-lotus-right.b64.txt?raw';
import receiptWaterB64 from '@/assets/donations/receipt2-water.b64.txt?raw';

// Decorative art from Ái Vân's approved receipt mẫu (2026-12-21 19:10).
// Stored as base64 text because the connector cannot upload binary files;
// swap for real .webp imports when the team adds the files to the repo.
const RECEIPT_TOP = `data:image/webp;base64,${receiptTopB64}`;
const RECEIPT_TOP_FULL = `data:image/webp;base64,${receiptTopFullB64}`;
const RECEIPT_BANNER = `data:image/webp;base64,${receiptBannerB64}`;
const RECEIPT_GIFT = `data:image/webp;base64,${receiptGiftB64}`;
const RECEIPT_LOTUS_LEFT = `data:image/webp;base64,${receiptLotusLeftB64}`;
const RECEIPT_LOTUS_RIGHT = `data:image/webp;base64,${receiptLotusRightB64}`;
const RECEIPT_WATER = `data:image/webp;base64,${receiptWaterB64}`;


// Gold laurel branches around the avatar, like the approved mẫu.
const LaurelWreath = () => {
  const leaves: { x: number; y: number; rotate: number }[] = [];
  const cx = 50;
  const cy = 50;
  const r = 43;
  for (let i = 0; i < 7; i += 1) {
    const leftAngle = ((98 + i * 16) * Math.PI) / 180;
    leaves.push({
      x: cx + r * Math.cos(leftAngle),
      y: cy + r * Math.sin(leftAngle),
      rotate: 98 + i * 16 + 55,
    });
    const rightAngle = ((82 - i * 16) * Math.PI) / 180;
    leaves.push({
      x: cx + r * Math.cos(rightAngle),
      y: cy + r * Math.sin(rightAngle),
      rotate: 82 - i * 16 - 55,
    });
  }
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      {leaves.map((leaf, i) => (
        <ellipse
          key={i}
          cx={leaf.x}
          cy={leaf.y}
          rx="7.5"
          ry="3"
          fill="#e3b34c"
          stroke="#b8860b"
          strokeWidth="0.6"
          transform={`rotate(${leaf.rotate} ${leaf.x} ${leaf.y})`}
        />
      ))}
    </svg>
  );
};

export interface DonationReceivedData {
  id: string;
  amount: string;
  tokenSymbol: string;
  chainId?: number | null;
  senderUsername: string;
  senderDisplayName?: string | null;
  senderAvatarUrl?: string | null;
  senderId: string;
  recipientId?: string | null;
  recipientUsername?: string;
  recipientDisplayName?: string | null;
  recipientAvatarUrl?: string | null;
  message?: string | null;
  txHash: string;
  createdAt: string;
  status?: string;
}

interface DonationReceivedCardProps {
  isOpen: boolean;
  onClose: () => void;
  data: DonationReceivedData;
}

export const DonationReceivedCard = ({
  isOpen,
  onClose,
  data,
}: DonationReceivedCardProps) => {
  const { t, language } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [fetchedAvatars, setFetchedAvatars] = useState<{ sender?: string | null; recipient?: string | null }>({});
  const navigate = useNavigate();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Fit the whole receipt on screen when it opens (Ái Vân 27/12 16:59):
  // the card keeps its fixed layout and 577px width, and only scales down
  // proportionally when the screen is shorter than the card, so the details
  // and buttons at the bottom are never cut off.
  // Callback ref + node state: the receipt can open straight from history /
  // a notification, and the dialog portal node may mount after the first
  // layout effect, so measuring must (re)run when the node actually appears
  // (Ái Vân 27/12 17:08: the card stayed 577px wide and cut off below).
  const [cardNode, setCardNode] = useState<HTMLDivElement | null>(null);
  const [cardFit, setCardFit] = useState<{ width: number; height: number; scale: number } | null>(null);
  const measureCardRef = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    if (!isOpen || !cardNode) return;
    const content = cardNode;
    const measure = () => {
      const viewportWidth = window.visualViewport?.width ?? window.innerWidth;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const naturalWidth = Math.min(577, Math.floor(viewportWidth * 0.96));
      const naturalHeight = Math.max(content.offsetHeight, content.scrollHeight);
      if (!naturalWidth || !naturalHeight) return;
      const availableHeight = Math.floor(viewportHeight * 0.96);
      const scale = Math.min(1, availableHeight / naturalHeight);
      setCardFit((prev) => (
        prev && Math.abs(prev.width - naturalWidth) < 1 && Math.abs(prev.height - naturalHeight) < 1 && Math.abs(prev.scale - scale) < 0.001
          ? prev
          : { width: naturalWidth, height: naturalHeight, scale }
      ));
    };
    measureCardRef.current = measure;
    measure();
    const raf = requestAnimationFrame(measure);
    const timers = [window.setTimeout(measure, 120), window.setTimeout(measure, 600)];
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(content);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach((timer) => window.clearTimeout(timer));
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
      window.visualViewport?.removeEventListener('resize', measure);
      if (measureCardRef.current === measure) measureCardRef.current = null;
    };
  }, [isOpen, data.id, cardNode]);
  const cardScaled = Boolean(cardFit && cardFit.scale < 1);
  const playedForRef = useRef<string | null>(null);
  const dateLocale = language === 'vi' ? vi : enUS;
  const numLocale = language === 'vi' ? 'vi-VN' : 'en-US';

  // Single source of truth for celebration audio.
  // - Play rich-1 khi mở card cho MỘT giao dịch (guard theo data.id).
  // - Re-render / detail RPC arrive không replay (playedForRef).
  // - Đóng modal → fade 500ms rồi stop (stopCelebrationMusic mặc định 500ms).
  useEffect(() => {
    if (isOpen) {
      if (playedForRef.current !== data.id) {
        playedForRef.current = data.id;
        audioRef.current = playCelebrationMusic('rich-1');
      }
    } else {
      stopCelebrationMusic(500);
      audioRef.current = null;
      playedForRef.current = null;
    }
  }, [isOpen, data.id]);

  // Cleanup on unmount (bảo hiểm nếu component bị tháo mà không kịp isOpen=false).
  useEffect(() => {
    return () => {
      stopCelebrationMusic(500);
      audioRef.current = null;
      playedForRef.current = null;
    };
  }, []);

  // Real avatar fallback: some receipt paths arrive without avatar_url,
  // so look the public profile up by user id before showing a letter.
  useEffect(() => {
    if (!isOpen) return;
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const jobs: { key: 'sender' | 'recipient'; id?: string | null; username?: string | null }[] = [];
    jobs.push({ key: 'sender', id: data.senderId, username: data.senderUsername });
    jobs.push({ key: 'recipient', id: data.recipientId, username: data.recipientUsername });
    jobs.forEach(async ({ key, id, username }) => {
      const lookups: { column: 'id' | 'username'; value: string }[] = [];
      if (username && /^[a-zA-Z0-9_.-]+$/.test(username)) lookups.push({ column: 'username', value: username });
      if (id && uuidRe.test(id)) lookups.push({ column: 'id', value: id });
      for (const lookup of lookups) {
        const { data: profile } = await supabase
          .from('public_profiles')
          .select('avatar_url')
          .eq(lookup.column, lookup.value)
          .maybeSingle();
        if (profile?.avatar_url) {
          setFetchedAvatars((prev) => ({ ...prev, [key]: profile.avatar_url }));
          break;
        }
        // Preview sessions can carry a stale auth token that makes the
        // authenticated query return nothing; public_profiles is public,
        // so retry once with only the publishable key.
        try {
          const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
          const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
          if (base && anonKey) {
            const res = await fetch(
              `${base}/rest/v1/public_profiles?select=avatar_url&${lookup.column}=eq.${encodeURIComponent(lookup.value)}`,
              { headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` } },
            );
            if (res.ok) {
              const rows = (await res.json()) as { avatar_url?: string | null }[];
              if (rows[0]?.avatar_url) {
                setFetchedAvatars((prev) => ({ ...prev, [key]: rows[0].avatar_url }));
                break;
              }
            }
          }
        } catch {
          // Letter fallback stays if the public lookup is unreachable.
        }
      }
    });
  }, [isOpen, data.id, data.senderAvatarUrl, data.recipientAvatarUrl, data.senderId, data.recipientId, data.senderUsername, data.recipientUsername]);

  const handleClose = () => {
    // Audio fade được xử lý bởi effect [isOpen] khi parent set isOpen=false.
    onClose();
  };

  const handleSendThanks = () => {
    handleClose();
    navigate(`/chat?userId=${data.senderId}`);
  };

  const handleCopyLink = () => {
    const link = data.chainId != null ? getExplorerTxUrl(data.txHash, data.chainId) : getBscScanTxUrl(data.txHash, data.tokenSymbol);
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const shortTxHash = data.txHash
    ? `${data.txHash.slice(0, 10)}...${data.txHash.slice(-8)}`
    : '';

  // Vòng #31: thiệp chính thức không hiện wording chờ xác nhận; trạng
  // thái chờ chỉ ở phía sau hệ thống. Nhãn trung tính đã ghi nhận,
  // không tuyên bố đã xác nhận khối. Kết cục cuối không hoàn tất hiện
  // wording trung tính.
  const statusLabel = data.status === 'completed' || data.status === 'confirmed' || !data.status
    ? t('statusSuccess')
    : data.status === 'pending' || data.status === 'processing'
    ? t('statusRecorded')
    : t('txNotCompleted');

  const isSuccess = !data.status || data.status === 'completed' || data.status === 'confirmed';

  // Dynamic font size for amount
  const formattedAmount = Number(data.amount).toLocaleString(numLocale, { minimumFractionDigits: 0, maximumFractionDigits: 8 });
  const amountText = `${formattedAmount} ${data.tokenSymbol}`;
  const amountFontSize = giftAmountFontSize(amountText, 42);
  const baseTokenSymbol = getGiftTokenBaseSymbol(data.tokenSymbol);
  const txUrl = data.chainId != null ? getExplorerTxUrl(data.txHash, data.chainId) : getBscScanTxUrl(data.txHash, data.tokenSymbol);
  const networkLabel = data.chainId != null
    ? getChainDisplayName(data.chainId)
    : baseTokenSymbol === 'BTC'
      ? 'BTC'
      : 'BSC';

  const avatarRing = {
    boxShadow: '0 0 0 2px #e7c26a, 0 0 0 3.5px #fff7dd, 0 4px 12px rgba(180,130,40,0.22)',
  } as const;

  return (
    <>
      <DonationCelebration isActive={isOpen} celebrationId={data.id} showRichText={false} />
      {isOpen && <RichTextOverlay />}

      <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
        <DialogContent
          className="max-w-[577px] sm:max-w-[577px] w-[min(577px,96vw)] p-0 sm:p-0 gap-0 border-0 shadow-2xl [&>button]:hidden !z-[10002] !overflow-hidden max-h-[96dvh] sm:max-h-[96dvh] rounded-[24px] bg-transparent"
          overlayClassName="!z-[10002]"
          style={{
            maxHeight: '96dvh',
            display: 'flex',
            flexDirection: 'column',
            width: cardFit ? `${Math.ceil(cardFit.width * cardFit.scale)}px` : undefined,
          }}
        >
          <div
            className="relative overflow-hidden rounded-[24px]"
            style={{
              width: cardFit ? `${Math.ceil(cardFit.width * cardFit.scale)}px` : 'min(577px, 96vw)',
              height: cardFit ? `${Math.ceil(cardFit.height * cardFit.scale)}px` : undefined,
              maxHeight: '96dvh',
            }}
          >
          <div
            ref={setCardNode}
            data-receipt-fit-card
            className="relative flex flex-col origin-top-left"
            style={{
              width: cardFit ? `${cardFit.width}px` : 'min(577px, 96vw)',
              // Safety cap: even if measuring/scaling has not run yet, the
              // card never exceeds the screen — the greeting area shrinks
              // (min-h-0 below) and the details/buttons stay visible.
              maxHeight: cardScaled ? undefined : '96dvh',
              transform: cardScaled && cardFit ? `scale(${cardFit.scale})` : undefined,
              fontFamily: 'system-ui, sans-serif',
              paddingBottom: 'env(safe-area-inset-bottom, 0px)',
              background:
                'radial-gradient(ellipse 90% 34% at 50% 36%, rgba(255,238,175,0.65) 0%, rgba(255,248,220,0.25) 55%, rgba(255,255,255,0) 78%), linear-gradient(180deg, #aee3ff 0%, #e8f7ff 12%, #fffdf2 26%, #fffef9 52%, #fffdf4 80%, #cdeedd 94%, #a8e6d5 100%)',
            }}
          >
            {/* One seamless top background: kingdom, logo, banner with full gold bows.
                Real title + receipt code overlay the clean centre. */}
            <div className="relative shrink-0">
              <img
                onLoad={() => measureCardRef.current?.()}
                src={RECEIPT_TOP_FULL}
                alt="QUÀ TẶNG TỪ CHA VŨ TRỤ VÀ BÉ ANGEL CAMLY — Trao yêu thương, Nhận năng lượng"
                className="w-[106%] max-w-none -ml-[3%] h-auto block"
                style={{ filter: 'saturate(1.2) contrast(1.06)', WebkitMaskImage: 'linear-gradient(to bottom, black 88%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 88%, transparent 100%)' }}
              />
              <div className="absolute inset-x-0 top-[33.5%] sm:top-[35%] text-center px-3">
                <div className="font-extrabold leading-tight" style={{ color: '#065f46', fontSize: 'clamp(13px, 4.4vw, 23px)' }}>
                  FUN Profile – Biên Nhận Tặng
                </div>
                <div
                  className="inline-flex items-center gap-2 mt-1 px-3 py-[2px] sm:px-4 sm:py-[3px] rounded-full border border-amber-400 text-[11px] sm:text-[13px] font-semibold"
                  style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)', color: '#7c5a12' }}
                >
                  <span aria-hidden="true" className="text-amber-500 text-[11px]">✦</span>
                  #{data.id.slice(0, 16)}
                  <span aria-hidden="true" className="text-amber-500 text-[11px]">✦</span>
                </div>
              </div>
              <div className="absolute left-1/2 -translate-x-1/2 top-[87.5%] whitespace-nowrap rounded-full border border-amber-400 px-4 py-[2px] font-semibold" style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)', color: '#b45309', fontSize: 'clamp(10px, 2.8vw, 14px)', boxShadow: '0 1px 4px rgba(180,130,40,0.25)' }}>
                ♡ Trao yêu thương – Nhận năng lượng ♡
              </div>
            </div>

            {/* Sender — crystal gift box — recipient */}
            <div className="mx-2 -mt-2 grid shrink-0 grid-cols-[1fr_auto_1fr] items-start">
              <button
                type="button"
                disabled={!data.senderId}
                onClick={(event) => { event.stopPropagation(); if (!data.senderId) return; handleClose(); navigate(`/profile/${data.senderId}`); }}
                className="flex flex-col items-center gap-1 min-w-0 enabled:cursor-pointer enabled:hover:opacity-80 disabled:cursor-default transition-opacity pt-1"
              >
                <span className="relative block w-[76px] h-[76px] shrink-0">
                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[68px] h-[68px] rounded-full overflow-hidden bg-rose-50 flex items-center justify-center" style={avatarRing}>
                    {(fetchedAvatars.sender || data.senderAvatarUrl) ? (
                      <img src={fetchedAvatars.sender || data.senderAvatarUrl || undefined} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-rose-500 font-bold text-lg">{(data.senderDisplayName || data.senderUsername)?.[0]?.toUpperCase()}</span>
                    )}
                  </span>
                </span>
                <div className="text-center w-full min-w-0 mt-1">
                  <div className="text-[15px] font-extrabold leading-tight break-words" style={{ color: '#065f46' }}>{data.senderDisplayName || data.senderUsername}</div>
                  <div className="text-xs font-medium leading-tight [overflow-wrap:anywhere]" style={{ color: '#047857' }}>@{data.senderUsername}</div>
                </div>
              </button>

              <div className="shrink-0 flex flex-col items-center">
                <img
                  onLoad={() => measureCardRef.current?.()}
                  src={RECEIPT_GIFT}
                  alt=""
                  className="w-[124px] block" style={{ filter: 'saturate(1.2) contrast(1.06)', WebkitMaskImage: 'linear-gradient(to bottom, black 88%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 88%, transparent 100%)' }}
                  />
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center border-2 border-amber-200 shadow-md z-10 -mt-2"
                  style={{ background: 'linear-gradient(135deg, #047857, #10b981)' }}
                >
                  <ArrowRight className="w-5 h-5 text-white" />
                </div>
              </div>

              <button
                type="button"
                disabled={!data.recipientId}
                onClick={(event) => { event.stopPropagation(); if (!data.recipientId) return; handleClose(); navigate(`/profile/${data.recipientId}`); }}
                className="flex flex-col items-center gap-1 min-w-0 enabled:cursor-pointer enabled:hover:opacity-80 disabled:cursor-default transition-opacity pt-1"
              >
                <span className="relative block w-[76px] h-[76px] shrink-0">
                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[68px] h-[68px] rounded-full overflow-hidden bg-emerald-50 flex items-center justify-center" style={avatarRing}>
                    {(fetchedAvatars.recipient || data.recipientAvatarUrl) ? (
                      <img src={fetchedAvatars.recipient || data.recipientAvatarUrl || undefined} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-emerald-600 font-bold text-lg">{(data.recipientDisplayName || data.recipientUsername || 'Me')?.[0]?.toUpperCase()}</span>
                    )}
                  </span>
                </span>
                <div className="text-center w-full min-w-0 mt-1">
                  <div className="text-[15px] font-extrabold leading-tight break-words" style={{ color: '#065f46' }}>{data.recipientDisplayName || data.recipientUsername || t('youLabel')}</div>
                  <div className="text-xs font-medium leading-tight [overflow-wrap:anywhere]" style={{ color: '#047857' }}>@{data.recipientUsername || 'you'}</div>
                </div>
              </button>
            </div>

            {/* Amount — real amount + token, emerald 3D style like the mẫu */}
            <div className="mx-3 mt-1 flex shrink-0 items-center justify-center gap-2 flex-nowrap">
              {baseTokenSymbol === 'CAMLY' ? (
                <img src={camlyLogo} alt="CAMLY" className="w-8 h-8 sm:w-[44px] sm:h-[44px] object-contain shrink-0" />
              ) : (
                <span className="text-2xl sm:text-3xl shrink-0">💰</span>
              )}
              <span
                className="font-black leading-none tracking-tight whitespace-nowrap"
                style={{
                  fontFamily: '"Segoe UI", system-ui, -apple-system, Arial, sans-serif',
                  fontVariantNumeric: 'lining-nums tabular-nums',
                  letterSpacing: '0.01em',
                  fontSize: amountFontSize,
                  background: 'linear-gradient(180deg,#0d8a57 0%,#065f46 52%,#0a7a4b 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                {formattedAmount} {data.tokenSymbol}
              </span>
            </div>

            {/* Sender message, verbatim */}
            {data.message && (
              <div className="relative mx-2 mt-1.5 mb-2.5 flex min-h-0 flex-1 flex-col px-3 py-2 rounded-[20px] bg-white/90 border border-amber-300/80 shadow-[0_2px_8px_rgba(180,130,40,0.08)] text-left text-[15px] leading-[1.45] text-emerald-950">
                <CollapsibleGiftMessage key={`${data.id}:${isOpen}`} message={data.message} expandedMaxHeight="34dvh" previewLines={13} inlineToggle className="min-h-0 flex-1" />
                <div
                  aria-hidden="true"
                  className="absolute -bottom-[13px] left-1/2 -translate-x-1/2 px-3 py-[1px] rounded-full border border-amber-300 text-[12px] leading-none"
                  style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)', color: '#059669' }}
                >
                  ◆
                </div>
              </div>
            )}

            {/* Transaction details — exactly two rows, label and value on one line */}
            <div className="mx-2 mt-1.5 shrink-0 rounded-[20px] bg-white/90 border border-amber-300/80 shadow-[0_2px_8px_rgba(180,130,40,0.08)] px-3 py-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
              <div className="min-w-0 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="text-xs font-medium shrink-0" style={{ color: '#065f46' }}>{t('timeLabel')}</span>
                <span className="text-[13px] font-bold truncate" style={{ color: '#064e3b' }}>
                  {format(new Date(data.createdAt), 'HH:mm dd/MM/yyyy', { locale: dateLocale })}
                </span>
              </div>
              <div className="min-w-0 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="text-xs font-medium shrink-0" style={{ color: '#065f46' }}>{t('networkLabel')}</span>
                <span className="text-[13px] font-bold truncate" style={{ color: '#064e3b' }}>{networkLabel}</span>
              </div>
              <div className="min-w-0 flex items-center gap-1.5">
                <Network className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="text-xs font-medium shrink-0" style={{ color: '#065f46' }}>TX Hash</span>
                <a
                  href={txUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[13px] font-mono font-bold flex items-center gap-1 truncate min-w-0"
                  style={{ color: '#047857' }}
                >
                  <span className="truncate">{shortTxHash}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
              <div className="min-w-0 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="text-xs font-medium shrink-0" style={{ color: '#065f46' }}>{t('statusLabel')}</span>
                <span className={`text-[13px] font-bold flex items-center gap-1 truncate ${isSuccess ? 'text-emerald-700' : 'text-orange-600'}`}>
                  {isSuccess
                    ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    : <Clock className="w-3.5 h-3.5 shrink-0" />}
                  <span className="truncate">{statusLabel}</span>
                </span>
              </div>
            </div>

            {/* Footer pill */}
            <div
              className="mx-8 mt-2 shrink-0 rounded-full px-3 py-1 text-center border border-amber-300 shadow-sm"
              style={{ background: 'linear-gradient(180deg,#fffdf0,#fdeec3)' }}
            >
              <div className="text-[13px] font-extrabold leading-tight" style={{ color: '#9a3412' }}>🎁 Trao sung túc – Nhận hạnh phúc 🎁</div>
            </div>

            {/* Actions over the lotus scenery */}
            <div className="relative mt-1.5 shrink-0 pb-2">
              <img
                src={RECEIPT_LOTUS_LEFT}
                alt=""
                aria-hidden="true"
                className="absolute left-0 bottom-0 w-[118px] pointer-events-none" style={{ filter: 'saturate(1.15)' }}
              />
              <img
                src={RECEIPT_LOTUS_RIGHT}
                alt=""
                aria-hidden="true"
                className="absolute right-0 bottom-0 w-[118px] pointer-events-none" style={{ filter: 'saturate(1.15)' }}
              />
              <img
                src={RECEIPT_WATER}
                alt=""
                aria-hidden="true"
                className="absolute left-0 right-0 bottom-0 w-full h-[38px] object-cover pointer-events-none"
                style={{ filter: 'saturate(1.15)' }}
              />
              {/* Layout as Ái Vân's 21:11 photo: back button shortened to her
                  two orange marks (~60% of card width, centred) on its own row,
                  copy/thanks below. Compact footer leaves height for the message. */}
              <div data-receipt-bottom-row="back-short" className="relative z-10 mx-2 space-y-1.5">
                <Button
                  className="mx-auto flex h-9 w-[60%] min-w-[180px] gap-1.5 whitespace-nowrap rounded-full border border-amber-300 px-3 text-sm font-bold text-white"
                  style={{ background: 'linear-gradient(180deg, #0a7a4b 0%, #065f46 60%, #064e3b 100%)', boxShadow: '0 4px 14px rgba(4,78,59,0.40)' }}
                  onClick={handleClose}
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  {t('goBackBtn')}
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="h-8 flex-1 gap-1 whitespace-nowrap rounded-full border border-amber-400 bg-white/95 px-2.5 text-xs font-bold text-emerald-900 hover:bg-amber-50"
                    onClick={handleCopyLink}
                  >
                    {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? t('copiedLinkLabel') : t('copyLinkLabel')}
                  </Button>
                  <Button
                    variant="outline"
                    className="h-8 flex-1 gap-1 whitespace-nowrap rounded-full border border-amber-400 bg-white/95 px-2.5 text-xs font-bold text-emerald-900 hover:bg-amber-50"
                    onClick={handleSendThanks}
                  >
                    <Heart className="h-3.5 w-3.5" />
                    {t('sendThanksBtn')}
                  </Button>
                </div>
              </div>
            </div>
          </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
