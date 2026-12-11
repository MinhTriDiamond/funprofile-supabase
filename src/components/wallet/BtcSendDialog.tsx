import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useBtcBalance } from '@/hooks/useBtcBalance';
import { useTokenBalances } from '@/hooks/useTokenBalances';
import { Copy, ExternalLink, Send } from 'lucide-react';
import { toast } from 'sonner';
import { copyToClipboard } from '@/utils/clipboard';
import { useLanguage } from '@/i18n/LanguageContext';
import btcLogo from '@/assets/tokens/btc-logo.png';
import { BTC_NEW_TX_DISABLED, BTC_MAINTENANCE_MESSAGE, BTC_MAINTENANCE_DETAIL } from '@/config/btcFeature';


interface BtcSendDialogProps {
  isOpen: boolean;
  onClose: () => void;
  btcAddress: string | null;
}

export const BtcSendDialog = ({ isOpen, onClose, btcAddress }: BtcSendDialogProps) => {
  const { t } = useLanguage();
  const { balance, isLoading } = useBtcBalance(btcAddress);
  const { prices } = useTokenBalances();
  const [recipientAddress, setRecipientAddress] = useState('');
  const [amount, setAmount] = useState('');

  // Vòng #18: không dùng giá cứng 100.000 USD nữa — token-prices đã trả giá
  // BTC thật qua CoinGecko; khi chưa có giá thì hiển thị USD là null (ẩn).
  const btcPrice = prices?.BTC?.usd ?? null;
  const parsedAmount = parseFloat(amount) || 0;
  const usdValue = btcPrice !== null ? parsedAmount * btcPrice : null;
  const hasEnough = parsedAmount <= balance && parsedAmount > 0;

  const bip21Uri = useMemo(() => {
    if (!recipientAddress || !parsedAmount) return '';
    return `bitcoin:${recipientAddress}?amount=${parsedAmount}`;
  }, [recipientAddress, parsedAmount]);

  const handleOpenWallet = () => {
    if (!bip21Uri) return;
    window.location.href = bip21Uri;
  };

  const handleReopenWallet = () => {
    if (!bip21Uri) {
      toast.info(t('bsdFillFirst'));
      return;
    }
    window.location.href = bip21Uri;
  };

  const handleCopyUri = async () => {
    if (!bip21Uri) return;
    const ok = await copyToClipboard(bip21Uri);
    if (ok) toast.success(t('bsdLinkCopied'));
  };

  const handleCopyInfo = async () => {
    const text = t('bsdCopyInfo', { address: recipientAddress, amount });
    const ok = await copyToClipboard(text);
    if (ok) toast.success(t('bsdInfoCopied'));
  };

  const handleMax = () => {
    if (balance > 0) setAmount(balance.toFixed(8));
  };

  const handleReset = () => {
    setRecipientAddress('');
    setAmount('');
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) { onClose(); handleReset(); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <img src={btcLogo} alt="BTC" className="w-12 h-12 rounded-full" />
            {t('bsdTitle')}
          </DialogTitle>
        </DialogHeader>

        {BTC_NEW_TX_DISABLED && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-1">
            <p className="font-semibold text-sm">{BTC_MAINTENANCE_MESSAGE}</p>
            <p className="text-xs text-muted-foreground">{BTC_MAINTENANCE_DETAIL}</p>
          </div>
        )}

        <div className={BTC_NEW_TX_DISABLED ? 'space-y-4 pointer-events-none opacity-50' : 'space-y-4'}>

          {/* Balance */}
          <div className="bg-orange-50 border border-orange-200 rounded-xl p-3">
            <p className="text-xs text-muted-foreground mb-1">{t('bsdAvailableBalance')}</p>
            <div className="flex items-center justify-between">
              <span className="font-bold text-lg">
                {isLoading ? '...' : `${balance.toFixed(8)} BTC`}
              </span>
              {btcPrice !== null && (
                <span className="text-sm text-muted-foreground">
                  ≈ ${(balance * btcPrice).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                </span>
              )}
            </div>
          </div>

          {/* Recipient */}
          <div>
            <label className="text-sm font-medium mb-1 block">{t('bsdRecipientAddress')}</label>
            <Input
              placeholder={t('bsdAddressPlaceholder')}
              value={recipientAddress}
              onChange={(e) => setRecipientAddress(e.target.value.trim())}
            />
          </div>

          {/* Amount */}
          <div>
            <label className="text-sm font-medium mb-1 block">{t('bsdAmountLabel')}</label>
            <div className="relative">
              <Input
                type="number"
                placeholder="0.00000000"
                value={amount}
                onChange={(e) => {
                  let v = e.target.value.replace(/[^0-9.]/g, '');
                  if (v.length > 1 && v[0] === '0' && v[1] !== '.') {
                    v = '0.' + v.slice(1);
                  }
                  setAmount(v);
                }}
                step="0.00000001"
                min="0"
              />
              <button
                onClick={handleMax}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-orange-600 hover:text-orange-700"
              >
                MAX
              </button>
            </div>
            {parsedAmount > 0 && usdValue !== null && (
              <p className="text-xs text-muted-foreground mt-1">
                ≈ ${usdValue.toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </p>
            )}
            {parsedAmount > 0 && !hasEnough && (
              <p className="text-xs text-red-500 mt-1">{t('bsdInsufficientBalance')}</p>
            )}
          </div>

          {/* Info notice */}
          <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground">
            <p>{t('bsdNotice')}</p>
          </div>

          {/* Actions */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <Button
                onClick={handleOpenWallet}
                disabled={!recipientAddress || !hasEnough}
                className="flex-1 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white"
              >
                <Send className="w-4 h-4 mr-2" />
                {t('bsdOpenWallet')}
              </Button>
              <Button
                variant="outline"
                onClick={handleCopyInfo}
                disabled={!recipientAddress || !parsedAmount}
                title={t('bsdCopyInfoTitle')}
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>
            {/* Backup khi deep-link không hoạt động */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleReopenWallet}
                disabled={!recipientAddress || !hasEnough}
                className="flex-1"
              >
                {t('bsdReopenWallet')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyUri}
                disabled={!recipientAddress || !hasEnough}
                className="flex-1"
              >
                {t('bsdCopyBitcoinLink')}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
