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

// Vòng #25 (ảnh thật): trang trí bằng ảnh PNG nền trong suốt trên R2
// (media.fun.rich/gift-card): khung vàng, hộp quà, vương miện, lá nguyệt
// quế ôm quanh logo. Khung giãn theo chiều cao nội dung: không đặt chiều
// cao cố định cho thẻ, lời nhắn hiện đầy đủ, không cuộn riêng bên trong.
const FRAME_IMG_URL = 'https://media.fun.rich/gift-card/frame-gold.png';
const GIFT_BOX_IMG_URL = 'https://media.fun.rich/gift-card/gift-box-gold.png';
const CROWN_IMG_URL = 'https://media.fun.rich/gift-card/crown-gold.png';
const LAUREL_IMG_URL = 'https://media.fun.rich/gift-card/laurel-gold.png';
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
            <div className="relative rounded-[28px]">
              <img src={FRAME_IMG_URL} alt="" aria-hidden="true" crossOrigin="anonymous" className="absolute inset-0 w-full h-full object-fill pointer-events-none rounded-[28px]" />
              <div className="relative z-10 rounded-[25px] m-[3px] px-3 pt-4 pb-4 overflow-hidden" style={mintCardStyle}>
                <Sparkle className="absolute w-3 h-3 top-[76px] left-2.5 opacity-80 pointer-events-none" />
                <Sparkle className="absolute w-2.5 h-2.5 bottom-3 right-4 opacity-70 pointer-events-none" />
                {/* (1) Logo FUN Profile thật, vầng sáng vàng + lá nguyệt quế ôm quanh */}
                <div className="relative flex justify-center">
                  <div className="absolute w-28 h-28 -top-4 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(251,191,36,0.5) 0%, rgba(251,191,36,0) 70%)' }} />
                  <div className="relative w-24 h-24 flex items-center justify-center">
                    <img src={LAUREL_IMG_URL} alt="" aria-hidden="true" crossOrigin="anonymous" className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
                    <img src={funPlayLogo} alt="FUN Profile" className="relative w-14 h-14 rounded-full object-cover" style={{ boxShadow: '0 0 0 2px #fef3c7, 0 0 0 4px #f59e0b, 0 0 18px rgba(245,158,11,0.55)' }} />
                  </div>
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
                  <img src={GIFT_BOX_IMG_URL} alt="Hộp quà vàng" crossOrigin="anonymous" className="absolute left-0 top-1/2 -translate-y-1/2 w-14 h-14 object-contain drop-shadow-[0_2px_3px_rgba(180,83,9,0.35)]" />
                  <img src={CROWN_IMG_URL} alt="Vương miện vàng" crossOrigin="anonymous" className="absolute right-0 top-1/2 -translate-y-1/2 w-14 h-14 object-contain drop-shadow-[0_2px_3px_rgba(180,83,9,0.35)]" />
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
            <div className="relative mt-4 rounded-[24px]">
              <img src={FRAME_IMG_URL} alt="" aria-hidden="true" crossOrigin="anonymous" className="absolute inset-0 w-full h-full object-fill pointer-events-none rounded-[24px]" />
              <div className="relative z-10 rounded-[21px] m-[3px] px-3 py-3" style={mintCardStyle}>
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
