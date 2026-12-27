/**
 * MobileWalletConnectSheet — Drawer hướng dẫn kết nối ví trên mobile (dùng chung).
 *
 * Mục đích: thay vì mở thẳng RainbowKit modal (gây "WalletConnect popup" không deep-link
 * được trên Safari mobile), hiển thị 1 sheet thân thiện cho user 3 lựa chọn:
 *   1. Mở trong MetaMask / Trust / Bitget (deep link → dApp browser)
 *   2. Kết nối ví đang inject (nếu đang trong dApp browser)
 *   3. Fallback: WalletConnect universal modal
 *
 * Dùng ở Wallet Center, dialog Tặng quà, và bất kỳ luồng "Kết nối" nào trên mobile.
 */

import { useLanguage } from '@/i18n/LanguageContext';
import { ExternalLink, RefreshCw, Smartphone, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { toast } from 'sonner';
import { copyToClipboard } from '@/utils/clipboard';
import {
  getBitgetDeepLink,
  getCurrentDappUrl,
  getInjectedMobileBrowserType,
  getMetaMaskDeepLink,
  getTrustWalletDeepLink,
  isInjectedMobileBrowser,
  isTrustWalletMobileBrowser,
  isBitgetMobileBrowser,
} from '@/utils/mobileWalletConnect';

export interface MobileWalletConnectSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Gọi khi user bấm "Kết nối {ví đang inject}" — chỉ hiển thị khi đang ở dApp browser */
  onInjectedConnect?: () => void;
  /** Gọi khi user chọn "Kết nối bằng WalletConnect" (fallback) */
  onOpenWalletConnect?: () => void;
  /** Gọi khi user bấm "Thử lại / Làm mới" — optional */
  onReset?: () => void;
}

export const MobileWalletConnectSheet = ({
  open,
  onOpenChange,
  onInjectedConnect,
  onOpenWalletConnect,
  onReset,
}: MobileWalletConnectSheetProps) => {
  const { t, tDynamic } = useLanguage();
  const injectedType = getInjectedMobileBrowserType();
  const injectedName =
    injectedType === 'metamask' ? 'MetaMask'
    : injectedType === 'trustwallet' ? 'Trust Wallet'
    : injectedType === 'bitget' ? 'Bitget Wallet'
    : t('mwcCurrentWallet');


  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[88dvh]">
        <DrawerHeader className="text-left">
          <DrawerTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-primary" />
            {t('mwcTitle')}
          </DrawerTitle>
          <DrawerDescription>
            {t('mwcDescription')}
          </DrawerDescription>
        </DrawerHeader>

        <div className="min-h-0 space-y-3 overflow-y-auto px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {t('mwcStepsHint')}
          </div>

          {isInjectedMobileBrowser() && onInjectedConnect && (
            <Button
              onClick={onInjectedConnect}
              className="h-12 w-full justify-start rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <Wallet className="mr-2 h-5 w-5" />
              {t('mwcConnectWith', { name: injectedName })}
            </Button>
          )}

          <a
            href={getMetaMaskDeepLink()}
            onClick={(event) => {
              if (injectedType === 'metamask' && !isTrustWalletMobileBrowser() && !isBitgetMobileBrowser() && onInjectedConnect) {
                event.preventDefault();
                onInjectedConnect();
                return;
              }
              // Navigate synchronously from the tap. Relying on the anchor's
              // default navigation inside the vaul Drawer can be swallowed
              // by drag/pointer handling in some mobile browsers/webviews,
              // so set the location explicitly and prevent a double nav.
              event.preventDefault();
              window.location.href = getMetaMaskDeepLink();
            }}
            className="flex w-full items-center justify-between rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-left transition-colors hover:bg-orange-100"
          >
            <span>
              <span className="block font-semibold text-orange-700">{t('authWalletOpenInMetaMask')}</span>
              <span className="text-xs text-orange-700/75">{t('mwcMetaMaskDesc')}</span>
            </span>
            <ExternalLink className="h-4 w-4 text-orange-600" />
          </a>

          <a
            href={getTrustWalletDeepLink()}
            onClick={(event) => {
              if (isTrustWalletMobileBrowser() && onInjectedConnect) {
                event.preventDefault();
                onInjectedConnect();
              }
            }}
            className="flex w-full items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-left transition-colors hover:bg-blue-100"
          >
            <span>
              <span className="block font-semibold text-blue-700">{t('authWalletOpenInTrust')}</span>
              <span className="text-xs text-blue-700/75">{t('mwcTrustDesc')}</span>
            </span>
            <ExternalLink className="h-4 w-4 text-blue-600" />
          </a>

          <a
            href={getBitgetDeepLink()}
            onClick={(event) => {
              if (isBitgetMobileBrowser() && onInjectedConnect) {
                event.preventDefault();
                onInjectedConnect();
              }
            }}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition-colors hover:bg-slate-100"
          >
            <span>
              <span className="block font-semibold text-slate-800">{t('authWalletOpenInBitget')}</span>
              <span className="text-xs text-slate-600">{t('mwcBitgetDesc')}</span>
            </span>
            <ExternalLink className="h-4 w-4 text-slate-600" />
          </a>

          <details className="rounded-xl border border-border p-3 text-sm text-muted-foreground">
            <summary className="cursor-pointer font-medium text-foreground">{tDynamic({vi:'Ví chưa mở đúng trang?',en:'Wallet did not open the page?'})}</summary>
            <p className="mt-2">{tDynamic({vi:'Sao chép địa chỉ rồi mở Browser/DApp trong ví và dán vào thanh địa chỉ. Nếu chưa cài ví, dùng liên kết tải chính thức.',en:'Copy the address, open Browser/DApp in your wallet, and paste it into the address bar. If the wallet is not installed, use its official download link.'})}</p>
            <Button type="button" variant="outline" className="mt-2 h-11 w-full" onClick={async () => {
              const copied = await copyToClipboard(getCurrentDappUrl());
              if (copied) toast.success(tDynamic({vi:'Đã sao chép địa chỉ FUN.Rich',en:'FUN.Rich address copied'}));
              else toast.error(tDynamic({vi:'Chưa sao chép được. Hãy sao chép địa chỉ từ thanh trình duyệt.',en:'Could not copy. Please copy the address from your browser address bar.'}));
            }}>{tDynamic({vi:'Sao chép địa chỉ FUN.Rich',en:'Copy FUN.Rich address'})}</Button>
            <div className="mt-2 flex flex-wrap gap-4">
              <a className="text-primary underline" href="https://trustwallet.com/download">Trust Wallet</a>
              <a className="text-primary underline" href="https://web3.bitget.com/en/wallet-download">Bitget Wallet</a>
            </div>
          </details>

          {onOpenWalletConnect && (
            <div className="grid grid-cols-1 gap-2 pt-1">
              <Button onClick={onOpenWalletConnect} variant="outline" className="min-h-12 w-full rounded-xl">
                <Wallet className="mr-2 h-4 w-4" />
                {t('mwcConnectWalletConnect')}
              </Button>
              {onReset && (
                <Button onClick={onReset} variant="ghost" className="h-11 rounded-xl text-muted-foreground">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  {t('mwcRetryRefresh')}
                </Button>
              )}
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default MobileWalletConnectSheet;
