import { CollapsibleGiftMessage, expandGiftMessagesForCapture } from './CollapsibleGiftMessage';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DonationCelebration } from './DonationCelebration';
import { CardThemeSelector, CARD_THEMES, CardTheme } from './CardThemeSelector';
import { CardSoundSelector, SOUND_OPTIONS } from './CardSoundSelector';
import { getBscScanTxUrl } from '@/lib/bscScanHelpers';
import { playCelebrationMusic } from '@/lib/celebrationSounds';
import funEcosystemLogoAsset from '@/assets/tokens/fun-ecosystem-logo.gif.asset.json';
const funEcosystemLogo = funEcosystemLogoAsset.url;
import { RichTextOverlay } from './RichTextOverlay';
import { format } from 'date-fns';
import { useDateLocale } from '@/hooks/useDateLocale';
import { useLanguage } from '@/i18n/LanguageContext';
import {
  ExternalLink, Camera, X, Gift, User, Target,
  MessageCircle, Clock, Link2, Sparkles, Copy,
  Share2, Megaphone, MessageSquare, ArrowLeft, ArrowRight,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import coverParadiseB64 from '@/assets/profile/cover-paradise.b64.txt?raw';
const COVER_PARADISE = `data:image/webp;base64,${coverParadiseB64}`;
import receiptTopFullB64 from '@/assets/donations/receipt2-topfull.b64.txt?raw';
import receiptGiftB64 from '@/assets/donations/receipt2-gift.b64.txt?raw';
import receiptLotusLeftB64 from '@/assets/donations/receipt2-lotus-left.b64.txt?raw';
import receiptLotusRightB64 from '@/assets/donations/receipt2-lotus-right.b64.txt?raw';
import receiptWaterB64 from '@/assets/donations/receipt2-water.b64.txt?raw';
import camlyLogo from '@/assets/tokens/camly-coin-rainbow.png';
// New receipt design art (same as DonationReceivedCard), base64 text assets.
const RECEIPT_TOP_FULL = `data:image/webp;base64,${receiptTopFullB64}`;
const RECEIPT_GIFT = `data:image/webp;base64,${receiptGiftB64}`;
const RECEIPT_LOTUS_LEFT = `data:image/webp;base64,${receiptLotusLeftB64}`;
const RECEIPT_LOTUS_RIGHT = `data:image/webp;base64,${receiptLotusRightB64}`;
const RECEIPT_WATER = `data:image/webp;base64,${receiptWaterB64}`;

export interface GiftCardData {
  id: string;
  amount: string;
  tokenSymbol: string;
  chainId?: number | null;
  senderUsername: string;
  senderDisplayName?: string | null;
  senderAvatarUrl?: string | null;
  senderId?: string;
  senderWalletAddress?: string;
  recipientUsername: string;
  recipientDisplayName?: string | null;
  recipientAvatarUrl?: string | null;
  recipientId?: string;
  recipientWalletAddress?: string;
  message?: string | null;
  txHash: string;
  lightScoreEarned: number;
  createdAt: string;
  // Persisted theme info
  cardTheme?: string;
  cardBackground?: string;
  cardSound?: string;
  // Multi-recipient details
  multiRecipients?: Array<{
    username: string;
    avatarUrl?: string | null;
    recipientId: string;
    walletAddress: string;
    success: boolean;
    txHash?: string;
    error?: string;
  }>;
}

interface GiftCelebrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: GiftCardData;
  /** If true, user can customize theme/sound (post-send). If false, read-only (history view). */
  editable?: boolean;
  /** Called when user saves theme/sound to DB */
  onSaveTheme?: (themeId: string, bgIndex: number, soundId: string) => void;
}

export const GiftCelebrationModal = ({
  isOpen,
  onClose,
  data,
  editable = true,
  onSaveTheme,
}: GiftCelebrationModalProps) => {
  const navigate = useNavigate();
  const dateLocale = useDateLocale();
  const { t } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [messageExpanded, setMessageExpanded] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [isSendingMsg, setIsSendingMsg] = useState(false);

  // Theme state
  const initialTheme = CARD_THEMES.find(t => t.id === (data.cardTheme || 'celebration')) || CARD_THEMES[0];
  const initialBgIdx = data.cardBackground ? parseInt(data.cardBackground) || 0 : 0;
  const initialSound = data.cardSound || 'rich-1';

  const [selectedTheme, setSelectedTheme] = useState<CardTheme>(initialTheme);
  const [selectedBgIndex, setSelectedBgIndex] = useState(initialBgIdx);
  const [selectedSound, setSelectedSound] = useState(initialSound);

  // Play music when card opens (looped)
  useEffect(() => {
    if (isOpen) {
      const soundId = selectedSound || 'rich-1';
      audioRef.current = playCelebrationMusic(soundId);
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [isOpen]);

  const handleClose = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    // Auto-save theme if editable
    if (editable && onSaveTheme) {
      onSaveTheme(selectedTheme.id, selectedBgIndex, selectedSound);
    }
    onClose();
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã copy ${label}`);
  };

  const handleSaveImage = async () => {
    if (!cardRef.current) return;
    setIsSaving(true);
    try {
      const buttons = cardRef.current.querySelector('[data-action-buttons]');
      const customize = cardRef.current.querySelector('[data-customize-section]');
      if (buttons) buttons.classList.add('hidden');
      if (customize) customize.classList.add('hidden');

      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: null,
        scale: 2,
        useCORS: true,
        onclone: (_document, element) => expandGiftMessagesForCapture(element),
      });

      if (buttons) buttons.classList.remove('hidden');
      if (customize) customize.classList.remove('hidden');

      const link = document.createElement('a');
      link.download = `gift-${data.id.slice(0, 8)}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.success('Đã lưu hình ảnh!');
    } catch (err) {
      console.error('Save image error:', err);
      toast.error('Không thể lưu hình ảnh');
    } finally {
      setIsSaving(false);
    }
  };

  const handleShareLink = () => {
    const url = `${window.location.origin}/donations?tx=${data.txHash}`;
    navigator.clipboard.writeText(url);
    toast.success('Đã copy link card chúc mừng!');
  };

  const handlePostToProfile = async () => {
    setIsPosting(true);
    try {
      const content = `🎁 Đã tặng ${Number(data.amount).toLocaleString()} ${data.tokenSymbol} cho @${data.recipientUsername}!\n\n${data.message ? `"${data.message}"\n\n` : ''}#FUNProfile #ManhThuongQuan #TangThuong`;

      const { error } = await supabase.functions.invoke('create-post', {
        body: { content, media_urls: [], visibility: 'public' },
      });

      if (error) throw error;
      toast.success('Đã đăng lên trang cá nhân! 🎉');
    } catch (err) {
      console.error('Post error:', err);
      toast.error('Không thể đăng bài. Vui lòng thử lại.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleSendMessage = async () => {
    setIsSendingMsg(true);
    try {
      toast.success('Tin nhắn đã được gửi tự động khi tặng quà! 💬');
    } finally {
      setIsSendingMsg(false);
    }
  };

  const currentBg = selectedTheme.backgrounds[selectedBgIndex] || selectedTheme.backgrounds[0];
  const scanUrl = getBscScanTxUrl(data.txHash, data.tokenSymbol);
  const isLightTheme = selectedBgIndex === 0 || selectedBgIndex === 2;

  return (
    <>
      <DonationCelebration isActive={isOpen} celebrationId={data.id} showRichText={false} />
      {isOpen && <RichTextOverlay />}

      <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
        <DialogContent
          className="max-w-[554px] sm:max-w-[554px] w-[min(554px,96vw)] p-0 sm:p-0 gap-0 border-0 shadow-2xl [&>button]:hidden !z-[10002] !overflow-hidden max-h-[98dvh] sm:max-h-[98dvh] sm:w-[94vw] inset-x-0 mx-auto rounded-[24px] bg-transparent"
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
                      <span className="text-rose-500 font-bold text-lg">{data.senderUsername[0]?.toUpperCase()}</span>
                    )}
                  </span>
                </span>
                <div className="text-center w-full min-w-0 mt-1">
                  <div className="text-[15px] font-extrabold leading-tight truncate" style={{ color: '#065f46' }}>{data.senderDisplayName || data.senderUsername}</div>
                  <div className="text-xs font-medium truncate" style={{ color: '#047857' }}>@{data.senderUsername}</div>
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
                      <span className="text-emerald-600 font-bold text-lg">{data.recipientUsername[0]?.toUpperCase()}</span>
                    )}
                  </span>
                </span>
                <div className="text-center w-full min-w-0 mt-1">
                  <div className="text-[15px] font-extrabold leading-tight truncate" style={{ color: '#065f46' }}>{data.recipientDisplayName || data.recipientUsername}</div>
                  <div className="text-xs font-medium truncate" style={{ color: '#047857' }}>@{data.recipientUsername}</div>
                </div>
              </div>
            </div>

            {/* Amount — emerald metallic numerals like the new receipt */}
            <div className="mx-3 mt-1 flex items-center justify-center gap-2 flex-wrap">
              {data.tokenSymbol?.toUpperCase().includes('CAMLY') ? (
                <img src={camlyLogo} alt="CAMLY" className="w-[36px] h-[36px] object-contain shrink-0" />
              ) : (
                <span className="text-3xl">💰</span>
              )}
              <span
                className="text-[38px] font-black leading-none tracking-tight break-all"
                style={{
                  fontFamily: '"Segoe UI", system-ui, -apple-system, Arial, sans-serif',
                  fontVariantNumeric: 'lining-nums tabular-nums',
                  letterSpacing: '0.01em',
                  background: 'linear-gradient(180deg,#0d8a57 0%,#065f46 52%,#0a7a4b 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                {Number(data.amount).toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 8 })} {data.tokenSymbol}
              </span>
            </div>

            <div className="px-1 pb-1 pt-2">
              {/* Details card */}
              <div className="rounded-[20px] bg-white/90 border border-amber-300/80 shadow-[0_2px_8px_rgba(180,130,40,0.08)] p-3 space-y-1.5 text-left">
                {/* Sender */}
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                  <span className={`${selectedTheme.textColor} w-20 text-sm font-medium`}>Người tặng:</span>
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Avatar className="w-6 h-6 ring-2" style={{ '--tw-ring-color': `${selectedTheme.accentColor}50` } as any}>
                      <AvatarImage src={data.senderAvatarUrl || undefined} />
                      <AvatarFallback className="text-xs text-white" style={{ background: selectedTheme.accentColor }}>
                        {data.senderUsername[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <button type="button" onClick={() => { handleClose(); navigate(`/profile/${data.senderId}`); }} className={`font-bold text-sm ${selectedTheme.textColor} truncate hover:underline cursor-pointer`}>@{data.senderUsername}</button>
                  </div>
                </div>
                {data.senderWalletAddress && (
                  <div className="flex items-center gap-2 pl-6">
                    <span className="text-xs text-muted-foreground font-mono truncate">
                      {data.senderWalletAddress.slice(0, 8)}...{data.senderWalletAddress.slice(-6)}
                    </span>
                    <button type="button" onClick={() => handleCopy(data.senderWalletAddress!, 'ví người gửi')} className="p-0.5 hover:bg-muted rounded">
                      <Copy className="w-3 h-3 text-muted-foreground" />
                    </button>
                  </div>
                )}

                {/* Recipient(s) */}
                {data.multiRecipients && data.multiRecipients.length > 0 ? (
                  <>
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                      <span className={`${selectedTheme.textColor} text-sm font-medium`}>Người nhận ({data.multiRecipients.filter(r => r.success).length}/{data.multiRecipients.length}):</span>
                    </div>
                    <div className="space-y-1.5 pl-6 max-h-40 overflow-y-auto">
                      {data.multiRecipients.map((r, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-sm">
                          <Avatar className="w-5 h-5">
                            <AvatarImage src={r.avatarUrl || undefined} />
                            <AvatarFallback className="text-[10px] text-white" style={{ background: selectedTheme.accentColor }}>
                              {r.username[0]?.toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <button type="button" onClick={() => { handleClose(); navigate(`/profile/${r.recipientId}`); }} className={`font-semibold ${selectedTheme.textColor} hover:underline cursor-pointer`}>
                            @{r.username}
                          </button>
                          {r.success ? (
                            <a href={getBscScanTxUrl(r.txHash || '', data.tokenSymbol)} target="_blank" rel="noopener noreferrer" className="text-green-600 text-xs hover:underline ml-auto flex items-center gap-0.5">
                              ✅ <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-red-500 text-xs ml-auto">❌ {r.error || 'Thất bại'}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                      <span className={`${selectedTheme.textColor} w-20 text-sm font-medium`}>Người nhận:</span>
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Avatar className="w-6 h-6 ring-2" style={{ '--tw-ring-color': `${selectedTheme.accentColor}50` } as any}>
                          <AvatarImage src={data.recipientAvatarUrl || undefined} />
                          <AvatarFallback className="text-xs text-white" style={{ background: selectedTheme.accentColor }}>
                            {data.recipientUsername[0]?.toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <button type="button" onClick={() => { handleClose(); navigate(`/profile/${data.recipientId}`); }} className={`font-bold text-sm ${selectedTheme.textColor} truncate hover:underline cursor-pointer`}>@{data.recipientUsername}</button>
                      </div>
                    </div>
                    {data.recipientWalletAddress && (
                      <div className="flex items-center gap-2 pl-6">
                        <span className="text-xs text-muted-foreground font-mono truncate">
                          {data.recipientWalletAddress.slice(0, 8)}...{data.recipientWalletAddress.slice(-6)}
                        </span>
                        <button type="button" onClick={() => handleCopy(data.recipientWalletAddress!, 'ví người nhận')} className="p-0.5 hover:bg-muted rounded">
                          <Copy className="w-3 h-3 text-muted-foreground" />
                        </button>
                      </div>
                    )}
                  </>
                )}

                {/* Message */}
                {data.message && (
                  <div className="flex items-start gap-2">
                    <MessageCircle className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                    <span className={`${selectedTheme.textColor} w-auto shrink-0 text-sm font-medium`}>Lời nhắn:</span>
                    <CollapsibleGiftMessage onExpandedChange={setMessageExpanded} key={`${data.id}:${isOpen}`} message={data.message} className={`${selectedTheme.textColor} flex-1 min-w-0 text-sm`} />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-x-3">
                {/* Time */}
                <div className="flex items-center gap-1.5 min-w-0 py-1">
                  <Clock className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                  <span className={`${selectedTheme.textColor} w-auto shrink-0 text-xs font-medium whitespace-nowrap`}>{t('timeLabel')}:</span>
                  <span className={`${selectedTheme.textColor} text-xs whitespace-nowrap truncate min-w-0`}>
                    {format(new Date(data.createdAt), 'dd/MM/yyyy HH:mm:ss', { locale: dateLocale })}
                  </span>
                </div>

                {/* Chain */}
                <div className="flex items-center gap-1.5 min-w-0 py-1">
                  <Link2 className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                  <span className={`${selectedTheme.textColor} w-auto shrink-0 text-xs font-medium whitespace-nowrap`}>Chain:</span>
                  <span className={`${selectedTheme.textColor} text-xs truncate min-w-0`}>{data.tokenSymbol === 'BTC' ? 'BTC' : 'BSC (BNB Smart Chain)'}</span>
                </div>

                {/* TX Hash */}
                <div className="flex items-center gap-1.5 min-w-0 py-1 col-span-2 border-t border-amber-100">
                  <ExternalLink className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                  <span className={`${selectedTheme.textColor} w-auto shrink-0 text-xs font-medium whitespace-nowrap`}>TX Hash:</span>
                  <div className="flex items-center gap-1 flex-1 min-w-0">
                    <a href={scanUrl} target="_blank" rel="noopener noreferrer"
                      className="text-blue-600 hover:underline font-mono text-xs truncate min-w-0">
                      {data.txHash.slice(0, 10)}...{data.txHash.slice(-8)}
                    </a>
                    <button type="button" onClick={() => handleCopy(data.txHash, 'TX Hash')} className="p-0.5 hover:bg-muted rounded">
                      <Copy className="w-3 h-3 text-muted-foreground" />
                    </button>
                  </div>
                </div>
                            </div>
</div>

              {/* Light Score */}
              {data.lightScoreEarned > 0 && (
                <div className="mt-3 py-2.5 px-4 rounded-xl" style={{ background: 'linear-gradient(135deg, #22c55e20, #10b98130)', border: '1px solid #22c55e50' }}>
                  <div className="flex items-center justify-center gap-2 text-green-700 font-semibold text-sm">
                    <Sparkles className="w-4 h-4 text-green-500" />
                    +{data.lightScoreEarned} Light Score ✨
                  </div>
                </div>
              )}

              {/* Customize Section (only in editable mode) */}
              {editable && (
                <div data-customize-section className="mt-3 space-y-3 bg-white/90 rounded-[20px] p-3 border border-amber-300/80 shadow-[0_2px_8px_rgba(180,130,40,0.08)]">
                  <CardThemeSelector
                    selectedTheme={selectedTheme}
                    selectedBgIndex={selectedBgIndex}
                    onSelectTheme={setSelectedTheme}
                    onSelectBackground={setSelectedBgIndex}
                  />
                  <CardSoundSelector
                    selectedSound={selectedSound}
                    onSelectSound={setSelectedSound}
                  />
                </div>
              )}

              {/* Footer pill */}
              <div
                className="mx-5 mt-2 rounded-full px-3 py-1 text-center border border-amber-300 shadow-sm"
                style={{ background: 'linear-gradient(180deg,#fffdf0,#fdeec3)' }}
              >
                <div className="text-sm font-extrabold" style={{ color: '#9a3412' }}>🎁 Trao sung túc – Nhận hạnh phúc 🎁</div>
              </div>

              {/* Action Buttons over the lotus scenery */}
              <div data-action-buttons className="relative mt-2 -mx-3 pb-2.5">
                <img src={RECEIPT_LOTUS_LEFT} alt="" aria-hidden="true" className="absolute left-0 bottom-0 w-[96px] pointer-events-none" style={{ filter: 'saturate(1.15)' }} />
                <img src={RECEIPT_LOTUS_RIGHT} alt="" aria-hidden="true" className="absolute right-0 bottom-0 w-[96px] pointer-events-none" style={{ filter: 'saturate(1.15)' }} />
                <img src={RECEIPT_WATER} alt="" aria-hidden="true" className="absolute left-0 right-0 bottom-0 w-full h-[30px] object-cover pointer-events-none" style={{ filter: 'saturate(1.15)' }} />
                <div className="relative z-10 mx-12 space-y-1.5">
                  <Button
                    className="w-full gap-2 rounded-full text-white font-bold text-sm h-9 border border-amber-300"
                    style={{ background: `linear-gradient(180deg, ${selectedTheme.accentColor} 0%, #065f46 60%, #064e3b 100%)`, boxShadow: '0 4px 14px rgba(4,78,59,0.40)' }}
                    onClick={handleClose}
                  >
                    <ArrowLeft className="w-5 h-5" />
                    Quay về
                  </Button>
                  <div className="flex flex-wrap items-center justify-center gap-2 -mx-6">
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs bg-white/95 text-emerald-900 font-bold rounded-full border border-amber-400 hover:bg-amber-50" onClick={handleSaveImage} disabled={isSaving}>
                      <Camera className="w-3.5 h-3.5" />
                      {isSaving ? 'Đang lưu...' : 'Lưu hình'}
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs bg-white/95 text-emerald-900 font-bold rounded-full border border-amber-400 hover:bg-amber-50" onClick={handleShareLink}>
                      <Share2 className="w-3.5 h-3.5" />
                      Chia sẻ
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs bg-white/95 text-emerald-900 font-bold rounded-full border border-amber-400 hover:bg-amber-50" onClick={() => handleCopy(data.txHash, 'TX Hash')}>
                      <Copy className="w-3.5 h-3.5" />
                      Copy TX
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs bg-white/95 text-emerald-900 font-bold rounded-full border border-amber-400 hover:bg-amber-50" onClick={handlePostToProfile} disabled={isPosting}>
                      <Megaphone className="w-3.5 h-3.5" />
                      {isPosting ? 'Đang đăng...' : 'Đăng Profile'}
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs bg-white/95 text-emerald-900 font-bold rounded-full border border-amber-400 hover:bg-amber-50" onClick={handleSendMessage} disabled={isSendingMsg}>
                      <MessageSquare className="w-3.5 h-3.5" />
                      Gửi tin nhắn
                    </Button>
                  </div>
                  <div className="text-center text-xs font-medium pt-1" style={{ color: '#065f46' }}>
                    🌟 FUN Profile • Mạnh Thường Quân 🌟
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
