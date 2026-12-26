import { useState, useCallback, useRef, useEffect } from 'react';
import { useAccount, useSendTransaction, useSwitchChain, useChainId } from 'wagmi';
import { parseEther } from 'viem';
import { usePublicClient } from 'wagmi';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { encodeERC20Transfer } from '@/lib/erc20';
import { getBscScanTxUrl } from '@/lib/bscScanHelpers';
import { validateEvmAddress } from '@/utils/walletValidation';
import { useActiveAccount } from '@/contexts/ActiveAccountContext';
import { openWalletAppForSigning, getReturnToAppUrl, nudgeReturnToApp, detectWalletKind } from '@/utils/mobileWalletDeepLink';
import {
  SigningAttempt,
  acquireSigningAttempt,
  releaseSigningAttempt,
  isPreparedTxValid,
  type PreparedTxIdentity,
  type SigningEvent,
  type SigningState,
} from '@/utils/walletSigningAttempt';
import { isMobileDevice, isInjectedMobileBrowser } from '@/utils/mobileWalletConnect';
import { useDisconnect, useConnect } from 'wagmi';
import type { WalletToken } from '@/lib/tokens';
import logger from '@/lib/logger';
import { waitForWalletBroadcast } from '@/utils/waitForWalletBroadcast';
import {
  pollGiftTransfer,
  raceWalletHashWithScan,
  type GiftScanDescriptor,
  type GiftScanPoll,
} from '@/utils/giftChainScan';
import {
  readGiftRecordIntent,
  updateGiftRecordIntent,
  rememberPendingDonation,
  type GiftIntentState,
} from '@/utils/pendingDonation';

/** ERC20 gift scan request: lets the chain itself prove broadcast when the
 * wallet response is missed in the background (iOS). Native / disperse sends
 * pass nothing and keep the wallet-only path. */
export interface GiftScanRequest extends GiftScanDescriptor {
  onLateDifferentHash?: (hash: string) => void;
}

export type TxStep = 'idle' | 'signing' | 'broadcasted' | 'confirming' | 'finalizing' | 'success' | 'timeout';

interface SendTokenParams {
  token: WalletToken;
  recipient: string;
  amount: string;
  /** Khi true: return hash ngay, không chạy background polling/DB/toast. Dùng cho multi-send. */
  skipBackground?: boolean;
  /** Chain mong muốn để gửi. Nếu khác chainId hiện tại → tự switch trước khi gửi. */
  targetChainId?: number;
  giftScan?: GiftScanRequest;
}

const DB_TIMEOUT_MS = 8_000;
const RECEIPT_TIMEOUT_MS = 60_000;
// Mobile: sau 45s chỉ nhắc chờ; không bỏ phản hồi hash có thể đến muộn.
// Desktop: 75s vì user thường nhìn extension popup chậm hơn.
const SIGN_TIMEOUT_MS_MOBILE = 45_000;
const SIGN_TIMEOUT_MS_DESKTOP = 75_000;
const SWITCH_CHAIN_TIMEOUT_MS = 20_000;

// ── Chống gửi trùng 30s — sự cố 04/06/2026 mất 1.5 BNB vì double-submit ──
// Xem mem://policy/duplicate-send-guard-30s
const DUPLICATE_WINDOW_MS = 30_000;
const recentSendMap = new Map<string, number>();
function dupKey(recipient: string, symbol: string, amount: string) {
  return `${recipient.toLowerCase()}|${symbol.toUpperCase()}|${amount}`;
}

/** Bọc promise với timeout — không block UI */
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms),
    ),
  ]);
}

export function useSendToken() {
  const { address: providerAddress, isConnected, chainId, connector } = useAccount();
  const { activeAddress, accounts } = useActiveAccount();
  const { sendTransactionAsync, isPending: wagmiPending, reset: wagmiReset } = useSendTransaction();
  const { switchChainAsync } = useSwitchChain();
  const { disconnectAsync } = useDisconnect();
  const { connectAsync, connectors } = useConnect();
  const currentChainId = useChainId();
  const publicClient = usePublicClient();

  const [txStep, setTxStep] = useState<TxStep>('idle');
  const [txHash, setTxHash] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // ── Cancellation flag for background tasks ──
  const bgCancelRef = useRef(0);
  const sendInFlightRef = useRef(false);
  const signingRequestRef = useRef(false);
  // V1.1: one gift intent - one active signing request, with telemetry.
  const attemptRef = useRef<SigningAttempt | null>(null);
  const attemptIntentKeyRef = useRef<string | null>(null);
  const [signingState, setSigningState] = useState<SigningState | null>(null);
  const recordEvent = useCallback((event: SigningEvent, chainIdForEvent?: number) => {
    const attempt = attemptRef.current;
    if (!attempt) return;
    const rec = attempt.record(event, {
      walletKind: detectWalletKind(connector?.id, connector?.name),
      chainId: chainIdForEvent,
    });
    // Telemetry carries no secrets, URI, session topic, signature or payload.
    logger.debug('[SIGN_TELEMETRY]', rec);
  }, [connector?.id, connector?.name]);
  const giftIntentIdRef = useRef<string | undefined>(undefined);
  const persistIntentState = useCallback((state: GiftIntentState) => {
    // The intent in localStorage is the durable record across reload / tab
    // kill. The old sessionStorage marker was written but never read.
    try { sessionStorage.removeItem('fun-signing-attempt'); } catch {}
    if (giftIntentIdRef.current) {
      updateGiftRecordIntent(giftIntentIdRef.current, {
        state,
        attemptId: attemptRef.current?.attemptId,
      });
    }
  }, []);
  const moveState = useCallback((next: SigningState) => {
    const attempt = attemptRef.current;
    if (attempt && attempt.transition(next)) {
      setSigningState(next);
      persistIntentState(next as GiftIntentState);
    }
  }, [persistIntentState]);
  // ── Lưu lại request gần nhất để có thể "Mở lại ví" ──
  const lastDeepLinkRef = useRef<{ connectorId?: string; connectorName?: string } | null>(null);

  const resetState = useCallback(() => {
    // A UI reset cannot revoke a request already handed to the wallet.
    if (signingRequestRef.current) return;
    // Cancel any in-flight background tasks
    bgCancelRef.current += 1;
    setTxStep('idle');
    setTxHash(null);
    setIsProcessing(false);
    // Force wagmi to clear its stuck pending state
    try { wagmiReset(); } catch {}
  }, [wagmiReset]);

  // ── Safety timeout: if wagmiPending stuck > 10s while txStep is idle, auto-reset ──
  useEffect(() => {
    if (wagmiPending && txStep === 'idle') {
      const timer = setTimeout(() => {
        logger.debug('[SEND] Safety: wagmiPending stuck while idle, forcing reset');
        try { wagmiReset(); } catch {}
      }, 10_000);
      return () => clearTimeout(timer);
    }
  }, [wagmiPending, txStep, wagmiReset]);

  /** Kiểm tra lại receipt khi timeout */
  const recheckReceipt = useCallback(async () => {
    if (!txHash || !publicClient) return;
    setTxStep('confirming');
    try {
      const receipt = await withTimeout(
        publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}`, confirmations: 1 }),
        RECEIPT_TIMEOUT_MS,
        'RECHECK_RECEIPT',
      );
      if (receipt.status === 'success') {
        setTxStep('success');
        toast.success('Giao dịch đã được xác nhận thành công!');
      } else {
        toast.error('Giao dịch chưa hoàn tất (reverted). Vui lòng thử lại.');
        resetState();
      }
    } catch {
      setTxStep('timeout');
      toast('Chưa nhận được xác nhận. Vui lòng kiểm tra trên BscScan.');
    }
  }, [txHash, publicClient, resetState]);

  /** Mobile only — cho user "Mở lại ví" nếu lỡ tay swipe */
  const reopenWalletApp = useCallback(() => {
    // Navigation only: never a new signing request, intent or reconnect.
    recordEvent('WALLET_REOPEN_CLICKED');
    if (!isMobileDevice() || isInjectedMobileBrowser()) {
      toast.info('Hãy mở app ví của bạn để xác nhận giao dịch.');
      return;
    }
    const opened = openWalletAppForSigning({
      connectorId: lastDeepLinkRef.current?.connectorId,
      connectorName: lastDeepLinkRef.current?.connectorName,
    });
    if (!opened) {
      toast.info('Hãy mở app ví đã kết nối để xác nhận giao dịch. / Please open your connected wallet app to confirm.');
    }
  }, [recordEvent]);

  const sendToken = async (params: SendTokenParams): Promise<string | null> => {
    const { token, recipient, amount, skipBackground = false, targetChainId, giftScan } = params;
    const senderAddress = activeAddress || providerAddress;
    if (sendInFlightRef.current) {
      toast.info('Yêu cầu trước vẫn đang chờ ví phản hồi. Vui lòng xác nhận hoặc huỷ ngay trong ví.');
      return null;
    }

    // --- Validation ---
    if (!isConnected || !senderAddress) {
      toast.error('Vui lòng kết nối ví trước');
      return null;
    }
    if (activeAddress && accounts.length > 0 && !accounts.includes(activeAddress.toLowerCase())) {
      toast.error('Tài khoản cần được xác minh lại. Vui lòng kết nối lại.');
      return null;
    }
    if (activeAddress && providerAddress && activeAddress.toLowerCase() !== providerAddress.toLowerCase()) {
      toast.error('Tài khoản trong ví khác với tài khoản đang chọn. Vui lòng đồng bộ trước khi gửi.');
      return null;
    }
    if (!validateEvmAddress(recipient)) return null;
    if (recipient.toLowerCase() === senderAddress.toLowerCase()) {
      toast.error('Vui lòng nhập địa chỉ người nhận khác');
      return null;
    }
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error('Số lượng chưa hợp lệ');
      return null;
    }

    // --- Chống gửi trùng 30s (cùng ví nhận + cùng token + cùng số tiền) ---
    const dKey = dupKey(recipient, token.symbol, amount);
    const lastTs = recentSendMap.get(dKey);
    if (lastTs && Date.now() - lastTs < DUPLICATE_WINDOW_MS) {
      const wait = Math.ceil((DUPLICATE_WINDOW_MS - (Date.now() - lastTs)) / 1000);
      toast.error(
        `Cha vừa gửi ${amount} ${token.symbol} cho ví này cách đây vài giây rồi ạ. Để tránh chuyển trùng, hệ thống tạm khoá ${wait}s. Nếu muốn gửi tiếp, hãy đổi số tiền hoặc đợi ${wait} giây nữa nhé.`,
        { duration: 7000 },
      );
      return null;
    }
    // DB guard: chống F5/2 tab gửi cùng số trong 30s
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const sinceIso = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
        const { data: dupRows } = await supabase
          .from('transactions')
          .select('tx_hash, created_at')
          .eq('user_id', session.user.id)
          .eq('to_address', recipient.toLowerCase())
          .eq('token_symbol', token.symbol)
          .eq('amount', amount)
          .gte('created_at', sinceIso)
          .limit(1);
        if (dupRows && dupRows.length > 0) {
          toast.error(
            `Hệ thống ghi nhận Cha vừa gửi ${amount} ${token.symbol} cho ví này cách đây <30s rồi ạ. Vui lòng đợi hết 30 giây hoặc đổi số tiền để tránh chuyển trùng.`,
            { duration: 7000 },
          );
          recentSendMap.set(dKey, Date.now());
          return null;
        }
      }
    } catch {
      // Nếu query DB lỗi → vẫn cho gửi nhưng giữ in-memory guard
    }

    // Recheck after the async duplicate query: the first send may already have
    // returned its hash while a second click was still waiting on that query.
    const latestSendTs = recentSendMap.get(dKey);
    if (latestSendTs && Date.now() - latestSendTs < DUPLICATE_WINDOW_MS) {
      toast.error('Giao dịch này vừa được gửi. Vui lòng đợi 30 giây để tránh chuyển trùng.');
      return null;
    }
    if (sendInFlightRef.current) return null;
    const attempt = acquireSigningAttempt(dKey);
    if (!attempt) {
      toast.info('Yêu cầu trước vẫn đang chờ ví phản hồi. Vui lòng xác nhận hoặc huỷ ngay trong ví, không gửi thêm. / The previous request is still waiting for your wallet. Please confirm or cancel in the wallet, do not send again.');
      return null;
    }
    attemptRef.current = attempt;
    attemptIntentKeyRef.current = dKey;
    giftIntentIdRef.current = giftScan?.intentId;
    persistIntentState('prepared');
    setSigningState(attempt.state);
    recordEvent('SEND_CLICKED', targetChainId ?? currentChainId ?? undefined);
    sendInFlightRef.current = true;

    // --- Begin send flow ---
    setIsProcessing(true);
    setTxHash(null);
    let hash: string | null = null;


    // Capture current cancel token for this send
    const cancelToken = bgCancelRef.current;

    // Lưu connector để có thể "Mở lại ví"
    lastDeepLinkRef.current = {
      connectorId: connector?.id,
      connectorName: connector?.name,
    };

    try {
      // Step 0: Auto-switch chain nếu cần (in-flow để user thấy progress thay vì chờ ngầm)
      const desiredChain = targetChainId ?? currentChainId;
      if (targetChainId && currentChainId && targetChainId !== currentChainId) {
        logger.debug('[SEND] SWITCH_CHAIN', { from: currentChainId, to: targetChainId });
        setTxStep('signing'); // Ví bật prompt switch chain — coi như đã bắt đầu signing
        try {
          const switchPromise = switchChainAsync({ chainId: targetChainId });
          recordEvent('PROVIDER_REQUEST_INVOKED', targetChainId);
          // Mobile WalletConnect: request đã được gọi tại tầng provider rồi
          // mới mở ví, không hẹn mốc cố định từ lúc bấm (race deep-link).
          if (isMobileDevice() && !isInjectedMobileBrowser()) {
            recordEvent('WALLET_OPEN_ATTEMPTED', targetChainId);
            openWalletAppForSigning({ connectorId: connector?.id, connectorName: connector?.name });
          }
          await withTimeout(switchPromise, SWITCH_CHAIN_TIMEOUT_MS, 'SWITCH_CHAIN');
        } catch (switchErr: any) {
          const msg = switchErr?.message || '';
          if (msg.includes('rejected') || msg.includes('denied') || msg.includes('User rejected')) {
            toast.error('Bạn đã huỷ yêu cầu chuyển mạng');
          } else if (msg.includes('timeout')) {
            toast.error('Ví không phản hồi yêu cầu chuyển mạng. Hãy mở ví và chọn mạng phù hợp.');
          } else {
            toast.error('Không chuyển được mạng. Hãy chuyển thủ công trong ví rồi thử lại.');
          }
          resetState();
          return null;
        }
      }

      // Step 1: Signing
      logger.debug('[SEND] SIGN_REQUESTED');
      setTxStep('signing');
      (window as any).__TX_IN_PROGRESS__ = true;

      const isMobileWC = isMobileDevice() && !isInjectedMobileBrowser();

      signingRequestRef.current = true;
      try {
        // V1.1 prepare-before-send: estimate gas and fees through the public
        // client BEFORE invoking the signing request, so no RPC preparation
        // sits between the provider request and opening the wallet app.
        // Nonce is never forced and fee fields stay editable in the wallet.
        const identity: PreparedTxIdentity = {
          sender: senderAddress,
          recipient,
          tokenAddress: token.address ?? null,
          amount,
          chainId: desiredChain ?? 0,
        };
        recordEvent('PREPARE_STARTED', desiredChain);
        let preparedGas: bigint | undefined;
        let preparedGasPrice: bigint | undefined;
        const txData = token.address
          ? encodeERC20Transfer(recipient as `0x${string}`, amount, token.decimals)
          : undefined;
        const txTo = (token.address ?? recipient) as `0x${string}`;
        const txValue = token.address ? 0n : parseEther(amount);
        if (publicClient) {
          try {
            const [gas, gasPrice] = await withTimeout(
              Promise.all([
                publicClient.estimateGas({
                  account: senderAddress as `0x${string}`,
                  to: txTo,
                  value: txValue,
                  data: txData,
                }),
                publicClient.getGasPrice(),
              ]),
              4_000,
              'PREPARE_TX',
            );
            preparedGas = (gas * 120n) / 100n;
            preparedGasPrice = gasPrice;
          } catch {
            // Preparation is an optimisation, never a blocker: the wallet
            // can still fill gas and fees itself.
            preparedGas = undefined;
            preparedGasPrice = undefined;
          }
        }
        // Recheck identity after async preparation: account or chain may
        // have changed while estimating. Stale preparation is discarded.
        const stillValid = isPreparedTxValid(identity, {
          ...identity,
          sender: activeAddress || providerAddress || senderAddress,
          chainId: desiredChain ?? 0,
        });
        if (!stillValid) {
          preparedGas = undefined;
          preparedGasPrice = undefined;
        }
        if (preparedGas) recordEvent('TX_PREPARED', desiredChain);
        moveState('ready');
        moveState('signing_pending');
        recordEvent('SIGN_CALL_STARTED', desiredChain);
        persistIntentState('signing_pending');

        const onVisibility = () => {
          recordEvent(document.hidden ? 'PAGE_HIDDEN' : 'PAGE_VISIBLE', desiredChain);
        };
        document.addEventListener('visibilitychange', onVisibility);

        let signPromise: Promise<string>;
        const provider = isMobileWC && connector?.getProvider
          ? await connector.getProvider().catch(() => null)
          : null;
        if (provider && typeof (provider as any).request === 'function') {
          // Official provider API: invoke eth_sendTransaction directly so
          // PROVIDER_REQUEST_INVOKED is a real observable milestone and the
          // WalletConnect publish starts before the wallet app opens.
          const params: Record<string, string> = {
            from: senderAddress,
            to: txTo,
            value: `0x${txValue.toString(16)}`,
          };
          if (txData) params.data = txData;
          if (preparedGas) params.gas = `0x${preparedGas.toString(16)}`;
          if (preparedGasPrice) params.gasPrice = `0x${preparedGasPrice.toString(16)}`;
          signPromise = (provider as any).request({
            method: 'eth_sendTransaction',
            params: [params],
          }) as Promise<string>;
          recordEvent('PROVIDER_REQUEST_INVOKED', desiredChain);
          recordEvent('WALLET_OPEN_ATTEMPTED', desiredChain);
          // Short settle so the relay publish is underway, counted from the
          // provider invocation, never from the click.
          setTimeout(() => openWalletAppForSigning({
            connectorId: connector?.id,
            connectorName: connector?.name,
          }), 300);
        } else {
          signPromise = sendTransactionAsync({
            account: senderAddress as `0x${string}`,
            chainId: desiredChain,
            to: txTo,
            value: txValue,
            data: txData,
            ...(preparedGas ? { gas: preparedGas } : {}),
          } as any) as Promise<string>;
          recordEvent('PROVIDER_REQUEST_INVOKED', desiredChain);
          if (isMobileWC) {
            recordEvent('WALLET_OPEN_ATTEMPTED', desiredChain);
            setTimeout(() => openWalletAppForSigning({
              connectorId: connector?.id,
              connectorName: connector?.name,
            }), 300);
          }
        }
        // Chain-scan fallback starts only after PROVIDER_REQUEST_INVOKED:
        // the wallet request is already published, so scanning can only find
        // a transfer this request broadcast, never create a second one.
        let giftPoll: GiftScanPoll | null = null;
        if (giftScan && token.address) {
          giftPoll = pollGiftTransfer(giftScan, {
            onError: (err) => logger.debug('[SEND] gift scan RPC error, backing off', err?.message),
          });
        }

        // Returning to the tab: scan immediately and best-effort wake the
        // WalletConnect relayer / ping the provider. Navigation and ping
        // only - never disconnect, never resend the signing request.
        let pingInFlight = false;
        let lastPingAt = 0;
        const onReturnToTab = () => {
          if (document.visibilityState && document.visibilityState !== 'visible') return;
          const state = attemptRef.current?.state;
          if (state !== 'signing_pending' && state !== 'pending_unknown') return;
          void giftPoll?.scanNow().catch(() => null);
          const now = Date.now();
          if (pingInFlight || now - lastPingAt < 5_000) return;
          pingInFlight = true;
          lastPingAt = now;
          void (async () => {
            try {
              const wcProvider: any = provider
                || (connector?.getProvider ? await connector.getProvider().catch(() => null) : null);
              const relayer = wcProvider?.signer?.client?.core?.relayer
                || wcProvider?.client?.core?.relayer
                || wcProvider?.core?.relayer;
              if (relayer?.restartTransport) {
                await withTimeout(Promise.resolve(relayer.restartTransport()), 5_000, 'WC_RELAYER_RESTART').catch(() => null);
              }
              if (wcProvider && typeof wcProvider.request === 'function') {
                await withTimeout(
                  wcProvider.request({ method: 'eth_chainId', params: [] }),
                  5_000,
                  'WC_PING',
                ).catch(() => null);
              }
            } catch { /* best-effort wake-up only */ } finally {
              pingInFlight = false;
            }
          })();
        };
        document.addEventListener('visibilitychange', onReturnToTab);
        window.addEventListener('pageshow', onReturnToTab);
        window.addEventListener('focus', onReturnToTab);

        const safetyNetLateHash = (lateHash: string) => {
          // A real broadcast hash must never be dropped, even when another
          // hash already won or the scan deadline passed. Attach it as its
          // own pending donation from the frozen intent snapshot; the
          // server duplicate guard (409 by tx_hash) keeps recording once.
          logger.warn('[SEND] late wallet hash safety net', { lateHash });
          const intent = readGiftRecordIntent(giftScan?.intentId);
          if (intent && intent.txHash?.toLowerCase() !== lateHash.toLowerCase()) {
            rememberPendingDonation({
              txHash: lateHash,
              recipientId: intent.recipientId,
              senderId: intent.senderId,
              amount: intent.amount,
              tokenSymbol: intent.tokenSymbol,
              tokenAddress: intent.tokenAddress,
              chainId: intent.chainId,
              message: intent.message,
              messageTemplate: intent.messageTemplate,
              postId: intent.postId,
              timestamp: intent.timestamp,
            });
            toast.warning(
              'Ví vừa báo thêm một giao dịch đã gửi. Hệ thống đang ghi nhận giao dịch đó, không gửi thêm. / Your wallet reported another sent transaction. It is being recorded, do not send again.',
              { duration: 10000 },
            );
          }
          giftScan?.onLateDifferentHash?.(lateHash);
          try { window.dispatchEvent(new Event('gift-recovery-check')); } catch {}
        };

        try {
          if (giftPoll) {
            const slowTimer = setTimeout(() => {
              toast.info('Ví vẫn đang xử lý. Hãy mở lại ví để kiểm tra, không gửi thêm giao dịch.', { duration: 10000 });
            }, isMobileWC ? SIGN_TIMEOUT_MS_MOBILE : SIGN_TIMEOUT_MS_DESKTOP);
            try {
              const raced = await raceWalletHashWithScan(signPromise, giftPoll, {
                onLateDifferentHash: safetyNetLateHash,
                onLateRejection: (err) => logger.debug('[SEND] late wallet rejection ignored after scan hit', (err as Error)?.message),
              });
              hash = raced.hash;
              if (raced.source === 'scan') {
                logger.debug('[SEND] TX_HASH_FROM_CHAIN_SCAN:', hash);
              }
            } finally {
              clearTimeout(slowTimer);
            }
          } else {
            const signTimeout = isMobileWC ? SIGN_TIMEOUT_MS_MOBILE : SIGN_TIMEOUT_MS_DESKTOP;
            hash = isMobileDevice()
              ? await waitForWalletBroadcast(signPromise, signTimeout, () => {
                  toast.info('Ví vẫn đang xử lý. Hãy mở lại ví để kiểm tra, không gửi thêm giao dịch.', { duration: 10000 });
                })
              : await withTimeout(signPromise, signTimeout, 'SIGN_REQUEST');
          }
        } finally {
          giftPoll?.stop();
          document.removeEventListener('visibilitychange', onVisibility);
          document.removeEventListener('visibilitychange', onReturnToTab);
          window.removeEventListener('pageshow', onReturnToTab);
          window.removeEventListener('focus', onReturnToTab);
        }
      } finally {
        signingRequestRef.current = false;
      }

      // Step 2: Broadcasted — return hash IMMEDIATELY
      logger.debug('[SEND] TX_HASH_RECEIVED:', hash);
      recordEvent('TX_HASH_RECEIVED', desiredChain);
      moveState('broadcasted');
      setTxHash(hash);
      setTxStep('broadcasted');

      // Ghi nhận lần gửi thành công vào guard (chỉ khi đã có hash on-chain)
      recentSendMap.set(dKey, Date.now());
      // Don dep cache theo thời gian — tránh phình memory
      if (recentSendMap.size > 200) {
        const cutoff = Date.now() - DUPLICATE_WINDOW_MS;
        for (const [k, ts] of recentSendMap) if (ts < cutoff) recentSendMap.delete(k);
      }

      // Best-effort: kéo focus về tab dApp NGAY sau khi có hash.
      // Trên Android Chrome việc này giúp tab thoát throttle để useEffect kịp đồng bộ
      // giftTx context, tránh tình trạng kẹt "Đang chờ mạng xác nhận".
      if (isMobileWC) {
        nudgeReturnToApp();
      }

      // skipBackground: dùng cho multi-send — caller tự quản lý receipt + DB
      if (skipBackground) {
        return hash;
      }

      // Background: receipt polling + DB insert (non-blocking)
      (async () => {
        // Check if this task was cancelled
        const isCancelled = () => bgCancelRef.current !== cancelToken;

        let receiptOk = false;
        try {
          if (publicClient && hash) {
            logger.debug('[SEND] WAIT_RECEIPT_START (background)');
            if (!isCancelled()) setTxStep('confirming');
            const receipt = await withTimeout(
              publicClient.waitForTransactionReceipt({ hash: hash as `0x${string}`, confirmations: 1 }),
              RECEIPT_TIMEOUT_MS,
              'WAIT_RECEIPT',
            );
            logger.debug('[SEND] RECEIPT_RECEIVED:', receipt.status);
            moveState('verifying');
            if (receipt.status === 'reverted') {
              moveState('failed');
              if (!isCancelled()) {
                toast.error('Giao dịch chưa hoàn tất (reverted).');
                setTxStep('idle');
              }
              return;
            }
            receiptOk = true;
            moveState('confirmed');
          }
        } catch (receiptErr: any) {
          logger.debug('[SEND] RECEIPT_TIMEOUT_OR_ERROR:', receiptErr?.message);
        }

        // If cancelled (dialog closed/reopened), skip all state updates
        if (isCancelled()) {
          logger.debug('[SEND] Background task cancelled, skipping state updates');
          return;
        }

        // DB insert
        try {
          logger.debug('[SEND] DB_LOG_START (background)');
          if (!isCancelled()) setTxStep('finalizing');
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user && hash && !isCancelled()) {
            await withTimeout(
              Promise.resolve(supabase.from('transactions').insert({
                user_id: session.user.id,
                tx_hash: hash,
                from_address: senderAddress,
                to_address: recipient,
                amount: amount,
                token_symbol: token.symbol,
                token_address: token.address,
                chain_id: chainId || 56,
                status: receiptOk ? 'confirmed' : 'pending',
              })),
              DB_TIMEOUT_MS,
              'DB_INSERT',
            );
            logger.debug('[SEND] DB_LOG_DONE');
            // Báo cho HistoryTab + useBtcTransactions refetch ngay
            try { window.dispatchEvent(new Event('wallet-transactions-updated')); } catch {}
          }
        } catch (dbErr: any) {
          logger.debug('[SEND] DB_LOG_SKIPPED:', dbErr?.message);
        }

        // Final state — only if not cancelled
        if (isCancelled()) return;

        if (receiptOk) {
          setTxStep('success');
          const scanUrl = getBscScanTxUrl(hash!, token.symbol);
          const isMobileWCFlow = isMobileDevice() && !isInjectedMobileBrowser();
          // Best-effort: kéo focus quay lại tab dApp khi user vẫn ở app ví
          nudgeReturnToApp();
          toast.success('Giao dịch đã được xác nhận thành công!', {
            duration: isMobileWCFlow ? 10000 : 5000,
            action: isMobileWCFlow
              ? {
                  label: '↩ Quay lại FUN',
                  onClick: () => { window.location.href = getReturnToAppUrl(); },
                }
              : { label: 'BscScan', onClick: () => window.open(scanUrl, '_blank') },
          });
        } else {
          setTxStep('timeout');
          const scanUrl = getBscScanTxUrl(hash!, token.symbol);
          toast('Giao dịch đã được gửi. Chưa nhận xác nhận kịp thời.', {
            action: { label: 'BscScan', onClick: () => window.open(scanUrl, '_blank') },
            duration: 8000,
          });
        }
      })();

      return hash;
    } catch (error: any) {
      logger.debug('[SEND] ERROR:', error?.message);
      const msg: string = error?.message || '';
      if (msg.includes('SIGN_REQUEST timeout')) {
        // Timeout is not cancellation proof: keep the intent locked as
        // pending_unknown so no second signing request can be created.
        recordEvent('RESULT_UNKNOWN');
        moveState('pending_unknown');
        persistIntentState('pending_unknown');
        toast.error('Ví không phản hồi. Hãy mở app ví và xác nhận, hoặc thử lại.', {
          duration: 8000,
          action: {
            label: 'Mở lại ví',
            onClick: () => openWalletAppForSigning({
              connectorId: lastDeepLinkRef.current?.connectorId,
              connectorName: lastDeepLinkRef.current?.connectorName,
            }),
          },
        });
      } else if (msg.includes('rejected') || msg.includes('denied') || msg.includes('User rejected')) {
        recordEvent('USER_REJECTED');
        moveState('rejected');
        persistIntentState('rejected');
          toast.error('Bạn đã huỷ giao dịch');
      } else if (msg.toLowerCase().includes('insufficient')) {
        toast.error('Cần thêm BNB để trả phí gas');
      } else if (
        msg.includes('Connection request reset') ||
        msg.includes('Session expired') ||
        msg.includes('No matching key') ||
        msg.toLowerCase().includes('session topic') ||
        msg.toLowerCase().includes('expired')
      ) {
        // Auto-reconnect WalletConnect: phiên đã chết → disconnect + connect lại cùng connector
        const isWC = (connector?.id || '').toLowerCase().includes('walletconnect') ||
                     (connector?.name || '').toLowerCase().includes('walletconnect');
        if (isWC && connector) {
          toast.loading('Phiên ví đã hết hạn — đang kết nối lại…', { id: 'wc-reconnect' });
          try {
            await disconnectAsync().catch(() => {});
            const wcConnector = connectors.find((c) => c.id === connector.id) || connector;
            await connectAsync({ connector: wcConnector });
            toast.success('Đã kết nối lại ví. Vui lòng bấm "Gửi" lần nữa.', { id: 'wc-reconnect' });
          } catch {
            toast.error('Không tự kết nối lại được. Vui lòng kết nối ví thủ công.', { id: 'wc-reconnect' });
          }
        } else {
          toast.error('Phiên ví đã hết hạn. Vui lòng kết nối lại ví.');
        }
      } else {
        toast.error(error?.shortMessage || msg || 'Mạng đang bận, vui lòng thử lại sau');
      }
      resetState();
      return null;
    } finally {
      const finishedAttempt = attemptRef.current;
      if (finishedAttempt) {
        if (finishedAttempt.state === 'preparing' || finishedAttempt.state === 'ready') {
          moveState('failed');
        }
        if (attemptIntentKeyRef.current) {
          releaseSigningAttempt(attemptIntentKeyRef.current, finishedAttempt);
        }
        if (['rejected', 'failed', 'confirmed'].includes(finishedAttempt.state)) {
          attemptRef.current = null;
          attemptIntentKeyRef.current = null;
        }
      }
      sendInFlightRef.current = false;
      logger.debug('[SEND] FLOW_FINALLY');
      (window as any).__TX_IN_PROGRESS__ = false;
      setIsProcessing(false);
    }
  };

  // Compute isPending: wagmiPending should be overridden if txStep moved past signing
  const effectivePending = isProcessing || (wagmiPending && txStep === 'signing');

  return {
    sendToken,
    txStep,
    txHash,
    isPending: effectivePending,
    recheckReceipt,
    resetState,
    reopenWalletApp,
    signingState,
  };
}
