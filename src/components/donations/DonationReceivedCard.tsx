import { useState, useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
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
  CheckCircle2,
  Clock,
} from 'lucide-react';
import funPlayLogo from '@/assets/fun-profile-logo.png';
import { RichTextOverlay } from './RichTextOverlay';
import { playCelebrationMusic, stopCelebrationMusic } from '@/lib/celebrationSounds';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/i18n/LanguageContext';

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

// Vòng #25 (tinh chỉnh): thẻ quà giống mockup đã duyệt hơn - khung vàng chạm
// khắc (SVG), đá xanh 4 góc, hộp quà + vương miện vẽ bằng SVG, lá nguyệt
// quế 2 bên logo, nền có vầng sáng radial. Khung giãn theo chiều cao nội
// dung: không đặt chiều cao cố định cho thẻ, lời nhắn hiện đầy đủ, không
// cuộn riêng bên trong.
const goldFrameStyle: CSSProperties = {
  background:
    'linear-gradient(135deg, #92400e 0%, #d97706 12%, #fde68a 28%, #f59e0b 45%, #fffbeb 52%, #f59e0b 60%, #fde68a 74%, #b45309 88%, #92400e 100%)',
  boxShadow: '0 0 0 1px #78350f, 0 6px 24px rgba(146,64,14,0.28)',
};
const mintCardStyle: CSSProperties = {
  background:
    'radial-gradient(120% 60% at 50% 0%, #ffffff 0%, rgba(255,255,255,0) 55%), radial-gradient(100% 55% at 50% 108%, #a7f3d0 0%, rgba(167,243,208,0) 60%), linear-gradient(180deg, #f0fdf9 0%, #ecfdf5 55%, #d1fae5 100%)',
  boxShadow: 'inset 0 0 0 1.5px #f59e0b, inset 0 0 24px rgba(245,158,11,0.12)',
};
const goldBorderStyle: CSSProperties = {
  background:
    'linear-gradient(135deg, #92400e 0%, #fde68a 30%, #f59e0b 55%, #fde68a 75%, #92400e 100%)',
};

type DecorProps = { className?: string; style?: CSSProperties };

// Đá xanh (kim cương xanh) ở góc khung.
const BlueGem = ({ className, style }: DecorProps) => (
  <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden="true">
    <defs>
      <linearGradient id="r25r-gem" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#bae6fd" />
        <stop offset="45%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#1d4ed8" />
      </linearGradient>
    </defs>
    <polygon points="12,1.5 22.5,12 12,22.5 1.5,12" fill="url(#r25r-gem)" stroke="#fef3c7" strokeWidth="1" />
    <polyline points="1.5,12 12,12 22.5,12" fill="none" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="0.8" />
    <polyline points="12,1.5 9,12 12,22.5" fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="0.8" />
    <polygon points="12,1.5 17,7 12,12 7,7" fill="#ffffff" fillOpacity="0.35" />
  </svg>
);

// Họa tiết chạm khắc ở góc khung (hướng góc trên-trái; các góc khác lật bằng CSS).
const CornerFlourish = ({ className, style }: DecorProps) => (
  <svg viewBox="0 0 64 64" className={className} style={style} aria-hidden="true">
    <defs>
      <linearGradient id="r25r-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="50%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    <g fill="none" stroke="url(#r25r-gold)" strokeLinecap="round">
      <path d="M6 58 Q6 6 58 6" strokeWidth="2.6" />
      <path d="M14 58 Q14 14 58 14" strokeWidth="1.4" opacity="0.85" />
      <path d="M58 6 C44 6 34 12 32 22 C30 30 36 36 42 33 C46 31 45 25 41 24" strokeWidth="2" />
      <path d="M6 58 C6 44 12 34 22 32 C30 30 36 36 33 42 C31 46 25 45 24 41" strokeWidth="2" />
    </g>
    <circle cx="58" cy="6" r="2.2" fill="url(#r25r-gold)" />
    <circle cx="6" cy="58" r="2.2" fill="url(#r25r-gold)" />
  </svg>
);

// Hộp quà vàng có nơ, vẽ bằng SVG.
const GiftBoxSvg = ({ className, style }: DecorProps) => (
  <svg viewBox="0 0 72 72" className={className} style={style} role="img" aria-label="gift">
    <defs>
      <linearGradient id="r25r-box" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="55%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>
      <linearGradient id="r25r-boxlid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fef3c7" />
        <stop offset="100%" stopColor="#fbbf24" />
      </linearGradient>
      <linearGradient id="r25r-ribbon" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#b45309" />
        <stop offset="50%" stopColor="#92400e" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    <path d="M36 22 C30 8 14 8 18 18 C20 24 30 24 36 22 Z" fill="url(#r25r-boxlid)" stroke="#b45309" strokeWidth="1" />
    <path d="M36 22 C42 8 58 8 54 18 C52 24 42 24 36 22 Z" fill="url(#r25r-boxlid)" stroke="#b45309" strokeWidth="1" />
    <rect x="10" y="22" width="52" height="11" rx="2" fill="url(#r25r-boxlid)" stroke="#b45309" strokeWidth="1" />
    <rect x="14" y="33" width="44" height="30" rx="2" fill="url(#r25r-box)" stroke="#b45309" strokeWidth="1" />
    <rect x="32" y="22" width="8" height="41" fill="url(#r25r-ribbon)" />
    <circle cx="36" cy="22" r="4" fill="#f59e0b" stroke="#92400e" strokeWidth="1" />
    <rect x="17" y="36" width="5" height="24" rx="2.5" fill="#ffffff" opacity="0.28" />
  </svg>
);

// Vương miện vàng có đá quý, vẽ bằng SVG.
const CrownSvg = ({ className, style }: DecorProps) => (
  <svg viewBox="0 0 72 56" className={className} style={style} role="img" aria-label="crown">
    <defs>
      <linearGradient id="r25r-crown" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fef3c7" />
        <stop offset="55%" stopColor="#fbbf24" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>
    </defs>
    <path d="M8 46 L5 16 L20 28 L36 8 L52 28 L67 16 L64 46 Z" fill="url(#r25r-crown)" stroke="#b45309" strokeWidth="1.2" strokeLinejoin="round" />
    <rect x="8" y="46" width="56" height="6" rx="2" fill="#b45309" />
    <circle cx="5" cy="15" r="3.4" fill="#38bdf8" stroke="#fef3c7" strokeWidth="0.8" />
    <circle cx="36" cy="7" r="4" fill="#2dd4bf" stroke="#fef3c7" strokeWidth="0.8" />
    <circle cx="67" cy="15" r="3.4" fill="#f472b6" stroke="#fef3c7" strokeWidth="0.8" />
    <circle cx="20" cy="49" r="1.8" fill="#bae6fd" />
    <circle cx="36" cy="49" r="1.8" fill="#bae6fd" />
    <circle cx="52" cy="49" r="1.8" fill="#bae6fd" />
  </svg>
);

// Nhành lá nguyệt quế vàng (dọc, đầu nhọn hướng lên trên).
const LaurelSprig = ({ className, style }: DecorProps) => (
  <svg viewBox="0 0 24 80" className={className} style={style} aria-hidden="true">
    <defs>
      <linearGradient id="r25r-laurel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>
    </defs>
    <path d="M12 78 C10 58 10 30 12 4" fill="none" stroke="#b45309" strokeWidth="1.4" />
    <g fill="url(#r25r-laurel)">
      <ellipse cx="7" cy="66" rx="3" ry="8" transform="rotate(-35 7 66)" />
      <ellipse cx="17" cy="62" rx="3" ry="8" transform="rotate(35 17 62)" />
      <ellipse cx="7" cy="50" rx="3" ry="8" transform="rotate(-35 7 50)" />
      <ellipse cx="17" cy="46" rx="3" ry="8" transform="rotate(35 17 46)" />
      <ellipse cx="7" cy="34" rx="3" ry="8" transform="rotate(-35 7 34)" />
      <ellipse cx="17" cy="30" rx="3" ry="8" transform="rotate(35 17 30)" />
      <ellipse cx="12" cy="12" rx="3" ry="8" />
    </g>
  </svg>
);

// Ngôi sao lấp lánh 4 cánh.
const Sparkle = ({ className, style }: DecorProps) => (
  <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden="true">
    <path d="M12 1 L14.2 9.8 L23 12 L14.2 14.2 L12 23 L9.8 14.2 L1 12 L9.8 9.8 Z" fill="#fde68a" stroke="#f59e0b" strokeWidth="0.6" />
  </svg>
);

export const DonationReceivedCard = ({
  isOpen,
  onClose,
  data,
}: DonationReceivedCardProps) => {
  const { t, language } = useLanguage();
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
  const audioRef = useRef<HTMLAudioElement | null>(null);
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

  const statusLabel = data.status === 'completed' || data.status === 'confirmed' || !data.status
    ? t('statusSuccess')
    : data.status === 'pending'
    ? t('statusProcessing')
    : data.status;

  const isSuccess = !data.status || data.status === 'completed' || data.status === 'confirmed';

  // Số tiền: 1 thẻ chỉ 1 loại tiền, số và tên token to như nhau trên 1 dòng.
  // Tên token thống nhất (CAMLY/FUN/USDT/BNB/BTC), không logo token.
  const formattedAmount = Number(data.amount).toLocaleString(numLocale, { minimumFractionDigits: 0, maximumFractionDigits: 8 });
  const displayToken = getGiftTokenBaseSymbol(data.tokenSymbol);
  const amountText = `${formattedAmount} ${displayToken}`;
  const amountFontSize = amountText.length > 20 ? 'text-xl' : amountText.length > 14 ? 'text-2xl' : 'text-3xl';
  const txUrl = data.chainId != null ? getExplorerTxUrl(data.txHash, data.chainId) : getBscScanTxUrl(data.txHash, data.tokenSymbol);
  const networkLabel = data.chainId != null
    ? getChainDisplayName(data.chainId)
    : getGiftTokenBaseSymbol(data.tokenSymbol) === 'BTC'
      ? 'BTC'
      : 'BSC';

  return (
    <>
      <DonationCelebration isActive={isOpen} celebrationId={data.id} showRichText={false} />
      {isOpen && <RichTextOverlay />}

      <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
        <DialogContent
          className="max-w-[400px] w-full p-0 border-0 shadow-2xl !z-[10002] overflow-visible sm:overflow-visible sm:w-[94vw] inset-x-0 mx-auto [&>button]:z-[10] [&>button]:top-2 [&>button]:right-2 sm:[&>button]:-top-2 sm:[&>button]:-right-2 [&>button]:rounded-full [&>button]:bg-white/90 [&>button]:shadow-md [&>button]:w-6 [&>button]:h-6 [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:opacity-100"
          overlayClassName="!z-[10002]"
          style={{
            maxHeight: 'min(90vh, 100dvh)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            className="overflow-y-auto flex-1 px-3 pt-3"
            style={{
              fontFamily: 'system-ui, sans-serif',
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
            }}
          >
            {/* ===== Thẻ quà chính: 1 cột logo -> tiêu đề -> người gửi/nhận -> số tiền -> lời nhắn ===== */}
            <div className="relative rounded-[28px] p-[3px]" style={goldFrameStyle}>
              {/* Khung chạm khắc ở 4 góc + đá xanh */}
              <CornerFlourish className="absolute w-10 h-10 -top-[3px] -left-[3px] pointer-events-none" />
              <CornerFlourish className="absolute w-10 h-10 -top-[3px] -right-[3px] -scale-x-100 pointer-events-none" />
              <CornerFlourish className="absolute w-10 h-10 -bottom-[3px] -left-[3px] -scale-y-100 pointer-events-none" />
              <CornerFlourish className="absolute w-10 h-10 -bottom-[3px] -right-[3px] -scale-100 pointer-events-none" />
              <BlueGem className="absolute w-3 h-3 -top-[6px] -left-[6px]" />
              <BlueGem className="absolute w-3 h-3 -top-[6px] -right-[6px]" />
              <BlueGem className="absolute w-3 h-3 -bottom-[6px] -left-[6px]" />
              <BlueGem className="absolute w-3 h-3 -bottom-[6px] -right-[6px]" />
              <div className="relative rounded-[25px] px-3 pt-4 pb-4 overflow-hidden" style={mintCardStyle}>
                <Sparkle className="absolute w-3 h-3 top-[76px] left-2.5 opacity-80 pointer-events-none" />
                <Sparkle className="absolute w-2.5 h-2.5 bottom-3 right-4 opacity-70 pointer-events-none" />
                {/* (1) Logo FUN Profile thật, vầng sáng vàng + lá nguyệt quế 2 bên */}
                <div className="relative flex justify-center">
                  <div className="absolute w-28 h-28 -top-4 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(251,191,36,0.5) 0%, rgba(251,191,36,0) 70%)' }} />
                  <LaurelSprig className="absolute w-4 h-12 left-[calc(50%-54px)] top-1 -rotate-[28deg] pointer-events-none" />
                  <LaurelSprig className="absolute w-4 h-12 right-[calc(50%-54px)] top-1 rotate-[28deg] pointer-events-none" />
                  <img src={funPlayLogo} alt="FUN Profile" className="relative w-14 h-14 rounded-full object-cover" style={{ boxShadow: '0 0 0 2px #fef3c7, 0 0 0 4px #f59e0b, 0 0 18px rgba(245,158,11,0.55)' }} />
                </div>
                {/* (2) Tiêu đề trên 1 dòng, viền vàng */}
                <div className="mt-3 rounded-full p-[2px]" style={goldBorderStyle}>
                  <div
                    className="rounded-full px-3 py-2 text-center"
                    style={{ background: 'linear-gradient(135deg, #065f46 0%, #047857 100%)' }}
                  >
                    <div className="whitespace-nowrap text-xs sm:text-sm font-extrabold uppercase tracking-wide text-amber-200" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.45)' }}>{t('giftBannerTitle')}</div>
                  </div>
                </div>
                {/* (3) Người gửi - người nhận và (4) số tiền, hộp quà + vương miện kẹp 2 bên */}
                <div className="relative mt-3 px-9">
                  <GiftBoxSvg className="absolute left-0 top-1/2 -translate-y-1/2 w-11 h-11 drop-shadow-[0_2px_3px_rgba(180,83,9,0.35)]" />
                  <CrownSvg className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 drop-shadow-[0_2px_3px_rgba(180,83,9,0.35)]" />
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={!data.senderId}
                      onClick={(event) => { event.stopPropagation(); if (!data.senderId) return; handleClose(); navigate(`/profile/${data.senderId}`); }}
                      className="flex flex-col items-center gap-1 flex-1 min-w-0 enabled:cursor-pointer enabled:hover:opacity-80 disabled:cursor-default transition-opacity"
                    >
                      <Avatar className="w-12 h-12 shrink-0" style={{ boxShadow: '0 0 0 2px #fca5a5' }}>
                        <AvatarImage src={data.senderAvatarUrl || undefined} />
                        <AvatarFallback className="bg-rose-50 text-rose-500 font-bold text-sm">
                          {(data.senderDisplayName || data.senderUsername)?.[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="text-center w-full min-w-0">
                        <div className="text-xs font-extrabold leading-tight truncate" style={{ color: '#047857' }}>{data.senderDisplayName || data.senderUsername}</div>
                        <div className="text-[10px] font-medium truncate" style={{ color: '#059669' }}>@{data.senderUsername}</div>
                      </div>
                    </button>

                    <div className="shrink-0">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center"
                        style={{ background: 'linear-gradient(135deg, #059669, #10b981)', boxShadow: '0 2px 6px rgba(16,185,129,0.3)' }}>
                        <ArrowRight className="w-4 h-4 text-white" />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!data.recipientId}
                      onClick={(event) => { event.stopPropagation(); if (!data.recipientId) return; handleClose(); navigate(`/profile/${data.recipientId}`); }}
                      className="flex flex-col items-center gap-1 flex-1 min-w-0 enabled:cursor-pointer enabled:hover:opacity-80 disabled:cursor-default transition-opacity"
                    >
                      <Avatar className="w-12 h-12 shrink-0" style={{ boxShadow: '0 0 0 2px #6ee7b7' }}>
                        <AvatarImage src={data.recipientAvatarUrl || undefined} />
                        <AvatarFallback className="bg-emerald-50 text-emerald-600 font-bold text-sm">
                          {(data.recipientDisplayName || data.recipientUsername || 'Me')?.[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="text-center w-full min-w-0">
                        <div className="text-xs font-extrabold leading-tight truncate" style={{ color: '#047857' }}>{data.recipientDisplayName || data.recipientUsername || t('youLabel')}</div>
                        <div className="text-[10px] font-medium truncate" style={{ color: '#059669' }}>@{data.recipientUsername || 'you'}</div>
                      </div>
                    </button>
                  </div>

                  <div className="relative mt-3 rounded-xl p-[2px]" style={goldBorderStyle}>
                    <BlueGem className="absolute -top-[7px] left-1/2 -translate-x-1/2 w-3.5 h-3.5 z-[1]" />
                    <div
                      className="rounded-[10px] px-3 py-3 text-center"
                      style={{ background: 'linear-gradient(135deg, #065f46 0%, #047857 60%, #059669 100%)' }}
                    >
                      <span
                        className={`${amountFontSize} font-black tracking-tight break-all text-amber-200`}
                        style={{ filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.35))' }}
                      >
                        {formattedAmount} {displayToken}
                      </span>
                    </div>
                  </div>
                </div>
                {/* (5) Lời nhắn: toàn bộ 1 khối, font đồng nhất, hiện đầy đủ, không cuộn riêng */}
                {data.message && (
                  <div
                    className="mt-3 px-3 py-2.5 rounded-xl text-left text-sm leading-relaxed"
                    style={{ background: 'rgba(255,255,255,0.75)', border: '1.5px solid #059669', color: '#022c22' }}
                  >
                    <div className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{data.message}</div>
                  </div>
                )}
              </div>
            </div>

            {/* ===== Khung dưới tách riêng, cùng nền mint như khung trên ===== */}
            <div className="relative mt-4 rounded-[24px] p-[3px]" style={goldFrameStyle}>
              <BlueGem className="absolute w-2.5 h-2.5 -top-[5px] -left-[5px]" />
              <BlueGem className="absolute w-2.5 h-2.5 -top-[5px] -right-[5px]" />
              <BlueGem className="absolute w-2.5 h-2.5 -bottom-[5px] -left-[5px]" />
              <BlueGem className="absolute w-2.5 h-2.5 -bottom-[5px] -right-[5px]" />
              <div className="rounded-[21px] px-3 py-3" style={mintCardStyle}>
                {/* Chi tiết giao dịch */}
                <div className="rounded-xl overflow-hidden" style={{ border: '1px solid #a7f3d0' }}>
                  <div className="divide-y divide-emerald-200">
                    <div className="flex justify-between items-center px-3 py-2">
                      <span className="text-xs font-semibold" style={{ color: '#047857' }}>{t('timeLabel')}</span>
                      <span className="text-xs font-bold" style={{ color: '#064e3b' }}>
                        {format(new Date(data.createdAt), 'HH:mm dd/MM/yyyy', { locale: dateLocale })}
                      </span>
                    </div>
                    <div className="flex justify-between items-center px-3 py-2">
                      <span className="text-xs font-semibold" style={{ color: '#047857' }}>{t('networkLabel')}</span>
                      <span className="text-xs font-bold" style={{ color: '#064e3b' }}>{networkLabel}</span>
                    </div>
                    <div className="flex justify-between items-center px-3 py-2">
                      <span className="text-xs font-semibold" style={{ color: '#047857' }}>TX Hash</span>
                      <a
                        href={txUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-mono font-bold flex items-center gap-1"
                        style={{ color: '#059669' }}
                      >
                        {shortTxHash}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="flex justify-between items-center px-3 py-2">
                      <span className="text-xs font-semibold" style={{ color: '#047857' }}>{t('statusLabel')}</span>
                      <span className={`text-xs font-bold flex items-center gap-1 ${isSuccess ? 'text-emerald-600' : 'text-orange-600'}`}>
                        {isSuccess
                          ? <CheckCircle2 className="w-3.5 h-3.5" />
                          : <Clock className="w-3.5 h-3.5" />}
                        {statusLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Banner Trao sung túc - Nhận hạnh phúc */}
                <div
                  className="mt-2 rounded-full px-3 py-2 text-center"
                  style={{ background: 'linear-gradient(135deg, #065f46 0%, #047857 100%)' }}
                >
                  <div className="text-xs font-extrabold text-amber-200">
                    {t('abundanceHappiness')}
                  </div>
                </div>

                {/* Hành động */}
                <div className="mt-3 space-y-2">
                  <Button
                    size="sm"
                    className="w-full gap-2 rounded-full text-white font-bold text-xs h-9"
                    style={{ background: 'linear-gradient(135deg, #064e3b 0%, #065f46 40%, #047857 100%)', boxShadow: '0 3px 10px rgba(4,78,59,0.45)' }}
                    onClick={handleClose}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {t('goBackBtn')}
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1 border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-50 text-[11px] rounded-full h-9"
                      onClick={handleCopyLink}
                    >
                      {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? t('copiedLinkLabel') : t('copyLinkLabel')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1 text-[11px] font-bold border-emerald-300 text-emerald-800 hover:bg-emerald-50 rounded-full h-9"
                      onClick={handleSendThanks}
                    >
                      <Heart className="w-3.5 h-3.5" />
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
