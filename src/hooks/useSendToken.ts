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
import { getMetaMaskDeepLink, isMobileDevice, isInjectedMobileBrowser } from '@/utils/mobileWalletConnect';
import { clearWalletLocalStorage } from '@/utils/walletSessionReset';
import {
  assessWalletSession,
  createRequestSentWaiter,
  createSendGuard,
  ensureWalletSessionHealthy,
  getOrPrepareSend,
  isProvablyUndeliveredError,
  trackWalletRequest,
  waitForPreviousWalletRequest,
} from '@/utils/walletRequestQueue';
import { preparedTxKey } from '@/utils/walletSigningAttempt';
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
  snapshotGiftIntent,
  type GiftIntentState,
} from '@/utils/pendingDonation';
import { acquireGiftSendLock, heartbeatGiftSendLock, releaseGiftSendLock } from '@/utils/giftSendLock';

/** ERC20 gift scan request: lets the chain itself prove broadcast when the
 * wallet response is missed in the background (iOS). Native / disperse sends
 * pass nothing and keep the wallet-only path. */
export interface GiftScanRequest extends GiftScanDescriptor {
  onLateDifferentHash?: (hash: string) => void;
}

export type TxStep = 'idle' | 'preparing' | 'signing' | 'broadcasted' | 'confirming' | 'finalizing' | 'success' | 'timeout';
/** Visible confirm-tap stage: the user always sees where the flow is. */
export type SendStage =
  | 'idle' | 'checking_duplicate' | 'preparing_tx' | 'checking_wallet_session'
  | 'publishing_request' | 'awaiting_wallet_open' | 'signing_in_wallet'
  | 'broadcasted' | 'error';
export interface WalletSessionIssue {
  kind: 'stale_session' | 'unhealthy_session' | 'prepare_timeout' | 'previous_unresolved';
  message: string;
}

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
  const sendGuardRef = useRef(createSendGuard());
  const signingRequestRef = useRef(false);
  // V1.1: one gift intent - one active signing request, with telemetry.
  const attemptRef = useRef<SigningAttempt | null>(null);
  const attemptIntentKeyRef = useRef<string | null>(null);
  const [signingState, setSigningState] = useState<SigningState | null>(null);
  // Two-tap mobile flow: request published foreground, user tap opens wallet.
  const [awaitingWalletOpen, setAwaitingWalletOpen] = useState(false);
  const [sendStage, setSendStage] = useState<SendStage>('idle');
  const [walletSessionIssue, setWalletSessionIssue] = useState<WalletSessionIssue | null>(null);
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
  const lastProviderRef = useRef<unknown>(null);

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
    // Navigation only, SYNCHRONOUS inside the tap gesture: iOS blocks a
    // deep link deferred behind an async session ping, and after a page
    // reload the last-send refs are empty, so fall back to the live
    // connector and the wallet kind remembered on this device. Never a
    // new signing request, intent or reconnect. No toast in the gift
    // flow: the dialog itself carries the guidance.
    recordEvent(awaitingWalletOpen ? 'WALLET_OPEN_TAPPED' : 'WALLET_REOPEN_CLICKED');
    if (awaitingWalletOpen) setAwaitingWalletOpen(false);
    if (!isMobileDevice() || isInjectedMobileBrowser()) return;
    openWalletAppForSigning({
      connectorId: connector?.id ?? lastDeepLinkRef.current?.connectorId,
      connectorName: connector?.name ?? lastDeepLinkRef.current?.connectorName,
    });
    // Best-effort wake of a sleeping relay after navigation has started,
    // so a queued prompt can land when the wallet comes forward.
    const provider = lastProviderRef.current;
    if (provider) {
      void ensureWalletSessionHealthy(provider, {
        pingTimeoutMs: 3_000,
        restartTimeoutMs: 3_000,
        onEvent: (e) => recordEvent(
          e === 'ping_started' ? 'SESSION_PING_STARTED'
          : e === 'ping_ok' ? 'SESSION_PING_OK'
          : e === 'relayer_restarted' ? 'RELAYER_RESTARTED'
          : 'SESSION_PING_FAILED',
        ),
      }).catch(() => null);
    }
  }, [recordEvent, connector?.id, connector?.name, awaitingWalletOpen]);

  /** Guided fresh pairing on THIS origin when the WC session is stale.
   * Each preview origin owns separate WalletConnect storage, so a session
   * paired on fun.rich or an older preview cannot present prompts here. */
  const reconnectWalletSession = useCallback(async (): Promise<boolean> => {
    if (!connector) return false;
    setSendStage('checking_wallet_session');
    try {
      await disconnectAsync().catch(() => {});
      clearWalletLocalStorage();
      const fresh = connectors.find((c) => c.id === connector.id) || connector;
      await connectAsync({ connector: fresh });
      setWalletSessionIssue(null);
      setSendStage('idle');
      toast.success('Đã kết nối lại ví. Bấm Xác nhận và Tặng lại nhé. / Wallet reconnected. Tap Confirm and Gift again.');
      return true;
    } catch {
      setSendStage('error');
      toast.error('Chưa kết nối lại được ví. Hãy mở trong trình duyệt MetaMask hoặc kết nối ví thủ công. / Could not reconnect the wallet. Open in the MetaMask browser or reconnect manually.', { duration: 10000 });
      return false;
    }
  }, [connector, connectors, disconnectAsync, connectAsync]);

  /** Primary reliable mobile path when WalletConnect keeps failing:
   * open this exact page inside MetaMask dApp browser (injected provider,
   * no relay queue). Synchronous inside the tap gesture. */
  const openInMetaMaskBrowser = useCallback(() => {
    try { window.location.href = getMetaMaskDeepLink(); } catch {}
  }, []);

  /**
   * Prepare gas/fees at the review step so the confirm tap does not wait on
   * RPC. Cached by exact gift identity (60s, coalesced); sendToken reuses
   * it and only prepares inline on a cache miss. Never signs anything.
   */
  const prepareTokenSend = useCallback(async (params: {
    token: WalletToken; recipient: string; amount: string; targetChainId?: number;
  }): Promise<void> => {
    const senderAddress = activeAddress || providerAddress;
    if (!senderAddress || !publicClient || !validateEvmAddress(params.recipient)) return;
    const identity: PreparedTxIdentity = {
      sender: senderAddress,
      recipient: params.recipient,
      tokenAddress: params.token.address ?? null,
      amount: params.amount,
      chainId: params.targetChainId ?? currentChainId ?? 0,
    };
    const txData = params.token.address
      ? encodeERC20Transfer(params.recipient as `0x${string}`, params.amount, params.token.decimals)
      : undefined;
    const txTo = (params.token.address ?? params.recipient) as `0x${string}`;
    const txValue = params.token.address ? 0n : parseEther(params.amount);
    await getOrPrepareSend(preparedTxKey(identity), async () => {
      const [gas, gasPrice] = await withTimeout(
        Promise.all([
          publicClient.estimateGas({ account: senderAddress as `0x${string}`, to: txTo, value: txValue, data: txData }),
          publicClient.getGasPrice(),
        ]),
        4_000,
        'PREPARE_TX_REVIEW',
      );
      return { gas: (gas * 120n) / 100n, gasPrice };
    }).catch(() => null);
  }, [activeAddress, providerAddress, publicClient, currentChainId]);

  const sendToken = async (params: SendTokenParams): Promise<string | null> => {
    const { token, recipient, amount, skipBackground = false, targetChainId, giftScan } = params;
    const senderAddress = activeAddress || providerAddress;
    if (!sendGuardRef.current.tryAcquire()) {
      toast.info('Yêu cầu trước vẫn đang chờ ví phản hồi. Vui lòng xác nhận hoặc huỷ ngay trong ví.');
      return null;
    }
    // Cross-tab lock (P1-04): another tab holding an active signing flow
    // blocks a second signing request here.
    const tabLockOwner = `${Date.now()}-${Math.random()}`;
    if (!acquireGiftSendLock(tabLockOwner)) {
      sendGuardRef.current.release();
      toast.info('Một tab khác đang gửi quà và chờ ví phản hồi. Vui lòng xác nhận hoặc huỷ ngay trong ví, không gửi thêm. / Another tab is sending a gift and waiting for the wallet. Please confirm or cancel in the wallet, do not send again.');
      return null;
    }
    const tabLockHeartbeat = setInterval(() => heartbeatGiftSendLock(tabLockOwner), 20_000);
    const releaseTabLock = () => { clearInterval(tabLockHeartbeat); releaseGiftSendLock(tabLockOwner); };
    // Immediate feedback + synchronous double-tap guard, BEFORE any await:
    // validation, the duplicate DB query and gas preparation used to run
    // with a dead-looking button for up to ~11s on iOS (Tri video
    // 2026-12-26), inviting repeat taps. The guard is released on every
    // early exit below via bail(); the main flow releases it in finally.
    const sendStartedAt = Date.now();
    setWalletSessionIssue(null);
    setSendStage('checking_duplicate');
    setIsProcessing(true);
    setTxStep('preparing');
    setTxHash(null);
    const bail = (): null => {
      releaseTabLock();
      sendGuardRef.current.release();
      setSendStage('idle');
      setIsProcessing(false);
      setTxStep('idle');
      return null;
    };

    // --- Validation ---
    if (!isConnected || !senderAddress) {
      toast.error('Vui lòng kết nối ví trước');
      return bail();
    }
    if (activeAddress && accounts.length > 0 && !accounts.includes(activeAddress.toLowerCase())) {
      toast.error('Tài khoản cần được xác minh lại. Vui lòng kết nối lại.');
      return bail();
    }
    if (activeAddress && providerAddress && activeAddress.toLowerCase() !== providerAddress.toLowerCase()) {
      toast.error('Tài khoản trong ví khác với tài khoản đang chọn. Vui lòng đồng bộ trước khi gửi.');
      return bail();
    }
    if (!validateEvmAddress(recipient)) return bail();
    if (recipient.toLowerCase() === senderAddress.toLowerCase()) {
      toast.error('Vui lòng nhập địa chỉ người nhận khác');
      return bail();
    }
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error('Số lượng chưa hợp lệ');
      return bail();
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
      return bail();
    }
    // DB guard: chống F5/2 tab gửi cùng số trong 30s
    try {
      const { data: { session } } = await withTimeout(supabase.auth.getSession(), 2_500, 'DUP_SESSION');
      if (session?.user) {
        const sinceIso = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
        const { data: dupRows } = await withTimeout(
          Promise.resolve(supabase
            .from('transactions')
            .select('tx_hash, created_at')
            .eq('user_id', session.user.id)
            .eq('to_address', recipient.toLowerCase())
            .eq('token_symbol', token.symbol)
            .eq('amount', amount)
            .gte('created_at', sinceIso)
            .limit(1)),
          2_500,
          'DUP_QUERY',
        );
        if (dupRows && dupRows.length > 0) {
          toast.error(
            `Hệ thống ghi nhận Cha vừa gửi ${amount} ${token.symbol} cho ví này cách đây <30s rồi ạ. Vui lòng đợi hết 30 giây hoặc đổi số tiền để tránh chuyển trùng.`,
            { duration: 7000 },
          );
          recentSendMap.set(dKey, Date.now());
          return bail();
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
      return bail();
    }
    // Never re-check our own guard here: this send holds it. The old
    // re-check bailed every confirm tap before attempt/provider/publish,
    // so no request and no two-tap button ever existed (2026-12-27).
    const attempt = acquireSigningAttempt(dKey);
    if (!attempt) {
      toast.info('Yêu cầu trước vẫn đang chờ ví phản hồi. Vui lòng xác nhận hoặc huỷ ngay trong ví, không gửi thêm. / The previous request is still waiting for your wallet. Please confirm or cancel in the wallet, do not send again.');
      return bail();
    }
    attemptRef.current = attempt;
    attemptIntentKeyRef.current = dKey;
    giftIntentIdRef.current = giftScan?.intentId;
    persistIntentState('prepared');
    setSigningState(attempt.state);
    recordEvent('SEND_CLICKED', targetChainId ?? currentChainId ?? undefined);
    setSendStage('preparing_tx');

    // --- Begin send flow ---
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

      // Step 1: Signing. txStep stays 'preparing' (button shows preparing
      // guidance) until the provider request is actually invoked below.
      logger.debug('[SEND] SIGN_REQUESTED');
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
            // Reuse review-step preparation for this exact identity when
            // present; otherwise prepare now, bounded. Either way no RPC
            // preparation sits between provider invocation and wallet open.
            const prepared = await withTimeout(
              getOrPrepareSend(preparedTxKey(identity), async () => {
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
                  2_500,
                  'PREPARE_TX',
                );
                return { gas: (gas * 120n) / 100n, gasPrice };
              }),
              3_000,
              'PREPARE_TX_TOTAL',
            );
            preparedGas = prepared.gas;
            preparedGasPrice = prepared.gasPrice;
            if (Date.now() - prepared.preparedAt > 1_000) recordEvent('PREPARE_CACHE_HIT', desiredChain);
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
          ? await withTimeout(
              Promise.resolve(connector.getProvider()).catch(() => null),
              5_000,
              'GET_PROVIDER',
            ).catch(() => null)
          : null;
        if (provider) lastProviderRef.current = provider;

        // Sequential gate + session health, all BEFORE invoking: a second
        // send must never go out over an unresolved first request, and a
        // stale relay must be woken while this page is still foreground.
        // Failing here is provably undelivered, so a user-tapped retry is
        // safe and cannot duplicate a transfer.
        if (isMobileWC && provider && typeof (provider as any).request === 'function') {
          setSendStage('checking_wallet_session');
          const assessment = assessWalletSession(provider);
          if (assessment.status === 'stale' || assessment.status === 'missing_topic') {
            recordEvent('SESSION_UNHEALTHY_BEFORE_REQUEST', desiredChain);
            recordEvent('SAFE_RETRY_AVAILABLE', desiredChain);
            throw new Error('WALLET_SESSION_STALE_BEFORE_REQUEST');
          }
          recordEvent('PREVIOUS_REQUEST_WAIT', desiredChain);
          const previous = await waitForPreviousWalletRequest({ unresolvedWaitMs: 5_000 });
          if (previous === 'settled' || previous === 'none') {
            recordEvent('PREVIOUS_REQUEST_SETTLED', desiredChain);
          } else if (previous === 'proven_broadcast_timeout') {
            recordEvent('PREVIOUS_REQUEST_PROVEN_BROADCAST', desiredChain);
          } else {
            recordEvent('PREVIOUS_REQUEST_UNRESOLVED', desiredChain);
            throw new Error('PREVIOUS_WALLET_REQUEST_UNRESOLVED');
          }
          const health = await ensureWalletSessionHealthy(provider, {
            pingTimeoutMs: 3_500,
            restartTimeoutMs: 3_000,
            onEvent: (e) => recordEvent(
              e === 'ping_started' ? 'SESSION_PING_STARTED'
              : e === 'ping_ok' ? 'SESSION_PING_OK'
              : e === 'relayer_restarted' ? 'RELAYER_RESTARTED'
              : 'SESSION_PING_FAILED',
              desiredChain,
            ),
          });
          if (health.status === 'unhealthy') {
            recordEvent('SESSION_UNHEALTHY_BEFORE_REQUEST', desiredChain);
            recordEvent('SAFE_RETRY_AVAILABLE', desiredChain);
            throw new Error('WALLET_SESSION_UNHEALTHY_BEFORE_REQUEST');
          }
        }

        // Bounded pre-publish window: preparation/ping/queue must never
        // sit silent. Past the deadline nothing has been invoked yet, so
        // aborting is provably undelivered and a guided retry is safe.
        if (Date.now() - sendStartedAt > 25_000) {
          recordEvent('SAFE_RETRY_AVAILABLE', desiredChain);
          throw new Error('WALLET_PREPARE_TIMEOUT_BEFORE_REQUEST');
        }
        // Immutable intent snapshot BEFORE provider invocation (P0-04):
        // a late hash must be safety-netted from this snapshot even if
        // localStorage intent was cleared meanwhile.
        const intentSnapshot = snapshotGiftIntent(
          giftScan?.intentId ? readGiftRecordIntent(giftScan.intentId) : null,
        );
        setSendStage('publishing_request');
        // Register the publish-settle waiter BEFORE invoking so the
        // session_request_sent event cannot be missed.
        const sentWaiter = isMobileWC && provider
          ? createRequestSentWaiter(provider)
          : null;
        if (provider && typeof (provider as any).request === 'function') {
          // Direct provider.request, deliberately not wagmi
          // sendTransactionAsync: wagmi/viem would add its own preparation
          // RPCs and still end at this same provider request, with no
          // observable publish milestone. AppKit is not in the dependency
          // stack (RainbowKit is) and a modal swap would not fix the
          // session/relay queue. One intent, exactly one request here.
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
        } else {
          signPromise = sendTransactionAsync({
            account: senderAddress as `0x${string}`,
            chainId: desiredChain,
            to: txTo,
            value: txValue,
            data: txData,
            ...(preparedGas ? { gas: preparedGas } : {}),
          } as any) as Promise<string>;
        }
        recordEvent('PROVIDER_REQUEST_INVOKED', desiredChain);
        setTxStep('signing');
        if (!isMobileWC) setSendStage('signing_in_wallet');
        // Track real settlement: if the chain scan wins or the response is
        // missed in background, the next send still sees this request.
        const trackedRequest = trackWalletRequest(signPromise);
        void signPromise.then(
          () => recordEvent('PROVIDER_REQUEST_SETTLED', desiredChain),
          () => recordEvent('PROVIDER_REQUEST_SETTLED', desiredChain),
        );
        // Chain-scan fallback starts only after PROVIDER_REQUEST_INVOKED:
        // the wallet request is already published, so scanning can only find
        // a transfer this request broadcast, never create a second one.
        let giftPoll: GiftScanPoll | null = null;
        if (giftScan && token.address) {
          giftPoll = pollGiftTransfer(giftScan, {
            onError: (err) => logger.debug('[SEND] gift scan RPC error, backing off', err?.message),
          });
        }

        // Hold this page foreground until the relay publish has had a real
        // chance to leave (session_request_sent + settle window, or the
        // fallback window), THEN open the wallet. Opening after 300ms used
        // to background iOS Safari mid-publish: MetaMask showed home, no
        // prompt, and the request never broadcast.
        if (isMobileWC) {
          const sentOutcome = sentWaiter
            ? await sentWaiter.wait()
            : await new Promise<'unavailable'>((resolve) => setTimeout(() => resolve('unavailable'), 1_200));
          recordEvent(sentOutcome === 'event' ? 'REQUEST_SENT_EVENT' : 'REQUEST_SENT_TIMEOUT', desiredChain);
          // Two-tap flow: do NOT deep-link from this async continuation.
          // iOS drops the user-gesture after the settle window, so the
          // wallet either never opened or opened before the request
          // landed (home screen, no prompt, unresolved lock). The
          // request is already published/queued foreground; surface a
          // prominent button and let the user's own tap open the wallet
          // synchronously inside the gesture. Navigation only, the same
          // single signing request.
          if (!document.hidden) {
            recordEvent('REQUEST_PUBLISHED_AWAITING_USER_OPEN', desiredChain);
            setSendStage('awaiting_wallet_open');
            setAwaitingWalletOpen(true);
          } else {
            setSendStage('signing_in_wallet');
          }
        }

        // Returning to the tab: scan immediately and best-effort wake the
        // WalletConnect relayer / ping the provider. Navigation and ping
        // only - never disconnect, never resend the signing request.
        let pingInFlight = false;
        let lastPingAt = 0;
        const onReturnToTab = () => {
          if (document.visibilityState && document.visibilityState !== 'visible') return;
          if (attempt.state !== 'signing_pending' && attempt.state !== 'pending_unknown') return;
          void giftPoll?.scanNow().catch(() => null);
          const now = Date.now();
          if (pingInFlight || now - lastPingAt < 5_000 || !provider) return;
          pingInFlight = true;
          lastPingAt = now;
          // Session ping only. The old eth_chainId call was itself a
          // session request that could queue behind the signing prompt.
          void ensureWalletSessionHealthy(provider, {
            pingTimeoutMs: 4_000,
            restartTimeoutMs: 4_000,
            onEvent: (e) => recordEvent(
              e === 'ping_started' ? 'SESSION_PING_STARTED'
              : e === 'ping_ok' ? 'SESSION_PING_OK'
              : e === 'relayer_restarted' ? 'RELAYER_RESTARTED'
              : 'SESSION_PING_FAILED',
              desiredChain,
            ),
          }).catch(() => null).finally(() => { pingInFlight = false; });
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
          const intent = intentSnapshot;
          if (intent && intent.txHash?.toLowerCase() !== lateHash.toLowerCase()) {
            // Independent verification before effects: recovery checks
            // receipt + exact Transfer for reconciliationNeeded records.
            rememberPendingDonation({
              txHash: lateHash,
              recipientId: intent.recipientId,
              senderId: intent.senderId,
              senderWallet: intent.senderWallet,
              amount: intent.amount,
              tokenSymbol: intent.tokenSymbol,
              tokenAddress: intent.tokenAddress,
              tokenDecimals: intent.tokenDecimals,
              chainId: intent.chainId,
              message: intent.message,
              messageTemplate: intent.messageTemplate,
              postId: intent.postId,
              timestamp: intent.timestamp,
              reconciliationNeeded: true,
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
              /* Dialog guidance only, no bottom toast in the gift flow. */
            }, isMobileWC ? SIGN_TIMEOUT_MS_MOBILE : SIGN_TIMEOUT_MS_DESKTOP);
            try {
              const raced = await raceWalletHashWithScan(signPromise, giftPoll, {
                onLateDifferentHash: safetyNetLateHash,
                onLateRejection: (err) => logger.debug('[SEND] late wallet rejection ignored after scan hit', (err as Error)?.message),
              });
              hash = raced.hash;
              trackedRequest.markProvenBroadcast();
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
                  /* Dialog guidance only, no bottom toast in the gift flow. */
                })
              : await withTimeout(signPromise, signTimeout, 'SIGN_REQUEST');
            trackedRequest.markProvenBroadcast();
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
        setAwaitingWalletOpen(false);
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

      // Background: receipt polling + DB insert (non-blocking). Capture
      // THIS attempt/intent: a second send may start before the receipt
      // lands, and its state must never be moved by the first send.
      const bgAttempt = attempt;
      const bgIntentId = giftIntentIdRef.current;
      const moveBgState = (next: SigningState) => {
        if (bgAttempt.transition(next)) {
          if (attemptRef.current === bgAttempt) setSigningState(next);
          if (bgIntentId) updateGiftRecordIntent(bgIntentId, { state: next as GiftIntentState, attemptId: bgAttempt.attemptId });
        }
      };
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
            moveBgState('verifying');
            if (receipt.status === 'reverted') {
              moveBgState('failed');
              if (!isCancelled()) {
                toast.error('Giao dịch chưa hoàn tất (reverted).');
                setTxStep('idle');
              }
              return;
            }
            receiptOk = true;
            moveBgState('confirmed');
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
      if (msg.includes('WALLET_SESSION_UNHEALTHY_BEFORE_REQUEST') || msg.includes('WALLET_SESSION_STALE_BEFORE_REQUEST') || msg.includes('WALLET_PREPARE_TIMEOUT_BEFORE_REQUEST') || msg.includes('PREVIOUS_WALLET_REQUEST_UNRESOLVED')) {
        setSendStage('error');
        setWalletSessionIssue({
          kind: msg.includes('PREVIOUS') ? 'previous_unresolved'
            : msg.includes('PREPARE_TIMEOUT') ? 'prepare_timeout'
            : msg.includes('STALE') ? 'stale_session' : 'unhealthy_session',
          message: msg.includes('PREVIOUS')
            ? 'Yêu cầu trước vẫn đang chờ trong ví. Mở ví xác nhận hoặc huỷ yêu cầu đó trước. / The previous request is still waiting in your wallet. Confirm or cancel it there first.'
            : 'Phiên kết nối ví trên trang này đã cũ nên chưa gửi yêu cầu nào, không mất tiền. Kết nối lại ví ngay tại trang này, hoặc mở trong trình duyệt MetaMask, rồi bấm Xác nhận lại. / The wallet session on this page is stale, so no request was sent and no money moved. Reconnect the wallet on this page, or open in the MetaMask browser, then confirm again.',
        });
        // Provably undelivered / never invoked: this attempt failed before
        // any signing request existed, so the user may safely tap again
        // after reconnecting or resolving the previous request in-wallet.
        // No auto-retry, no duplicate request is created here.
        moveState('failed');
        persistIntentState('failed');
        toast.error(
          msg.includes('PREVIOUS')
            ? 'Yêu cầu trước vẫn đang chờ trong ví. Hãy mở ví xác nhận hoặc huỷ yêu cầu đó trước, chưa gửi thêm. / The previous request is still waiting in your wallet. Confirm or cancel it there first; nothing new was sent.'
            : 'Kết nối tới ví đang yếu nên chưa gửi yêu cầu nào. Hãy mở ví, kiểm tra kết nối rồi bấm Gửi lại. / The wallet connection is weak, so no request was sent. Open your wallet, check the connection, then tap Send again.',
          { duration: 10000 },
        );
      } else if (isProvablyUndeliveredError(error)) {
        moveState('failed');
        persistIntentState('failed');
        recordEvent('SAFE_RETRY_AVAILABLE');
        toast.error('Yêu cầu chưa tới được ví nên chưa có giao dịch nào. Hãy kiểm tra kết nối ví rồi bấm Gửi lại. / The request never reached your wallet, so no transaction exists. Check the wallet connection, then tap Send again.', { duration: 10000 });
      } else if (msg.includes('SIGN_REQUEST timeout')) {
        // Timeout is not cancellation proof: keep the intent locked as
        // pending_unknown so no second signing request can be created.
        recordEvent('RESULT_UNKNOWN');
        moveState('pending_unknown');
        persistIntentState('pending_unknown');
        /* No bottom toast: the recovery panel in the dialog guides reopen/check. */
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
      const finishedAttempt = attempt;
      if (finishedAttempt.state === 'preparing' || finishedAttempt.state === 'ready') {
        moveState('failed');
      }
      releaseSigningAttempt(dKey, finishedAttempt);
      // Broadcasted/verifying attempts are done signing: clear the ref so
      // the next send starts clean (background receipt uses its capture).
      // signing_pending/pending_unknown stay for reopen telemetry; the
      // provider-request gate still blocks an unsafe second invocation.
      if (attemptRef.current === finishedAttempt
        && !['signing_pending', 'pending_unknown'].includes(finishedAttempt.state)) {
        attemptRef.current = null;
        attemptIntentKeyRef.current = null;
      }
      releaseTabLock();
      sendGuardRef.current.release();
      logger.debug('[SEND] FLOW_FINALLY');
      (window as any).__TX_IN_PROGRESS__ = false;
      setIsProcessing(false);
    }
  };

  // Compute isPending: wagmiPending should be overridden if txStep moved past signing
  const effectivePending = isProcessing || (wagmiPending && txStep === 'signing');

  return {
    sendToken,
    prepareTokenSend,
    txStep,
    txHash,
    isPending: effectivePending,
    recheckReceipt,
    resetState,
    reopenWalletApp,
    reconnectWalletSession,
    openInMetaMaskBrowser,
    sendStage,
    walletSessionIssue,
    awaitingWalletOpen,
    signingState,
  };
}
