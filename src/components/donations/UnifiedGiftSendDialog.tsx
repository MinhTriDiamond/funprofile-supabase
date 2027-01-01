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
import {
  rememberPendingDonation, rememberGiftRecordIntent, attachGiftRecordIntentHash,
  clearGiftRecordIntent, readGiftRecordIntent, updateGiftRecordIntent,
  claimGiftRecordIntentHash, findUnresolvedGiftRecordIntent, claimedGiftTxHashes,
  markGiftIntentReconciliation,
  type GiftRecordIntent,
} from '@/utils/pendingDonation';
import { scanGiftTransferDetailed, decideGiftCandidate, verifyGiftTransferOnChain, type GiftScanDescriptor } from '@/utils/giftChainScan';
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
import { useBtcManualConfirmFlag, BTC_MANUAL_CONFIRM_LOCK_MESSAGE } from '@/hooks/useBtcManualConfirmFlag';
import { useBtcTransactionPolling } from '@/hooks/useBtcTransactionPolling';
import { useBtcGiftIntent, BTC_GIFT_ENGINE_LAYER2, type BtcGiftIntent } from '@/hooks/useBtcGiftIntent';
import { useActiveAccount } from '@/contexts/ActiveAccountContext';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useRecipientSearch } from './gift-dialog/useRecipientSearch';
import type { TokenSendSelection } from '@/components/wallet/tokenSendSelection';
import { GiftFormStep } from './gift-dialog/GiftFormStep';
import { GiftConfirmStep } from './gift-dialog/GiftConfirmStep';
import type { ResolvedRecipient, MultiSendResult } from './gift-dialog/types';
import { isWrongAngelHuuKietAccount } from '@/lib/loveHubMembers';
import { GIFT_REGISTRATION_REQUIRED_MESSAGE, isGiftEligibleProfile, selectPublicProfilesWithGiftEligibility } from '@/lib/giftEligibility';

// Cờ tính năng vòng #31: tín hiệu websocket trình duyệt cho ví ngoài.
const BTC_BROWSER_WS_SIGNAL = true;

const ERC20_BALANCE_ABI = [
  { name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ name: 'account', type: 'address' }], outputs: [{ name: '', type: 'uint256' }] },
] as const;

function getStepConfig(t: (key: any) => string): Record<string, { label: string; progress: number }> {
  return {
    idle: { label: '', progress: 0 },
    preparing: { label: 'Đang chuẩn bị giao dịch, giữ màn hình này · Preparing your transaction, please stay on this screen', progress: 8 },
    signing: { label: t('walletSignPrompt'), progress: 15 },
    broadcasted: { label: t('txBroadcasted'), progress: 35 },
    confirming: { label: t('txConfirming'), progress: 60 },
    finalizing: { label: t('txFinalizing'), progress: 85 },
    success: { label: t('txDone'), progress: 100 },
    timeout: { label: t('txTimeout'), progress: 70 },
  };
}

type FlowStep = 'form' | 'confirm' | 'celebration';

/**
 * Vòng #23 lớp 1: đổi chuỗi BTC sang satoshi nguyên chính xác tuyệt đối,
 * không qua float. Trả null nếu số tiền không hợp lệ hoặc quá 8 chữ số
 * thập phân (máy chủ cũng từ chối dạng này).
 */
function btcAmountStringToSats(value: string): number | null {
  const m = value.trim().match(/^(\d+)(?:\.(\d{1,8}))?$/);
  if (!m) return null;
  const sats = BigInt(m[1]) * 100_000_000n + BigInt((m[2] ?? '').padEnd(8, '0') || '0');
  if (sats <= 0n || sats > 2_100_000_000_000_000n) return null;
  return Number(sats);
}

interface SenderProfile {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  wallet_address: string | null;
  public_wallet_address: string | null;
  btc_address?: string | null;
  btc_addresses?: unknown;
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
  const { sendToken, prepareTokenSend, isPending, txStep, txHash, recheckReceipt, resetState, reopenWalletApp, reconnectWalletSession, openInMetaMaskBrowser, sendStage, walletSessionIssue, awaitingWalletOpen } = useSendToken();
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
  // Nguyên văn lời nhắn (mẫu đã gồm câu biết ơn + 8 thần chú) để ghi nhận/khôi phục không mất nội dung biết ơn.
  const effectiveGiftMessage = customMessage.trim() ? customMessage : (selectedTemplate?.message || customMessage);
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
  // Immediate confirm-tap feedback: set synchronously in handleSend before
  // intent capture / block read, which used to leave a dead button ~11s.
  const [isPreparingSend, setIsPreparingSend] = useState(false);
  const preparingSendRef = useRef(false);
  const latestBlockCacheRef = useRef<{ chainId: number; startBlock: string; at: number } | null>(null);
  const [currentSendingIndex, setCurrentSendingIndex] = useState(-1);
  const [btcTxStep, setBtcTxStep] = useState<string>('idle');
  const [btcPollingEnabled, setBtcPollingEnabled] = useState(false);
  const [btcBip21Url, setBtcBip21Url] = useState<string>('');
  // Chống ghi nhận trùng khi cả polling lẫn MetaMask cùng báo một txid.
  const btcFinalizedTxidRef = useRef<string | null>(null);
  // Vòng #23 lớp 1: khóa số tiền + người nhận ngay khi hiện QR. Số tiền
  // user trả, số tiền quét khớp và số tiền máy chủ ghi là một giá trị duy nhất.
  const [btcLocked, setBtcLocked] = useState<{ amount: string; sats: number; recipient: ResolvedRecipient } | null>(null);
  // Lỗi ghi nhận thật (không thành công giả): giữ txid để thử ghi lại.
  const [btcRecordErrorTxid, setBtcRecordErrorTxid] = useState<string | null>(null);
  const [showMobileConnectGuide, setShowMobileConnectGuide] = useState(false);
  // EVM gift recovery: an unresolved signing intent from an earlier attempt
  // (wallet response missed in background / reload) restores this dialog to
  // the confirm step and locks Send until the chain scan resolves it.
  const [recoveryIntent, setRecoveryIntent] = useState<GiftRecordIntent | null>(null);
  const [recoveryStatus, setRecoveryStatus] = useState<'idle' | 'checking' | 'found' | 'recorded' | 'not_found' | 'error'>('idle');
  const [recoveryRecipient, setRecoveryRecipient] = useState<ResolvedRecipient | null>(null);
  const finalizedGiftRef = useRef<Set<string>>(new Set());
  // Vòng #27: phiếu Bitcoin đang mở tra được khi mở lại hộp thoại.

  // ── Linked wallet (cross-browser fallback) ──
  const { linkedWalletAddress } = useLinkedWallet();

  // ── Gift transaction context (FloatingBar trên Profile/Wallet) ──
  const giftTx = useGiftTransaction();


  
  // ── Network selection ──
  const defaultChainId = (chainId === BSC_TESTNET) ? BSC_TESTNET : BSC_MAINNET;
  const [selectedChainId, setSelectedChainId] = useState(defaultChainId);
  const selectedChainClient = usePublicClient({ chainId: selectedChainId });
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

  const [presetGiftEligible, setPresetGiftEligible] = useState<boolean | null>(null);
  useEffect(() => {
    if (!isOpen || !presetRecipient?.id) { setPresetGiftEligible(null); return; }
    let cancelled = false;
    (async () => {
      const { data } = await selectPublicProfilesWithGiftEligibility(
        (fields) => supabase.from('public_profiles').select(fields).eq('id', presetRecipient.id).maybeSingle(),
        'id,username,username_normalized,full_name,display_name,avatar_url,is_banned',
      );
      if (cancelled) return;
      const eligible = data ? isGiftEligibleProfile(data as any) : isGiftEligibleProfile({
        id: presetRecipient.id,
        username: presetRecipient.username,
        display_name: presetRecipient.displayName,
        avatar_url: presetRecipient.avatarUrl,
      });
      setPresetGiftEligible(eligible);
      if (!eligible) toast.error(`${GIFT_REGISTRATION_REQUIRED_MESSAGE}. Hồ sơ tạm này chưa nhận quà qua fun.rich được ạ.`);
    })().catch(() => { if (!cancelled) setPresetGiftEligible(null); });
    return () => { cancelled = true; };
  }, [isOpen, presetRecipient?.id, presetRecipient?.username, presetRecipient?.displayName, presetRecipient?.avatarUrl]);

  // ── Effective recipients (preset + extras merged, dedupe theo id và walletAddress) ──
  const effectiveRecipients = useMemo(() => {
    // Recovery locks the dialog to the unresolved gift's recipient only.
    if (recoveryRecipient) return [recoveryRecipient];
    const preset = presetRecipient?.id && presetRecipient?.username && presetGiftEligible !== false && !isWrongAngelHuuKietAccount(presetRecipient.id) ? {
      id: presetRecipient.id,
      username: presetRecipient.username,
      displayName: presetRecipient.displayName ?? null,
      avatarUrl: presetRecipient.avatarUrl ?? null,
      walletAddress: freshWallet?.walletAddress ?? presetRecipient.walletAddress ?? null,
      btcAddress: freshWallet?.btcAddress ?? presetRecipient.btcAddress ?? null,
    } as ResolvedRecipient : null;

    const list: ResolvedRecipient[] = preset ? [preset] : [];
    const seenIds = new Set<string>(preset ? [preset.id] : []);
    const seenWallets = new Set<string>(
      preset?.walletAddress ? [preset.walletAddress.toLowerCase()] : []
    );
    for (const r of search.resolvedRecipients) {
      if (seenIds.has(r.id) || isWrongAngelHuuKietAccount(r.id)) continue;
      const wl = r.walletAddress?.toLowerCase();
      if (wl && seenWallets.has(wl)) continue;
      list.push(r);
      seenIds.add(r.id);
      if (wl) seenWallets.add(wl);
    }
    return list;
  }, [presetRecipient, presetGiftEligible, search.resolvedRecipients, freshWallet, recoveryRecipient]);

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
  const senderBtcAddresses = useMemo(() => {
    const list = new Set<string>();
    if (senderBtcAddress) list.add(senderBtcAddress);
    const extra = senderProfile?.btc_addresses;
    if (Array.isArray(extra)) {
      for (const item of extra) {
        if (typeof item === 'string') list.add(item);
        else if (item && typeof item === 'object' && typeof (item as { address?: unknown }).address === 'string') {
          list.add((item as { address: string }).address);
        }
      }
    }
    return Array.from(list);
  }, [senderBtcAddress, senderProfile?.btc_addresses]);
  const { balance: btcBalance } = useBtcBalance(selectedChainId === BTC_MAINNET ? senderBtcAddress : null);

  // BTC transaction polling (hook called unconditionally, enabled flag controls it)
  const btcRecipientAddr = recipientsWithWallet[0]?.btcAddress || null;
  const btcPolling = useBtcTransactionPolling(
    btcLocked?.recipient.btcAddress || btcRecipientAddr,
    btcLocked?.sats ?? btcAmountStringToSats(amount) ?? 0,
    btcPollingEnabled,
    senderBtcAddresses.length ? senderBtcAddresses : null,
  );
  const btcManualConfirm = useBtcManualConfirmFlag();
  // Vòng #27 lớp 2: phiếu ý định tặng quà phía máy chủ. Chạy song song
  // polling lớp 1 ở trên làm dự phòng; tạo phiếu thất bại không bao giờ
  // chặn món quà (hook tự chuyển 'unavailable', hộp thoại đi lớp 1).
  const btcIntent = useBtcGiftIntent();

  // Vòng #31: bỏ hẳn ô nhắc tiến trình quà. Máy chủ vẫn theo dõi phiếu
  // phía sau khi đóng hộp thoại; thiệp, lịch sử và bài chúc mừng là bằng
  // chứng trọn vẹn khi ghi nhận xong, không hiện ô nhắc chồng nhau nữa.

  const formattedBalance = useMemo(() => {
    if (selectedChainId === BTC_MAINNET) return btcBalance;
    if (selectedToken.symbol === 'BNB' && !selectedToken.isCustom) return bnbBalance ? parseFloat(bnbBalance.formatted) : 0;
    if (!selectedToken.address && !isTokenAvailableOnChain(selectedToken.symbol, selectedChainId)) return 0;
    if (tokenBalance) return parseFloat(formatUnits(tokenBalance as bigint, selectedToken.decimals));
    return 0;
  }, [selectedToken, bnbBalance, tokenBalance, selectedChainId, btcBalance]);

  const bnbBalanceNum = useMemo(() => bnbBalance ? parseFloat(bnbBalance.formatted) : 0, [bnbBalance]);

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
  const parsedAmountNum = parseFloat(amount) || 0;
  const totalAmount = parsedAmountNum * recipientsWithWallet.length;
  const isBtcNetwork = selectedChainId === BTC_MAINNET;
  const isWalletCustomToken = mode === 'wallet' && !!selectedToken.address && !!selectedToken.isCustom;
  const minSendCheck = parsedAmountNum > 0
    ? (selectedChainId === BSC_TESTNET || isWalletCustomToken
        ? { valid: true }
        // Vòng #18: mạng BTC đi qua validateMinSendValue để áp mức tối thiểu
        // riêng 0,00001 BTC từ vòng #20 (MIN_SEND_AMOUNT_BY_TOKEN); không cần giá.
        : validateMinSendValue(parsedAmountNum, selectedTokenPrice, selectedToken.symbol))
    : { valid: false } as { valid: boolean; message?: string };
  const estimatedUsd = parsedAmountNum * (selectedTokenPrice || 0);
  const totalEstimatedUsd = estimatedUsd * recipientsWithWallet.length;
  const isValidAmount = minSendCheck.valid;
  const hasEnoughBalance = formattedBalance >= totalAmount;
  const isWrongNetwork = isBtcNetwork ? false : chainId !== selectedChainId;
  const needsGasWarning = !isBtcNetwork && !!resolvedTokenAddress && bnbBalanceNum < estimatedGasPerTx * recipientsWithWallet.length && parsedAmountNum > 0;
  const isLargeAmount = totalAmount > formattedBalance * 0.8 && totalAmount > 0;
  const effectiveTxStep = isBtcNetwork ? btcTxStep : txStep;
  const isInProgress = ['preparing', 'signing', 'broadcasted', 'confirming', 'finalizing'].includes(effectiveTxStep) || isPreparingSend;
  const STEP_CONFIG = useMemo(() => getStepConfig(t), [t]);
  const baseStepInfo = STEP_CONFIG[effectiveTxStep] || STEP_CONFIG.idle;
  const stageLabel = sendStage === 'checking_duplicate'
    ? 'Đang kiểm tra món quà, giữ màn hình này · Checking your gift, stay on this screen'
    : sendStage === 'preparing_tx'
      ? 'Đang chuẩn bị giao dịch, giữ màn hình này · Preparing your transaction, stay on this screen'
      : sendStage === 'checking_wallet_session'
        ? 'Đang kiểm tra kết nối ví, giữ màn hình này · Checking the wallet connection, stay on this screen'
        : sendStage === 'publishing_request'
          ? 'Đang gửi yêu cầu tới ví, giữ màn hình này · Sending the request to your wallet, stay on this screen'
          : sendStage === 'awaiting_wallet_open'
            ? 'Yêu cầu đã sẵn sàng, bấm nút mở ví bên dưới · Request ready, tap the open-wallet button below'
            : null;
  const stepInfo = stageLabel && isInProgress
    ? { label: stageLabel, progress: Math.max(baseStepInfo.progress, 12) }
    : baseStepInfo;
  const recipientsExceedLimit = recipientsWithWallet.length > MAX_RECIPIENTS_TOTAL;
  const canProceedToConfirm = (isBtcNetwork || isConnected) && recipientsWithWallet.length > 0 && isValidAmount && (isBtcNetwork || hasEnoughBalance) && !isWrongNetwork && !recipientsExceedLimit;
  const scanUrl = txHash ? getBscScanTxUrlByChain(txHash, selectedChainId) : null;
  const isSendDisabled = isPreparingSend || (!isBtcNetwork && !isConnected) || recipientsWithWallet.length === 0 || !isValidAmount || (!isBtcNetwork && !hasEnoughBalance) || isPending || isInProgress || isWrongNetwork || isMultiSending || recipientsExceedLimit || (!!recoveryIntent && !isBtcNetwork);

  // Vòng #31 trải nghiệm tức thì: ví đã phát sóng và trả TXID thật thì
  // hiện thiệp riêng cho người gửi ngay (mục tiêu dưới 0,5 giây), không
  // chờ vòng hỏi hay xác nhận khối. Thiệp này chưa phải biên nhận chính
  // thức: lịch sử và hiệu ứng công khai chỉ có sau khi máy chủ xác minh
  // giao dịch, người nhận, số tiền và bằng chứng người gửi ở
  // finalizeBtcGift; xác minh thất bại thì thiệp đóng và hiện lỗi thật.
  // Hủy ký hoặc phát sóng thất bại không có TXID nên không hiện thiệp.
  const showInstantBtcCard = useCallback((txid: string) => {
    const recipient = btcLocked?.recipient || recipientsWithWallet[0];
    if (!recipient?.id) return;
    try {
      performance.mark('btc-gift-broadcast-reported');
      performance.mark('btc-gift-private-card');
    } catch { /* đo lường không chặn quà */ }
    const cardData = buildCardData(
      txid,
      recipient,
      btcLocked ? btcLocked.sats / 1e8 : parsedAmountNum,
      btcLocked?.amount,
    );
    setCelebrationData(cardData);
    setShowCelebration(true);
    setFlowStep('celebration');
  }, [btcLocked, recipientsWithWallet, parsedAmountNum]);

  // ── BTC finalize: KHÔNG thành công giả (vòng #23 lớp 1) ──
  // Chỉ hiện thẻ ăn mừng khi máy chủ ghi nhận thành công thật.
  // Ghi thất bại: hiện lỗi thật kèm nút thử ghi lại, giao dịch vẫn an toàn
  // trên mạng Bitcoin và bộ quét máy chủ vẫn ghi dự phòng khi xác nhận.
  const finalizeBtcGift = useCallback(async (txid: string) => {
    const recipient = btcLocked?.recipient || recipientsWithWallet[0];
    if (!recipient?.id) return;
    setBtcTxStep('finalizing');
    setBtcRecordErrorTxid(null);
    // Vòng #27: phiếu máy chủ đã confirmed / credited và đã phân bổ
    // vào donations (donationId + đúng txid) nghĩa là món quà ĐÃ ghi
    // nhận thật. Tuyệt đối không gọi ghi nhận lại: gọi lại ở bước form
    // (chưa khóa số tiền) từng trả thất bại và hiện lỗi đỏ giả kèm nút
    // thử ghi lại dù quà đã hoàn tất. Nút thử lại chỉ dành cho lỗi ghi
    // nhận thật khi chưa có phân bổ nào.
    const alreadyRecorded = BTC_GIFT_ENGINE_LAYER2
      && (btcIntent.uiState === 'confirmed' || btcIntent.uiState === 'credited')
      && !!btcIntent.intent?.donationId
      && btcIntent.donationTxid === txid;
    let recorded = alreadyRecorded;
    if (!alreadyRecorded) {
      try {
        recorded = await recordDonationBackground(txid, recipient);
      } catch (err) {
        logger.error('[GIFT] BTC recordDonation error:', (err as Error)?.message);
      }
    }
    if (!recorded) {
      // Thiệp riêng tức thì không phải biên nhận chính thức: máy chủ
      // không xác minh được thì đóng thiệp và hiện lỗi thật kèm thử lại.
      setShowCelebration(false);
      setFlowStep('confirm');
      setBtcTxStep('signing');
      setBtcRecordErrorTxid(txid);
      toast.error(t('btcRecordFailed'), { duration: 10000 });
      return;
    }
    setBtcTxStep('success');
    // Vòng #31 đo độ trễ: mốc máy chủ xác minh và ghi nhận xong.
    try { performance.mark('btc-gift-server-verified'); } catch { /* đo lường không chặn quà */ }
    // Thẻ ăn mừng dùng số tiền đã khóa, không dùng số tiền đang sửa dở.
    const cardData = buildCardData(
      txid,
      recipient,
      btcLocked ? btcLocked.sats / 1e8 : parsedAmountNum,
      btcLocked?.amount,
    );
    setCelebrationData(cardData);
    setShowCelebration(true);
    setFlowStep('celebration');
    try { performance.mark('btc-gift-card-rendered'); } catch { /* đo lường không chặn quà */ }
    onSuccess?.();
  }, [btcLocked, recipientsWithWallet, parsedAmountNum, t, onSuccess, btcIntent.uiState, btcIntent.intent?.donationId, btcIntent.donationTxid]);

  // ── BTC polling effect ──
  useEffect(() => {
    if (!btcPollingEnabled) return;
    if (btcPolling.status === 'found' && btcPolling.txid) {
      if (btcFinalizedTxidRef.current === btcPolling.txid) return;
      btcFinalizedTxidRef.current = btcPolling.txid;
      setBtcTxStep('confirming');
      setBtcPollingEnabled(false);
      showInstantBtcCard(btcPolling.txid);
      void finalizeBtcGift(btcPolling.txid);
    }
  }, [btcPolling.status, btcPolling.txid, btcPollingEnabled, finalizeBtcGift, showInstantBtcCard]);

  // Vòng #31 tín hiệu thời gian thực ví ngoài, sau cờ tính năng: nghe
  // websocket mempool theo địa chỉ người nhận ngay trong trình duyệt
  // CHỈ để kích hoạt kiểm tra lại qua đường xác minh hiện có sớm hơn
  // nhịp hỏi 10 giây. Tín hiệu này không tự ghi nhận, không phát hiệu
  // ứng, không thay bằng chứng người gửi; hỏi định kỳ vẫn là dự phòng
  // trong hạn mức nhà cung cấp. Listener máy chủ tập trung chờ môi
  // trường dài hạn phù hợp, không ép vào Edge Function.
  useEffect(() => {
    if (!BTC_BROWSER_WS_SIGNAL || !btcPollingEnabled) return;
    const address = btcLocked?.recipient.btcAddress || btcRecipientAddr;
    if (!address || typeof WebSocket === 'undefined') return;
    let ws: WebSocket | null = null;
    let closed = false;
    let lastSignalAt = 0;
    try {
      ws = new WebSocket('wss://mempool.space/api/v1/ws');
      ws.onopen = () => {
        try { ws?.send(JSON.stringify({ 'track-address': address })); } catch { /* dự phòng hỏi định kỳ */ }
      };
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data ?? '{}')) as Record<string, unknown>;
          const hasTx = Array.isArray(data['address-transactions'])
            || Array.isArray(data['block-transactions'])
            || !!data['tx'];
          if (!hasTx || closed) return;
          const now = Date.now();
          if (now - lastSignalAt < 3000) return;
          lastSignalAt = now;
          try { performance.mark('btc-gift-provider-observed'); } catch { /* đo lường */ }
          btcPolling.retry();
        } catch { /* tín hiệu lạ bỏ qua, dự phòng hỏi định kỳ */ }
      };
      ws.onerror = () => { try { ws?.close(); } catch { /* dự phòng hỏi định kỳ */ } };
    } catch { /* không mở được websocket thì hỏi định kỳ như cũ */ }
    return () => {
      closed = true;
      try { ws?.close(); } catch { /* đã đóng */ }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [btcPollingEnabled, btcLocked?.recipient.btcAddress, btcRecipientAddr]);

  // ── Vòng #27 lớp 2: máy chủ báo phiếu confirmed / credited ──
  // Chỉ hiện thẻ thành công ở hai trạng thái này (hoặc khi lớp 1 đã ghi
  // pending như trước qua finalizeBtcGift). detected / pending /
  // ambiguous chỉ hiện dòng trạng thái trong panel, không ăn mừng sớm.
  // finalizeBtcGift ghi qua record-donation: phiếu đã phân bổ thì máy
  // chủ trả bản ghi có sẵn (409 / duplicate) và vẫn tính là thành công
  // thật, không ghi trùng. btcFinalizedTxidRef chống chạy hai lần khi
  // cả lớp 1 lẫn lớp 2 cùng báo một txid.
  useEffect(() => {
    if (!BTC_GIFT_ENGINE_LAYER2) return;
    if (btcIntent.uiState !== 'confirmed' && btcIntent.uiState !== 'credited') return;
    // Vòng #31 sửa lỗi thiệp giả 25/12: chỉ hiện thiệp lớp máy chủ
    // khi user đã bấm gửi trong phiên này (btcLocked đã khóa). Phiếu
    // cũ đã confirmed của món quà trước không bao giờ tự hiện thiệp
    // cho món quà mới chưa mở ví phê duyệt.
    if (!btcLocked) return;
    // Vòng #31 bỏ ô nhắc nối tiếp: phiếu máy chủ đã xác minh thì hoàn
    // tất ngay trong hộp thoại đang mở, không chờ user bấm xem tiến trình.
    if (flowStep === 'celebration') return;
    const txid = btcIntent.donationTxid;
    if (!txid || btcFinalizedTxidRef.current === txid) return;
    btcFinalizedTxidRef.current = txid;
    setBtcRecordErrorTxid(null);
    setBtcTxStep('confirming');
    setBtcPollingEnabled(false);
    showInstantBtcCard(txid);
    void finalizeBtcGift(txid);
  }, [btcIntent.uiState, btcIntent.donationTxid, finalizeBtcGift, flowStep, showInstantBtcCard, btcLocked]);

  // ── Effects ──
  useEffect(() => {
    if (!isOpen || !currentUserId) return;
    (async () => {
      setSenderUserId(currentUserId);
      const { data } = await supabase
        .from('profiles')
        .select('username, display_name, avatar_url, wallet_address, public_wallet_address, btc_address, btc_addresses')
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
        setEstimatedGasPerTx(Number(totalWei) / 1e18 * 1.2);
      } catch { setEstimatedGasPerTx(0.0005); }
    };
    fetchGasPrice();
    const interval = setInterval(fetchGasPrice, 30000);
    return () => clearInterval(interval);
  }, [isOpen, publicClient, selectedToken.address]);

  /**
   * Restore an unresolved EVM gift intent into the confirm step. Checked
   * BEFORE any stale fun.pendingGift draft: the draft must never override a
   * gift that may already have broadcast.
   */
  const restoreUnresolvedIntent = useCallback((): boolean => {
    const intent = findUnresolvedGiftRecordIntent({ senderId: currentUserId || senderUserId });
    if (!intent) return false;
    clearPendingGiftIntent();
    setRecoveryIntent(intent);
    setRecoveryStatus('checking');
    setRecoveryRecipient({
      id: intent.recipientId,
      username: intent.recipientUsername || '',
      displayName: intent.recipientDisplayName ?? null,
      avatarUrl: intent.recipientAvatarUrl ?? null,
      walletAddress: intent.recipientWallet || null,
    });
    setAmount(intent.amount);
    setCustomMessage(intent.message || '');
    setSelectedTemplate(null);
    if (intent.chainId) setSelectedChainId(intent.chainId);
    const known = SUPPORTED_TOKENS.find(tk => tk.symbol === intent.tokenSymbol
      && (!intent.tokenAddress || tk.address?.toLowerCase() === intent.tokenAddress.toLowerCase()));
    if (known) {
      setSelectedToken(known);
    } else if (intent.tokenAddress) {
      setSelectedToken({
        symbol: intent.tokenSymbol, name: intent.tokenSymbol,
        address: intent.tokenAddress, decimals: intent.tokenDecimals ?? 18,
        logo: '', color: 'from-primary to-primary/80', isCustom: true,
      });
    }
    setFlowStep('confirm');
    logWalletEvent('gift.recovery.restored', { token: intent.tokenSymbol, amount: intent.amount });
    return true;
  }, [currentUserId, senderUserId]);

  useEffect(() => {
    if (isOpen) {
      setAmount(''); setSelectedTemplate(null); setCustomMessage('');
      setSelectedToken(initialAsset?.token || defaultToken); setExternalTransferRecipients([]); setExternalTransferResults([]); setShowCelebration(false); setCelebrationData(null);
      setMultiSendProgress(null); setIsMultiSending(false); setFlowStep('form');
      setBtcTxStep('idle'); setBtcPollingEnabled(false); setBtcBip21Url('');
      btcFinalizedTxidRef.current = null;
      setBtcLocked(null); setBtcRecordErrorTxid(null);
      setRecoveryIntent(null); setRecoveryRecipient(null); setRecoveryStatus('idle');
      btcIntent.reset();
      setSelectedChainId(initialAsset?.chainId ?? ((chainId === BSC_TESTNET) ? BSC_TESTNET : BSC_MAINNET));
      search.resetSearch(); resetState();

      // Unresolved signing intent first: restore confirm step, lock Send,
      // scan the chain. A stale draft never overrides it.
      if (restoreUnresolvedIntent()) return;

      const pending = readPendingGiftIntent();
      if (pending && !initialAsset) {
        if (pending.recipientId && presetRecipient?.id && pending.recipientId !== presetRecipient.id) {
          clearPendingGiftIntent();
          return;
        }
        if (pending.amount) setAmount(pending.amount);
        if (pending.message) setCustomMessage(pending.message);
        if (pending.chainId) setSelectedChainId(pending.chainId);
        if (pending.tokenSymbol) {
          const tk = SUPPORTED_TOKENS.find(t => t.symbol === pending.tokenSymbol);
          if (tk) setSelectedToken(tk);
        }
        logWalletEvent('gift.intent.restored', { recipient: pending.recipientUsername, token: pending.tokenSymbol, amount: pending.amount });
        }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Sender id may arrive after the dialog opens: re-check for an unresolved
  // intent belonging to this account, and drop one belonging to another.
  useEffect(() => {
    if (!isOpen || !currentUserId) return;
    if (recoveryIntent) {
      if (recoveryIntent.senderId && recoveryIntent.senderId !== currentUserId) {
        setRecoveryIntent(null); setRecoveryRecipient(null); setRecoveryStatus('idle'); setFlowStep('form');
      }
      return;
    }
    restoreUnresolvedIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, currentUserId]);

  // ── Emit txStep → GiftTransactionContext để FloatingBar hiển thị ──
  // QUAN TRỌNG: KHÔNG được early-return khi dialog đóng. GiftTransactionProvider
  // sống ở App.tsx, thanh nổi phải tiếp tục nhận update để không kẹt ở "broadcasted".
  useEffect(() => {
    // Multi-send có UI progress riêng (MultiSendProgress modal). KHÔNG để FloatingBar
    // tự bật theo `txStep` của hook single-send → tránh kẹt "Đã gửi giao dịch — chưa nhận xác nhận".
    if (isMultiMode || isMultiSending) return;

    const effective = isBtcNetworkEarly ? btcTxStep : txStep;
    if (effective === 'idle' || effective === 'preparing') return;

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
          message: effectiveGiftMessage,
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

  const recordDonationWithRetry = useCallback(async (
    hash: string,
    recipient: ResolvedRecipient,
    session: { user: { id: string } },
    intentId?: string,
    snapshot?: GiftRecordIntent | null,
  ): Promise<boolean> => {
    if (recipient.isExternal && !snapshot) return true;
    // Record from the frozen intent snapshot whenever one exists: dialog
    // state may have reset (reload) or changed since signing, and the chain
    // transfer was made for the snapshot amount/token/recipient/message.
    const snap = snapshot || (intentId ? readGiftRecordIntent(intentId) : null);
    const recordRecipientId = snap?.recipientId || recipient.id;
    const recordWallet = snap?.recipientWallet || recipient.walletAddress || recipient.btcAddress;
    if (!recordRecipientId || !recordWallet) {
      logger.error('[GIFT] Invalid recipient snapshot - abort record', { recipient });
      toast.error('Lỗi: thông tin người nhận không hợp lệ, không ghi giao dịch');
      return false;
    }
    if (snap?.senderId && snap.senderId !== session.user.id) {
      // Never record another account's gift under this session; recovery
      // retries when the matching sender is signed in.
      logger.warn('[GIFT] session does not match intent sender, keep for recovery');
      return false;
    }
    const recordAmount = snap ? snap.amount : (selectedChainId === BTC_MAINNET && btcLocked ? btcLocked.amount : amount);
    const recordTokenSymbol = snap?.tokenSymbol || selectedToken.symbol;
    const recordTokenAddress = snap ? (snap.tokenAddress || null) : (resolvedTokenAddress || null);
    const recordChainId = snap?.chainId ?? selectedChainId;
    const recordMessage = snap ? snap.message : effectiveGiftMessage;
    const recordTemplate = snap ? snap.messageTemplate : selectedTemplate?.id;
    const recordPostId = snap ? snap.postId : postId;
    const body = {
      sender_id: session.user.id, recipient_id: recordRecipientId, amount: recordAmount,
      token_symbol: recordTokenSymbol, token_address: recordTokenAddress,
      chain_id: recordChainId, tx_hash: hash, message: recordMessage,
      message_template: recordTemplate, post_id: recordPostId,
      card_theme: 'celebration', card_sound: 'rich-1',
    };
    // Safety net pending record BEFORE the network call, from the snapshot.
    rememberPendingDonation({
      txHash: hash, recipientId: recordRecipientId, senderId: session.user.id,
      amount: recordAmount, tokenSymbol: recordTokenSymbol,
      tokenAddress: recordTokenAddress || undefined,
      chainId: recordChainId, message: recordMessage,
      messageTemplate: recordTemplate, postId: recordPostId,
      timestamp: snap?.timestamp || Date.now(),
    });
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const { data: donationData, error } = await supabase.functions.invoke('record-donation', { body });
        const httpStatus = (error as { context?: { status?: number } } | null)?.context?.status;
        if (httpStatus === 409 || donationData?.duplicate === true) {
          logger.debug('[GIFT] record-donation duplicate - already recorded');
          localStorage.removeItem(`pending_donation_${hash}`); clearGiftRecordIntent(intentId);
          clearPendingGiftIntent();
          return true;
        }
        if (!error && donationData?.donation?.id) {
          logger.debug(`[GIFT] record-donation OK (attempt ${attempt + 1}):`, donationData.donation.id);
          localStorage.removeItem(`pending_donation_${hash}`); clearGiftRecordIntent(intentId);
          clearPendingGiftIntent();
          return true;
        }
        throw new Error(error?.message || 'Record failed');
      } catch (err: unknown) {
        logger.error(`[GIFT] record-donation attempt ${attempt + 1} failed:`, (err as Error)?.message);
        if (attempt < 4) await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
      }
    }
    return false;
  }, [amount, btcLocked, selectedChainId, resolvedTokenAddress, effectiveGiftMessage, postId, selectedTemplate?.id, selectedToken]);

  const recordDonationBackground = useCallback(async (hash: string, recipient: ResolvedRecipient, intentId?: string, snapshot?: GiftRecordIntent | null): Promise<boolean> => {
    if (recipient.isExternal) { invalidateDonationCache(); return true; }
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return false;
      const ok = await recordDonationWithRetry(hash, recipient, session, intentId, snapshot);
      if (ok) invalidateDonationCache();
      return ok;
    } catch (err) { logger.error('[GIFT] recordDonationBackground error:', err); return false; }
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
          const ok = await recordDonationWithRetry(result.txHash, result.recipient, session, result.intentId, result.intentId ? readGiftRecordIntent(result.intentId) : null);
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

  // Prepare at the review step: gas/fees + scan start block are fetched
  // while the user reads the confirmation, so the confirm tap goes straight
  // to session health + provider request. Preparation never signs.
  useEffect(() => {
    if (!isOpen || flowStep !== 'confirm' || isBtcNetwork) return;
    if (recipientsWithWallet.length !== 1) return;
    const recipient = recipientsWithWallet[0];
    if (!recipient?.walletAddress || !amount) return;
    const timer = setTimeout(() => {
      void prepareTokenSend({
        token: walletToken,
        recipient: recipient.walletAddress!,
        amount,
        targetChainId: selectedChainId,
      }).catch(() => null);
      const client = selectedChainClient || publicClient;
      if (client) {
        void Promise.race([
          client.getBlockNumber(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('block timeout')), 4_000)),
        ]).then((latest) => {
          latestBlockCacheRef.current = {
            chainId: selectedChainId,
            startBlock: (latest > 10n ? latest - 10n : 0n).toString(),
            at: Date.now(),
          };
        }).catch(() => null);
      }
    }, 250);
    return () => clearTimeout(timer);
    // walletToken is rebuilt each render; identity fields below are the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, flowStep, isBtcNetwork, recipientsWithWallet, amount, selectedChainId, selectedToken.symbol, resolvedTokenAddress]);

  /** Wait for blockchain receipt before recording donation */
  const waitForReceipt = useCallback(async (hash: string): Promise<boolean> => {
    const client = selectedChainClient || publicClient;
    if (!client) return false;
    try {
      const receipt = await client.waitForTransactionReceipt({
        hash: hash as `0x${string}`,
        confirmations: 1,
        timeout: 60_000,
      });
      return receipt.status === 'success';
    } catch (err) {
      logger.error('[GIFT] waitForReceipt failed:', (err as Error)?.message);
      return false;
    }
  }, [selectedChainClient, publicClient]);


  /**
   * Capture the frozen intent BEFORE signing, on the selected chain client,
   * with startBlock = latest - 10 (retrying the block read). Returns the
   * ERC20 scan descriptor for useSendToken; native and disperse sends get
   * no descriptor and keep the wallet-only path.
   */
  const saveGiftIntentBeforeSigning = useCallback(async (
    recipient: ResolvedRecipient,
    opts?: { scanExcluded?: boolean },
  ): Promise<{ intentId?: string; giftScan?: GiftScanDescriptor }> => {
    if (!recipient.id || recipient.isExternal) return {};
    let startBlock: string | undefined;
    const client = selectedChainClient || publicClient;
    // Review-step cache first: startBlock is latest-10, so a value captured
    // seconds ago only widens the scan window slightly, never narrows it
    // past this gift. On a miss, ONE bounded read: the old 3 attempts x 4s
    // sat between the confirm tap and any feedback (up to ~13s dead UI).
    // Missing startBlock is safe: the scan falls back to bounded lookback.
    const cachedBlock = latestBlockCacheRef.current;
    if (cachedBlock && cachedBlock.chainId === selectedChainId && Date.now() - cachedBlock.at < 60_000) {
      startBlock = cachedBlock.startBlock;
    } else if (client) {
      try {
        const latest = await Promise.race([
          client.getBlockNumber(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('block timeout')), 2_500)),
        ]);
        startBlock = (latest > 10n ? latest - 10n : 0n).toString();
        latestBlockCacheRef.current = { chainId: selectedChainId, startBlock, at: Date.now() };
      } catch { /* bounded lookback fallback in the scan */ }
    }
    const intentId = rememberGiftRecordIntent({
      recipientId: recipient.id, recipientWallet: recipient.walletAddress || undefined,
      recipientUsername: recipient.username,
      recipientDisplayName: recipient.displayName,
      recipientAvatarUrl: recipient.avatarUrl,
      senderId: senderUserId || currentUserId || undefined, senderWallet: effectiveAddress || undefined,
      amount, tokenSymbol: selectedToken.symbol, tokenAddress: resolvedTokenAddress || undefined,
      tokenDecimals: selectedToken.decimals, chainId: selectedChainId,
      message: effectiveGiftMessage, messageTemplate: selectedTemplate?.id, postId, startBlock,
      state: 'prepared',
    });
    const excluded = claimedGiftTxHashes(intentId);
    if (excluded.length) updateGiftRecordIntent(intentId, { excludedTxHashes: excluded });
    const giftScan: GiftScanDescriptor | undefined =
      !opts?.scanExcluded && resolvedTokenAddress && effectiveAddress && recipient.walletAddress
        ? {
            intentId,
            chainId: selectedChainId,
            tokenAddress: resolvedTokenAddress,
            tokenDecimals: selectedToken.decimals,
            amount,
            from: effectiveAddress,
            to: recipient.walletAddress,
            startBlock,
            excludeTxHashes: excluded,
          }
        : undefined;
    if (!giftScan) updateGiftRecordIntent(intentId, { scanExcluded: true });
    return { intentId, giftScan };
  }, [selectedChainClient, publicClient, senderUserId, currentUserId, effectiveAddress, amount, selectedToken, resolvedTokenAddress, selectedChainId, effectiveGiftMessage, selectedTemplate?.id, postId]);

  const recipientFromIntent = useCallback((intent: GiftRecordIntent): ResolvedRecipient => ({
    id: intent.recipientId,
    username: intent.recipientUsername || '',
    displayName: intent.recipientDisplayName ?? null,
    avatarUrl: intent.recipientAvatarUrl ?? null,
    walletAddress: intent.recipientWallet || null,
  }), []);

  /**
   * One finalize path for wallet hash, chain-scan hash and recovery hash.
   * Synchronous claim + pending record BEFORE any await, guarded so the same
   * hash finalizes once, recording from the frozen intent snapshot even if
   * dialog state has reset or moved on. Card only ever follows a real hash.
   */
  const finalizeGiftHash = useCallback(async (
    hash: string,
    recipient: ResolvedRecipient,
    intentId?: string,
    opts?: { verifyRecovery?: boolean },
  ): Promise<boolean> => {
    const intent = intentId ? readGiftRecordIntent(intentId) : null;
    const effectiveRecipient = intent
      && (intent.recipientId !== recipient.id
        || (intent.recipientWallet && recipient.walletAddress
          && intent.recipientWallet.toLowerCase() !== recipient.walletAddress.toLowerCase()))
      ? recipientFromIntent(intent)
      : recipient;
    const guardKey = `${intentId || effectiveRecipient.id}|${hash.toLowerCase()}`;
    if (finalizedGiftRef.current.has(guardKey)) {
      // Card already shown for this hash; a repeat check only retries the
      // recording while the intent still exists. Server 409 keeps it once.
      if (!intent || effectiveRecipient.isExternal) return true;
      const recorded = await recordDonationBackground(hash, effectiveRecipient, intentId, intent);
      if (recorded) { clearGiftRecordIntent(intentId); setRecoveryStatus('recorded'); setRecoveryIntent(null); setRecoveryRecipient(null); }
      return recorded;
    }
    // Recovery/scan hashes verify on-chain BEFORE any celebration or
    // recording effect (P0-05). Wallet-returned hash in this attempt
    // keeps the instant-card rule; receipt verification runs behind it.
    if (opts?.verifyRecovery && intent?.tokenAddress && intent.senderWallet && intent.recipientWallet) {
      let verified = false;
      try {
        verified = await verifyGiftTransferOnChain({
          intentId: intent.intentId, chainId: intent.chainId || BSC_MAINNET,
          tokenAddress: intent.tokenAddress, tokenDecimals: intent.tokenDecimals ?? 18,
          amount: intent.amount, from: intent.senderWallet, to: intent.recipientWallet,
          startBlock: intent.startBlock,
        }, hash);
      } catch { verified = false; }
      if (!verified) {
        markGiftIntentReconciliation(intent.intentId, 'recovery_hash_unverified', [hash]);
        setRecoveryStatus('not_found');
        return false;
      }
    }
    finalizedGiftRef.current.add(guardKey);

    // Synchronous attach before any await: reload from here still recovers.
    if (intentId) claimGiftRecordIntentHash(intentId, hash);
    if (effectiveRecipient.id && !effectiveRecipient.isExternal) {
      rememberPendingDonation({
        txHash: hash, recipientId: effectiveRecipient.id,
        senderId: intent?.senderId || senderUserId || currentUserId || undefined,
        amount: intent?.amount || amount,
        tokenSymbol: intent?.tokenSymbol || selectedToken.symbol,
        tokenAddress: intent?.tokenAddress || resolvedTokenAddress || undefined,
        chainId: intent?.chainId ?? selectedChainId,
        message: intent?.message ?? effectiveGiftMessage,
        messageTemplate: intent?.messageTemplate ?? selectedTemplate?.id,
        postId: intent?.postId ?? postId,
        timestamp: intent?.timestamp || Date.now(),
      });
    }
    clearPendingGiftIntent();

    const cardAmount = intent ? parseFloat(intent.amount) : parsedAmountNum;
    const cardData = buildCardData(hash, effectiveRecipient, cardAmount, intent?.amount);
    if (intent) {
      cardData.tokenSymbol = getGiftTokenLabel(intent.tokenSymbol, intent.chainId ?? selectedChainId);
      cardData.chainId = intent.chainId ?? selectedChainId;
      cardData.message = intent.message || cardData.message;
    }
    setCelebrationData(cardData); setShowCelebration(true); setFlowStep('celebration');
    onSuccess?.();

    if (!effectiveRecipient.id || effectiveRecipient.isExternal) return true;
    setRecoveryStatus('found');
    const recorded = await recordDonationBackground(hash, effectiveRecipient, intentId, intent);
    if (recorded) {
      clearGiftRecordIntent(intentId);
      setRecoveryStatus('recorded');
      setRecoveryIntent(null);
      setRecoveryRecipient(null);
    }
    return recorded;
  }, [recipientFromIntent, senderUserId, currentUserId, amount, selectedToken.symbol, resolvedTokenAddress, selectedChainId, effectiveGiftMessage, selectedTemplate?.id, postId, parsedAmountNum, onSuccess, recordDonationBackground]);

  /**
   * Check one unresolved intent against the chain now. Returns 'found' when
   * a matching transfer was claimed and finalized, 'not_found' when a
   * complete scan saw nothing, 'error' when the scan was incomplete.
   */
  const checkRecoveryIntent = useCallback(async (
    intent: GiftRecordIntent,
  ): Promise<'found' | 'not_found' | 'error'> => {
    setRecoveryStatus('checking');
    try {
      if (intent.txHash) {
        // Already recorded by any path (this page, scanner, safety net):
        // clear the intent and start fresh, never restore it again. The
        // old path only cleared inside this page's record call, so a gift
        // recorded elsewhere restored as unresolved forever.
        try {
          const { data: existing } = await Promise.race([
            supabase.from('donations').select('id').eq('tx_hash', intent.txHash.toLowerCase()).limit(1),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error('donation check timeout')), 5_000)),
          ]);
          if (existing && existing.length > 0) {
            try { localStorage.removeItem(`pending_donation_${intent.txHash}`); } catch {}
            clearGiftRecordIntent(intent.intentId);
            setRecoveryStatus('recorded');
            setRecoveryIntent(null);
            setRecoveryRecipient(null);
            setFlowStep('form');
            return 'found';
          }
        } catch { /* fall through to finalize, server 409 keeps it once */ }
        await finalizeGiftHash(intent.txHash, recipientFromIntent(intent), intent.intentId, { verifyRecovery: true });
        return 'found';
      }
      if (!intent.tokenAddress || !intent.senderWallet || !intent.recipientWallet) {
        setRecoveryStatus('not_found');
        return 'not_found';
      }
      const descriptor = {
        intentId: intent.intentId,
        chainId: intent.chainId || BSC_MAINNET,
        tokenAddress: intent.tokenAddress,
        tokenDecimals: intent.tokenDecimals ?? 18,
        amount: intent.amount,
        from: intent.senderWallet,
        to: intent.recipientWallet,
        startBlock: intent.startBlock,
        excludeTxHashes: [...(intent.excludedTxHashes || []), ...claimedGiftTxHashes(intent.intentId)],
      };
      const { candidates, coverage } = await scanGiftTransferDetailed(descriptor, { maxBlocks: 20_000 });
      // Server-recorded hashes can never satisfy a new intent (P0-03):
      // a same-amount gift recorded earlier inside the window is excluded
      // by the donations table, not only by localStorage claims.
      let recordedHashes: string[] = [];
      if (candidates.length > 0) {
        const { data: recordedRows } = await supabase
          .from('donations').select('tx_hash')
          .in('tx_hash', candidates.map((c) => c.txHash.toLowerCase()));
        recordedHashes = (recordedRows || []).map((r: { tx_hash: string }) => r.tx_hash);
      }
      const decision = decideGiftCandidate(candidates, {
        recordedTxHashes: recordedHashes,
        hasStartBlock: coverage.hasStartBlock,
      });
      if (decision.kind === 'ambiguous') {
        // Several matching transfers or no linkage window: reconciliation,
        // never auto-pick the earliest and never celebrate (P0-03).
        markGiftIntentReconciliation(intent.intentId, 'ambiguous_candidates', decision.candidates.map((c) => c.txHash));
        setRecoveryStatus('not_found');
        return 'not_found';
      }
      if (decision.kind !== 'unique') {
        // Not observed in the covered window. That is not cancellation
        // proof (P0-02): evidence stays, background recovery continues,
        // the send lock releases only via reconciliation transition.
        setRecoveryStatus('not_found');
        return 'not_found';
      }
      await finalizeGiftHash(decision.hit.txHash, recipientFromIntent(intent), intent.intentId, { verifyRecovery: true });
      return 'found';
    } catch (err) {
      logger.warn('[GIFT] recovery check incomplete', (err as Error)?.message);
      setRecoveryStatus('error');
      return 'error';
    }
  }, [finalizeGiftHash, recipientFromIntent]);

  /**
   * "I cancelled in my wallet" clears the lock ONLY after a complete chain
   * scan finds nothing AND the user explicitly confirms. A found transfer
   * finalizes instead; an incomplete scan clears nothing.
   */
  const handleClearCancelledRecovery = useCallback(async () => {
    if (!recoveryIntent) return;
    const result = await checkRecoveryIntent(recoveryIntent);
    if (result === 'found') return;
    if (result === 'error') {
      toast.error('Chưa kiểm tra được mạng nên chưa xoá yêu cầu này. Hệ thống sẽ kiểm tra lại. / Could not check the network, so this request stays. We will check again.');
      return;
    }
    // User says cancelled / no prompt seen. A scan finding nothing is
    // not cancellation proof (P0-02), so evidence is NOT deleted: the
    // intent moves to reconciliation, background recovery keeps
    // checking, and the send lock releases for a new gift.
    markGiftIntentReconciliation(recoveryIntent.intentId, 'user_reported_cancelled_unproven');
    setRecoveryIntent(null);
    setRecoveryRecipient(null);
    setRecoveryStatus('idle');
    clearPendingGiftIntent();
    setAmount('');
    setCustomMessage('');
    setFlowStep('form');
    toast.success('Đã chuyển yêu cầu cũ sang đối soát, hệ thống vẫn kiểm tra trên mạng. Bạn có thể gửi món quà mới, nếu yêu cầu cũ hiện trong ví hãy huỷ, không xác nhận. / The old request moved to reconciliation and keeps being checked on-chain. You can send a new gift; if the old request appears in your wallet, cancel it, do not confirm.');
  }, [recoveryIntent, checkRecoveryIntent]);

  const recoveryCheckInFlightRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen || !recoveryIntent) return;
    if (recoveryCheckInFlightRef.current === recoveryIntent.intentId) return;
    recoveryCheckInFlightRef.current = recoveryIntent.intentId;
    void checkRecoveryIntent(recoveryIntent).finally(() => {
      if (recoveryCheckInFlightRef.current === recoveryIntent.intentId) {
        recoveryCheckInFlightRef.current = null;
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, recoveryIntent?.intentId]);

  const handleSend = async () => {
    // Synchronous guard + feedback before ANY await (intent capture, block
    // read, duplicate query). Double taps cannot start a second flow.
    if (preparingSendRef.current) return;
    preparingSendRef.current = true;
    setIsPreparingSend(true);
    try {
      await handleSendInner();
    } finally {
      preparingSendRef.current = false;
      setIsPreparingSend(false);
    }
  };

  const handleSendInner = async () => {
    if (isSendDisabled) return;
    const internalRecipientIds = effectiveRecipients
      .filter((recipient) => recipient.id && !recipient.isExternal && !recipient.id.startsWith('external:') && !recipient.id.startsWith('addr:'))
      .map((recipient) => recipient.id);
    if (internalRecipientIds.length) {
      const { data: recipientProfiles } = await selectPublicProfilesWithGiftEligibility(
        (fields) => supabase.from('public_profiles').select(fields).in('id', internalRecipientIds),
        'id,username,username_normalized,full_name,display_name,avatar_url,is_banned',
      );
      const profileById = new Map((recipientProfiles || []).map((profile: any) => [profile.id, profile]));
      const blocked = effectiveRecipients.find((recipient) => {
        if (!internalRecipientIds.includes(recipient.id)) return false;
        const profile = profileById.get(recipient.id);
        return profile ? !isGiftEligibleProfile(profile) : !isGiftEligibleProfile({
          id: recipient.id, username: recipient.username,
          display_name: recipient.displayName, avatar_url: recipient.avatarUrl,
        });
      });
      if (blocked) {
        toast.error(`${GIFT_REGISTRATION_REQUIRED_MESSAGE}. @${blocked.username} chưa nhận quà qua hồ sơ được ạ.`);
        return;
      }
    }
    if (!isBtcNetwork) clearPendingGiftIntent();
    setExternalTransferResults([]);
    setExternalTransferRecipients(recipientsWithWallet.some(r => r.isExternal) ? recipientsWithWallet.map(r => ({ ...r })) : []);
    // BTC send via BIP21 deep link with full confirm flow
    if (isBtcNetwork) {
      const recipient = recipientsWithWallet[0];
      const btcAddr = recipient?.btcAddress;
      if (!btcAddr) { toast.error('Người nhận chưa có địa chỉ ví BTC'); return; }
      const lockedSats = btcAmountStringToSats(amount);
      if (!lockedSats) { toast.error('Số lượng BTC không hợp lệ, tối đa 8 chữ số thập phân'); return; }
      // Vòng #27 lớp 2: tạo phiếu ý định tặng quà TRƯỚC khi hiện QR /
      // nút sao chép / nút MetaMask, để máy chủ quan sát địa chỉ nhận
      // và giữ lời nhắn kể cả khi user đóng hộp thoại. Chờ tối đa 4
      // giây; phiếu tạo chậm hoặc thất bại thì vẫn hiện QR và đi đường
      // lớp 1 nguyên vẹn, phiếu về muộn vẫn được hook hỏi tiếp và gắn
      // txid chờ sẵn. Người nhận ngoài FUN.Rich không có phiếu.
      // Xóa trạng thái phiếu món trước trước khi tạo phiếu món này:
      // tạo phiếu chậm quá 4 giây cũng không để trạng thái confirmed
      // cũ hiện thiệp bằng txid cũ (lỗi thiệp giả 25/12).
      btcIntent.reset();
      if (BTC_GIFT_ENGINE_LAYER2 && recipient.id && !recipient.isExternal) {
        await Promise.race([
          btcIntent.createIntent({
            recipientId: recipient.id,
            recipientBtcAddress: btcAddr,
            amountSats: lockedSats,
            message: effectiveGiftMessage,
            messageTemplate: selectedTemplate?.id,
            cardTheme: 'celebration',
            sendMethod: 'qr',
          }),
          new Promise((resolve) => setTimeout(resolve, 4000)),
        ]).catch(() => null);
      }
      // Khóa số tiền + người nhận: từ đây QR, quét khớp và ghi nhận
      // cùng dùng một giá trị satoshi nguyên duy nhất.
      setBtcLocked({ amount, sats: lockedSats, recipient: { ...recipient } });
      setBtcRecordErrorTxid(null);
      btcFinalizedTxidRef.current = null;
      const bip21Url = `bitcoin:${btcAddr}?amount=${amount}`;
      setBtcBip21Url(bip21Url);
      setBtcPollingEnabled(true);
      setBtcTxStep('signing');

      // Mobile: hiện panel QR rồi deep-link ví BTC native sau 350ms.
      // Desktop: KHÔNG auto deep-link (MetaMask cướp protocol `bitcoin:` gây kẹt).
      // User tự quét QR hoặc bấm "Mở ví BTC / Copy link" trong panel.
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      if (isMobile) {
        setTimeout(() => {
          try { window.location.href = bip21Url; } catch { /* ignore */ }
        }, 350);
      }

      return;
    }

    if (recipientsWithWallet.length === 1) {
      // Single send - freeze recipient snapshot; intent captured before signing.
      const frozenRecipient: ResolvedRecipient = { ...recipientsWithWallet[0] };
      if (!frozenRecipient?.walletAddress) { toast.error(t('recipientNoWalletToast')); return; }
      clearPendingGiftIntent();
      const { intentId, giftScan } = await saveGiftIntentBeforeSigning(frozenRecipient);
      try {
        const hash = await sendToken({
          token: walletToken, recipient: frozenRecipient.walletAddress, amount,
          skipBackground: true, targetChainId: selectedChainId, giftScan,
        });
        if (hash) {
          if (frozenRecipient.isExternal) setExternalTransferResults([{ recipient: frozenRecipient, success: true, txHash: hash }]);
          void waitForReceipt(hash).catch(() => false);
          await finalizeGiftHash(hash, frozenRecipient, intentId);
        } else if (intentId) {
          const intent = readGiftRecordIntent(intentId);
          if (intent && (intent.state === 'failed' || intent.state === 'rejected' || intent.state === 'prepared')) {
            // Provably undelivered (session unhealthy before invoking, or
            // user rejected in-wallet): no transaction exists, clear the
            // intent and let the user tap Send again safely.
            clearGiftRecordIntent(intentId);
            setFlowStep('confirm');
          } else if (intent) {
            // Outcome unknown: keep the intent locked and surface
            // recovery. Never invite a second send for this gift.
            setRecoveryIntent(intent);
            setRecoveryRecipient(frozenRecipient);
            setFlowStep('confirm');
            // Recovery check effect scans the chain for this intent.
          }
        }
      } catch (err) {
        logger.error('[GIFT] Single send error:', (err as Error)?.message);
        const intent = intentId ? readGiftRecordIntent(intentId) : null;
        if (intent && (intent.state === 'failed' || intent.state === 'rejected' || intent.state === 'prepared')) {
          clearGiftRecordIntent(intent.intentId);
          setFlowStep('confirm');
        } else if (intent) {
          setRecoveryIntent(intent);
          setRecoveryRecipient(frozenRecipient);
          setFlowStep('confirm');
          // Recovery check effect scans the chain for this intent.
        } else {
          toast.error(t('sendGiftError'));
          resetState();
        }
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
        const disperseIntentIds = new Map<string,string|undefined>();
        for (const r of frozenRecipients) if (r.id) disperseIntentIds.set(r.id, (await saveGiftIntentBeforeSigning(r, { scanExcluded: true })).intentId);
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
                attachGiftRecordIntentHash(original.id ? disperseIntentIds.get(original.id) : undefined, batch.txHash);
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
      setIsMultiSending(true); setCurrentSendingIndex(-1);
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
        setMultiSendProgress(prev => prev ? { ...prev, current: i + 1 } : prev);
        // Bỏ sleep 500ms giữa các tx — wagmi v2 đã tự xếp hàng nonce.
        const { intentId, giftScan } = await saveGiftIntentBeforeSigning(recipient);
        try {
          const hash = await sendToken({
            token: walletToken, recipient: recipient.walletAddress, amount,
            skipBackground: true, targetChainId: selectedChainId, giftScan,
          });
          if (hash) {
            attachGiftRecordIntentHash(intentId, hash);
            results.push({ recipient, success: true, txHash: hash, intentId });
            backgroundTasks.push({ hash, recipient });
            // SAFETY NET: lưu pending NGAY khi có hash (đề phòng unmount giữa chừng)
            try {
              const { data: { session } } = await supabase.auth.getSession();
              if (session?.user && !recipient.isExternal) {
                localStorage.setItem(`pending_donation_${hash}`, JSON.stringify({
                  txHash: hash, recipientId: recipient.id, senderId: session.user.id,
                  amount, tokenSymbol: selectedToken.symbol, tokenAddress: resolvedTokenAddress || null,
                  chainId: selectedChainId, message: effectiveGiftMessage, messageTemplate: selectedTemplate?.id,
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
        setMultiSendProgress(prev => prev ? { ...prev, results: [...results] } : prev);
      }
      // Reset state hook 1 lần duy nhất sau khi loop xong — tránh re-render giữa các tx
      // (re-render có thể disconnect ví mobile trên iOS Safari + MetaMask DApp).
      resetState();
      setCurrentSendingIndex(-1); setIsMultiSending(false);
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

  const buildCardData = (hash: string, recipient: ResolvedRecipient, parsedAmount: number, amountOverride?: string): GiftCardData => ({
    id: crypto.randomUUID(), amount: amountOverride ?? amount, tokenSymbol: getGiftTokenLabel(selectedToken.symbol, selectedChainId), chainId: selectedChainId,
    senderUsername: senderProfile?.username || 'Người gửi',
    senderDisplayName: senderProfile?.display_name || senderProfile?.username || 'Người gửi',
    senderAvatarUrl: senderProfile?.avatar_url, senderId: senderUserId || undefined,
    senderWalletAddress: effectiveAddress,
    recipientUsername: recipient.username || shortenAddr(recipient.walletAddress || recipient.btcAddress),
    recipientDisplayName: recipient.displayName || recipient.username || shortenAddr(recipient.walletAddress || recipient.btcAddress),
    recipientAvatarUrl: recipient.avatarUrl, recipientId: recipient.isExternal ? undefined : recipient.id,
    recipientWalletAddress: recipient.walletAddress, message: effectiveGiftMessage, txHash: hash,
    lightScoreEarned: Math.floor(parsedAmount / 100), createdAt: new Date().toISOString(),
  });

  // MetaMask đã phát sóng giao dịch BTC: đi đúng đường ghi nhận + ăn mừng
  // như khi polling phát hiện giao dịch, chỉ khác là txid đã biết ngay.
  const handleBtcMetaMaskTxid = (txid: string) => {
    // Vòng #27 lớp 2: gắn txid vào phiếu làm bằng chứng cấp 3, chạy
    // nền không chặn ghi nhận lớp 1 bên dưới.
    if (BTC_GIFT_ENGINE_LAYER2) void btcIntent.attachTxid(txid);
    if (btcFinalizedTxidRef.current === txid) return;
    btcFinalizedTxidRef.current = txid;
    setBtcTxStep('confirming');
    setBtcPollingEnabled(false);
    // Thiệp riêng hiện ngay khi ví trả TXID; máy chủ xác minh phía sau.
    showInstantBtcCard(txid);
    void finalizeBtcGift(txid);
  };


  const buildMultiCardData = (successResults: MultiSendResult[], allResults: MultiSendResult[], parsedAmount: number): GiftCardData => {
    const first = successResults[0];
    const successNames = successResults.map(r => `@${r.recipient.username}`).join(', ');
    return {
      id: crypto.randomUUID(), amount: (parsedAmount * successResults.length).toString(),
      tokenSymbol: getGiftTokenLabel(selectedToken.symbol, selectedChainId),
      chainId: selectedChainId,
      senderUsername: senderProfile?.username || 'Người gửi',
      senderDisplayName: senderProfile?.display_name || senderProfile?.username || 'Người gửi',

      senderAvatarUrl: senderProfile?.avatar_url, senderId: senderUserId || undefined,
      senderWalletAddress: address,
      recipientUsername: successResults.length === 1 ? first.recipient.username : successNames,
      recipientDisplayName: successResults.length === 1 ? (first.recipient.displayName || first.recipient.username) : `${successResults.length} ${t('multiRecipientLabel')}`,
      recipientAvatarUrl: successResults.length === 1 ? first.recipient.avatarUrl : null,
      recipientId: first.recipient.id,
      recipientWalletAddress: first.recipient.walletAddress || '',
      message: effectiveGiftMessage, txHash: first.txHash || '',
      lightScoreEarned: Math.floor(parsedAmount * successResults.length / 100),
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

  // Khi đang chờ thanh toán BTC, mọi thứ hiện trên bước xác nhận (số
  // tiền, người nhận, panel QR/MetaMask) dùng bản đã khóa lúc hiện QR,
  // không dùng giá trị đang sửa dở ở biểu mẫu.
  const isBtcSigning = isBtcNetwork && btcTxStep === 'signing';
  const confirmAmount = isBtcSigning && btcLocked ? btcLocked.amount : amount;
  const confirmParsedAmountNum = isBtcSigning && btcLocked ? btcLocked.sats / 1e8 : parsedAmountNum;
  const confirmRecipients = isBtcSigning && btcLocked ? [btcLocked.recipient] : recipientsWithWallet;
  const confirmTotalAmount = isBtcSigning && btcLocked ? confirmParsedAmountNum : totalAmount;
  const confirmTotalEstimatedUsd = isBtcSigning && btcLocked
    ? confirmParsedAmountNum * (selectedTokenPrice || 0)
    : totalEstimatedUsd;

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
          className="z-[10010] !grid-rows-none !flex !flex-col w-[100vw] sm:w-[95vw] max-w-md lg:max-w-[720px] h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[90vh] rounded-none sm:rounded-lg p-0 sm:p-0 overflow-hidden"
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
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-6 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent" style={{ WebkitOverflowScrolling: 'touch' as any }}>

          {IS_MAINTENANCE && (
            <div className="py-4 space-y-4">
              <div className="bg-destructive/10 border-2 border-destructive/30 rounded-xl p-5 text-center space-y-3">
                <div className="text-4xl">🔧</div>
                <h3 className="font-bold text-destructive text-lg">{t('maintenancePause')}</h3>
                <p className="text-sm text-muted-foreground">{t('maintenancePauseDesc')}</p>
              </div>
              <Button variant="outline" className="w-full" onClick={handleDialogClose}>{t('closeBtnText')}</Button>
            </div>
          )}

          {!IS_MAINTENANCE && (<>
            {/* Step indicator */}
            <div className="flex items-center gap-2 mb-2">
              {['form', 'confirm'].map((step, idx) => (
                <div key={step} className="flex items-center gap-1 flex-1">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    flowStep === step ? 'bg-primary text-primary-foreground' :
                    (flowStep === 'confirm' && idx === 0) ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'
                  }`}>{idx + 1}</div>
                  <span className="text-xs text-muted-foreground hidden sm:inline">{idx === 0 ? t('stepInfoLabel') : t('stepConfirmLabel')}</span>
                  {idx < 1 && <div className="flex-1 h-px bg-border" />}
                </div>
              ))}
            </div>

            {flowStep === 'form' && (
              <GiftFormStep
                senderProfile={senderProfile}
                effectiveAddress={effectiveAddress}
                selectedToken={selectedToken}
                onSelectToken={(t) => { setSelectedToken(t); setAmount(''); }}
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
                onAmountChange={(v) => {
                  let sanitized = v;
                  if (isBtcNetwork && sanitized.length > 1 && sanitized[0] === '0' && sanitized[1] !== '.') {
                    sanitized = '0.' + sanitized.slice(1);
                  }
                  setAmount(sanitized);
                }}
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

            {flowStep === 'confirm' && (
              <>
                {!isBtcNetwork && (
                  <MultiSendModeBanner
                    chainId={selectedChainId}
                    recipientCount={recipientsWithWallet.length}
                  />
                )}
              <GiftConfirmStep
                senderProfile={senderProfile}
                address={address}
                selectedToken={selectedToken}
                amount={confirmAmount}
                parsedAmountNum={confirmParsedAmountNum}
                totalAmount={confirmTotalAmount}
                totalEstimatedUsd={confirmTotalEstimatedUsd}
                selectedTokenPrice={selectedTokenPrice}
                isMultiMode={isMultiMode}
                selectedChainId={selectedChainId}
                recipientsWithWallet={confirmRecipients}
                customMessage={customMessage}
                multiSendProgress={multiSendProgress}
                isMultiSending={isMultiSending}
                currentSendingIndex={currentSendingIndex}
                txStep={effectiveTxStep}
                stepInfo={stepInfo}
                isInProgress={isInProgress}
                isPending={isPending || isPreparingSend}
                txHash={txHash}
                scanUrl={scanUrl}
                isSendDisabled={isSendDisabled}
                onSend={handleSend}
                onGoBack={() => !isInProgress && !isMultiSending && !isBtcSigning && !recoveryIntent && setFlowStep('form')}
                onClose={handleDialogClose}
                onRecheckReceipt={recheckReceipt}
                onCopyAddress={handleCopyAddress}
                onForceCancel={() => {
                  if (!isBtcNetwork && txStep === 'signing') {
                    reopenWalletApp();
                    return;
                  }
                  // Mobile safety: MetaMask không phản hồi → reset toàn bộ trạng thái
                  resetState();
                  setBtcTxStep('idle');
                  setBtcPollingEnabled(false);
                  toast.info('Đã huỷ giao dịch. Bạn có thể thử lại.');
                }}
                onReopenWallet={reopenWalletApp}
                awaitingWalletOpen={awaitingWalletOpen}
                walletSessionIssue={walletSessionIssue}
                onReconnectWallet={() => void reconnectWalletSession()}
                onOpenInMetaMaskBrowser={openInMetaMaskBrowser}
                isBtcSigning={isBtcSigning}
                btcBip21Url={btcBip21Url}
                btcRecipientAddress={btcLocked?.recipient.btcAddress || btcRecipientAddr || ''}
                btcAmount={btcLocked?.amount ?? amount}
                btcPollingStatus={btcPolling.status}
                btcIntentStatus={BTC_GIFT_ENGINE_LAYER2 ? btcIntent.uiState : null}
                btcSenderBalanceInsufficient={isBtcNetwork && parsedAmountNum > 0 && btcBalance < parsedAmountNum}
                btcTxid={btcPolling.txid}
                btcManualConfirmEnabled={btcManualConfirm.data === true}
                onBtcMarkManualSend={() => {
                  void btcPolling.markManualSend().then((ok) => {
                    if (!ok) toast.info(BTC_MANUAL_CONFIRM_LOCK_MESSAGE);
                  });
                }}
                onBtcCancelPolling={() => {
                  // Chỉ xóa trạng thái phiếu phía trình duyệt; phiếu
                  // phía máy chủ sống tới hạn và mở lại cùng người nhận
                  // + số tiền sẽ nối tiếp (xem useBtcGiftIntent).
                  btcIntent.reset();
                  setBtcPollingEnabled(false);
                  setBtcTxStep('idle');
                  setBtcLocked(null);
                  setBtcRecordErrorTxid(null);
                  setBtcBip21Url('');
                }}
                onBtcMetaMaskTxid={handleBtcMetaMaskTxid}
                onBtcRescan={() => { setBtcPollingEnabled(true); btcPolling.retry(); }}
                recoveryStatus={recoveryStatus}
                isRecoveryUnresolved={!!recoveryIntent && !isBtcNetwork}
                onCheckRecovery={() => { if (recoveryIntent) void checkRecoveryIntent(recoveryIntent); }}
                onClearCancelledRecovery={() => void handleClearCancelledRecovery()}
                btcRecordErrorTxid={btcRecordErrorTxid}
                onBtcRecordRetry={() => {
                  if (!btcRecordErrorTxid) return;
                  btcFinalizedTxidRef.current = btcRecordErrorTxid;
                  void finalizeBtcGift(btcRecordErrorTxid);
                }}
              />
              </>
            )}
          </>)}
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
          <DialogContent className="z-[10010] max-h-[85dvh] overflow-y-auto">
            <DialogHeader><DialogTitle>Đã gửi giao dịch lên mạng</DialogTitle></DialogHeader>
            <p className="text-sm text-muted-foreground">Kiểm tra trạng thái xác nhận trên trình khám phá blockchain.</p>
            <p className="text-sm font-medium">{celebrationData.amount} {celebrationData.tokenSymbol}</p>
            {externalTransferResults.map(({recipient, txHash: receiptHash, error}) => <div key={recipient.id} className="break-all rounded-lg border p-3 text-sm">
              <p>{recipient.isExternal ? 'Ví ngoài FUN.Rich' : `@${recipient.username}`}</p>
              <p className="font-mono">{shortenAddr(recipient.walletAddress)}</p>
              {receiptHash && <a className="text-primary underline" href={getBscScanTxUrlByChain(receiptHash, selectedChainId)} target="_blank" rel="noopener noreferrer">{receiptHash}</a>}
              {error && <p className="text-destructive">{error}</p>}
            </div>)}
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
