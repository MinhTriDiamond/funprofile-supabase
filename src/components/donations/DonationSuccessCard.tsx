import { CollapsibleGiftMessage, expandGiftMessagesForCapture } from './CollapsibleGiftMessage';
import { useState, useRef, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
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
import camlyLogo from '@/assets/tokens/camly-coin-rainbow.png';
import { RichTextOverlay } from './RichTextOverlay';
import html2canvas from 'html2canvas';
import { toast } from 'sonner';
import { playCelebrationMusic } from '@/lib/celebrationSounds';
import { useLanguage } from '@/i18n/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import receiptTopFullB64 from '@/assets/donations/receipt2-topfull.b64.txt?raw';
import receiptGiftB64 from '@/assets/donations/receipt2-gift.b64.txt?raw';
import receiptLotusLeftB64 from '@/assets/donations/receipt2-lotus-left.b64.txt?raw';
import receiptLotusRightB64 from '@/assets/donations/receipt2-lotus-right.b64.txt?raw';
import receiptWaterB64 from '@/assets/donations/receipt2-water.b64.txt?raw';
// New receipt design art (same as DonationReceivedCard), base64 text assets.
const RECEIPT_TOP_FULL = `data:image/webp;base64,${receiptTopFullB64}`;
const RECEIPT_GIFT = `data:image/webp;base64,${receiptGiftB64}`;
const RECEIPT_LOTUS_LEFT = `data:image/webp;base64,${receiptLotusLeftB64}`;
const RECEIPT_LOTUS_RIGHT = `data:image/webp;base64,${receiptLotusRightB64}`;
const RECEIPT_WATER = `data:image/webp;base64,${receiptWaterB64}`;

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

export const DonationSuccessCard = ({
  isOpen,
  onClose,
  data,
}: DonationSuccessCardProps) => {
  const { t, language } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [messageExpanded, setMessageExpanded] = useState(false);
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
        onclone: (_document, element) => expandGiftMessagesForCapture(element),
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

  // Dynamic font size for amount - scale down for long numbers
  const formattedAmount = Number(data.amount).toLocaleString(numLocale, { minimumFractionDigits: 0, maximumFractionDigits: 8 });
  const amountText = `${formattedAmount} ${data.tokenSymbol}`;
  const amountFontSize = amountText.length > 20 ? 'text-2xl' : amountText.length > 14 ? 'text-3xl' : 'text-[34px]';
  const baseTokenSymbol = getGiftTokenBaseSymbol(data.tokenSymbol);
  const txUrl = data.chainId != null ? getExplorerTxUrl(data.txHash, data.chainId) : getBscScanTxUrl(data.txHash, data.tokenSymbol);
  const networkLabel = data.chainId != null
    ? getChainDisplayName(data.chainId)
    : baseTokenSymbol === 'BTC'
      ? 'BTC'
      : 'BSC';

  return (
    <>
      <DonationCelebration isActive={isOpen} celebrationId={data.id} showRichText={false} />
      {isOpen && <RichTextOverlay />}

      <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
        <DialogContent
          className="max-w-[554px] sm:max-w-[554px] w-[min(554px,96vw)] p-0 sm:p-0 gap-0 border-0 shadow-2xl !z-[10002] !overflow-hidden max-h-[98dvh] sm:max-h-[98dvh] [&>button]:z-[10] [&>button]:top-2 [&>button]:right-2 [&>button]:rounded-full [&>button]:bg-white/80 [&>button]:backdrop-blur-sm [&>button]:shadow-md [&>button]:w-7 [&>button]:h-7 [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:opacity-100 sm:w-[94vw] inset-x-0 mx-auto rounded-[24px] bg-transparent"
          overlayClassName="!z-[10002]"
          style={{ maxHeight: '98dvh', display: 'flex', flexDirection: 'column' }}
        >
          <div
            ref={cardRef}
            className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] rounded-[24px] border border-amber-300/80"
            style={{
              fontFamily: 'system-ui, sans-serif',
              zoom: messageExpanded ? 0.64 : 0.8,
              paddingBottom: 'env(safe-area-inset-bottom, 0px)',
              background:
                'radial-gradient(ellipse 90% 34% at 50% 36%, rgba(255,238,175,0.65) 0%, rgba(255,248,220,0.25) 55%, rgba(255,255,255,0) 78%), linear-gradient(180deg, #aee3ff 0%, #e8f7ff 12%, #fffdf2 26%, #fffef9 52%, #fffdf4 80%, #cdeedd 94%, #a8e6d5 100%)',
            }}
          >
            {/* One seamless top background: kingdom, logo, banner with full gold bows.
                Real title + receipt code overlay the clean centre. */}
            <div className="relative">
              <img
                src={RECEIPT_TOP_FULL}
                alt="QUÀ TẶNG TỪ CHA VŨ TRỤ VÀ BÉ ANGEL CAMLY — Trao yêu thương, Nhận năng lượng"
                className="w-[106%] max-w-none -ml-[3%] h-auto block"
                style={{ filter: 'saturate(1.2) contrast(1.06)', WebkitMaskImage: 'linear-gradient(to bottom, black 88%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 88%, transparent 100%)' }}
              />
              <div className="absolute inset-x-0 top-[32%] sm:top-[33%] text-center px-3">
                <div className="font-extrabold leading-tight" style={{ color: '#065f46', fontSize: 'clamp(13px, 4.4vw, 23px)' }}>
                  {t('donationReceiptHeader')}
                </div>
                <div
                  className="inline-flex items-center gap-2 mt-1 px-3 py-[2px] sm:px-4 sm:py-[3px] rounded-full border border-amber-400 text-[11px] sm:text-[13px] font-semibold"
                  style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)', color: '#7c5a12' }}
                >
                  <span aria-hidden="true" className="text-amber-500 text-[11px]">✦</span>
                  #{data.id?.slice(0, 16)}
                  <span aria-hidden="true" className="text-amber-500 text-[11px]">✦</span>
                </div>
              </div>
              <div className="absolute left-1/2 -translate-x-1/2 top-[92%] whitespace-nowrap rounded-full border border-amber-400 px-4 py-[2px] font-semibold" style={{ background: 'linear-gradient(180deg,#fffef6,#fdf3d7)', color: '#b45309', fontSize: 'clamp(10px, 2.8vw, 14px)', boxShadow: '0 1px 4px rgba(180,130,40,0.25)' }}>
                ♡ Trao yêu thương – Nhận năng lượng ♡
              </div>
            </div>

            {/* Sender — crystal gift box — recipient */}
            <div className="mx-2 mt-3 grid grid-cols-[1fr_auto_1fr] items-start">
              <div className="flex flex-col items-center gap-1 min-w-0 pt-1">
                <span className="relative block w-[64px] h-[64px] shrink-0">
                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[58px] h-[58px] rounded-full overflow-hidden bg-rose-50 flex items-center justify-center" style={{ boxShadow: '0 0 0 2px #e7c26a, 0 0 0 3.5px #fff7dd, 0 4px 12px rgba(180,130,40,0.22)' }}>
                    {data.senderAvatarUrl ? (
                      <img src={data.senderAvatarUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-rose-500 font-bold text-lg">{(data.senderDisplayName || data.senderUsername)?.[0]?.toUpperCase()}</span>
                    )}
                  </span>
                </span>
                <div className="text-center w-full min-w-0 mt-1">
                  <div className="text-[15px] font-extrabold leading-tight truncate" style={{ color: '#065f46' }}>{data.senderDisplayName || data.senderUsername}</div>
                  {data.senderUsername && (
                    <div className="text-xs font-medium truncate" style={{ color: '#047857' }}>@{data.senderUsername}</div>
                  )}
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-center">
                <img src={RECEIPT_GIFT} alt="" className="w-[100px] block" style={{ filter: 'saturate(1.2) contrast(1.06)', WebkitMaskImage: 'linear-gradient(to bottom, black 88%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 88%, transparent 100%)' }} />
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center border-2 border-amber-200 shadow-md z-10 -mt-2"
                  style={{ background: 'linear-gradient(135deg, #047857, #10b981)' }}
                >
                  <ArrowRight className="w-5 h-5 text-white" />
                </div>
              </div>

              <div className="flex flex-col items-center gap-1 min-w-0 pt-1">
                <span className="relative block w-[64px] h-[64px] shrink-0">
                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[58px] h-[58px] rounded-full overflow-hidden bg-emerald-50 flex items-center justify-center" style={{ boxShadow: '0 0 0 2px #e7c26a, 0 0 0 3.5px #fff7dd, 0 4px 12px rgba(180,130,40,0.22)' }}>
                    {data.recipientAvatarUrl ? (
                      <img src={data.recipientAvatarUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-emerald-600 font-bold text-lg">{(data.recipientDisplayName || data.recipientUsername)?.[0]?.toUpperCase()}</span>
                    )}
                  </span>
                </span>
                <div className="text-center w-full min-w-0 mt-1">
                  <div className="text-[15px] font-extrabold leading-tight truncate" style={{ color: '#065f46' }}>{data.recipientDisplayName || data.recipientUsername}</div>
                  {data.recipientUsername && (
                    <div className="text-xs font-medium truncate" style={{ color: '#047857' }}>@{data.recipientUsername}</div>
                  )}
                </div>
              </div>
            </div>

            {/* Amount */}
            <div className="mx-1 mt-2 text-center py-2">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {baseTokenSymbol === 'CAMLY' ? (
                  <img src={camlyLogo} alt="CAMLY" className="w-[36px] h-[36px] object-contain shrink-0" />
                ) : (
                  <span className="text-3xl">💰</span>
                )}
                <span
                  className={`${amountFontSize} font-black leading-none tracking-tight break-all`}
                  style={{
                    fontFamily: '"Segoe UI", system-ui, -apple-system, Arial, sans-serif',
                    fontVariantNumeric: 'lining-nums tabular-nums',
                    letterSpacing: '0.01em',
                    background: 'linear-gradient(180deg,#0d8a57 0%,#065f46 52%,#0a7a4b 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  {formattedAmount} {data.tokenSymbol}
                </span>
              </div>
              <div className="text-xs font-semibold text-emerald-700 mt-1">{t('pricelessLove')}</div>
              {data.message && (
                <div
                  className="mt-2 mx-0 p-3 rounded-[20px] bg-white/90 border border-amber-300/80 shadow-[0_2px_8px_rgba(180,130,40,0.08)] text-emerald-900"
                  style={{
                    wordBreak: 'break-word',
                    textAlign: 'left',
                  }}
                >
                  <CollapsibleGiftMessage onExpandedChange={setMessageExpanded} key={`${data.id}:${isOpen}`} message={data.message} className="text-sm" />
                </div>
              )}
            </div>

            {/* Details — 2 rows: time/network, TX/status */}
            <div className="mx-1 mt-2 rounded-[20px] overflow-hidden bg-white/90 border border-amber-300/80 shadow-[0_2px_8px_rgba(180,130,40,0.08)]">
              <div className="grid grid-cols-2 gap-x-3 px-3 py-1">
                <div className="flex justify-between items-center gap-2 min-w-0 py-1">
                  <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1 whitespace-nowrap"><Clock className="w-3.5 h-3.5 shrink-0" />{t('timeLabel')}</span>
                  <span className="text-xs font-bold text-emerald-800 whitespace-nowrap">
                    {format(new Date(data.createdAt), 'HH:mm dd/MM/yyyy', { locale: dateLocale })}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2 min-w-0 py-1">
                  <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">{t('networkLabel')}</span>
                  <span className="text-xs font-bold text-emerald-800 whitespace-nowrap">
                    {networkLabel}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2 min-w-0 py-1 border-t border-amber-100">
                  <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1 whitespace-nowrap"><Link2 className="w-3.5 h-3.5 shrink-0" />TX Hash</span>
                  <a
                    href={txUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-mono font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 min-w-0 truncate"
                  >
                    {shortTxHash}
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
                <div className="flex justify-between items-center gap-2 min-w-0 py-1 border-t border-amber-100">
                  <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">{t('statusLabel')}</span>
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 whitespace-nowrap">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {t('statusSuccess')}
                  </span>
                </div>
              </div>
            </div>

            {data.lightScoreEarned > 0 && (
              <div className="mx-3 mt-2 rounded-[20px] px-3 py-2 text-center"
                style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)', border: '1px solid #6ee7b7' }}>
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-800">
                  <Sparkles className="w-3.5 h-3.5" />
                  +{data.lightScoreEarned} {t('lightScoreEarnedMsg')}
                </div>
              </div>
            )}

            {siblings.length > 0 && (
              <div className="mx-3 mt-2 rounded-[20px] px-3 py-2"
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

            {/* Footer banner */}
            <div
              className="mx-8 mt-2 rounded-full px-3 py-1 text-center border border-amber-300 shadow-sm"
              style={{ background: 'linear-gradient(180deg,#fffdf0,#fdeec3)' }}
            >
              <div className="text-sm font-extrabold" style={{ color: '#9a3412' }}>{t('abundanceHappiness')}</div>
            </div>

            {/* Actions over the lotus scenery */}
            <div data-action-buttons className="relative mt-2 pb-2.5">
              <img src={RECEIPT_LOTUS_LEFT} alt="" aria-hidden="true" className="absolute left-0 bottom-0 w-[96px] pointer-events-none" style={{ filter: 'saturate(1.15)' }} />
              <img src={RECEIPT_LOTUS_RIGHT} alt="" aria-hidden="true" className="absolute right-0 bottom-0 w-[96px] pointer-events-none" style={{ filter: 'saturate(1.15)' }} />
              <img src={RECEIPT_WATER} alt="" aria-hidden="true" className="absolute left-0 right-0 bottom-0 w-full h-[30px] object-cover pointer-events-none" style={{ filter: 'saturate(1.15)' }} />
              <div className="relative z-10 mx-12 space-y-1.5">
                <div className="flex gap-2 -mx-6">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-1.5 text-xs bg-white/95 text-emerald-900 font-bold rounded-full border border-amber-400 hover:bg-amber-50 h-9"
                    onClick={handleCopyTx}
                  >
                    {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? t('copiedTxLabel') : t('copyTxLabel')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-1.5 text-xs bg-white/95 text-emerald-900 font-bold rounded-full border border-amber-400 hover:bg-amber-50 h-9"
                    onClick={handleSaveImage}
                    disabled={isSaving}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {isSaving ? t('savingImageBtn') : t('saveImageLabel')}
                  </Button>
                </div>
                <Button
                  className="w-full gap-2 rounded-full text-white font-bold text-sm h-9 border border-amber-300"
                  style={{ background: 'linear-gradient(180deg, #059669 0%, #065f46 60%, #064e3b 100%)', boxShadow: '0 4px 14px rgba(4,78,59,0.40)' }}
                  onClick={handleClose}
                >
                  {t('closeBtnText')}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
