/**
 * BtcWalletPanel — Panel hướng dẫn gửi BTC native
 * Desktop: ưu tiên QR + copy (KHÔNG auto deep-link để tránh MetaMask cướp protocol).
 * Mobile: có nút "Mở ví BTC" deep-link `bitcoin:` cho ví native (Trust/Bitget/Xverse).
 */

import { useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/button';
import { Copy, ExternalLink, Loader2, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { copyToClipboard } from '@/utils/clipboard';
import { toast } from 'sonner';
import { detectBtcAddressType } from "@/lib/btc/addressNormalize";
import { useLanguage } from '@/i18n/LanguageContext';

interface BtcWalletPanelProps {
  bip21Url: string;
  recipientAddress: string;
  amount: string;
  pollingStatus: 'idle' | 'polling' | 'found' | 'timeout';
  txid: string | null;
  onCancel: () => void;
}

function detectAddressKind(addr: string): { label: string; isNative: boolean } {
  // Không lowercase địa chỉ: legacy Base58 case-SENSITIVE. Chỉ so prefix case-insensitive.
  switch (detectBtcAddressType(addr)) {
    case 'p2tr': return { label: 'Taproot (bc1p…)', isNative: true };
    case 'p2wpkh': return { label: 'SegWit (bc1q…)', isNative: true };
    case 'segwit': return { label: 'SegWit (bc1…)', isNative: true };
    case 'p2sh': return { label: 'P2SH (3…)', isNative: true };
    case 'p2pkh': return { label: 'Legacy (1…)', isNative: true };
    default: return { label: 'BTC', isNative: false };
  }
}

export function BtcWalletPanel({
  bip21Url,
  recipientAddress,
  amount,
  pollingStatus,
  txid,
  onCancel,
}: BtcWalletPanelProps) {
  const { language } = useLanguage();
  const isMobile = useMemo(
    () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent),
    [],
  );
  const kind = useMemo(() => detectAddressKind(recipientAddress), [recipientAddress]);

  const handleCopy = (text: string, label: string) => {
    copyToClipboard(text);
    toast.success(language === 'vi' ? `Đã sao chép ${label}` : `Copied ${label}`);
  };

  const handleTryOpenWallet = () => {
    const before = Date.now();
    try { window.location.href = bip21Url; } catch { /* ignore */ }
    // Nếu sau 900ms vẫn ở trang → không có app ví BTC → gợi ý cài
    setTimeout(() => {
      if (document.visibilityState === 'visible' && Date.now() - before < 1500) {
        toast.info(language === 'vi' ? 'Chưa thấy ví BTC native. Hãy cài Trust Wallet, Bitget hoặc Xverse rồi thử lại.' : 'No native BTC wallet found. Please install Trust Wallet, Bitget, or Xverse and try again.');
      }
    }, 900);
  };

  if (pollingStatus === 'found') {
    return (
      <div className="text-center space-y-3 py-4">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
        <p className="text-sm font-semibold text-emerald-700">{language === 'vi' ? 'Đã phát hiện giao dịch BTC!' : 'BTC transaction detected!'}</p>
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
      {/* Cảnh báo MetaMask không hỗ trợ BTC native */}
      {kind.isNative && (
        <div className="flex items-start gap-2 p-2 rounded-lg bg-amber-50 border border-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-800 leading-snug">
            {language === 'vi' ? <>Địa chỉ <span className="font-mono">{kind.label}</span> là BTC native.
            <b> MetaMask không gửi được</b> — hãy dùng ví Bitcoin native
            (Trust, Bitget, Xverse, Muun…) hoặc gửi <b>BTCB</b> trên mạng BSC.</> : <>The <span className="font-mono">{kind.label}</span> address is native BTC.
            <b> MetaMask cannot send it</b> — please use a native Bitcoin wallet
            (Trust, Bitget, Xverse, Muun…) or send <b>BTCB</b> on the BSC network.</>}
          </p>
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
          ? (language === 'vi' ? 'Quét QR hoặc nhấn "Mở ví BTC" bên dưới' : 'Scan the QR code or tap "Open BTC wallet" below')
          : (language === 'vi' ? 'Quét QR bằng ví BTC trên điện thoại (Trust, Bitget, Xverse, Muun…)' : 'Scan the QR code with a BTC wallet on your phone (Trust, Bitget, Xverse, Muun…)')}
      </p>

      {/* Address + Amount copy */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 border">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-muted-foreground mb-0.5">{language === 'vi' ? 'Địa chỉ nhận' : 'Recipient address'}</p>
            <p className="text-xs font-mono break-all">{recipientAddress}</p>
          </div>
          <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => handleCopy(recipientAddress, language === 'vi' ? 'địa chỉ' : 'address')}>
            <Copy className="w-3.5 h-3.5" />
          </Button>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 border">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-muted-foreground mb-0.5">{language === 'vi' ? 'Số lượng' : 'Amount'}</p>
            <p className="text-xs font-mono">{amount} BTC</p>
          </div>
          <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => handleCopy(amount, language === 'vi' ? 'số lượng' : 'amount')}>
            <Copy className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Action buttons — "Mở ví BTC" chỉ trên mobile để tránh MetaMask cướp protocol */}
      <div className="flex gap-2">
        {isMobile && (
          <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={handleTryOpenWallet}>
            <ExternalLink className="w-3.5 h-3.5" />
            {language === 'vi' ? 'Mở ví BTC' : 'Open BTC wallet'}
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
            onClick={() => handleCopy(recipientAddress, language === 'vi' ? 'địa chỉ' : 'address')}
          >
            <Copy className="w-3.5 h-3.5" />
            {language === 'vi' ? 'Copy địa chỉ' : 'Copy address'}
          </Button>
        )}
      </div>

      {/* Wallet compatibility note - mobile only */}
      <div className="sm:hidden space-y-1 p-2 rounded-lg bg-muted/50 border text-[10px]">
        <p className="text-emerald-700">{language === 'vi' ? '✅ Trust Wallet, Bitget Wallet, Xverse: Hỗ trợ BTC native' : '✅ Trust Wallet, Bitget Wallet, Xverse: support native BTC'}</p>
        <p className="text-amber-700">{language === 'vi' ? '⚠️ MetaMask mobile: Dùng BTCB (mạng BSC) để giao dịch' : '⚠️ MetaMask mobile: use BTCB (BSC network) instead'}</p>
      </div>

      {/* Polling status */}
      <div className="space-y-2 py-1">
        {pollingStatus === 'polling' && (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 border border-amber-200 w-full justify-center">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span className="text-xs text-amber-700 font-medium">{language === 'vi' ? 'Đang chờ giao dịch trên blockchain...' : 'Waiting for the transaction on the blockchain...'}</span>
          </div>
        )}
        {pollingStatus === 'timeout' && (
          <div className="text-center space-y-2 w-full">
            <div className="flex items-center justify-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <span className="text-xs text-amber-700">{language === 'vi' ? 'Chưa phát hiện giao dịch sau 20 phút' : 'No transaction detected after 20 minutes'}</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={onCancel}>
                {language === 'vi' ? 'Hủy' : 'Cancel'}
              </Button>
            </div>
          </div>
        )}

        {/* Hành động luôn khả dụng */}
        {pollingStatus !== 'timeout' && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={onCancel}>
              {language === 'vi' ? 'Huỷ' : 'Cancel'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
