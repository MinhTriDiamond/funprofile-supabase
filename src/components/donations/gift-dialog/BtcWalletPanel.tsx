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

/**
 * Công tắc nút "Gửi bằng MetaMask" - tạm tắt 21/12/2026 theo quyết định của Trí:
 * phần gửi Bitcoin của MetaMask đang lỗi phía ví (gửi tay báo "Transaction error",
 * bấm nút trong app ví không mở). Giữ nguyên toàn bộ mã gửi phía sau công tắc này,
 * đường QR và sao chép địa chỉ là đường chính. MetaMask sửa xong thì đổi thành true.
 */
const ENABLE_METAMASK_BTC_SEND = false;

interface BtcWalletPanelProps {
  bip21Url: string;
  recipientAddress: string;
  amount: string;
  pollingStatus: 'idle' | 'polling' | 'found' | 'timeout';
  txid: string | null;
  onCancel: () => void;
  /** MetaMask đã phát sóng giao dịch: báo txid lên hộp tặng quà để ghi nhận ngay. */
  onMetaMaskTxid?: (txid: string) => void;
}

export function BtcWalletPanel({
  bip21Url,
  recipientAddress,
  amount,
  pollingStatus,
  txid,
  onCancel,
  onMetaMaskTxid,
}: BtcWalletPanelProps) {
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
      toast.success('MetaMask đã gửi giao dịch Bitcoin. Đang ghi nhận món quà...');
      onMetaMaskTxid?.(sentTxid);
    } catch (err) {
      const message = err instanceof MetaMaskSendError
        ? err.message
        : 'MetaMask chưa gửi được giao dịch. Bạn có thể thử lại, hoặc quét QR / sao chép địa chỉ bên dưới để gửi bằng ví khác.';
      setMetaMaskError(message);
    } finally {
      setMetaMaskSending(false);
    }
  };

  const handleCopy = (text: string, label: string) => {
    copyToClipboard(text);
    toast.success(`Đã sao chép ${label}`);
  };

  const handleTryOpenWallet = () => {
    const before = Date.now();
    try { window.location.href = bip21Url; } catch { /* ignore */ }
    // Nếu sau 900ms vẫn ở trang → không có app ví BTC → gợi ý cài
    setTimeout(() => {
      if (document.visibilityState === 'visible' && Date.now() - before < 1500) {
        toast.info('Chưa thấy ví BTC native. Hãy cài Trust Wallet, Bitget hoặc Xverse rồi thử lại.');
      }
    }, 900);
  };

  if (pollingStatus === 'found') {
    return (
      <div className="text-center space-y-3 py-4">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
        <p className="text-sm font-semibold text-emerald-700">Đã phát hiện giao dịch BTC!</p>
        {txid && !txid.startsWith('btc-manual') && (
          <a
            href={`https://mempool.space/tx/${txid}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-mono text-primary hover:underline flex items-center justify-center gap-1"
          >
            {txid.slice(0, 16)}... <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 py-2">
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
            {metaMaskSending ? 'Đang chờ bạn duyệt trong MetaMask...' : `Gửi ${amount} BTC bằng MetaMask`}
          </Button>
          <p className="text-[11px] text-center text-muted-foreground">
            MetaMask sẽ hiện cửa sổ duyệt gửi. Hãy kiểm tra đúng địa chỉ nhận và số lượng trước khi duyệt.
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
        {isMobile
          ? 'Quét QR hoặc nhấn "Mở ví BTC" bên dưới'
          : 'Quét QR bằng ví BTC trên điện thoại (Trust, Bitget, Xverse, Muun…)'}
      </p>

      {/* Address + Amount copy */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 border">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-muted-foreground mb-0.5">Địa chỉ nhận</p>
            <p className="text-xs font-mono break-all">{recipientAddress}</p>
          </div>
          <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => handleCopy(recipientAddress, 'địa chỉ')}>
            <Copy className="w-3.5 h-3.5" />
          </Button>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 border">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-muted-foreground mb-0.5">Số lượng</p>
            <p className="text-xs font-mono">{amount} BTC</p>
          </div>
          <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => handleCopy(amount, 'số lượng')}>
            <Copy className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Action buttons — "Mở ví BTC" chỉ trên mobile để tránh MetaMask cướp protocol */}
      <div className="flex gap-2">
        {isMobile && (
          <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={handleTryOpenWallet}>
            <ExternalLink className="w-3.5 h-3.5" />
            Mở ví BTC
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          className={isMobile ? 'flex-1 gap-1.5' : 'flex-1 gap-1.5'}
          onClick={() => handleCopy(bip21Url, 'BIP21 URL')}
        >
          <Copy className="w-3.5 h-3.5" />
          Copy link
        </Button>
        {!isMobile && (
          <Button
            variant="outline"
            size="sm"
            className="flex-1 gap-1.5"
            onClick={() => handleCopy(recipientAddress, 'địa chỉ')}
          >
            <Copy className="w-3.5 h-3.5" />
            Copy địa chỉ
          </Button>
        )}
      </div>

      {/* Wallet compatibility note - mobile only */}
      <div className="sm:hidden space-y-1 p-2 rounded-lg bg-muted/50 border text-[10px]">
        <p className="text-emerald-700">✅ Trust Wallet, Bitget Wallet, Xverse: Hỗ trợ BTC native</p>
      </div>

      {/* Polling status */}
      <div className="space-y-2 py-1">
        {pollingStatus === 'polling' && (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 border border-amber-200 w-full justify-center">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span className="text-xs text-amber-700 font-medium">Đang chờ giao dịch trên blockchain...</span>
          </div>
        )}
        {pollingStatus === 'timeout' && (
          <div className="text-center space-y-2 w-full">
            <div className="flex items-center justify-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <span className="text-xs text-amber-700">Chưa phát hiện giao dịch sau 20 phút</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={onCancel}>
                Hủy
              </Button>
            </div>
          </div>
        )}

        {/* Hành động luôn khả dụng */}
        {pollingStatus !== 'timeout' && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={onCancel}>
              Huỷ
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
