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
  Share2, Megaphone, MessageSquare, ArrowLeft,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import coverParadiseB64 from '@/assets/profile/cover-paradise.b64.txt?raw';
const COVER_PARADISE = `data:image/webp;base64,${coverParadiseB64}`;
import receiptTopB64 from '@/assets/donations/receipt-top.b64.txt?raw';
import receiptBottomB64 from '@/assets/donations/receipt-bottom.b64.txt?raw';
const RECEIPT_TOP = `data:image/webp;base64,${receiptTopB64}`;
const RECEIPT_BOTTOM = `data:image/webp;base64,${receiptBottomB64}`;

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
  const { t, language } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isSaving, setIsSaving] = useState(false);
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
    toast.success(language === 'vi' ? `Đã copy ${label}` : `Copied ${label}`);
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
      toast.success(language === 'vi' ? 'Đã lưu hình ảnh!' : 'Image saved!');
    } catch (err) {
      console.error('Save image error:', err);
      toast.error(language === 'vi' ? 'Không thể lưu hình ảnh' : 'Could not save the image');
    } finally {
      setIsSaving(false);
    }
  };

  const handleShareLink = () => {
    const url = `${window.location.origin}/donations?tx=${data.txHash}`;
    navigator.clipboard.writeText(url);
    toast.success(language === 'vi' ? 'Đã copy link card chúc mừng!' : 'Celebration card link copied!');
  };

  const handlePostToProfile = async () => {
    setIsPosting(true);
    try {
      const content = language === 'vi'
        ? `🎁 Đã tặng ${Number(data.amount).toLocaleString()} ${data.tokenSymbol} cho @${data.recipientUsername}!\n\n${data.message ? `"${data.message}"\n\n` : ''}#FUNProfile #ManhThuongQuan #TangThuong`
        : `🎁 Gifted ${Number(data.amount).toLocaleString()} ${data.tokenSymbol} to @${data.recipientUsername}!\n\n${data.message ? `"${data.message}"\n\n` : ''}#FUNProfile #GenerousGiver #GiftGiving`;

      const { error } = await supabase.functions.invoke('create-post', {
        body: { content, media_urls: [], visibility: 'public' },
      });

      if (error) throw error;
      toast.success(language === 'vi' ? 'Đã đăng lên trang cá nhân! 🎉' : 'Posted to your profile! 🎉');
    } catch (err) {
      console.error('Post error:', err);
      toast.error(language === 'vi' ? 'Không thể đăng bài. Vui lòng thử lại.' : 'Could not post. Please try again.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleSendMessage = async () => {
    setIsSendingMsg(true);
    try {
      toast.success(language === 'vi' ? 'Tin nhắn đã được gửi tự động khi tặng quà! 💬' : 'The message was sent automatically with your gift! 💬');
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
        <DialogContent className="w-[95vw] max-w-lg p-0 overflow-hidden border-0 bg-transparent shadow-none [&>button]:hidden max-h-[96dvh] overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
          <div
            ref={cardRef}
            className="relative rounded-2xl overflow-hidden"
            style={{ background: 'linear-gradient(135deg, #34d399, #10b981)' }}
          >
            {/* RICH Text Overlay moved to fixed layer above */}
            {/* Border glow */}
            <div
              className="absolute inset-0 rounded-2xl pointer-events-none"
              style={{
                border: '3px solid #10b981',
                boxShadow: '0 0 30px rgba(16,185,129,0.4), inset 0 0 30px rgba(16,185,129,0.1)',
              }}
            />

            {/* Sparkles */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              {[...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="absolute animate-sparkle-float"
                  style={{
                    left: `${10 + i * 15}%`,
                    top: `${Math.random() * 25}%`,
                    animationDelay: `${i * 0.4}s`,
                  }}
                >
                  <Sparkles className="w-4 h-4" style={{ color: selectedTheme.accentColor }} />
                </div>
              ))}
            </div>

            {/* Content */}
            <div className="relative p-5 text-center">
              {/* Header */}
              <div className="mb-3 flex flex-col items-center -mx-5 -mt-5">
                <div className="relative w-full">
                  <img src={RECEIPT_TOP} alt="" className="w-full h-40 object-cover object-top" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-emerald-950/70 to-transparent pt-8 pb-2 px-3">
                    <div className="text-white font-extrabold text-lg drop-shadow">{language === 'vi' ? 'FUN Profile – Biên Nhận Tặng' : 'FUN Profile – Gift Receipt'}</div>
                    <div className="text-amber-200 text-xs font-semibold">#{data.id.slice(0,18)}</div>
                  </div>
                </div>
                <div className="mx-3 mt-3 w-[calc(100%-24px)] rounded-full bg-gradient-to-r from-emerald-800 via-emerald-600 to-emerald-800 border-2 border-amber-300 px-4 py-2.5 shadow-lg">
                  <div className="text-amber-200 font-extrabold text-base leading-snug">{language === 'vi' ? '🎁 QUÀ TẶNG TỪ CHA VŨ TRỤ VÀ BÉ ANGEL CAMLY' : '🎁 GIFTS FROM FATHER UNIVERSE & ANGEL CAMLY'}</div>
                  <div className="text-emerald-50 text-xs font-semibold mt-0.5">{language === 'vi' ? '♡ Trao yêu thương – Nhận năng lượng ♡' : '♡ Give love – Receive energy ♡'}</div>
                </div>
                <div className="mt-3 flex items-start justify-center gap-3 w-full px-3">
                  <div className="flex flex-col items-center w-28">
                    <Avatar className="w-16 h-16 ring-4 ring-amber-300 shadow-lg"><AvatarImage src={data.senderAvatarUrl || undefined} /><AvatarFallback className="bg-emerald-700 text-white font-bold">{data.senderUsername[0]?.toUpperCase()}</AvatarFallback></Avatar>
                    <div className="mt-1 font-bold text-emerald-900 text-sm leading-tight">{data.senderDisplayName || data.senderUsername}</div>
                    <div className="text-emerald-700 text-xs">@{data.senderUsername}</div>
                  </div>
                  <div className="text-4xl mt-4">🎁</div>
                  <div className="flex flex-col items-center w-28">
                    <Avatar className="w-16 h-16 ring-4 ring-amber-300 shadow-lg"><AvatarImage src={data.recipientAvatarUrl || undefined} /><AvatarFallback className="bg-emerald-700 text-white font-bold">{data.recipientUsername[0]?.toUpperCase()}</AvatarFallback></Avatar>
                    <div className="mt-1 font-bold text-emerald-900 text-sm leading-tight">{data.recipientDisplayName || data.recipientUsername}</div>
                    <div className="text-emerald-700 text-xs">@{data.recipientUsername}</div>
                  </div>
                </div>
              </div>

              {/* Amount */}
              <div
                className="my-4 py-3 px-5 rounded-full border-2 border-amber-300"
                style={{
                  background: 'linear-gradient(90deg,#065f46,#059669,#065f46)',
                  boxShadow: `0 4px 20px ${selectedTheme.accentColor}50`,
                }}
              >
                <div className="text-3xl font-extrabold text-amber-200 mb-1" style={{ textShadow: '0 2px 10px rgba(0,0,0,0.3)' }}>
                  {Number(data.amount).toLocaleString()} {data.tokenSymbol}
                </div>
                <div className="text-sm text-white/80">
                  {language === 'vi' ? '🎁 Trao sung túc – Nhận hạnh phúc 🎁' : '🎁 Give abundance – Receive happiness 🎁'}
                </div>
              </div>

              {/* Details card */}
              <div className={`bg-white/80 backdrop-blur-sm rounded-xl p-4 space-y-2.5 text-left border shadow-lg ${selectedTheme.borderColor}`}>
                {/* Sender */}
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                  <span className={`${selectedTheme.textColor} w-20 text-sm font-medium`}>{language === 'vi' ? 'Người tặng:' : 'Sender:'}</span>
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
                    <button type="button" onClick={() => handleCopy(data.senderWalletAddress!, language === 'vi' ? 'ví người gửi' : 'sender wallet')} className="p-0.5 hover:bg-muted rounded">
                      <Copy className="w-3 h-3 text-muted-foreground" />
                    </button>
                  </div>
                )}

                {/* Recipient(s) */}
                {data.multiRecipients && data.multiRecipients.length > 0 ? (
                  <>
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                      <span className={`${selectedTheme.textColor} text-sm font-medium`}>{language === 'vi' ? 'Người nhận' : 'Recipients'} ({data.multiRecipients.filter(r => r.success).length}/{data.multiRecipients.length}):</span>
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
                            <span className="text-red-500 text-xs ml-auto">❌ {r.error || (language === 'vi' ? 'Thất bại' : 'Failed')}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                      <span className={`${selectedTheme.textColor} w-20 text-sm font-medium`}>{language === 'vi' ? 'Người nhận:' : 'Recipient:'}</span>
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
                        <button type="button" onClick={() => handleCopy(data.recipientWalletAddress!, language === 'vi' ? 'ví người nhận' : 'recipient wallet')} className="p-0.5 hover:bg-muted rounded">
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
                    <span className={`${selectedTheme.textColor} w-20 text-sm font-medium`}>{language === 'vi' ? 'Lời nhắn:' : 'Message:'}</span>
                    <CollapsibleGiftMessage key={`${data.id}:${isOpen}`} message={data.message} className={`${selectedTheme.textColor} flex-1 min-w-0 text-sm`} />
                  </div>
                )}

                {/* Time */}
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                  <span className={`${selectedTheme.textColor} w-20 text-sm font-medium`}>{t('timeLabel')}:</span>
                  <span className={`${selectedTheme.textColor} text-sm`}>
                    {format(new Date(data.createdAt), 'dd/MM/yyyy HH:mm:ss', { locale: dateLocale })}
                  </span>
                </div>

                {/* Chain */}
                <div className="flex items-center gap-2">
                  <Link2 className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                  <span className={`${selectedTheme.textColor} w-20 text-sm font-medium`}>Chain:</span>
                  <span className={`${selectedTheme.textColor} text-sm`}>{data.tokenSymbol === 'BTC' ? 'BTC' : 'BSC (BNB Smart Chain)'}</span>
                </div>

                {/* TX Hash */}
                <div className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 flex-shrink-0" style={{ color: selectedTheme.accentColor }} />
                  <span className={`${selectedTheme.textColor} w-20 text-sm font-medium`}>TX Hash:</span>
                  <div className="flex items-center gap-1 flex-1 min-w-0">
                    <a href={scanUrl} target="_blank" rel="noopener noreferrer"
                      className="text-blue-600 hover:underline font-mono text-xs truncate">
                      {data.txHash.slice(0, 10)}...{data.txHash.slice(-8)}
                    </a>
                    <button type="button" onClick={() => handleCopy(data.txHash, 'TX Hash')} className="p-0.5 hover:bg-muted rounded">
                      <Copy className="w-3 h-3 text-muted-foreground" />
                    </button>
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
                <div data-customize-section className="mt-4 space-y-3 bg-white/60 backdrop-blur-sm rounded-xl p-3 border border-border">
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

              {/* Action Buttons */}
              <div data-action-buttons className="mt-4 space-y-2">
                <Button size="sm" className="w-full gap-2 text-sm font-bold" style={{ background: `linear-gradient(135deg, ${selectedTheme.accentColor}, ${selectedTheme.accentColor}cc)` }} onClick={handleClose}>
                  <ArrowLeft className="w-4 h-4" />
                  {language === 'vi' ? 'Quay về' : 'Go back'}
                </Button>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={handleSaveImage} disabled={isSaving}>
                    <Camera className="w-3.5 h-3.5" />
                    {isSaving ? (language === 'vi' ? 'Đang lưu...' : 'Saving...') : (language === 'vi' ? 'Lưu hình' : 'Save image')}
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={handleShareLink}>
                    <Share2 className="w-3.5 h-3.5" />
                    {language === 'vi' ? 'Chia sẻ' : 'Share'}
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => handleCopy(data.txHash, 'TX Hash')}>
                    <Copy className="w-3.5 h-3.5" />
                    Copy TX
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={handlePostToProfile} disabled={isPosting}>
                    <Megaphone className="w-3.5 h-3.5" />
                    {isPosting ? (language === 'vi' ? 'Đang đăng...' : 'Posting...') : (language === 'vi' ? 'Đăng Profile' : 'Post to Profile')}
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={handleSendMessage} disabled={isSendingMsg}>
                    <MessageSquare className="w-3.5 h-3.5" />
                    {language === 'vi' ? 'Gửi tin nhắn' : 'Send message'}
                  </Button>
                </div>
              </div>

              <img src={RECEIPT_BOTTOM} alt="" className="w-full h-28 object-cover object-bottom rounded-b-xl mt-3" />
              {/* Footer */}
              <div className={`mt-3 text-xs font-medium ${selectedTheme.textColor}`}>
                {language === 'vi' ? '🌟 FUN Profile • Mạnh Thường Quân 🌟' : '🌟 FUN Profile • Generous Giver 🌟'}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
