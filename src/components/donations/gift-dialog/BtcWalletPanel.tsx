/**
 * BtcWalletPanel — Panel gửi BTC native
 * Desktop có MetaMask Bitcoin: nút "Gửi bằng MetaMask" (ví tự ký và phát sóng),
 * QR + copy vẫn giữ làm đường dự phòng (KHÔNG auto deep-link để tránh cướp protocol).
 * Mobile: có nút "Mở ví BTC" deep-link `bitcoin:` cho ví native (Trust/Bitget/Xverse).
 */

import { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/button';
import { Copy, ExternalLink, Loader2, CheckCircle2, Clock, Wallet } from 'lucide-react';
import { copyToClipboard } from '@/utils/clipboard';
import { toast } from 'sonner';
import { detectMetaMaskBitcoin, sendBtcWithMetaMask, MetaMaskSendError } from '@/lib/btc/metamaskBitcoin';
import { useLanguage } from '@/i18n/LanguageContext';
import type { BtcGiftIntentUiState } from '@/hooks/useBtcGiftIntent';

/**
 * Công tắc nút "Gửi bằng MetaMask" - vòng #23 lớp 1:
 * mã gửi đã rà soát đúng chuẩn sats-connect sendTransfer (satoshi nguyên).
 * Lần test 21/12/2026 thất bại nhiều khả năng do số dư ví không đủ
 * (khoảng 885 satoshi so với món test 2.000 satoshi), chưa chứng minh nút hỏng.
 * Test preview 22/12/2026 đạt cả hai đường: sao chép địa chỉ
 * 0,00002 BTC và nút gửi MetaMask 0,000025 BTC đều ghi nhận pending,
 * nút nhanh hơn sao chép. Nút chính thức bật trên production từ
 * vòng #23 lớp 1.
 * Host preview của Cloudflare Pages có dạng
 * <8 ký tự hex>.funprofile-supabase.pages.dev; host production
 * funprofile-supabase.pages.dev (không có nhãn hash) KHÔNG được khớp,
 * nên không dùng endsWith('.pages.dev').
 */
const ENABLE_METAMASK_BTC_SEND_PRODUCTION = true;
const PREVIEW_HOST_PATTERN = /^[0-9a-f]{8}\.funprofile-supabase\.pages\.dev$/;
const IS_PREVIEW_HOST =
  typeof window !== 'undefined' && PREVIEW_HOST_PATTERN.test(window.location.hostname);
const ENABLE_METAMASK_BTC_SEND = ENABLE_METAMASK_BTC_SEND_PRODUCTION || IS_PREVIEW_HOST;

/**
 * Vòng #27 lớp 2: dòng trạng thái máy chủ từ phiếu ý định tặng quà.
 * Khóa i18n theo đúng mẫu btcPanel* hiện có; khi khóa chưa có trong
 * tệp ngôn ngữ (t trả lại chính khóa) thì hiện dự phòng song ngữ
 * Việt - Anh để không bao giờ hiện khóa thô lên giao diện.
 */
const BTC_INTENT_STATUS_TEXT: Partial<Record<BtcGiftIntentUiState, { key: string; fallback: string }>> = {
  creating: { key: 'btcIntentCreating', fallback: 'Phiếu tặng quà đã sẵn sàng - Your gift slip is ready' },
  awaiting: { key: 'btcIntentAwaiting', fallback: 'Gửi xong thiệp sẽ hiện ngay tại đây - Your gift card will appear here right after you send' },
  detected: { key: 'btcIntentDetected', fallback: 'Đã thấy giao dịch của bạn - Your transaction has been seen' },
  pending: { key: 'btcIntentPending', fallback: 'Đã ghi nhận món quà của bạn - Your gift has been recorded' },
  confirmed: { key: 'btcIntentConfirmed', fallback: 'Giao dịch đã đủ xác nhận - Transaction confirmed' },
  credited: { key: 'btcIntentCredited', fallback: 'Quà đã được ghi chính thức - Your gift has been officially recorded' },
  ambiguous: { key: 'btcIntentAmbiguous', fallback: 'Đã thấy giao dịch của bạn, bạn không cần gửi lại - Your transaction has been seen, please do not send again' },
  expired: { key: 'btcIntentExpired', fallback: 'Phiếu tặng quà này đã khép lại, giao dịch tới muộn vẫn được đối chiếu - This gift slip has closed; a late transaction is still reconciled' },
};

function BtcIntentStatusLine({ intentStatus }: { intentStatus?: BtcGiftIntentUiState | null }) {
  const { t } = useLanguage();
  if (!intentStatus) return null;
  const entry = BTC_INTENT_STATUS_TEXT[intentStatus];
  // idle / unavailable: ẩn hẳn, đường lớp 1 tự hiện trạng thái của nó,
  // không làm user hoang mang khi lớp 2 chưa khả dụng.
  if (!entry) return null;
  const translated = t(entry.key);
  const text = translated && translated !== entry.key ? translated : entry.fallback;
  const done = intentStatus === 'confirmed' || intentStatus === 'credited';
  return (
    <div className={`flex items-center gap-2 p-2 rounded-lg border w-full justify-center ${done ? 'bg-emerald-50 border-emerald-200' : 'bg-sky-50 border-sky-200'}`}>
      {done
        ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
        : <Loader2 className="w-4 h-4 animate-spin text-sky-500 shrink-0" />}
      <span className={`text-xs font-medium text-center ${done ? 'text-emerald-700' : 'text-sky-700'}`}>{text}</span>
    </div>
  );
}

interface BtcWalletPanelProps {
  bip21Url: string;
  recipientAddress: string;
  amount: string;
  pollingStatus: 'idle' | 'polling' | 'found' | 'timeout' | 'error';
  /** Quét lại ngay khi lỗi phát hiện hoặc hết hạn: đặt lại đồng hồ quét. */
  onRescan?: () => void;
  txid: string | null;
  onCancel: () => void;
  /** MetaMask đã phát sóng giao dịch: báo txid lên hộp tặng quà để ghi nhận ngay. */
  onMetaMaskTxid?: (txid: string) => void;
  /**
   * Giao dịch đã phát hiện nhưng ghi nhận thất bại: txid của giao dịch
   * đã trả. Khi có giá trị này panel ẩn toàn bộ hành động gửi (QR,
   * MetaMask, mở ví, sao chép) để tránh trả lần hai, chỉ hiện txid và
   * nút thử ghi nhận lại.
   */
  recordErrorTxid?: string | null;
  /** Thử ghi nhận lại giao dịch recordErrorTxid (không gửi lại tiền). */
  onRecordRetry?: () => void;
  /**
   * Vòng #27 lớp 2: trạng thái phiếu ý định tặng quà phía máy chủ.
   * Tùy chọn: không truyền thì panel chạy nguyên đường lớp 1.
   */
  intentStatus?: BtcGiftIntentUiState | null;
  /**
   * Số dư địa chỉ BTC trên hồ sơ không đủ: hướng dẫn rõ chuyển đúng
   * tài khoản MetaMask có BTC hoặc sao chép địa chỉ gửi ví ngoài.
   * Chưa phê duyệt trong ví thì chưa có giao dịch, chưa có thiệp.
   */
  senderBalanceInsufficient?: boolean;
}

/** Vòng #31: Blockstream là explorer Bitcoin duy nhất phía người dùng,
 * mở thẻ mới, TXID 64 ký tự hex mới tạo link, kèm sao chép TXID.
 * Trí quyết 25/12 bỏ hẳn link mempool vì trang mở trắng ở máy Trí.
 * API và websocket mempool phía sau vẫn là nguồn dữ liệu, không phải link. */
export function BtcExplorerLinks({ txid }: { txid: string }) {
  const { t } = useLanguage();
  if (!/^[0-9a-fA-F]{64}$/.test(txid)) {
    return <span className="text-xs font-mono text-muted-foreground">{txid.slice(0, 16)}...</span>;
  }
  return (
    <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
      <a href={`https://blockstream.info/tx/${txid}`} target="_blank" rel="noopener noreferrer"
        className="text-xs font-mono text-primary hover:underline flex items-center gap-1">
        {txid.slice(0, 16)}... <ExternalLink className="w-3 h-3" />
      </a>
      <button type="button" className="text-xs text-primary hover:underline flex items-center gap-1"
        onClick={() => { copyToClipboard(txid); toast.success(t('btcPanelCopied') + ' TXID'); }}>
        <Copy className="w-3 h-3" /> TXID
      </button>
    </span>
  );
}

export function BtcWalletPanel({
  bip21Url,
  recipientAddress,
  amount,
  pollingStatus,
  txid,
  onCancel,
  onRescan,
  onMetaMaskTxid,
  recordErrorTxid,
  onRecordRetry,
  intentStatus,
  senderBalanceInsufficient,
}: BtcWalletPanelProps) {
  const { t } = useLanguage();
  const isMobile = useMemo(
    () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent),
    [],
  );
  const [metaMaskAvailable, setMetaMaskAvailable] = useState(false);
  const [metaMaskSending, setMetaMaskSending] = useState(false);
  const [metaMaskError, setMetaMaskError] = useState<string | null>(null);

  useEffect(() => {
    if (!ENABLE_METAMASK_BTC_SEND || isMobile) return;
    let cancelled = false;
    detectMetaMaskBitcoin().then((available) => {
      if (!cancelled) setMetaMaskAvailable(available);
    }).catch(() => { /* không dò được thì giữ đường QR/copy */ });
    return () => { cancelled = true; };
  }, [isMobile]);

  const handleSendWithMetaMask = async () => {
    if (metaMaskSending) return;
    setMetaMaskSending(true);
    setMetaMaskError(null);
    try {
      const { txid: sentTxid } = await sendBtcWithMetaMask({ recipientAddress, amountBtc: amount });
      toast.success(t('btcPanelMetaMaskSent'));
      onMetaMaskTxid?.(sentTxid);
    } catch (err) {
      const message = err instanceof MetaMaskSendError
        ? err.message
        : t('btcPanelMetaMaskFailed');
      setMetaMaskError(message);
    } finally {
      setMetaMaskSending(false);
    }
  };

  const handleCopy = (text: string, label: string) => {
    copyToClipboard(text);
    toast.success(`${t('btcPanelCopied')} ${label}`);
  };

  const handleTryOpenWallet = () => {
    const before = Date.now();
    try { window.location.href = bip21Url; } catch { /* ignore */ }
    // Nếu sau 900ms vẫn ở trang → không có app ví BTC → gợi ý cài
    setTimeout(() => {
      if (document.visibilityState === 'visible' && Date.now() - before < 1500) {
        toast.info(t('btcPanelNoNativeWallet'));
      }
    }, 900);
  };

  // Phiếu máy chủ đã confirmed / credited là món quà đã ghi nhận thật:
  // trạng thái này thắng mọi lỗi ghi nhận cũ, không bao giờ hiện lỗi đỏ
  // giả hay nút thử ghi lại. Nút thử lại chỉ cho lỗi thật chưa phân bổ.
  const intentDone = intentStatus === 'confirmed' || intentStatus === 'credited';
  if (intentDone) {
    return (
      <div className="text-center space-y-3 py-4">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
        <p className="text-sm font-semibold text-emerald-700">{t('btcPanelDetected')}</p>
        <BtcIntentStatusLine intentStatus={intentStatus} />
      </div>
    );
  }

  // Đã trả tiền, chỉ lỗi ghi nhận: tuyệt đối không hiện lại QR/nút gửi
  // (trả lần hai), chỉ hiện txid đã trả và nút thử ghi nhận lại.
  if (recordErrorTxid) {
    return (
      <div className="text-center space-y-3 py-4">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
        <p className="text-sm font-semibold text-emerald-700">{t('btcPanelDetected')}</p>
        <BtcExplorerLinks txid={recordErrorTxid} />
        <p className="text-xs text-red-700">{t('btcRecordFailed')}</p>
        <p className="text-xs font-medium text-amber-700">{t('btcRecordDoNotResend')}</p>
        {onRecordRetry && (
          <Button size="sm" className="w-full" onClick={onRecordRetry}>
            {t('btcRecordRetry')}
          </Button>
        )}
      </div>
    );
  }

  if (pollingStatus === 'found') {
    return (
      <div className="text-center space-y-3 py-4">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
        <p className="text-sm font-semibold text-emerald-700">{t('btcPanelDetected')}</p>
        {txid && !txid.startsWith('btc-manual') && (
          <BtcExplorerLinks txid={txid} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 py-2">
      {senderBalanceInsufficient && (
        <div className="p-2 rounded-lg bg-amber-50 border border-amber-200">
          <p className="text-xs text-amber-800 font-medium text-center">
            {t('btcPanelInsufficientBalanceGuide')}
          </p>
        </div>
      )}
      {/* Gửi bằng MetaMask (desktop): đường chính khi ví sẵn sàng */}
      {ENABLE_METAMASK_BTC_SEND && !isMobile && metaMaskAvailable && (
        <div className="space-y-1.5">
          <Button
            size="sm"
            className="w-full gap-1.5"
            onClick={handleSendWithMetaMask}
            disabled={metaMaskSending}
          >
            {metaMaskSending
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <Wallet className="w-4 h-4" />}
            {metaMaskSending ? t('btcPanelMetaMaskWaiting') : t('btcPanelMetaMaskSend').replace('{amount}', amount)}
          </Button>
          <p className="text-[11px] text-center text-muted-foreground">
            {t('btcPanelMetaMaskNote')}
          </p>
          {metaMaskError && (
            <p className="text-[11px] text-center text-destructive">{metaMaskError}</p>
          )}
        </div>
      )}

      {/* QR Code — desktop to hơn cho dễ quét bằng điện thoại */}
      <div className="flex justify-center">
        <div className="p-2 sm:p-3 bg-white rounded-xl border-2 border-amber-200 shadow-sm">
          <QRCodeSVG
            value={bip21Url}
            size={isMobile ? 160 : 200}
            level="H"
            includeMargin={true}
            className="w-[160px] h-[160px] sm:w-[200px] sm:h-[200px]"
          />
        </div>
      </div>

      <p className="text-xs text-center text-amber-700 font-medium">
        {isMobile ? t('btcPanelScanQrMobile') : t('btcPanelScanQrDesktop')}
      </p>

      {/* Address + Amount copy */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 border">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-muted-foreground mb-0.5">{t('btcPanelRecipientAddress')}</p>
            <p className="text-xs font-mono break-all">{recipientAddress}</p>
          </div>
          <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => handleCopy(recipientAddress, t('btcPanelRecipientAddress'))}>
            <Copy className="w-3.5 h-3.5" />
          </Button>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 border">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-muted-foreground mb-0.5">{t('btcPanelAmount')}</p>
            <p className="text-xs font-mono">{amount} BTC</p>
          </div>
          <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => handleCopy(amount, t('btcPanelAmount'))}>
            <Copy className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Action buttons — "Mở ví BTC" chỉ trên mobile để tránh MetaMask cướp protocol */}
      <div className="flex gap-2">
        {isMobile && (
          <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={handleTryOpenWallet}>
            <ExternalLink className="w-3.5 h-3.5" />
            {t('btcPanelOpenWallet')}
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          className={isMobile ? 'flex-1 gap-1.5' : 'flex-1 gap-1.5'}
          onClick={() => handleCopy(bip21Url, 'BIP21 URL')}
        >
          <Copy className="w-3.5 h-3.5" />
          {t('btcPanelCopyLink')}
        </Button>
        {!isMobile && (
          <Button
            variant="outline"
            size="sm"
            className="flex-1 gap-1.5"
            onClick={() => handleCopy(recipientAddress, t('btcPanelRecipientAddress'))}
          >
            <Copy className="w-3.5 h-3.5" />
            {t('btcPanelCopyAddress')}
          </Button>
        )}
      </div>

      {/* Wallet compatibility note - mobile only */}
      <div className="sm:hidden space-y-1 p-2 rounded-lg bg-muted/50 border text-[10px]">
        <p className="text-emerald-700">✅ {t('btcPanelWalletSupport')}</p>
      </div>

      {/* Vòng #27 lớp 2: trạng thái máy chủ (phiếu ý định tặng quà) */}
      <BtcIntentStatusLine intentStatus={intentStatus} />

      {/* Polling status */}
      <div className="space-y-2 py-1">
        {pollingStatus === 'polling' && (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 border border-amber-200 w-full justify-center">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span className="text-xs text-amber-700 font-medium">{t('btcPanelWaiting')}</span>
          </div>
        )}
        {pollingStatus === 'timeout' && (
          <div className="text-center space-y-2 w-full">
            <div className="flex items-center justify-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <span className="text-xs text-amber-700">{t('btcPanelTimeout')}</span>
            </div>
            <div className="flex gap-2">
              {onRescan && (
                <Button size="sm" className="flex-1" onClick={onRescan}>
                  {t('btcPanelRescan')}
                </Button>
              )}
              <Button variant="outline" size="sm" className="flex-1" onClick={onCancel}>
                {t('btcPanelCancel')}
              </Button>
            </div>
          </div>
        )}

        {pollingStatus === 'error' && (
          <div className="space-y-2 w-full">
            <div className="flex items-center gap-2 p-2 rounded-lg bg-red-50 border border-red-200 w-full justify-center">
              <Clock className="w-4 h-4 text-red-500" />
              <span className="text-xs text-red-700 font-medium">{t('btcPanelDetectError')}</span>
            </div>
            {onRescan && (
              <Button size="sm" className="w-full" onClick={onRescan}>
                {t('btcPanelRescan')}
              </Button>
            )}
          </div>
        )}

        {/* Hành động luôn khả dụng */}
        {pollingStatus !== 'timeout' && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={onCancel}>
              {t('btcPanelCancel')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
