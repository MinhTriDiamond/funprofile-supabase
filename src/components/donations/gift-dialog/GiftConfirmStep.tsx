import { GiftMessageContent } from '../GiftMessageContent';
/**
 * SR-2: Gift Dialog — Confirm Step (Step 2)
 * Extracted from UnifiedGiftSendDialog.
 */

import { useEffect, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  Loader2, Copy, AlertTriangle, ExternalLink,
  CheckCircle2, RefreshCw, ArrowLeft, Shield, Users, AlertCircle, X, Smartphone,
} from 'lucide-react';
import { getChainDisplayName, BTC_MAINNET } from '@/lib/chainTokenMapping';
import type { TokenOption } from '@/components/donations/TokenSelector';
import type { ResolvedRecipient, MultiSendResult } from './types';
import { BtcWalletPanel } from './BtcWalletPanel';
import { RecipientDetails } from './RecipientDetails';
import { useLanguage } from '@/i18n/LanguageContext';
import type { BtcGiftIntentUiState } from '@/hooks/useBtcGiftIntent';

interface SenderProfile {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  btc_address?: string | null;
}

export interface GiftConfirmStepProps {
  senderProfile: SenderProfile | null;
  address: string | undefined;
  selectedToken: TokenOption;
  amount: string;
  parsedAmountNum: number;
  totalAmount: number;
  totalEstimatedUsd: number;
  selectedTokenPrice: number | null;
  isMultiMode: boolean;
  selectedChainId: number;
  recipientsWithWallet: ResolvedRecipient[];
  customMessage: string;
  multiSendProgress: { current: number; total: number; results: MultiSendResult[] } | null;
  isMultiSending: boolean;
  currentSendingIndex: number;
  txStep: string;
  stepInfo: { label: string; progress: number };
  isInProgress: boolean;
  isPending: boolean;
  txHash: string | undefined;
  scanUrl: string | null;
  isSendDisabled: boolean;
  onSend: () => void;
  onGoBack: () => void;
  onClose: () => void;
  onRecheckReceipt: () => void;
  onCopyAddress: (addr: string) => void;
  /** Reset toàn bộ state gửi (dùng khi MetaMask không phản hồi trên mobile). Optional. */
  onForceCancel?: () => void;
  /** Mobile: mở lại app ví (deep-link) khi user lỡ tay swipe khỏi ví. Optional. */
  onReopenWallet?: () => void;
  /** Two-tap mobile: request published, waiting for user tap to open wallet. */
  awaitingWalletOpen?: boolean;
  /** Stale/dead wallet session guidance with guided recovery actions. */
  walletSessionIssue?: { kind: string; message: string } | null;
  onReconnectWallet?: () => void;
  onOpenInMetaMaskBrowser?: () => void;
  // BTC panel props
  isBtcSigning?: boolean;
  btcBip21Url?: string;
  btcRecipientAddress?: string;
  btcAmount?: string;
  btcPollingStatus?: 'idle' | 'polling' | 'found' | 'timeout' | 'error';
  onBtcRescan?: () => void;
  btcTxid?: string | null;
  onBtcMarkManualSend?: () => void;
  btcManualConfirmEnabled?: boolean;
  onBtcCancelPolling?: () => void;
  /** MetaMask đã phát sóng giao dịch BTC: txid để ghi nhận ngay. */
  onBtcMetaMaskTxid?: (txid: string) => void;
  /** Đã phát hiện giao dịch BTC nhưng ghi nhận thất bại: txid đã trả. */
  btcRecordErrorTxid?: string | null;
  /** Thử ghi nhận lại giao dịch trên (không gửi lại tiền). */
  onBtcRecordRetry?: () => void;
  /**
   * Vòng #27 lớp 2: trạng thái phiếu ý định tặng quà phía máy chủ,
   * truyền xuống BtcWalletPanel. Tùy chọn: không truyền hoặc null thì
   * panel chạy nguyên đường lớp 1.
   */
  btcIntentStatus?: BtcGiftIntentUiState | null;
  /** Số dư địa chỉ BTC trên hồ sơ không đủ cho món quà này. */
  btcSenderBalanceInsufficient?: boolean;
  /**
   * EVM gift recovery: an earlier signing request for this exact gift is
   * still unresolved (wallet response may have been missed in background).
   * Send stays disabled; the user checks the chain or reopens the wallet,
   * never sends a second transaction for the same gift.
   */
  recoveryStatus?: 'idle' | 'checking' | 'found' | 'recorded' | 'not_found' | 'error';
  isRecoveryUnresolved?: boolean;
  onCheckRecovery?: () => void;
  onClearCancelledRecovery?: () => void;
}

export function GiftConfirmStep(props: GiftConfirmStepProps) {
  const { t } = useLanguage();
  const {
    senderProfile, address,
    selectedToken, amount, parsedAmountNum, totalAmount, totalEstimatedUsd, selectedTokenPrice,
    isMultiMode, selectedChainId, recipientsWithWallet,
    customMessage,
    multiSendProgress, isMultiSending, currentSendingIndex,
    txStep, stepInfo, isInProgress, isPending, txHash, scanUrl,
    isSendDisabled, onSend, onGoBack, onClose, onRecheckReceipt, onCopyAddress, onForceCancel, onReopenWallet,
  } = props;

  const isBtcConfirm = selectedChainId === BTC_MAINNET;
  const senderDisplayAddr = isBtcConfirm ? senderProfile?.btc_address : address;

  // Hiển thị nút "Huỷ giao dịch" sau 8s khi vẫn đang ở 'signing' (MetaMask đứng im trên mobile)
  const [showForceCancel, setShowForceCancel] = useState(false);
  useEffect(() => {
    if (txStep === 'signing') {
      setShowForceCancel(false);
      const timer = setTimeout(() => setShowForceCancel(true), 8000);
      return () => clearTimeout(timer);
    }
    setShowForceCancel(false);
  }, [txStep]);

  return (
    <div className="space-y-3 sm:space-y-4 py-2 min-w-0 max-w-full overflow-x-hidden">
      <div className="bg-muted/30 rounded-xl p-3 sm:p-4 space-y-3 sm:space-y-4 border">
        {/* Sender */}
        <div className="flex items-center gap-3">
          <Avatar className="w-10 h-10 border-2 border-primary/30">
            <AvatarImage src={senderProfile?.avatar_url || ''} />
            <AvatarFallback className="bg-primary/20 text-primary">{senderProfile?.username?.[0]?.toUpperCase() || '?'}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm">{senderProfile?.display_name || senderProfile?.username}</p>
            <p className="text-xs text-muted-foreground">@{senderProfile?.username}</p>
            {senderDisplayAddr && (
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground font-mono break-all">{senderDisplayAddr.slice(0, 8)}...{senderDisplayAddr.slice(-6)}</span>
                <button type="button" onClick={() => onCopyAddress(senderDisplayAddr)} className="p-0.5 hover:bg-muted rounded shrink-0"><Copy className="w-3 h-3 text-muted-foreground" /></button>
              </div>
            )}
          </div>
        </div>

        {/* Arrow + Amount */}
        <div className="flex items-center justify-center gap-2 py-1.5">
          <div className="h-px flex-1 bg-border" />
          <div className="flex flex-col items-center gap-1 px-4 py-2 rounded-full bg-gradient-to-r from-gold/20 to-amber-500/20 border border-gold/50">
            <span className="text-lg font-bold text-amber-800">
              {isMultiMode
                ? `${Number(amount).toLocaleString(undefined, { maximumFractionDigits: 8 })} × ${recipientsWithWallet.length}`
                : Number(amount).toLocaleString(undefined, { maximumFractionDigits: 8 })
              } {selectedToken.symbol}
            </span>
            {isMultiMode && (
              <span className="text-xs text-amber-700 font-medium">{t('totalLabel')} {totalAmount.toLocaleString(undefined, { maximumFractionDigits: 8 })} {selectedToken.symbol}</span>
            )}
            {selectedTokenPrice && totalEstimatedUsd > 0 && (
              <span className="text-xs text-amber-600">≈ ${totalEstimatedUsd.toFixed(2)} USD</span>
            )}
          </div>
          <div className="h-px flex-1 bg-border" />
        </div>

        {/* Recipients */}
        {isMultiMode ? (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-4 h-4 text-gold" />
              <span className="text-sm font-medium">{recipientsWithWallet.length} {t('recipientsPerPerson')} {Number(amount).toLocaleString(undefined, { maximumFractionDigits: 8 })} {selectedToken.symbol}</span>
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
              {recipientsWithWallet.map((recipient, idx) => {
                const result = multiSendProgress?.results.find(r => r.recipient.id === recipient.id);
                const isSendingNow = currentSendingIndex === idx && isMultiSending && !result;
                return (
                  <div key={recipient.id} className={`flex items-center gap-2.5 p-2 rounded-lg border ${
                    result?.success ? 'bg-emerald-50 border-emerald-200' :
                    result && !result.success ? 'bg-destructive/5 border-destructive/20' :
                    isSendingNow ? 'bg-primary/5 border-primary/30' : 'bg-muted/30'
                  }`}>
                    <div className="min-w-0 flex-1">
                      <RecipientDetails recipient={recipient} selectedChainId={selectedChainId} onCopyAddress={onCopyAddress} />
                      {result?.txHash && <p className="text-[10px] text-emerald-600 font-mono truncate">{result.txHash.slice(0, 10)}...</p>}
                      {result?.error && <p className="text-[10px] text-destructive truncate">{result.error}</p>}
                    </div>
                    {result?.success && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                    {result && !result.success && <AlertCircle className="w-4 h-4 text-destructive shrink-0" />}
                    {isSendingNow && <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          recipientsWithWallet[0] && <RecipientDetails recipient={recipientsWithWallet[0]} selectedChainId={selectedChainId} onCopyAddress={onCopyAddress} />
        )}

        {/* Message */}
        {customMessage && (
          <div className="bg-white/80 rounded-lg p-2 sm:p-3 border">
            <p className="text-sm text-muted-foreground mb-1">{t('messageNoteLabel')}</p>
            <GiftMessageContent message={customMessage} className="text-sm" />
          </div>
        )}

        {selectedToken.isCustom && selectedToken.address && <div className="text-xs">
          <p className="text-muted-foreground">Hợp đồng token tùy chỉnh</p>
          <p className="break-all font-mono">{selectedToken.address}</p>
        </div>}

        {/* Chain info */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Shield className="w-4 h-4" />
          <span>Chain: {getChainDisplayName(selectedChainId)}</span>
        </div>
      </div>

      {/* Warning */}
      <div className={`flex items-start gap-2 p-2 sm:p-3 rounded-lg border ${
        isMultiMode && recipientsWithWallet.length > 20
          ? 'bg-destructive/10 border-destructive/40'
          : 'bg-amber-500/10 border-amber-500/30'
      }`}>
        <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${
          isMultiMode && recipientsWithWallet.length > 20 ? 'text-destructive' : 'text-amber-600'
        }`} />
        <div className="text-xs font-medium space-y-0.5">
          <p className={isMultiMode && recipientsWithWallet.length > 20 ? 'text-destructive' : 'text-amber-700'}>
            {isMultiMode
              ? `Bạn sắp ký ${recipientsWithWallet.length} giao dịch liên tiếp trong ví — không thể hoàn tác.`
              : t('singleSendWarning')
            }
          </p>
          {isMultiMode && recipientsWithWallet.length > 20 && (
            <p className="text-destructive/80 font-normal">
              Hãy chuẩn bị bấm "Confirm" {recipientsWithWallet.length} lần. Không đóng dialog giữa chừng.
            </p>
          )}
        </div>
      </div>

      {/* Multi-send progress */}
      {multiSendProgress && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {isMultiSending
              ? <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
              : <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
            }
            <p className="text-sm font-medium">
              {isMultiSending
                ? `${t('sendingProgress')} ${multiSendProgress.current}/${multiSendProgress.total}...`
                : `${t('completedProgress')} ${multiSendProgress.results.filter(r => r.success).length}/${multiSendProgress.total} ${t('multiTransaction')}`
              }
            </p>
          </div>
          <Progress value={(multiSendProgress.current / multiSendProgress.total) * 100} className="h-2" />
          {multiSendProgress.results.length > 0 && (
            <p className="text-xs text-muted-foreground">
              ✅ {multiSendProgress.results.filter(r => r.success).length} {t('multiSuccessCount')}
              {multiSendProgress.results.some(r => !r.success) && ` · ❌ ${multiSendProgress.results.filter(r => !r.success).length} ${t('multiFailCount')}`}
            </p>
          )}
        </div>
      )}

      {/* BTC Wallet Panel — shown when signing BTC */}
      {props.isBtcSigning && props.btcBip21Url && (
        <BtcWalletPanel
          bip21Url={props.btcBip21Url}
          recipientAddress={props.btcRecipientAddress || ''}
          amount={props.btcAmount || ''}
          pollingStatus={props.btcPollingStatus || 'idle'}
          txid={props.btcTxid || null}
          onCancel={props.onBtcCancelPolling || (() => {})}
          onRescan={props.onBtcRescan}
          onMetaMaskTxid={props.onBtcMetaMaskTxid}
          recordErrorTxid={props.btcRecordErrorTxid}
          onRecordRetry={props.onBtcRecordRetry}
          intentStatus={props.btcIntentStatus}
          senderBalanceInsufficient={props.btcSenderBalanceInsufficient}
        />
      )}

      {/* Single send TX Progress (non-BTC) */}
      {!isMultiMode && !props.isBtcSigning && (isInProgress || txStep === 'success' || txStep === 'timeout') && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {txStep === 'success' ? <CheckCircle2 className="w-4 h-4 text-primary shrink-0" /> :
             txStep === 'timeout' ? <AlertTriangle className="w-4 h-4 text-destructive shrink-0" /> :
             <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />}
            <p className="text-sm font-medium">{stepInfo.label}</p>
          </div>
          <Progress value={stepInfo.progress} className="h-2" />
        </div>
      )}

      {scanUrl && !isMultiMode && (
        <Button variant="outline" size="sm" className="w-full gap-2" onClick={() => window.open(scanUrl, '_blank')}>
          <ExternalLink className="w-3.5 h-3.5" />{t('viewOnBscScan')}
        </Button>
      )}

      {props.walletSessionIssue && !props.isRecoveryUnresolved && (
        <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
          <p className="text-sm font-medium break-words">{props.walletSessionIssue.message}</p>
          <div className="flex flex-col gap-2">
            {props.onReconnectWallet && (
              <Button type="button" className="w-full min-h-[48px] whitespace-normal" onClick={props.onReconnectWallet}>
                Kết nối lại ví tại trang này · Reconnect wallet on this page
              </Button>
            )}
            {props.onOpenInMetaMaskBrowser && (
              <Button type="button" variant="outline" className="w-full min-h-[48px] whitespace-normal" onClick={props.onOpenInMetaMaskBrowser}>
                Mở trong trình duyệt MetaMask · Open in MetaMask browser
              </Button>
            )}
          </div>
        </div>
      )}

      {props.isRecoveryUnresolved && (
        <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
          <p className="text-sm font-medium">
            {props.recoveryStatus === 'checking'
              ? 'Đang kiểm tra giao dịch trên mạng... / Checking the transaction on-chain...'
              : props.recoveryStatus === 'found'
                ? 'Đã tìm thấy giao dịch trên mạng. Đang ghi nhận món quà. / Found the transaction on-chain. Recording your gift.'
                : props.recoveryStatus === 'recorded'
                  ? 'Món quà đã được ghi nhận. Cảm ơn bạn. / Your gift has been recorded. Thank you.'
                  : props.recoveryStatus === 'error'
                    ? 'Chưa kiểm tra được mạng lúc này. Hệ thống sẽ kiểm tra lại, không gửi lại giao dịch. / Could not check the network right now. We will check again, do not send the transaction again.'
                    : 'Chưa thấy giao dịch trên mạng. Hệ thống vẫn đang kiểm tra, không gửi lại giao dịch. / No transaction seen on-chain yet. We are still checking, do not send the transaction again.'}
          </p>
          <p className="text-xs text-muted-foreground">
            Yêu cầu xác nhận trước đó cho món quà này vẫn chưa rõ kết quả, nên nút Gửi tạm khoá để tránh chuyển trùng.
            <br />
            The earlier confirmation request for this gift is still unresolved, so Send stays locked to avoid a duplicate transfer.
          </p>
          <p className="text-xs text-muted-foreground break-words">
            Nếu ví hiện hộp xác nhận của một yêu cầu cũ, hãy kiểm tra kỹ token, số tiền và người nhận. Yêu cầu cũ không còn đúng món quà này thì bấm Huỷ trong ví, không xác nhận.
            <br />
            If your wallet shows a confirmation prompt from an earlier request, check the token, amount and recipient carefully. Cancel it in the wallet if it is not this gift; do not confirm a stale request.
          </p>
          <div className="flex flex-col gap-2 min-w-0">
            <Button type="button" variant="outline" className="w-full min-h-[48px] gap-2 whitespace-normal" onClick={props.onCheckRecovery} disabled={props.recoveryStatus === 'checking'}>
              <RefreshCw className={`w-4 h-4 shrink-0 ${props.recoveryStatus === 'checking' ? 'animate-spin' : ''}`} />
              <span className="break-words">Kiểm tra ngay · Check now</span>
            </Button>
            {onReopenWallet && (
              <Button
                type="button"
                className="w-full min-h-[48px] gap-2 whitespace-normal bg-gradient-to-r from-gold to-amber-500 hover:from-gold/90 hover:to-amber-500/90 text-primary-foreground font-semibold"
                onClick={onReopenWallet}
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span className="break-words">Mở lại ví · Reopen wallet</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              className="w-full h-auto min-h-[48px] whitespace-normal break-words px-3 py-2 text-center leading-snug text-destructive border-destructive/40 hover:bg-destructive/10"
              onClick={props.onClearCancelledRecovery}
              disabled={props.recoveryStatus === 'checking'}
            >
              <span className="block w-full break-words">
                Tôi không thấy hộp xác nhận trong ví - kiểm tra và xoá yêu cầu cũ
                <span className="block">No confirmation prompt in my wallet - check and clear this old request</span>
              </span>
            </Button>
          </div>
        </div>
      )}

      {/* Actions — sticky bottom để luôn hiển thị trên mobile dù nội dung dài */}
      <div className="sticky bottom-0 -mx-3 sm:-mx-6 px-3 sm:px-6 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border-t z-10 space-y-2">
        {props.isBtcSigning ? (
          // BTC native: số tiền + người nhận đã khóa khi hiện QR.
          // Khóa nút Quay lại trong lúc chờ thanh toán: quay lại sửa số
          // tiền rồi gửi bằng MetaMask/QR sẽ trả khác số đã khóa và đã
          // ghi nhận. Muốn đổi thì bấm Huỷ trong panel trước.
          <div className="space-y-2">
            <div className="flex gap-3">
              <Button variant="outline" onClick={onGoBack} className="flex-1 gap-2" disabled>
                <ArrowLeft className="w-4 h-4" />{t('goBackLabel')}
              </Button>
            </div>
            <p className="text-[11px] text-center text-muted-foreground">
              {t('btcSigningLockedNote')}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile: nút "Mở lại ví" — hiện ngay khi đang signing để user dễ quay lại app ví */}
            {txStep === 'signing' && onReopenWallet && (
              <div className="space-y-2">
                <p className="text-xs text-center text-muted-foreground">
                  {props.awaitingWalletOpen ? (
                    <>
                      Yêu cầu xác nhận đã sẵn sàng. Bấm nút dưới để mở ví và xác nhận món quà này. Chỉ bấm một lần, không gửi thêm giao dịch.
                      <br />
                      Your confirmation request is ready. Tap the button below to open your wallet and confirm this gift. Tap once only, do not send another transaction.
                    </>
                  ) : (
                    <>
                      Xác nhận trong ví của bạn. Nếu ví mở ở trang chủ mà chưa thấy hộp xác nhận, hãy chờ vài giây, rồi quay lại đây và bấm Mở lại ví. Không bấm Gửi thêm giao dịch.
                      <br />
                      Confirm in your wallet. If the wallet opened on its home screen without a confirmation prompt, wait a few seconds, come back here and tap Reopen wallet. Do not send another transaction.
                    </>
                  )}
                </p>
                <Button
                  onClick={onReopenWallet}
                  className="w-full min-h-[56px] gap-2 whitespace-normal bg-gradient-to-r from-gold to-amber-500 hover:from-gold/90 hover:to-amber-500/90 text-primary-foreground font-bold text-base"
                >
                  <Smartphone className="w-5 h-5" />
                  {props.awaitingWalletOpen
                    ? 'Mở MetaMask để xác nhận · Open MetaMask to confirm'
                    : 'Mở lại ví · Reopen wallet'}
                </Button>
              </div>
            )}

            {/* Nút Huỷ giao dịch — hiện sau 8s nếu đang kẹt 'signing' (MetaMask không phản hồi) */}
            {showForceCancel && txStep === 'signing' && onForceCancel && (
              <Button
                variant="outline"
                size="sm"
                onClick={onForceCancel}
                className="w-full gap-2 border-destructive/40 text-destructive hover:bg-destructive/10"
              >
                <X className="w-4 h-4" />
                {t('cancel') || 'Huỷ giao dịch'} — Ví không phản hồi?
              </Button>
            )}

            <div className="flex gap-3">
              {txStep === 'timeout' && !isMultiMode ? (
                <>
                  <Button variant="outline" onClick={onClose} className="flex-1">{t('closeLabel')}</Button>
                  <Button onClick={onRecheckReceipt} className="flex-1 gap-2"><RefreshCw className="w-3.5 h-3.5" />{t('checkAgainLabel')}</Button>
                </>
              ) : (
                <>
                  <Button variant="outline" onClick={onGoBack} className="flex-1 gap-2" disabled={isInProgress || isMultiSending}>
                    <ArrowLeft className="w-4 h-4" />{t('goBackLabel')}
                  </Button>
                  <Button onClick={onSend} disabled={isSendDisabled} className="flex-1 bg-gradient-to-r from-gold to-amber-500 hover:from-gold/90 hover:to-amber-500/90 text-primary-foreground">
                    {isPending || isInProgress || isMultiSending ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{txStep === 'signing' ? 'Đang xác nhận trong ví · Confirming in wallet' : txStep === 'preparing' || isPending ? 'Đang chuẩn bị, giữ màn hình này · Preparing, stay on this screen' : t('processingLabel')}</>
                    ) : (
                      <><CheckCircle2 className="w-4 h-4 mr-2" />
                        {isMultiMode ? t('confirmGiftMultiBtn').replace('{count}', String(recipientsWithWallet.length)) : t('confirmGiftBtn')}
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
