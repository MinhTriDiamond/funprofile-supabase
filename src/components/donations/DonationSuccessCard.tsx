import { useState, useRef, useEffect } from 'react';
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
import { getGiftTokenBaseSymbol, getGiftTokenLabel } from '@/lib/giftTokenLabel';
import { format } from 'date-fns';
import { vi, enUS } from 'date-fns/locale';
import {
  ExternalLink,
  Camera,
  Clock,
  Link2,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Copy,
} from 'lucide-react';
import funPlayLogo from '@/assets/fun-profile-logo.png';
import camlyLogo from '@/assets/tokens/camly-coin-rainbow.png';
import { RichTextOverlay } from './RichTextOverlay';
import html2canvas from 'html2canvas';
import { toast } from 'sonner';
import { playCelebrationMusic } from '@/lib/celebrationSounds';
import { useLanguage } from '@/i18n/LanguageContext';
import { supabase } from '@/integrations/supabase/client';

export interface DonationCardData {
  id: string;
  amount: string;
  tokenSymbol: string;
  chainId?: number | null;
  senderUsername: string;
  senderDisplayName?: string | null;
  senderAvatarUrl?: string | null;
  senderId?: string;
  recipientUsername: string;
  recipientDisplayName?: string | null;
  recipientAvatarUrl?: string | null;
  recipientId?: string;
  message?: string | null;
  txHash: string;
  lightScoreEarned: number;
  createdAt: string;
}

interface DonationSuccessCardProps {
  isOpen: boolean;
  onClose: () => void;
  data: DonationCardData;
}

// Vòng #25 (ảnh thật): thẻ quà dùng ảnh nguyên liệu thật trên R2 thay cho
// trang trí vẽ bằng SVG - khung vàng, hộp quà, vương miện, lá nguyệt quế.
// Khung giãn theo chiều cao nội dung: không đặt chiều cao cố định cho thẻ,
// lời nhắn hiện đầy đủ, không cuộn riêng bên trong.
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

// Ảnh nguyên liệu thật (R2 media.fun.rich) - dùng URL trực tiếp.
const GIFT_CARD_FRAME_URL = 'https://media.fun.rich/gift-card/frame-gold.png';
const GIFT_BOX_URL = 'https://media.fun.rich/gift-card/gift-box-gold.png';
const CROWN_URL = 'https://media.fun.rich/gift-card/crown-gold.png';
const LAUREL_URL = 'https://media.fun.rich/gift-card/laurel-gold.png';

type DecorProps = { className?: string; style?: CSSProperties };

// Ngôi sao lấp lánh 4 cánh.
const Sparkle = ({ className, style }: DecorProps) => (
  <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden="true">
    <path d="M12 1 L14.2 9.8 L23 12 L14.2 14.2 L12 23 L9.8 14.2 L1 12 L9.8 9.8 Z" fill="#fde68a" stroke="#f59e0b" strokeWidth="0.6" />
  </svg>
);

export const DonationSuccessCard = ({
  isOpen,
  onClose,
  data,
}: DonationSuccessCardProps) => {
  const { t, language } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const dateLocale = language === 'vi' ? vi : enUS;
  const numLocale = language === 'vi' ? 'vi-VN' : 'en-US';

  // ── Biên nhận cùng đợt: cùng sender+recipient trong cửa sổ ±15 phút ──
  const [siblings, setSiblings] = useState<Array<{ id: string; amount: string; token_symbol: string; chain_id?: number | null; tx_hash: string }>>([]);
  useEffect(() => {
    if (!isOpen || !data.senderId || !data.recipientId || !data.createdAt) return;
    const center = new Date(data.createdAt).getTime();
    const from = new Date(center - 15 * 60_000).toISOString();
    const to = new Date(center + 15 * 60_000).toISOString();
    let cancelled = false;
    (async () => {
      const { data: rows } = await supabase
        .from('donations')
        .select('id, amount, token_symbol, chain_id, tx_hash')
        .eq('sender_id', data.senderId)
        .eq('recipient_id', data.recipientId)
        .gte('created_at', from)
        .lte('created_at', to)
        .neq('id', data.id)
        .limit(10);
      if (!cancelled && rows) setSiblings(rows as any);
    })();
    return () => { cancelled = true; };
  }, [isOpen, data.senderId, data.recipientId, data.createdAt, data.id]);

  useEffect(() => {
    if (isOpen) {
      audioRef.current = playCelebrationMusic('rich-1');
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [isOpen]);

  const handleClose = () => {
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    } catch (err) {
      console.error('[DonationSuccessCard] cleanup error:', err);
    }
    onClose();
  };

  const handleSaveImage = async () => {
    if (!cardRef.current) return;
    setIsSaving(true);
    try {
      const buttons = cardRef.current.querySelector('[data-action-buttons]');
      if (buttons) buttons.classList.add('opacity-0');
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
      });
      if (buttons) buttons.classList.remove('opacity-0');
      const link = document.createElement('a');
      link.download = `donation-${data.id.slice(0, 8)}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.success(t('imageSaveSuccess'));
    } catch (error) {
      console.error('Error saving image:', error);
      toast.error(t('imageSaveFail'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyTx = () => {
    const link = data.chainId != null ? getExplorerTxUrl(data.txHash, data.chainId) : getBscScanTxUrl(data.txHash, data.tokenSymbol);
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const shortTxHash = data.txHash
    ? `${data.txHash.slice(0, 10)}...${data.txHash.slice(-8)}`
    : '';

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
          style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
        >
          <div
            className="overflow-y-auto flex-1 px-3 pt-3"
            style={{
              fontFamily: 'system-ui, sans-serif',
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
            }}
          >
            {/* ===== Thẻ quà chính: 1 cột logo -> tiêu đề -> người gửi/nhận -> số tiền -> lời nhắn ===== */}
            {/* cardRef chỉ ôm thẻ quà chính để Lưu Hình không lấy khung dưới. */}
            <div ref={cardRef} className="relative rounded-[28px] p-4">
              {/* Khung vàng ảnh thật phủ toàn thẻ; nội dung nằm trên (z-10) */}
              <img src={GIFT_CARD_FRAME_URL} alt="" crossOrigin="anonymous" aria-hidden="true" className="absolute inset-0 w-full h-full object-fill pointer-events-none" />
              <div className="relative z-10 rounded-[25px] px-3 pt-4 pb-4 overflow-hidden" style={mintCardStyle}>
                <Sparkle className="absolute w-3 h-3 top-[76px] left-2.5 opacity-80 pointer-events-none" />
                <Sparkle className="absolute w-2.5 h-2.5 bottom-3 right-4 opacity-70 pointer-events-none" />
                {/* (1) Logo FUN Profile thật, vầng sáng vàng + lá nguyệt quế 2 bên */}
                <div className="relative flex justify-center">
                  <div className="absolute w-28 h-28 -top-4 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(251,191,36,0.5) 0%, rgba(251,191,36,0) 70%)' }} />
                  <img src={LAUREL_URL} alt="Lá nguyệt quế vàng" crossOrigin="anonymous" className="absolute w-28 h-28 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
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
                <div className="relative mt-3 px-12">
                  <img src={GIFT_BOX_URL} alt="Hộp quà vàng" crossOrigin="anonymous" className="absolute left-0 top-1/2 -translate-y-1/2 w-14 h-14 object-contain drop-shadow-[0_2px_3px_rgba(180,83,9,0.35)]" />
                  <img src={CROWN_URL} alt="Vương miện vàng" crossOrigin="anonymous" className="absolute right-0 top-1/2 -translate-y-1/2 w-14 h-14 object-contain drop-shadow-[0_2px_3px_rgba(180,83,9,0.35)]" />
                  <div className="flex items-center justify-center gap-3">
                    <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
                      <Avatar className="w-12 h-12 shrink-0" style={{ boxShadow: '0 0 0 2px #fca5a5' }}>
                        <AvatarImage src={data.senderAvatarUrl || undefined} />
                        <AvatarFallback className="bg-rose-50 text-rose-500 font-bold text-sm">
                          {(data.senderDisplayName || data.senderUsername)?.[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="text-center w-full min-w-0">
                        <div className="text-xs font-extrabold text-emerald-800 leading-tight truncate">{data.senderDisplayName || data.senderUsername}</div>
                        {data.senderUsername && (
                          <div className="text-[10px] text-emerald-600 font-medium truncate">@{data.senderUsername}</div>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center"
                        style={{ background: 'linear-gradient(135deg, #059669, #10b981)', boxShadow: '0 2px 6px rgba(16,185,129,0.3)' }}>
                        <ArrowRight className="w-4 h-4 text-white" />
                      </div>
                    </div>

                    <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
                      <Avatar className="w-12 h-12 shrink-0" style={{ boxShadow: '0 0 0 2px #6ee7b7' }}>
                        <AvatarImage src={data.recipientAvatarUrl || undefined} />
                        <AvatarFallback className="bg-emerald-50 text-emerald-600 font-bold text-sm">
                          {(data.recipientDisplayName || data.recipientUsername)?.[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="text-center w-full min-w-0">
                        <div className="text-xs font-extrabold text-emerald-800 leading-tight truncate">{data.recipientDisplayName || data.recipientUsername}</div>
                        {data.recipientUsername && (
                          <div className="text-[10px] text-emerald-600 font-medium truncate">@{data.recipientUsername}</div>
                        )}
                      </div>
                    </div>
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

                {data.lightScoreEarned > 0 && (
                  <div className="mt-2 rounded-xl px-3 py-2 text-center"
                    style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)', border: '1px solid #6ee7b7' }}>
                    <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-800">
                      <Sparkles className="w-3.5 h-3.5" />
                      +{data.lightScoreEarned} {t('lightScoreEarnedMsg')}
                    </div>
                  </div>
                )}

                {siblings.length > 0 && (
                  <div className="mt-2 rounded-xl px-3 py-2"
                    style={{ background: 'linear-gradient(135deg, #fdf4ff 0%, #fae8ff 100%)', border: '1px solid #f0abfc' }}>
                    <div className="text-[11px] font-extrabold text-fuchsia-800 mb-1.5 flex items-center gap-1">
                      🎁 {language === 'vi' ? 'Các biên nhận cùng đợt tặng' : 'Other receipts in this gift batch'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {siblings.map((s) => {
                        const amt = Number(s.amount).toLocaleString(numLocale, { maximumFractionDigits: 8 });
                        const tokenLabel = getGiftTokenLabel(s.token_symbol, s.chain_id);
                        const url = s.chain_id != null ? getExplorerTxUrl(s.tx_hash, s.chain_id) : getBscScanTxUrl(s.tx_hash, s.token_symbol);
                        return (
                          <a
                            key={s.id}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 bg-white border border-fuchsia-200 rounded-full px-2 py-1 text-[11px] font-bold text-fuchsia-700 hover:bg-fuchsia-50"
                          >
                            {getGiftTokenBaseSymbol(tokenLabel) === 'CAMLY' && <img src={camlyLogo} alt="" className="w-3.5 h-3.5" />}
                            <span>{amt} {tokenLabel}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ===== Khung dưới tách riêng, cùng nền mint như khung trên ===== */}
            <div className="relative mt-4 rounded-[24px] p-[3px]" style={goldFrameStyle}>
              <div className="rounded-[21px] px-3 py-3" style={mintCardStyle}>
                {/* Chi tiết giao dịch */}
                <div className="rounded-xl overflow-hidden" style={{ border: '1px solid #a7f3d0' }}>
                  <div className="divide-y divide-emerald-200">
                    <div className="flex justify-between items-center px-3 py-2">
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1"><Clock className="w-3 h-3" />{t('timeLabel')}</span>
                      <span className="text-xs font-bold text-emerald-800">
                        {format(new Date(data.createdAt), 'HH:mm dd/MM/yyyy', { locale: dateLocale })}
                      </span>
                    </div>
                    <div className="flex justify-between items-center px-3 py-2">
                      <span className="text-xs font-semibold text-emerald-700">{t('networkLabel')}</span>
                      <span className="text-xs font-bold text-emerald-800">
                        {networkLabel}
                      </span>
                    </div>
                    <div className="flex justify-between items-center px-3 py-2">
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1"><Link2 className="w-3 h-3" />TX Hash</span>
                      <a
                        href={txUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-mono font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                      >
                        {shortTxHash}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="flex justify-between items-center px-3 py-2">
                      <span className="text-xs font-semibold text-emerald-700">{t('statusLabel')}</span>
                      <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t('statusSuccess')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Banner Trao sung túc - Nhận hạnh phúc */}
                <div
                  className="mt-2 rounded-full px-3 py-2 text-center"
                  style={{ background: 'linear-gradient(135deg, #065f46 0%, #047857 100%)' }}
                >
                  <div className="text-xs font-extrabold text-amber-200">{t('abundanceHappiness')}</div>
                </div>

                {/* Hành động */}
                <div data-action-buttons className="mt-3 space-y-2">
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1 border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-50 text-[11px] rounded-full h-9"
                      onClick={handleCopyTx}
                    >
                      {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? t('copiedTxLabel') : t('copyTxLabel')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1 border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-50 text-[11px] rounded-full h-9"
                      onClick={handleSaveImage}
                      disabled={isSaving}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {isSaving ? t('savingImageBtn') : t('saveImageLabel')}
                    </Button>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5 border-emerald-300 text-emerald-700 font-semibold hover:bg-emerald-50 text-xs rounded-full h-9"
                    onClick={handleClose}
                  >
                    {t('closeBtnText')}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
