import { btcSats, canonicalBtc, btcPaymentUri, type BtcSendIntent } from "@/lib/btc/send";
/**
 * SR-2: UnifiedGiftSendDialog — Orchestrator
 * Refactored from 1293-line God Component into ~200-line orchestrator.
 * UI delegated to GiftFormStep + GiftConfirmStep.
 * Search logic in useRecipientSearch hook.
 * Donation recording remains here (interacts with celebration state).
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { copyToClipboard } from '@/utils/clipboard';
import { useLanguage } from '@/i18n/LanguageContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Gift } from 'lucide-react';
import logger from '@/lib/logger';
import { SUPPORTED_TOKENS, TokenOption } from './TokenSelector';
import { MessageTemplate, MESSAGE_TEMPLATES } from './QuickGiftPicker';
import { GiftCardData } from './GiftCelebrationModal';
import { DonationSuccessCard, DonationCardData } from './DonationSuccessCard';
import { rememberPendingDonation, clearPendingBtcIntent } from '@/utils/pendingDonation';
import { useSendToken } from '@/hooks/useSendToken';
import { walletBalanceQuery, useWalletBalanceRefresh } from '@/hooks/useWalletBalanceRefresh';
import { useTokenBalances } from '@/hooks/useTokenBalances';
import { validateMinSendValue } from '@/lib/minSendValidation';
import { useAccount, useBalance, useReadContract, useChainId, useSwitchChain, usePublicClient, useConnect } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { useConnectModal } from '@rainbow-me/rainbowkit';
import {
  getInjectedProvider,
  isInjectedMobileBrowser,
  isMobileDevice,
} from '@/utils/mobileWalletConnect';
import { MobileWalletConnectSheet } from '@/components/wallet/MobileWalletConnectSheet';
import { useLinkedWallet } from '@/hooks/useLinkedWallet';
import { useAutoChainSwitch } from '@/hooks/useAutoChainSwitch';
import { useGiftTransaction } from '@/contexts/GiftTransactionContext';
import { logWalletEvent, exportWalletDebugLog } from '@/lib/walletDebugLog';
import { getFriendlyWalletError } from '@/lib/walletErrorMessages';
import { rememberPendingGiftIntent, readPendingGiftIntent, clearPendingGiftIntent } from '@/utils/pendingGiftIntent';
import { toast } from 'sonner';
import { formatUnits } from 'viem';
import { supabase } from '@/integrations/supabase/client';
import { getGiftTokenLabel } from '@/lib/giftTokenLabel';
import { queryClient } from '@/lib/queryClient';
import { BSC_MAINNET, BSC_TESTNET, BTC_MAINNET, getTokenAddress, getDisabledTokens, getBscScanTxUrlByChain, isTokenAvailableOnChain } from '@/lib/chainTokenMapping';
import { MAX_RECIPIENTS_TOTAL, isDisperseAvailable } from '@/config/disperse';
import { useDisperseSend, type DisperseRecipientPayload } from '@/hooks/useDisperseSend';
import { MultiSendModeBanner } from './gift-dialog/MultiSendModeBanner';
import { useBtcBalance } from '@/hooks/useBtcBalance';
import { BTC_MANUAL_CONFIRM_LOCK_MESSAGE } from '@/hooks/useBtcManualConfirmFlag';
import { useBtcTransactionPolling } from '@/hooks/useBtcTransactionPolling';
import { useActiveAccount } from '@/contexts/ActiveAccountContext';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useRecipientSearch } from './gift-dialog/useRecipientSearch';
import type { TokenSendSelection } from '@/components/wallet/tokenSendSelection';
import { GiftFormStep } from './gift-dialog/GiftFormStep';
import { GiftConfirmStep } from './gift-dialog/GiftConfirmStep';
import type { ResolvedRecipient, MultiSendResult } from './gift-dialog/types';

const ERC20_BALANCE_ABI = [
  { name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ name: 'account', type: 'address' }], outputs: [{ name: '', type: 'uint256' }] },
] as const;

function getStepConfig(t: (key: any) => string): Record<string, { label: string; progress: number }> {
  return {
    idle: { label: '', progress: 0 },
    signing: { label: t('walletSignPrompt'), progress: 15 },
    broadcasted: { label: t('txBroadcasted'), progress: 35 },
    confirming: { label: t('txConfirming'), progress: 60 },
    finalizing: { label: t('txFinalizing'), progress: 85 },
    success: { label: t('txDone'), progress: 100 },
    timeout: { label: t('txTimeout'), progress: 70 },
  };
}

type FlowStep = 'form' | 'confirm' | 'celebration';

interface SenderProfile {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  wallet_address: string | null;
  public_wallet_address: string | null;
  btc_address?: string | null;
}

export interface UnifiedGiftSendDialogProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'wallet' | 'post' | 'navbar';
  initialAsset?: TokenSendSelection;
  presetRecipient?: {
    id?: string;
    username?: string;
    displayName?: string | null;
    avatarUrl?: string | null;
    walletAddress?: string | null;
    btcAddress?: string | null;
  };
  postId?: string;
  onSuccess?: () => void;
}

export const UnifiedGiftSendDialog = ({
  isOpen, onClose, mode, presetRecipient, postId, onSuccess, initialAsset,
}: UnifiedGiftSendDialogProps) => {
  const { t } = useLanguage();
  // ── Wallet hooks ──
  const { address, isConnected } = useAccount();
  const { activeAddress } = useActiveAccount();
  const effectiveAddress = activeAddress || address;
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const { openConnectModal } = useConnectModal();
  const { connectAsync } = useConnect();
  useAutoChainSwitch(); // Auto-switch to BSC on connect
  const { sendToken, isPending, txStep, txHash, recheckReceipt, resetState, reopenWalletApp } = useSendToken();
  const { disperseSend } = useDisperseSend();
  const publicClient = usePublicClient();
  const { userId: currentUserId } = useCurrentUser();

  // ── Local state ──
  const [estimatedGasPerTx, setEstimatedGasPerTx] = useState(0.0005);
  const defaultToken = SUPPORTED_TOKENS.find(t => t.symbol === 'CAMLY') || SUPPORTED_TOKENS[0];
  const [flowStep, setFlowStep] = useState<FlowStep>('form');
  const [selectedToken, setSelectedToken] = useState<TokenOption>(defaultToken);
  const [amount, setAmount] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<MessageTemplate | null>(null);
  const [customMessage, setCustomMessage] = useState('');
  const [showCelebration, setShowCelebration] = useState(false);
  const [externalTransferRecipients, setExternalTransferRecipients] = useState<ResolvedRecipient[]>([]);
  const [externalTransferResults, setExternalTransferResults] = useState<MultiSendResult[]>([]);
  const [celebrationData, setCelebrationData] = useState<GiftCardData | null>(null);
  const [isSendingReminder, setIsSendingReminder] = useState(false);
  const [isConnectingWallet, setIsConnectingWallet] = useState(false);
  const [senderProfile, setSenderProfile] = useState<SenderProfile | null>(null);
  const [senderUserId, setSenderUserId] = useState<string | null>(null);
  const [multiSendProgress, setMultiSendProgress] = useState<{ current: number; total: number; results: MultiSendResult[] } | null>(null);
  const [isMultiSending, setIsMultiSending] = useState(false);
  const [currentSendingIndex, setCurrentSendingIndex] = useState(-1);
  const [btcTxStep, setBtcTxStep] = useState<string>('idle');
  const [btcPollingEnabled, setBtcPollingEnabled] = useState(false);
  const [btcBip21Url, setBtcBip21Url] = useState<string>('');
  const [btcIntent, setBtcIntent] = useState<
    (BtcSendIntent & { recipient: ResolvedRecipient }) | null
  >(null);
  const [btcRecordError, setBtcRecordError] = useState(false);
  const [btcReceiptHash, setBtcReceiptHash] = useState<string | null>(null);
  const btcRun = useRef(0);
  const btcPreparing = useRef(false);
  const btcRetry = useRef<(() => void) | null>(null);
  const btcRecording = useRef(false);

  const [showMobileConnectGuide, setShowMobileConnectGuide] = useState(false);

  // ── Linked wallet (cross-browser fallback) ──
  const { linkedWalletAddress } = useLinkedWallet();

  // ── Gift transaction context (FloatingBar trên Profile/Wallet) ──
  const giftTx = useGiftTransaction();


  
  // ── Network selection ──
  const defaultChainId = chainId === BSC_TESTNET ? BSC_TESTNET : BSC_MAINNET;
  const [selectedChainId, setSelectedChainId] = useState(defaultChainId);
  const { tokens: tokenBalanceList, prices } = useTokenBalances({ customAddress: effectiveAddress as `0x${string}` | undefined, enabled: isOpen });
  const disabledTokens = useMemo(() => getDisabledTokens(selectedChainId), [selectedChainId]);
  const walletCustomTokenOptions = useMemo<TokenOption[]>(() => {
    if (mode !== 'wallet' || selectedChainId !== BSC_MAINNET) return [];
    return tokenBalanceList
      .filter((token) => token.isCustomToken && token.contractAddress)
      .map((token) => ({
        symbol: token.symbol,
        name: token.name,
        address: token.contractAddress!,
        decimals: token.decimals,
        logo: token.icon,
        color: 'from-primary to-primary/80',
        isCustom: true,
      }));
  }, [mode, selectedChainId, tokenBalanceList]);

  const IS_MAINTENANCE = false;

  // ── Recipient search hook ──
  const isPresetMode = mode === 'post' || ((mode === 'navbar' || mode === 'wallet') && !!presetRecipient?.id);
  // Allow searching/bulk-adding extra recipients even in preset mode → hook should always run
  const search = useRecipientSearch({ isOpen, isPresetMode: false, senderUserId, allowExternal: mode === 'wallet' });

  // ── Re-fetch recipient wallet if preset has no wallet (stale prop fix) ──
  const [freshWallet, setFreshWallet] = useState<{ walletAddress: string | null; btcAddress: string | null } | null>(null);
  useEffect(() => {
    if (!isOpen || !presetRecipient?.id) { setFreshWallet(null); return; }
    // If preset already has a wallet, skip fetch
    if (presetRecipient.walletAddress) { setFreshWallet(null); return; }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('public_wallet_address, external_wallet_address, wallet_address, btc_address')
        .eq('id', presetRecipient.id)
        .maybeSingle();
      if (cancelled || !data) return;
      const addr = (data.public_wallet_address || data.external_wallet_address || data.wallet_address) as string | null;
      if (addr || data.btc_address) {
        setFreshWallet({ walletAddress: addr, btcAddress: (data.btc_address as string) || null });
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen, presetRecipient?.id, presetRecipient?.walletAddress]);

  // ── Effective recipients (preset + extras merged, dedupe theo id và walletAddress) ──
  const effectiveRecipients = useMemo(() => {
    const preset =
      presetRecipient?.id && presetRecipient?.username
        ? ({
      id: presetRecipient.id,
      username: presetRecipient.username,
      displayName: presetRecipient.displayName ?? null,
      avatarUrl: presetRecipient.avatarUrl ?? null,
      walletAddress: freshWallet?.walletAddress ?? presetRecipient.walletAddress ?? null,
      btcAddress: freshWallet?.btcAddress ?? presetRecipient.btcAddress ?? null,
    } as ResolvedRecipient)
        : null;

    const list: ResolvedRecipient[] = preset ? [preset] : [];
    const seenIds = new Set<string>(preset ? [preset.id] : []);
    const seenWallets = new Set<string>(
      preset?.walletAddress ? [preset.walletAddress.toLowerCase()] : []
    );
    for (const r of search.resolvedRecipients) {
      if (seenIds.has(r.id)) continue;
      const wl = r.walletAddress?.toLowerCase();
      if (wl && seenWallets.has(wl)) continue;
      list.push(r);
      seenIds.add(r.id);
      if (wl) seenWallets.add(wl);
    }
    return list;
  }, [presetRecipient, search.resolvedRecipients, freshWallet]);

  const isBtcNetworkEarly = selectedChainId === BTC_MAINNET;
  const recipientsWithWallet = effectiveRecipients.filter(r => isBtcNetworkEarly ? !!r.btcAddress : !!r.walletAddress);
  const recipientsWithoutWallet = effectiveRecipients.filter(r => isBtcNetworkEarly ? !r.btcAddress : !r.walletAddress);
  const hasRecipients = effectiveRecipients.length > 0;
  const isMultiMode = effectiveRecipients.length > 1;

  // ── Balances — use selectedChainId ──
  const resolvedTokenAddress = useMemo(() => {
    if (selectedToken.symbol === 'BNB' && !selectedToken.isCustom) return undefined;
    if (selectedToken.address) return selectedToken.address as `0x${string}`;
    const addr = getTokenAddress(selectedToken.symbol, selectedChainId);
    return addr ? (addr as `0x${string}`) : undefined;
  }, [selectedToken.symbol, selectedToken.address, selectedChainId]);

  const balanceAddress = effectiveAddress?.toLowerCase() as `0x${string}` | undefined;
  const evmBalanceEnabled = isOpen && !!balanceAddress && selectedChainId !== BTC_MAINNET;
  const { data: bnbBalance, refetch: refetchBnbBalance } = useBalance({
    address: balanceAddress, chainId: selectedChainId,
    query: walletBalanceQuery(evmBalanceEnabled),
  });
  const { data: tokenBalance, refetch: refetchTokenBalance } = useReadContract({
    address: resolvedTokenAddress,
    abi: ERC20_BALANCE_ABI,
    functionName: 'balanceOf',
    args: balanceAddress ? [balanceAddress] : undefined,
    chainId: selectedChainId,
    query: walletBalanceQuery(evmBalanceEnabled && !!resolvedTokenAddress),
  });
  useWalletBalanceRefresh(evmBalanceEnabled, () => Promise.all([
    refetchBnbBalance(),
    ...(resolvedTokenAddress ? [refetchTokenBalance()] : []),
  ]));

  // BTC balance
  const senderBtcAddress = senderProfile?.btc_address || null;
  const { balance: btcBalance, balanceSats: btcBalanceSats, error: btcBalanceError, isLoading: btcBalanceLoading } = useBtcBalance(selectedChainId === BTC_MAINNET ? senderBtcAddress : null);

  // BTC transaction polling (hook called unconditionally, enabled flag controls it)
  const btcRecipientAddr = recipientsWithWallet[0]?.btcAddress || null;
  const btcPolling = useBtcTransactionPolling(
    btcIntent?.recipientAddress || btcRecipientAddr,
    btcIntent?.amount || amount,
    btcPollingEnabled,
    btcIntent || undefined,
  );

  const formattedBalance = useMemo(() => {
    if (selectedChainId === BTC_MAINNET) return btcBalance;
    if (selectedToken.symbol === 'BNB' && !selectedToken.isCustom) return bnbBalance ? parseFloat(bnbBalance.formatted) : 0;
    if (!selectedToken.address && !isTokenAvailableOnChain(selectedToken.symbol, selectedChainId)) return 0;
    if (tokenBalance) return parseFloat(formatUnits(tokenBalance as bigint, selectedToken.decimals));
    return 0;
  }, [selectedToken, bnbBalance, tokenBalance, selectedChainId, btcBalance]);

  const bnbBalanceNum = useMemo(
    () => (bnbBalance ? parseFloat(bnbBalance.formatted) : 0),
    [bnbBalance],
  );

  const selectedTokenPrice = useMemo(() => {
    if (selectedChainId === BTC_MAINNET) {
      // Vòng #18: không dùng giá cứng 100.000 USD nữa — token-prices đã trả giá
      // BTC thật qua CoinGecko; khi chưa có giá thì trả null (mức tối thiểu BTC
      // là mức riêng theo token nên không cần giá).
      return prices?.BTC?.usd ?? null;
    }
    const found = tokenBalanceList.find(t => selectedToken.isCustom
      ? t.contractAddress?.toLowerCase() === selectedToken.address?.toLowerCase()
      : !t.isCustomToken && t.symbol === selectedToken.symbol);
    return found?.price ?? null;
  }, [tokenBalanceList, selectedToken, selectedChainId, prices]);

  // ── Derived values ──
  const parsedAmountNum = selectedChainId === BTC_MAINNET ? 0 : parseFloat(amount) || 0;
  const totalAmount = parsedAmountNum * recipientsWithWallet.length;
  const isBtcNetwork = selectedChainId === BTC_MAINNET;
  const isWalletCustomToken = mode === 'wallet' && !!selectedToken.address && !!selectedToken.isCustom;
  const minSendCheck =
    parsedAmountNum > 0
      ? selectedChainId === BSC_TESTNET || isWalletCustomToken
        ? { valid: true }
        // Vòng #18: mạng BTC đi qua validateMinSendValue để áp mức tối thiểu
        // riêng 0,00001 BTC từ vòng #20 (MIN_SEND_AMOUNT_BY_TOKEN); không cần giá.
        : validateMinSendValue(parsedAmountNum, selectedTokenPrice, selectedToken.symbol)
      : ({ valid: false } as { valid: boolean; message?: string });
  const estimatedUsd = parsedAmountNum * (selectedTokenPrice || 0);
  const totalEstimatedUsd = estimatedUsd * recipientsWithWallet.length;
  const btcAmountValid = (() => {
    try {
      const sat = btcSats(amount);
      return sat >= 1000n && sat <= 100000000n;
    } catch {
      return false;
    }
  })();
  const btcSingleRecipient =
    selectedChainId !== BTC_MAINNET ||
    (effectiveRecipients.length === 1 &&
      recipientsWithWallet.length === 1 &&
      !recipientsWithWallet[0].isExternal);
  const compatibleAsset = selectedToken.isCustom
    ? selectedChainId === BSC_MAINNET && selectedToken.symbol.toUpperCase() !== "BTC"
    : selectedChainId === BTC_MAINNET
      ? selectedToken.symbol === "BTC"
      : isTokenAvailableOnChain(selectedToken.symbol, selectedChainId);
  const isValidAmount =
    (selectedChainId === BTC_MAINNET ? btcAmountValid : minSendCheck.valid) &&
    compatibleAsset &&
    btcSingleRecipient;
  const hasEnoughBalance = formattedBalance >= totalAmount;
  const isWrongNetwork = isBtcNetwork ? false : chainId !== selectedChainId;
  const needsGasWarning = !isBtcNetwork && !!resolvedTokenAddress && bnbBalanceNum < estimatedGasPerTx * recipientsWithWallet.length && parsedAmountNum > 0;
  const isLargeAmount = totalAmount > formattedBalance * 0.8 && totalAmount > 0;
  const effectiveTxStep = isBtcNetwork ? btcTxStep : txStep;
  const isInProgress = [
    "signing",
    "broadcasted",
    "confirming",
    "finalizing",
    "record_error",
  ].includes(effectiveTxStep);
  const STEP_CONFIG = useMemo(() => getStepConfig(t), [t]);
  const stepInfo = STEP_CONFIG[effectiveTxStep] || STEP_CONFIG.idle;
  const recipientsExceedLimit = recipientsWithWallet.length > MAX_RECIPIENTS_TOTAL;
  const canProceedToConfirm = (isBtcNetwork || isConnected) && recipientsWithWallet.length > 0 && isValidAmount && (isBtcNetwork || hasEnoughBalance) && !isWrongNetwork && !recipientsExceedLimit;
  const scanUrl = txHash ? getBscScanTxUrlByChain(txHash, selectedChainId) : null;
  const isSendDisabled = (!isBtcNetwork && !isConnected) || recipientsWithWallet.length === 0 || !isValidAmount || (!isBtcNetwork && !hasEnoughBalance) || isPending || isInProgress || isWrongNetwork || isMultiSending || recipientsExceedLimit;

  useEffect(()=>{
    const id=btcPolling.txid;
    if(!btcIntent || !id || btcIntent.candidateTxid===id) return;
    const next={...btcIntent,candidateTxid:id};
    try {const raw=localStorage.getItem(`btc_send_intent:${btcIntent.ownerId}`);if(raw && JSON.parse(raw).token===btcIntent.token)localStorage.setItem(`btc_send_intent:${btcIntent.ownerId}`,JSON.stringify(next));} catch { /* Keep in-memory tracking even when storage is blocked. */ }
  },[btcPolling.txid,btcIntent]);

  // Only a confirmed candidate can enter record-donation; failures never celebrate.
  useEffect(() => {
    if (
      !btcPollingEnabled ||
      btcPolling.status !== "found" ||
      !btcPolling.confirmed ||
      !btcPolling.txid ||
      !btcIntent
    )
      return;
    const run = btcRun.current;
    const hash = btcPolling.txid;
    const frozen = btcIntent;
    setBtcReceiptHash(hash);
    setBtcPollingEnabled(false);
    const finalize = async () => {
      if (btcRecording.current || run !== btcRun.current) return;
      btcRecording.current = true;
      setBtcRecordError(false);
      setBtcTxStep("finalizing");
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session || session.user.id !== (senderUserId || currentUserId))
          throw new Error("session changed");
        rememberPendingDonation({
          txHash: hash,
          recipientId: frozen.recipientId,
          senderId: session.user.id,
          amount: frozen.amount,
          tokenSymbol: "BTC",
          chainId: 0,
          btcIntent: frozen.token,
          message: frozen.message,
          postId: frozen.postId,
          timestamp: Date.now(),
        });
        const { data, error } = await supabase.functions.invoke("record-donation", {
          body: {
            sender_id: session.user.id,
            recipient_id: frozen.recipientId,
            amount: frozen.amount,
            token_symbol: "BTC",
            token_address: null,
            chain_id: 0,
            tx_hash: hash,
            btc_intent: frozen.token,
            message: frozen.message,
            post_id: frozen.postId,
            card_theme: "celebration",
            card_sound: "rich-1",
          },
          signal: AbortSignal.timeout(20000),
        });
        if (error || !data?.donation?.id) throw new Error("record not acknowledged");
        try {
          localStorage.removeItem(`pending_donation_${hash}`);
          clearPendingBtcIntent(session.user.id,frozen.token);
        } catch {
          /* optional */
        }
        if (run !== btcRun.current) return;
        invalidateDonationCache();
        setBtcTxStep("success");
        const cardData = buildCardData(hash, frozen.recipient, 0);
        setCelebrationData({ ...cardData, amount: frozen.amount, tokenSymbol: "BTC", chainId:0, senderWalletAddress:frozen.senderAddress, recipientWalletAddress:frozen.recipientAddress });
        setShowCelebration(true);
        setFlowStep("celebration");
        onSuccess?.();
      } catch {
        if (run === btcRun.current) {
          setBtcRecordError(true);
          setBtcTxStep("record_error");
        }
      } finally {
        btcRecording.current = false;
      }
    };
    btcRetry.current = () => void finalize();
    void finalize();
  }, [btcPolling.status, btcPolling.txid, btcPolling.confirmed, btcPollingEnabled, btcIntent]);

  useEffect(
    () => () => {
      ++btcRun.current;
    },
    [],
  );

  // ── Effects ──
  useEffect(() => {
    if (!isOpen || !currentUserId) return;
    (async () => {
      setSenderUserId(currentUserId);
      const { data } = await supabase
        .from('profiles')
        .select('username, display_name, avatar_url, wallet_address, public_wallet_address, btc_address')
        .eq('id', currentUserId)
        .single();
      if (data) setSenderProfile(data as SenderProfile);
    })();
  }, [isOpen, currentUserId, effectiveAddress]);

  useEffect(() => {
    if (!isOpen || !publicClient) return;
    const fetchGasPrice = async () => {
      try {
        const gasPrice = await publicClient.getGasPrice();
        const gasLimit = selectedToken.address ? 65000n : 21000n;
        const totalWei = gasPrice * gasLimit;
        setEstimatedGasPerTx((Number(totalWei) / 1e18) * 1.2);
      } catch {
        setEstimatedGasPerTx(0.0005);
      }
    };
    fetchGasPrice();
    const interval = setInterval(fetchGasPrice, 30000);
    return () => clearInterval(interval);
  }, [isOpen, publicClient, selectedToken.address]);

  useEffect(() => {
    if (isOpen) {
      setAmount("");
      setSelectedTemplate(null);
      setCustomMessage("");
      setSelectedToken(initialAsset?.token || defaultToken);
      setExternalTransferRecipients([]);
      setExternalTransferResults([]);
      setShowCelebration(false);
      setCelebrationData(null);
      setMultiSendProgress(null);
      setIsMultiSending(false);
      setFlowStep("form");
      ++btcRun.current;
      setBtcIntent(null);
      setBtcRecordError(false);
      setBtcReceiptHash(null);
      setBtcTxStep("idle");
      setBtcPollingEnabled(false);
      setBtcBip21Url("");
      setSelectedChainId(
        initialAsset?.chainId ?? (chainId === BSC_TESTNET ? BSC_TESTNET : BSC_MAINNET),
      );
      search.resetSearch();
      resetState();

      // Khôi phục pending intent nếu user vừa quay lại từ MetaMask
      const pending = readPendingGiftIntent();
      if (pending && !initialAsset) {
        if (pending.amount) setAmount(pending.amount);
        if (pending.message) setCustomMessage(pending.message);
        if (pending.tokenSymbol) {
          const tk = SUPPORTED_TOKENS.find(t => t.symbol === pending.tokenSymbol);
          if (tk) setSelectedToken(tk);
        }
        logWalletEvent('gift.intent.restored', { recipient: pending.recipientUsername, token: pending.tokenSymbol, amount: pending.amount });
        toast.info('Đã khôi phục bản nháp quà từ phiên trước. Bạn có thể tiếp tục gửi.');
      }
    }
  }, [isOpen]);

  useEffect(()=>{
    if(!isOpen) {++btcRun.current;btcPolling.stop();setBtcPollingEnabled(false);}
  },[isOpen]);

  const previousBtcOwner = useRef(currentUserId);
  useEffect(() => {
    if (previousBtcOwner.current === currentUserId) return;
    previousBtcOwner.current = currentUserId;
    ++btcRun.current;
    btcPolling.stop();
    setBtcPollingEnabled(false);
    setBtcIntent(null);
    setBtcBip21Url("");
    setBtcTxStep("idle");
    setBtcRecordError(false);
    setAmount("");
  }, [currentUserId]);

  // Resume monitoring the exact saved request; never prepare/open another wallet payment.
  useEffect(() => {
    if (!isOpen || !currentUserId) return;
    try {
      const raw = localStorage.getItem(`btc_send_intent:${currentUserId}`);
      if (!raw) return;
      const saved = JSON.parse(raw) as BtcSendIntent & { recipient: ResolvedRecipient };
      if (
        !saved.token ||
        saved.ownerId !== currentUserId ||
        !saved.recipient ||
        saved.recipient.id !== saved.recipientId
      )
        return;
      if (presetRecipient?.id && presetRecipient.id !== saved.recipientId) {
        toast.info(
          "Có yêu cầu BTC đang chờ cho người nhận khác. Mở ví và tiếp tục theo dõi trước khi tạo lần gửi mới.",
        );
        return;
      }
      btcPaymentUri(saved.recipientAddress, saved.amount);
      setSelectedChainId(BTC_MAINNET);
      setSelectedToken(SUPPORTED_TOKENS.find(t => t.symbol === 'BTC')!);
      search.handleClearAll();
      search.handleBulkAdd([saved.recipient]);
      setBtcIntent(saved);
      setCustomMessage(saved.message || '');
      setAmount(saved.amount);
      setBtcBip21Url(btcPaymentUri(saved.recipientAddress, saved.amount));
      setFlowStep("confirm");
      setBtcTxStep("signing");
      setBtcPollingEnabled(true);
      toast.info(
        "Đang tiếp tục theo dõi yêu cầu BTC trước đó. Nếu đã gửi trong ví, không gửi lại.",
      );
    } catch {
      /* A malformed local draft must never trigger a transfer. */
    }
  }, [isOpen, currentUserId]);

  // ── Emit txStep → GiftTransactionContext để FloatingBar hiển thị ──
  // QUAN TRỌNG: KHÔNG được early-return khi dialog đóng. GiftTransactionProvider
  // sống ở App.tsx, thanh nổi phải tiếp tục nhận update để không kẹt ở "broadcasted".
  useEffect(() => {
    // Multi-send có UI progress riêng (MultiSendProgress modal). KHÔNG để FloatingBar
    // tự bật theo `txStep` của hook single-send → tránh kẹt "Đã gửi giao dịch — chưa nhận xác nhận".
    if (isMultiMode || isMultiSending || isBtcNetworkEarly) return;

    const effective = isBtcNetworkEarly ? btcTxStep : txStep;
    if (effective === "idle") return;

    const recipient = recipientsWithWallet[0];
    const scanUrl = txHash ? getBscScanTxUrlByChain(txHash, selectedChainId) : null;

    if (!giftTx.current || giftTx.current.step === 'idle' || giftTx.current.step === 'success' || giftTx.current.step === 'error') {
      if (effective === 'signing') {
        giftTx.start({
          recipientUsername: recipient?.isExternal ? undefined : recipient?.username,
          recipientAvatarUrl: recipient?.avatarUrl ?? null,
          recipientId: recipient?.isExternal ? undefined : recipient?.id,
          tokenSymbol: getGiftTokenLabel(selectedToken.symbol, selectedChainId),
          amount,
          chainId: selectedChainId,
          step: 'signing',
          txHash,
          scanUrl,
        });
        return;
      }
    }

    if (effective === 'success') {
      giftTx.finishSuccess(txHash ?? giftTx.current?.txHash ?? '', scanUrl);
      clearPendingGiftIntent();
    } else if (effective === 'timeout') {
      giftTx.finishError('Giao dịch quá thời gian chờ', 'Kiểm tra ví hoặc thử lại sau giây lát.');
    } else {
      giftTx.update({ step: effective as any, txHash, scanUrl });
    }
  }, [txStep, btcTxStep, txHash, isBtcNetworkEarly, selectedChainId, selectedToken.symbol, amount, recipientsWithWallet, giftTx, isMultiMode, isMultiSending]);

  // ── Handlers ──
  const handleSelectTemplate = (template: MessageTemplate) => {
    setSelectedTemplate(template);
    if (template.id !== 'custom') setCustomMessage(template.message);
  };

  const handleMaxAmount = () => {
    if (isBtcNetwork) {
      toast.info(
        "Phí Bitcoin do ví gửi tính. Hãy chọn MAX trong ví để ví trừ đúng phí; không dùng toàn bộ số dư hồ sơ.",
      );
      return;
    }
    if (formattedBalance > 0 && recipientsWithWallet.length > 0) {
      const perPerson = !resolvedTokenAddress
        ? Math.max(0, (formattedBalance - estimatedGasPerTx * recipientsWithWallet.length) / recipientsWithWallet.length)
        : formattedBalance / recipientsWithWallet.length;
      setAmount(perPerson.toString());
    }
  };

  const handleCopyAddress = (addr: string) => {
    navigator.clipboard.writeText(addr);
    toast.success(t('copiedAddressToast'));
  };

  const handleEmojiSelect = (emoji: string) => setCustomMessage(prev => prev + emoji);

  const handleConnectWallet = useCallback(async () => {
    if (isConnectingWallet) return;

    setIsConnectingWallet(true);
    logWalletEvent('gift.connect.click', {
      isMobile: isMobileDevice(),
      isInjectedMobile: isInjectedMobileBrowser(),
      hasOpenConnectModal: Boolean(openConnectModal),
      selectedChainId,
    });
    try {
      const injectedProvider = getInjectedProvider();

      // Trong dApp browser của ví (MetaMask/Trust/Bitget) → kết nối bằng connector
      // injected của wagmi, giống trang Ví (WalletCenterContainer). KHÔNG gọi thẳng
      // eth_requestAccounts nữa: cách đó chỉ xin quyền từ ví mà không cập nhật
      // trạng thái wagmi, nên hộp tặng quà vẫn hiện "chưa kết nối" dù đã báo thành công.
      // Chỉ báo thành công khi connectAsync chạy xong thật.
      if (isInjectedMobileBrowser() && injectedProvider) {
        await connectAsync({ connector: injected() });
        logWalletEvent('gift.connect.success', { via: 'injected-mobile' });
        toast.success('Ví đã được kết nối.');
        return;
      }

      // Mobile browser thường (Safari/Chrome) → mở sheet hướng dẫn deep-link thay vì
      // mở thẳng RainbowKit (popup WC không deep-link được, gây "không kết nối được").
      if (isMobileDevice() && !injectedProvider) {
        // Lưu pending intent để khôi phục form khi user quay về Fun.Rich từ MetaMask
        const recipient = recipientsWithWallet[0] || effectiveRecipients[0];
        rememberPendingGiftIntent({
          recipientId: recipient?.isExternal ? undefined : recipient?.id,
          recipientUsername: recipient?.isExternal ? undefined : recipient?.username,
          tokenSymbol: selectedToken.symbol,
          amount,
          message: customMessage,
          chainId: selectedChainId,
          postId,
        });
        logWalletEvent('gift.intent.saved', { recipient: recipient?.username });
        setShowMobileConnectGuide(true);
        return;
      }


      // Desktop có injected → mở RainbowKit (cho phép chọn FUN Wallet, MetaMask extension...).
      if (openConnectModal) {
        openConnectModal();
        return;
      }

      if (injectedProvider) {
        await connectAsync({ connector: injected() });
        logWalletEvent('gift.connect.success', { via: 'injected-desktop' });
        toast.success('Ví đã được kết nối.');
        return;
      }

      toast.info('Vui lòng cài hoặc mở ví MetaMask/Trust Wallet/Bitget để kết nối.');
    } catch (error) {
      logger.warn('[GIFT] connect wallet failed', { error });
      logWalletEvent('gift.connect.error', {
        message: (error as any)?.message,
        code: (error as any)?.code,
      });
      const friendly = getFriendlyWalletError(error);
      toast.error(friendly.title, {
        description: friendly.description,
        duration: 8000,
        action: friendly.showReportAction
          ? { label: 'Báo lỗi', onClick: () => exportWalletDebugLog() }
          : undefined,
      });
    } finally {
      setIsConnectingWallet(false);
    }
  }, [connectAsync, isConnectingWallet, openConnectModal, selectedChainId]);

  const handleInjectedSheetConnect = useCallback(async () => {
    try {
      await connectAsync({ connector: injected() });
      setShowMobileConnectGuide(false);
      logWalletEvent('gift.connect.success', { via: 'sheet-injected' });
      toast.success('Ví đã được kết nối.');
    } catch (e) {
      logWalletEvent('gift.connect.error', { via: 'sheet-injected', message: (e as any)?.message });
      const friendly = getFriendlyWalletError(e);
      toast.error(friendly.title, {
        description: friendly.description,
        action: friendly.showReportAction
          ? { label: 'Báo lỗi', onClick: () => exportWalletDebugLog() }
          : undefined,
      });
    }
  }, [connectAsync]);

  const handleSheetWalletConnect = useCallback(() => {
    setShowMobileConnectGuide(false);
    if (openConnectModal) openConnectModal();
  }, [openConnectModal]);

  // ── Donation recording ──
  const invalidateDonationCache = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['donation-history'] }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['public-donation-history'] }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['transaction-history'] }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['wallet-transfers'] }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['btc-transactions'] }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['reward-stats'] }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['notifications'] }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['feed-posts'] }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ['admin-donation-history'] }).catch(() => {});
    window.dispatchEvent(new Event('invalidate-feed'));
    window.dispatchEvent(new Event('invalidate-donations'));
    // Báo cho HistoryTab + useBtcTransactions refetch ngay
    window.dispatchEvent(new Event('wallet-transactions-updated'));
  }, []);

  const recordDonationWithRetry = useCallback(async (hash: string, recipient: ResolvedRecipient, session: { user: { id: string } }): Promise<boolean> => {
    if (recipient.isExternal) return true; // External transfers never create FUN.Rich gifts or pending donations.
    // GUARD: kiểm tra recipient snapshot có đầy đủ thông tin trước khi ghi DB
    if (!recipient?.id || (!recipient.walletAddress && !recipient.btcAddress)) {
      logger.error('[GIFT] Invalid recipient snapshot — abort record', { recipient });
      toast.error('Lỗi: thông tin người nhận không hợp lệ, không ghi giao dịch');
      return false;
    }
    const body = {
      sender_id: session.user.id, recipient_id: recipient.id, amount,
      token_symbol: selectedToken.symbol, token_address: resolvedTokenAddress || null,
      chain_id: selectedChainId, tx_hash: hash, message: customMessage,
      message_template: selectedTemplate?.id, post_id: postId,
      card_theme: 'celebration', card_sound: 'rich-1',
    };
    // SAFETY NET: lưu pending NGAY khi có hash để usePendingDonationRecovery
    // bắt được nếu mobile in-app browser bị unmount giữa chừng (user back/close).
    // Sẽ remove khi record-donation thành công.
    try {
      localStorage.setItem(`pending_donation_${hash}`, JSON.stringify({
        txHash: hash, recipientId: recipient.id, senderId: session.user.id,
        amount, tokenSymbol: selectedToken.symbol, tokenAddress: resolvedTokenAddress || null,
        chainId: selectedChainId, message: customMessage, messageTemplate: selectedTemplate?.id,
        postId, timestamp: Date.now(),
      }));
    } catch (e) { logger.warn('[GIFT] Could not write pending_donation safety net', (e as Error)?.message); }
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { data: donationData, error } = await supabase.functions.invoke('record-donation', { body });
        if (!error && donationData?.donation?.id) {
          logger.debug(`[GIFT] record-donation OK (attempt ${attempt + 1}):`, donationData.donation.id);
          localStorage.removeItem(`pending_donation_${hash}`);
          return true;
        }
        throw new Error(error?.message || 'Record failed');
      } catch (err: unknown) {
        logger.error(`[GIFT] record-donation attempt ${attempt + 1} failed:`, (err as Error)?.message);
        if (attempt === 0) await new Promise(r => setTimeout(r, 2000));
      }
    }
    localStorage.setItem(`pending_donation_${hash}`, JSON.stringify({
      txHash: hash, recipientId: recipient.id, senderId: session.user.id,
      amount, tokenSymbol: selectedToken.symbol, tokenAddress: resolvedTokenAddress || null,
      chainId: selectedChainId, message: customMessage, messageTemplate: selectedTemplate?.id,
      postId, timestamp: Date.now(),
    }));
    return false;
  }, [amount, selectedChainId, resolvedTokenAddress, customMessage, postId, selectedTemplate?.id, selectedToken]);

  const recordDonationBackground = useCallback(async (hash: string, recipient: ResolvedRecipient) => {
    if (recipient.isExternal) { invalidateDonationCache(); return; }
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const ok = await recordDonationWithRetry(hash, recipient, session);
      if (ok) invalidateDonationCache();
    } catch (err) { logger.error('[GIFT] recordDonationBackground error:', err); }
  }, [recordDonationWithRetry, invalidateDonationCache]);

  const recordMultiDonationsSequential = useCallback(async (results: MultiSendResult[]) => {
    const successResults = results.filter(result => !result.recipient.isExternal);
    if (!successResults.length) { invalidateDonationCache(); return; }
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      let recorded = 0;
      for (let i = 0; i < successResults.length; i++) {
        const result = successResults[i];
        if (result.txHash) {
          const ok = await recordDonationWithRetry(result.txHash, result.recipient, session);
          if (ok) {
            recorded++;
            invalidateDonationCache();
            logger.debug(`[GIFT] Recorded ${recorded}/${successResults.length} donations`);
          }
          // Delay 1.5s giữa mỗi lần gọi để tránh race condition
          if (i < successResults.length - 1) {
            await new Promise(r => setTimeout(r, 1500));
          }
        }
      }
      logger.debug(`[GIFT] Final: Recorded ${recorded}/${successResults.length} donations`);
      if (recorded < successResults.length) toast.warning(t('unrecordedWarning').replace('{count}', String(successResults.length - recorded)), { duration: 10000 });
    } catch (err) { logger.error('[GIFT] recordMultiDonationsSequential error:', err); }
  }, [recordDonationWithRetry, invalidateDonationCache]);

  // ── Send logic ──
  const walletToken = {
    symbol: selectedToken.symbol, name: selectedToken.name,
    address: (resolvedTokenAddress || null) as `0x${string}` | null,
    decimals: selectedToken.decimals, logo: selectedToken.logo, color: selectedToken.color,
  };

  /** Wait for blockchain receipt before recording donation */
  const waitForReceipt = useCallback(async (hash: string): Promise<boolean> => {
    if (!publicClient) return false;
    try {
      // txStep is managed by useSendToken, no override needed
      const receipt = await publicClient.waitForTransactionReceipt({
        hash: hash as `0x${string}`,
        confirmations: 1,
        timeout: 60_000,
      });
      return receipt.status === 'success';
    } catch (err) {
      logger.error('[GIFT] waitForReceipt failed:', (err as Error)?.message);
      return false;
    }
  }, [publicClient]);

  const handleSend = async () => {
    if (isSendDisabled) return;
    setExternalTransferResults([]);
    setExternalTransferRecipients(recipientsWithWallet.some(r => r.isExternal) ? recipientsWithWallet.map(r => ({ ...r })) : []);
    // Prepare a server-signed immutable intent before exposing a payment request.
    if (isBtcNetwork) {
      if (btcPreparing.current || !btcSingleRecipient || !btcAmountValid || !compatibleAsset)
        return;
      try {
        const pending = localStorage.getItem(`btc_send_intent:${senderUserId || currentUserId}`);
        if (pending) {
          toast.error(
            "Có yêu cầu BTC đang chờ. Mở lại đúng người nhận để theo dõi; không tạo lần gửi trùng.",
          );
          return;
        }
      } catch {
        toast.error(
          "Không đọc được yêu cầu BTC đã lưu. Kiểm tra lưu trữ trình duyệt trước khi tiếp tục.",
        );
        return;
      }
      btcPreparing.current = true;
      const run = ++btcRun.current;
      setBtcIntent(null);setBtcBip21Url('');setBtcReceiptHash(null);
      setBtcTxStep("signing");
      setBtcRecordError(false);
      try {
        const recipient = { ...recipientsWithWallet[0] };
        const { data, error } = await supabase.functions.invoke("record-donation", {
          body: {
            action: "prepare_btc_send",
            recipient_id: recipient.id,
            amount: canonicalBtc(amount),
          },
          signal: AbortSignal.timeout(20000),
        });
        if(error) {
          let detail='Chuẩn bị BTC chưa thành công. Kiểm tra ví gửi và nhận đã xác minh quyền sở hữu trong hồ sơ.';
          try {const body=await error.context?.json();if(typeof body?.error==='string')detail=body.error;}catch{ /* safe default */ }
          throw new Error(detail);
        }
        if (
          error ||
          !data?.token ||
          data.ownerId !== (senderUserId || currentUserId) ||
          !data?.recipientAddress ||
          !Array.isArray(data.baseline)
        )
          throw new Error(
            "Chuẩn bị BTC chưa thành công. Kiểm tra ví gửi và nhận đã xác minh quyền sở hữu trong hồ sơ.",
          );
        if (run !== btcRun.current) return;
        const prepared = {
          ...data,
          message: customMessage, postId,
          recipient: { ...recipient, btcAddress: data.recipientAddress },
        } as BtcSendIntent & { recipient: ResolvedRecipient };
        const uri = btcPaymentUri(prepared.recipientAddress, prepared.amount);
        // Required for returning from the external wallet without creating a second payment.
        try {
          localStorage.setItem(
            `btc_send_intent:${senderUserId || currentUserId}`,
            JSON.stringify(prepared),
          );
        } catch {
          throw new Error("Trình duyệt chưa cho lưu yêu cầu BTC. Hãy bật lưu trữ trước khi mở ví.");
        }
        setBtcIntent(prepared);
        setAmount(prepared.amount);
        setBtcBip21Url(uri);
        setBtcPollingEnabled(true);
        // No automatic redirect: the explicit button in the panel opens the wallet.
      } catch (err) {
        if (run === btcRun.current) {
          setBtcTxStep("idle");
          toast.error((err as Error).message);
        }
      } finally {
        btcPreparing.current = false;
      }
      return;
    }

    if (recipientsWithWallet.length === 1) {
      // Single send — FREEZE recipient snapshot để tránh prop đổi giữa async flow
      const frozenRecipient: ResolvedRecipient = { ...recipientsWithWallet[0] };
      if (!frozenRecipient?.walletAddress) { toast.error(t('recipientNoWalletToast')); return; }
      try {
        const hash = await sendToken({ token: walletToken, recipient: frozenRecipient.walletAddress, amount, skipBackground: true, targetChainId: selectedChainId });
        if (hash) {
          if (frozenRecipient.isExternal) setExternalTransferResults([{ recipient: frozenRecipient, success: true, txHash: hash }]);
          // Android may suspend/unmount this dialog while the receipt is pending.
          // Save recovery data before presenting the card or awaiting the network.
          if (frozenRecipient.id && !frozenRecipient.isExternal) {
            rememberPendingDonation({
              txHash: hash, recipientId: frozenRecipient.id,
              senderId: senderUserId || currentUserId || undefined,
              amount, tokenSymbol: selectedToken.symbol,
              tokenAddress: resolvedTokenAddress || undefined,
              chainId: selectedChainId, message: customMessage,
              messageTemplate: selectedTemplate?.id, postId,
              timestamp: Date.now(),
            });
          }
          // VERIFY: recipient hiện tại (sau await) phải khớp với snapshot lúc bấm Gửi
          const currentRecipient = recipientsWithWallet[0];
          if (currentRecipient?.id !== frozenRecipient.id || currentRecipient?.walletAddress !== frozenRecipient.walletAddress) {
            logger.warn('[GIFT] Recipient changed during send — using FROZEN snapshot', {
              frozen: { id: frozenRecipient.id, wallet: frozenRecipient.walletAddress },
              current: { id: currentRecipient?.id, wallet: currentRecipient?.walletAddress },
            });
          }
          // Optimistic: show celebration immediately after hash received (dùng snapshot)
          const cardData = buildCardData(hash, frozenRecipient, parsedAmountNum);
          setCelebrationData(cardData); setShowCelebration(true); setFlowStep('celebration');
          onSuccess?.();

          // Background: receipt check + record donation (non-blocking) — dùng snapshot
          (async () => {
            try {
              const confirmed = await waitForReceipt(hash);
              if (!confirmed) {
                logger.warn('[GIFT] Receipt not confirmed, tx may have reverted:', hash);
              }
            } catch (e) {
              logger.error('[GIFT] Background receipt check failed:', (e as Error)?.message);
            }
            try {
              if (frozenRecipient.id) recordDonationBackground(hash, frozenRecipient);
            } catch (recordErr) {
              logger.error('[GIFT] recordDonation failed:', (recordErr as Error)?.message);
            }
          })();
        }
      } catch (err) {
        logger.error('[GIFT] Single send error:', (err as Error)?.message);
        toast.error(t('sendGiftError'));
        resetState();
      }
    } else {
      // ──────────────────────────────────────────────────────────────
      // NHÁNH A: FunDisperse — 1 (hoặc vài) chữ ký cho cả lô.
      // Kích hoạt khi: không phải BTC, contract đã deploy trên chain hiện tại, >1 recipient.
      // ──────────────────────────────────────────────────────────────
      if (isDisperseAvailable(selectedChainId)) {
        const frozenRecipients: ResolvedRecipient[] = recipientsWithWallet.map(r => ({ ...r }));
        const payload: DisperseRecipientPayload[] = frozenRecipients
          .filter(r => !!r.walletAddress)
          .map(r => ({
            address: r.walletAddress as `0x${string}`,
            amount,
            refId: r.id,
          }));
        if (payload.length === 0) { toast.error('Không có người nhận có ví hợp lệ'); return; }
        giftTx.dismiss(); // Xoá state single-send cũ để FloatingBar không bật sai
        setIsMultiSending(true); setCurrentSendingIndex(-1);
        setMultiSendProgress({ current: 0, total: payload.length, results: [] });
        try {
          const batchResults = await disperseSend({
            token: walletToken,
            recipients: payload,
            targetChainId: selectedChainId,
            onProgress: ({ phase, batchIndex, totalBatches }) => {
              if (phase === 'signing' || phase === 'confirming') {
                const done = (batchIndex ?? 0) * 250;
                setMultiSendProgress(prev => prev ? {
                  ...prev,
                  current: Math.min(done + (phase === 'confirming' ? 250 : 0), payload.length),
                } : prev);
              }
            },
          });
          // Build kết quả: mọi recipient trong cùng lô share txHash của lô
          const allResults: MultiSendResult[] = [];
          for (const batch of batchResults) {
            for (const rec of batch.recipients) {
              const original = frozenRecipients.find(r => r.id === rec.refId);
              if (original) {
                allResults.push({ recipient: original, success: true, txHash: batch.txHash });
              }
            }
          }
          setExternalTransferResults(allResults);
          setMultiSendProgress({ current: payload.length, total: payload.length, results: allResults });
          // Ghi DB tuần tự (mỗi recipient = 1 donation row, share tx_hash)
          recordMultiDonationsSequential(allResults);
          // Hiện celebration tổng kết với lô đầu tiên
          const firstSuccess = allResults[0];
          if (firstSuccess?.txHash) {
            const cardData = buildCardData(firstSuccess.txHash, firstSuccess.recipient, parsedAmountNum);
            setCelebrationData(cardData); setShowCelebration(true); setFlowStep('celebration');
          }
          onSuccess?.();
          setIsMultiSending(false);
          giftTx.dismiss();
          return;
        } catch (err) {
          logger.error('[GIFT] Disperse send failed:', (err as Error)?.message);
          toast.error('Gửi disperse thất bại: ' + ((err as Error)?.message || 'Lỗi không xác định'));
          setIsMultiSending(false);
          giftTx.dismiss();
          return;
        }
      }

      // ──────────────────────────────────────────────────────────────
      // NHÁNH B (fallback): ký tuần tự — giữ nguyên logic cũ.
      // ──────────────────────────────────────────────────────────────
      const frozenRecipients: ResolvedRecipient[] = recipientsWithWallet.map(r => ({ ...r }));
      giftTx.dismiss(); // Xoá state single-send cũ để FloatingBar không tự bật giữa loop
      setIsMultiSending(true);
      setCurrentSendingIndex(-1);
      const results: MultiSendResult[] = [];
      const backgroundTasks: Array<{ hash: string; recipient: ResolvedRecipient }> = [];
      setMultiSendProgress({ current: 0, total: frozenRecipients.length, results: [] });
      for (let i = 0; i < frozenRecipients.length; i++) {
        const recipient = frozenRecipients[i];
        if (!recipient?.id || !recipient.walletAddress) {
          results.push({ recipient, success: false, error: 'Thiếu thông tin người nhận' });
          continue;
        }
        setCurrentSendingIndex(i);
        setMultiSendProgress((prev) => (prev ? { ...prev, current: i + 1 } : prev));
        // Bỏ sleep 500ms giữa các tx — wagmi v2 đã tự xếp hàng nonce.
        try {
          const hash = await sendToken({ token: walletToken, recipient: recipient.walletAddress, amount, skipBackground: true, targetChainId: selectedChainId });
          if (hash) {
            // Optimistic: treat hash as success
            results.push({ recipient, success: true, txHash: hash });
            backgroundTasks.push({ hash, recipient });
            // SAFETY NET: lưu pending NGAY khi có hash (đề phòng unmount giữa chừng)
            try {
              const { data: { session } } = await supabase.auth.getSession();
              if (session?.user && !recipient.isExternal) {
                localStorage.setItem(`pending_donation_${hash}`, JSON.stringify({
                  txHash: hash, recipientId: recipient.id, senderId: session.user.id,
                  amount, tokenSymbol: selectedToken.symbol, tokenAddress: resolvedTokenAddress || null,
                  chainId: selectedChainId, message: customMessage, messageTemplate: selectedTemplate?.id,
                  postId, timestamp: Date.now(),
                }));
              }
            } catch (e) { logger.warn('[GIFT] multi pending safety net failed', (e as Error)?.message); }
          } else {
            results.push({ recipient, success: false, error: t('txRejected') });
          }
        } catch (err: unknown) {
          results.push({ recipient, success: false, error: (err as Error)?.message || t('sendError') });
        }
        setMultiSendProgress((prev) => (prev ? { ...prev, results: [...results] } : prev));
      }
      // Reset state hook 1 lần duy nhất sau khi loop xong — tránh re-render giữa các tx
      // (re-render có thể disconnect ví mobile trên iOS Safari + MetaMask DApp).
      resetState();
      setCurrentSendingIndex(-1);
      setIsMultiSending(false);
      giftTx.dismiss();
      setExternalTransferResults(results);
      const successResults = results.filter(r => r.success);
      if (successResults.length > 0) {
        const cardData = buildMultiCardData(successResults, results, parsedAmountNum);
        setCelebrationData(cardData); setShowCelebration(true); setFlowStep('celebration'); onSuccess?.();
        if (results.some(r => !r.success)) {
          toast.warning(`Không gửi được cho: ${results.filter(r => !r.success).map(r => `@${r.recipient.username}`).join(', ')}`, { duration: 8000 });
        }
        // Background: receipt checks PARALLEL + record donations (non-blocking)
        (async () => {
          await Promise.allSettled(backgroundTasks.map(task => waitForReceipt(task.hash)));
          await recordMultiDonationsSequential(successResults);
        })();
      } else {
        toast.error(t('noRecipientSuccess'));
      }
    }
  };


  const shortenAddr = (addr?: string | null) =>
    addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : 'Người nhận';

  const buildCardData = (hash: string, recipient: ResolvedRecipient, parsedAmount: number): GiftCardData => ({
    id: crypto.randomUUID(), amount, tokenSymbol: getGiftTokenLabel(selectedToken.symbol, selectedChainId), chainId: selectedChainId,
    senderUsername: senderProfile?.username || 'Người gửi',
    senderDisplayName: senderProfile?.display_name || senderProfile?.username || 'Người gửi',
    senderAvatarUrl: senderProfile?.avatar_url, senderId: senderUserId || undefined,
    senderWalletAddress: effectiveAddress,
    recipientUsername: recipient.username || shortenAddr(recipient.walletAddress || recipient.btcAddress),
    recipientDisplayName: recipient.displayName || recipient.username || shortenAddr(recipient.walletAddress || recipient.btcAddress),
    recipientAvatarUrl: recipient.avatarUrl, recipientId: recipient.isExternal ? undefined : recipient.id,
    recipientWalletAddress: recipient.walletAddress, message: customMessage, txHash: hash,
    lightScoreEarned: Math.floor(parsedAmount / 100), createdAt: new Date().toISOString(),
  });

  const buildMultiCardData = (
    successResults: MultiSendResult[],
    allResults: MultiSendResult[],
    parsedAmount: number,
  ): GiftCardData => {
    const first = successResults[0];
    const successNames = successResults.map(r => `@${r.recipient.username}`).join(', ');
    return {
      id: crypto.randomUUID(),
      amount: (parsedAmount * successResults.length).toString(),
      tokenSymbol: getGiftTokenLabel(selectedToken.symbol, selectedChainId),
      chainId: selectedChainId,
      senderUsername: senderProfile?.username || 'Người gửi',
      senderDisplayName: senderProfile?.display_name || senderProfile?.username || 'Người gửi',

      senderAvatarUrl: senderProfile?.avatar_url,
      senderId: senderUserId || undefined,
      senderWalletAddress: address,
      recipientUsername: successResults.length === 1 ? first.recipient.username : successNames,
      recipientDisplayName:
        successResults.length === 1
          ? first.recipient.displayName || first.recipient.username
          : `${successResults.length} ${t('multiRecipientLabel')}`,
      recipientAvatarUrl: successResults.length === 1 ? first.recipient.avatarUrl : null,
      recipientId: first.recipient.id,
      recipientWalletAddress: first.recipient.walletAddress || '',
      message: customMessage,
      txHash: first.txHash || "",
      lightScoreEarned: Math.floor((parsedAmount * successResults.length) / 100),
      createdAt: new Date().toISOString(),
      multiRecipients: allResults.map(r => ({
        username: r.recipient.username, avatarUrl: r.recipient.avatarUrl,
        recipientId: r.recipient.id, walletAddress: r.recipient.walletAddress || '',
        success: r.success, txHash: r.txHash, error: r.error,
      })),
    };
  };

  const handleSendReminder = async () => {
    const noWalletRecipient = recipientsWithoutWallet[0];
    if (!noWalletRecipient?.id) return;
    setIsSendingReminder(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { toast.error(t('loginRequiredToast')); return; }
      const { error } = await supabase.functions.invoke('notify-gift-ready', {
        body: { recipientId: noWalletRecipient.id, notificationType: 'no_wallet' },
      });
      if (error) throw error;
      toast.success(t('reminderSentToast').replace('{username}', noWalletRecipient.username));
    } catch (error) {
      logger.error('[GIFT] Error sending reminder:', error);
      toast.error(t('cannotSendReminderToast'));
    } finally { setIsSendingReminder(false); }
  };

  const handleCloseCelebration = () => {
    setShowCelebration(false); setCelebrationData(null);
    // Reset send state triệt để trước khi đóng — đảm bảo lần gửi tiếp không bị kẹt
    resetState();
    onClose();
  };

  const handleDialogClose = () => {
    if (isBtcNetwork) {
      ++btcRun.current;
      btcPolling.stop();
      setBtcPollingEnabled(false);
      onClose();
      return;
    }
    if (txStep === 'signing' || isMultiSending) return;
    onClose();
  };

  const dialogTitle = useMemo(() => {
    if (effectiveRecipients.length === 1 && effectiveRecipients[0].isExternal) return `Gửi ${selectedToken.symbol} tới ví ngoài FUN.Rich`;
    if (effectiveRecipients.length === 1) return `${t('giftDialogTitle')} @${effectiveRecipients[0].username} 🎁❤️🎉`;
    if (effectiveRecipients.length > 1) return `${t('giftDialogTitle')} ${effectiveRecipients.length} ${t('giftDialogTitlePeople')}`;
    return t('giftDialogTitleGeneric');
  }, [effectiveRecipients, selectedToken.symbol, t]);

  const showMainDialog = isOpen && flowStep !== 'celebration';

  // ── Mobile UX: Watchdog reset nếu tx kẹt quá 90s (user bỏ ví, không quay lại) ──
  useEffect(() => {
    // A wallet signing request can still return a broadcast hash after 90s.
    // Resetting it here would allow another send while the first is unresolved.
    if (!isPending || txStep === 'idle' || txStep === 'signing') return;
    const timer = setTimeout(() => {
      toast.error('Quá thời gian chờ giao dịch. Vui lòng kiểm tra ví và thử lại.', { duration: 8000 });
      resetState();
    }, 90_000);
    return () => clearTimeout(timer);
  }, [txStep, isPending, resetState]);

  // ── Mobile UX: Khi user quay lại tab từ ví ngoài → recheck receipt nếu có txHash treo ──
  useEffect(() => {
    if (!showMainDialog) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible' && txHash && txStep !== 'idle') {
        recheckReceipt?.();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [showMainDialog, txHash, txStep, recheckReceipt]);

  // ── Render ──
  return (
    <>
      <Dialog open={showMainDialog} onOpenChange={(open) => !open && handleDialogClose()}>
        <DialogContent
          className="!grid-rows-none !flex !flex-col w-[100vw] sm:w-[95vw] max-w-md lg:max-w-[720px] h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[90vh] rounded-none sm:rounded-lg p-0 sm:p-0 overflow-hidden"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="px-4 pt-4 sm:px-6 sm:pt-6 pb-2" style={{ paddingTop: 'max(env(safe-area-inset-top, 0px), 1rem)' }}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base pr-10">
                <Gift className="w-5 h-5 text-gold shrink-0" />
                <span className="break-words">{dialogTitle}</span>
              </DialogTitle>
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pb-6 sm:px-6 sm:pb-6 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent" style={{ WebkitOverflowScrolling: 'touch' as any }}>
            {IS_MAINTENANCE && (
              <div className="py-4 space-y-4">
                <div className="bg-destructive/10 border-2 border-destructive/30 rounded-xl p-5 text-center space-y-3">
                  <div className="text-4xl">🔧</div>
                  <h3 className="font-bold text-destructive text-lg">{t('maintenancePause')}</h3>
                  <p className="text-sm text-muted-foreground">{t('maintenancePauseDesc')}</p>
                </div>
                <Button variant="outline" className="w-full" onClick={handleDialogClose}>
                  {t("closeBtnText")}
                </Button>
              </div>
            )}

            {!IS_MAINTENANCE && (
              <>
                {/* Step indicator */}
                <div className="flex items-center gap-2 mb-2">
                  {["form", "confirm"].map((step, idx) => (
                    <div key={step} className="flex items-center gap-1 flex-1">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    flowStep === step ? 'bg-primary text-primary-foreground' : flowStep === 'confirm' && idx === 0
                              ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'
                  }`}
                      >
                        {idx + 1}
                      </div>
                      <span className="text-xs text-muted-foreground hidden sm:inline">
                        {idx === 0 ? t('stepInfoLabel') : t('stepConfirmLabel')}
                      </span>
                      {idx < 1 && <div className="flex-1 h-px bg-border" />}
                    </div>
                  ))}
                </div>

                {isBtcNetwork && btcIntent && !btcPollingEnabled && btcTxStep === "idle" && (
                  <div className="rounded-lg border p-3 text-sm space-y-2">
                    <p>
                      Có yêu cầu BTC đã lưu. Nếu đã gửi trong ví, chỉ tiếp tục theo dõi, không gửi
                      lại.
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setBtcTxStep("signing");
                        setBtcPollingEnabled(true);
                        setFlowStep("confirm");
                      }}
                    >
                      Tiếp tục theo dõi (không gửi BTC)
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        if (
                          !window.confirm(
                            "Chỉ bỏ yêu cầu nếu bạn chắc chắn CHƯA gửi BTC trong ví. Nếu đã gửi, hãy tiếp tục theo dõi hoặc liên hệ hỗ trợ.",
                          )
                        )
                          return;
                        ++btcRun.current;
                        btcPolling.stop();
                        try {
                          localStorage.removeItem(
                            `btc_send_intent:${senderUserId || currentUserId}`,
                          );
                        } catch {
                          return;
                        }
                        setBtcIntent(null);
                        setBtcBip21Url("");
                        setBtcPollingEnabled(false);
                        setBtcTxStep("idle");
                        setFlowStep("form");
                      }}
                    >
                      Tôi chưa gửi BTC, bỏ yêu cầu
                    </Button>
                  </div>
                )}
                {isBtcNetwork && !btcSingleRecipient && (
                  <p role="alert" className="p-3 text-sm text-destructive">
                    BTC hiện hỗ trợ một thành viên nhận quà mỗi lần. Vui lòng bỏ các người nhận
                    khác.
                  </p>
                )}
                {flowStep === "form" && (
                  <GiftFormStep
                    senderProfile={senderProfile}
                    effectiveAddress={effectiveAddress}
                    selectedToken={selectedToken}
                    onSelectToken={(t) => {
                      setSelectedToken(t);
                      setAmount("");
                      if (t.symbol === "BTC") setSelectedChainId(BTC_MAINNET);
                    }}
                    formattedBalanceExact={isBtcNetwork ? formatUnits(BigInt(btcBalanceSats || '0'),8) : undefined}
                    balanceUnavailable={isBtcNetwork && (!!btcBalanceError || btcBalanceLoading)}
                    formattedBalance={formattedBalance}
                    disabledTokens={disabledTokens}
                    extraTokens={walletCustomTokenOptions}
                    selectedChainId={selectedChainId}
                    onChainChange={(id) => {
                  setSelectedChainId(id);
                  setAmount('');
                  // Auto-switch token theo chain mới:
                  // - BTC mainnet → token BTC (tránh ghi nhầm BNB/BTCB vào biên nhận)
                  // - BSC mà token hiện tại không khả dụng → fallback BNB
                  if (id === BTC_MAINNET) {
                    const btcToken = SUPPORTED_TOKENS.find(t => t.symbol === 'BTC');
                    if (btcToken && selectedToken.symbol !== 'BTC') setSelectedToken(btcToken);
                  } else if ((selectedToken.address && id !== BSC_MAINNET) || !isTokenAvailableOnChain(selectedToken.symbol, id)) {
                    const bnbToken = SUPPORTED_TOKENS.find(t => t.symbol === 'BNB');
                    if (bnbToken) setSelectedToken(bnbToken);
                  }
                }}
                    walletChainId={chainId}
                    amount={amount}
                    onAmountChange={setAmount}
                    onMaxAmount={handleMaxAmount}
                    onSelectQuickAmount={(n) => setAmount(n.toString())}
                    isMultiMode={isMultiMode}
                    parsedAmountNum={parsedAmountNum}
                    totalAmount={totalAmount}
                    estimatedUsd={estimatedUsd}
                    totalEstimatedUsd={totalEstimatedUsd}
                    minSendCheck={minSendCheck}
                    hasEnoughBalance={hasEnoughBalance}
                    isLargeAmount={isLargeAmount}
                    isPresetMode={isPresetMode}
                    effectiveRecipients={effectiveRecipients}
                    recipientsWithWallet={recipientsWithWallet}
                    recipientsWithoutWallet={recipientsWithoutWallet}
                    hasRecipients={hasRecipients}
                    resolvedRecipients={search.resolvedRecipients}
                    searchTab={search.searchTab}
                    searchQuery={search.searchQuery}
                    searchResults={search.searchResults}
                    isSearching={search.isSearching}
                    searchError={search.searchError}
                    onSearchTabChange={search.handleChangeTab}
                    onSearchQueryChange={search.setSearchQuery}
                    onSelectRecipient={search.handleSelectRecipient}
                    onRemoveRecipient={search.handleRemoveRecipient}
                    onClearAllRecipients={search.handleClearAll}
                    onBulkAddRecipients={search.handleBulkAdd}
                    senderUserId={senderUserId}
                    customMessage={customMessage}
                    onMessageChange={setCustomMessage}
                    selectedTemplate={selectedTemplate}
                    onSelectTemplate={handleSelectTemplate}
                    onEmojiSelect={handleEmojiSelect}
                    isConnected={isConnected}
                    isConnectingWallet={isConnectingWallet}
                    isWrongNetwork={isWrongNetwork}
                    needsGasWarning={needsGasWarning}
                    bnbBalanceNum={bnbBalanceNum}
                    estimatedGasPerTx={estimatedGasPerTx}
                    onConnectWallet={handleConnectWallet}
                    linkedWalletAddress={!isConnected ? linkedWalletAddress : null}
                    onSwitchChain={() => switchChain({ chainId: selectedChainId })}
                    canProceedToConfirm={canProceedToConfirm}
                    isInProgress={isInProgress}
                    onGoToConfirm={() => {
                  if (recipientsExceedLimit) {
                    toast.error(`Vượt giới hạn ${MAX_RECIPIENTS_TOTAL} ví/lần. Vui lòng bớt ${recipientsWithWallet.length - MAX_RECIPIENTS_TOTAL} ví.`);
                    return;
                  }
                  if (canProceedToConfirm) setFlowStep('confirm');
                }}
                    onClose={handleDialogClose}
                    onSendReminder={handleSendReminder}
                    isSendingReminder={isSendingReminder}
                    onCopyAddress={handleCopyAddress}
                  />
                )}

                {flowStep === "confirm" && (
                  <>
                    {!isBtcNetwork && (
                  <MultiSendModeBanner
                    chainId={selectedChainId}
                    recipientCount={recipientsWithWallet.length}
                  />
                )}
                    {btcRecordError && (
                      <div
                        role="alert"
                        className="space-y-2 rounded-lg border border-destructive p-3 text-sm"
                      >
                        <p>
                          BTC đã có xác nhận trên mạng nhưng chưa ghi nhận được quà. Không gửi lại
                          tiền.
                        </p>
                        {btcReceiptHash && (
                          <a
                            className="text-primary underline"
                            target="_blank"
                            rel="noopener noreferrer"
                            href={`https://mempool.space/tx/${btcReceiptHash}`}
                          >
                            Kiểm tra giao dịch Bitcoin
                          </a>
                        )}
                        <Button variant="outline" onClick={() => btcRetry.current?.()}>
                          Thử ghi nhận lại (không gửi BTC)
                        </Button>
                      </div>
                    )}
                    <GiftConfirmStep
                      senderProfile={senderProfile} btcSenderAddress={btcIntent?.senderAddress}
                      address={address}
                      selectedToken={selectedToken}
                      amount={amount}
                      parsedAmountNum={parsedAmountNum}
                      totalAmount={totalAmount}
                      totalEstimatedUsd={totalEstimatedUsd}
                      selectedTokenPrice={selectedTokenPrice}
                      isMultiMode={isMultiMode}
                      selectedChainId={selectedChainId}
                      recipientsWithWallet={isBtcNetwork && btcIntent ? [btcIntent.recipient] : recipientsWithWallet}
                      customMessage={isBtcNetwork && btcIntent ? (btcIntent.message || '') : customMessage}
                      multiSendProgress={multiSendProgress}
                      isMultiSending={isMultiSending}
                      currentSendingIndex={currentSendingIndex}
                      txStep={effectiveTxStep}
                      stepInfo={stepInfo}
                      isInProgress={isInProgress}
                      isPending={isPending}
                      txHash={txHash}
                      scanUrl={scanUrl}
                      isSendDisabled={isSendDisabled}
                      onSend={handleSend}
                      onGoBack={() => !isInProgress && !isMultiSending && setFlowStep('form')}
                      onClose={handleDialogClose}
                      onRecheckReceipt={recheckReceipt}
                      onCopyAddress={handleCopyAddress}
                      onForceCancel={() => {
                  if(isBtcNetwork) {
                    ++btcRun.current;btcPolling.stop();setBtcPollingEnabled(false);setBtcTxStep('idle');
                    toast.info('Đã dừng theo dõi, không hủy giao dịch đã gửi trong ví. Không gửi lại BTC nếu ví đã broadcast.');return;
                  }
                  if (!isBtcNetwork && txStep === 'signing') {
                    reopenWalletApp();
                    toast.info('Hãy huỷ yêu cầu ngay trong app ví. FUN vẫn chờ kết quả để tránh gửi trùng.');
                    return;
                  }
                  // Mobile safety: MetaMask không phản hồi → reset toàn bộ trạng thái
                  resetState();
                  setBtcTxStep('idle');
                  setBtcPollingEnabled(false);
                  toast.info('Đã huỷ giao dịch. Bạn có thể thử lại.');
                }}
                      onReopenWallet={reopenWalletApp}
                      isBtcSigning={isBtcNetwork && btcTxStep === 'signing'}
                      btcBip21Url={btcBip21Url}
                      btcRecipientAddress={btcIntent?.recipientAddress || btcRecipientAddr || ''}
                      btcAmount={btcIntent?.amount || amount}
                      btcPollingStatus={btcPolling.status}
                      btcTxid={btcPolling.txid}
                    onBtcLookupTxid={(id)=>{
                      if(!btcIntent || !/^[0-9a-f]{64}$/.test(id) || btcIntent.expiresAt<=Date.now()) {toast.error('Yêu cầu đã hết hạn hoặc txid không hợp lệ. Nếu đã gửi BTC, liên hệ hỗ trợ; không gửi lại.');return;}
                      const next={...btcIntent,candidateTxid:id};
                      try{localStorage.setItem(`btc_send_intent:${next.ownerId}`,JSON.stringify(next));}catch{ /* in-memory tracking */ }
                      setBtcIntent(next);setBtcTxStep('signing');setBtcPollingEnabled(true);
                    }}
                      btcManualConfirmEnabled={false}
                      onBtcMarkManualSend={() => {
                  void btcPolling.markManualSend().then((ok) => {
                    if (!ok) toast.info(BTC_MANUAL_CONFIRM_LOCK_MESSAGE);
                  });
                }}
                      onBtcCancelPolling={() => {
                        ++btcRun.current;
                        btcPolling.stop();
                        toast.info(
                          "Đã dừng theo dõi. Nếu ví đã gửi BTC, không gửi lại; mở lại để tiếp tục theo dõi.",
                        );
                        setBtcPollingEnabled(false);
                        setBtcTxStep("idle");
                      }}
                    />
                  </>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <MobileWalletConnectSheet
        open={showMobileConnectGuide}
        onOpenChange={setShowMobileConnectGuide}
        onInjectedConnect={handleInjectedSheetConnect}
        onOpenWalletConnect={handleSheetWalletConnect}
      />

      {celebrationData && externalTransferRecipients.length > 0 && (
        <Dialog open={showCelebration} onOpenChange={(open) => { if (!open) handleCloseCelebration(); }}>
          <DialogContent className="max-h-[85dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Đã gửi giao dịch lên mạng</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Kiểm tra trạng thái xác nhận trên trình khám phá blockchain.
            </p>
            <p className="text-sm font-medium">
              {celebrationData.amount} {celebrationData.tokenSymbol}
            </p>
            {externalTransferResults.map(({ recipient, txHash: receiptHash, error }) => (
              <div key={recipient.id} className="break-all rounded-lg border p-3 text-sm">
                <p>{recipient.isExternal ? 'Ví ngoài FUN.Rich' : `@${recipient.username}`}</p>
                <p className="font-mono">{recipient.walletAddress}</p>
                {receiptHash && (
                  <a className="text-primary underline" href={getBscScanTxUrlByChain(receiptHash, selectedChainId)} target="_blank" rel="noopener noreferrer">
                    {receiptHash}
                  </a>
                )}
                {error && <p className="text-destructive">{error}</p>}
              </div>
            ))}
            <Button onClick={handleCloseCelebration}>Đóng</Button>
          </DialogContent>
        </Dialog>
      )}
      {celebrationData && externalTransferRecipients.length === 0 && (
        <DonationSuccessCard
          isOpen={showCelebration}
          onClose={handleCloseCelebration}
          data={{
            id: celebrationData.id, amount: celebrationData.amount,
            tokenSymbol: celebrationData.tokenSymbol,
            chainId: celebrationData.chainId,
            senderUsername: celebrationData.senderUsername,
            senderDisplayName: celebrationData.senderDisplayName || celebrationData.senderUsername,
            senderAvatarUrl: celebrationData.senderAvatarUrl,
            senderId: celebrationData.senderId,
            recipientUsername: celebrationData.recipientUsername,
            recipientDisplayName: celebrationData.recipientDisplayName || celebrationData.recipientUsername,
            recipientAvatarUrl: celebrationData.recipientAvatarUrl,
            recipientId: celebrationData.recipientId,
            message: celebrationData.message, txHash: celebrationData.txHash,
            lightScoreEarned: celebrationData.lightScoreEarned,
            createdAt: celebrationData.createdAt,
          } as DonationCardData}
        />
      )}
    </>
  );
};
