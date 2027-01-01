import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { OWN_PROFILE_COLUMNS } from '@/lib/profileColumns';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Wallet, Bitcoin } from 'lucide-react';
import { z } from 'zod';
import { useLanguage } from '@/i18n/LanguageContext';
import { SocialLinksEditor } from './SocialLinksEditor';
import type { SocialLink } from './AvatarOrbit';

import { normalizeUsername, USERNAME_MAX_LENGTH } from '@/lib/username-validation';
import { ANGEL_HUU_KIET_CANONICAL, isCanonicalAngelHuuKietAccount, isWrongAngelHuuKietAccount } from '@/lib/loveHubMembers';
import { WALLET_TOKENS } from '@/lib/tokens';
import { normalizeAddressForCompare } from '@/lib/btc/addressNormalize';
import {
  connectMetaMaskBitcoin,
  signEvmDeclaration,
  listBitcoinWalletNames,
  listAuthorizedEvmAccounts,
  MetaMaskBitcoinError,
  type BitcoinWalletAccount,
} from '@/lib/btc/metamaskBitcoin';

/** Rút gọn địa chỉ để hiện trong bộ chọn và thông báo. */
const shortAddress = (address: string) =>
  address.length > 18 ? `${address.slice(0, 10)}...${address.slice(-6)}` : address;

/**
 * Gọi btc-ownership-verify và hiện thông điệp lỗi thật của máy chủ.
 * supabase.functions.invoke trả lỗi thô "non-2xx" khi máy chủ từ chối,
 * nội dung thật nằm trong thân phản hồi của error.context (vòng #30).
 */
async function invokeBtcOwnership(
  body: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.functions.invoke('btc-ownership-verify', { body });
  const payload = (data ?? null) as Record<string, unknown> | null;
  if (payload && typeof payload.error === 'string' && payload.error) {
    throw new Error(payload.error);
  }
  if (error) {
    let serverMessage = '';
    const context = (error as { context?: unknown }).context;
    if (context && typeof (context as Response).json === 'function') {
      try {
        const parsed = await (context as Response).clone().json();
        if (parsed && typeof parsed.error === 'string') serverMessage = parsed.error;
      } catch {
        // Thân phản hồi không phải JSON, giữ thông điệp gốc bên dưới.
      }
    }
    throw new Error(serverMessage || error.message || 'btc-ownership-verify failed');
  }
  if (!payload) throw new Error('btc-ownership-verify failed');
  return payload;
}

const makeProfileSchema = (t: (k: string, p?: Record<string, string | number>) => string) =>
  z.object({
    username: z.string()
      .min(3, t('usernameMin'))
      .max(USERNAME_MAX_LENGTH, t('usernameMax', { max: USERNAME_MAX_LENGTH }))
      .regex(/^[a-z0-9]+(?:_[a-z0-9]+)*$/, t('usernameFormatErr'))
      .trim(),
    full_name: z.string()
      .max(100, t('nameMaxErr'))
      .trim()
      .optional(),
    bio: z.string()
      .max(200, t('bioMaxErr'))
      .trim()
      .optional(),
  });

export const EditProfile = ({ onSaved }: { onSaved?: () => void }) => {

  const { userId: authUserId } = useCurrentUser();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState('');
  const [savedUsername, setSavedUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [publicWalletAddress, setPublicWalletAddress] = useState('');
  const [btcAddress, setBtcAddress] = useState('');
  // Vòng #18: đổi địa chỉ BTC yêu cầu xác minh sở hữu bằng chữ ký BIP-322.
  // savedBtcAddress: địa chỉ đang lưu; btcVerifiedFor: địa chỉ (đã chuẩn hoá)
  // đã xác thực trong phiên này; chỉ địa chỉ đó mới được gửi lên server.
  const [savedBtcAddress, setSavedBtcAddress] = useState('');
  const [btcVerifiedFor, setBtcVerifiedFor] = useState<string | null>(null);
  const [btcVerifyStep, setBtcVerifyStep] = useState<'idle' | 'awaiting' | 'verified'>('idle');
  const [btcChallengeMessage, setBtcChallengeMessage] = useState<string | null>(null);
  const [btcChallengeNonce, setBtcChallengeNonce] = useState<string | null>(null);
  const [btcSignature, setBtcSignature] = useState('');
  const [btcVerifyBusy, setBtcVerifyBusy] = useState(false);
  const [btcMetaMaskBusy, setBtcMetaMaskBusy] = useState(false);
  const [btcVerifyError, setBtcVerifyError] = useState<string | null>(null);
  // Danh sách ví Bitcoin Wallet Standard tìm thấy để hiện bộ chọn khi
  // có nhiều ví.
  const [btcWalletNames, setBtcWalletNames] = useState<string[]>([]);
  // Vòng #30: ví EVM đã lưu trên hồ sơ (máy chủ đối chiếu người ký với ví
  // này), bộ chọn tài khoản Bitcoin khi ví cấp quyền nhiều tài khoản, và
  // gợi ý điền ví EVM khi hồ sơ chưa có ví (chỉ ghi khi người dùng xác nhận).
  const [savedPublicWalletAddress, setSavedPublicWalletAddress] = useState('');
  const [btcAccountChoices, setBtcAccountChoices] = useState<BitcoinWalletAccount[] | null>(null);
  const [btcPendingWalletName, setBtcPendingWalletName] = useState<string>('');
  const [evmWalletSuggestion, setEvmWalletSuggestion] = useState<{
    evmAddress: string;
    btcAddress: string;
    walletName: string;
  } | null>(null);
  // Vòng #30 theo quyết định của Trí 25/12/2026: ký xong CHƯA lưu vào hồ
  // sơ. Phiếu chờ lưu phía máy chủ dùng một lần, hết hạn 30 phút, ràng
  // buộc người dùng + ví EVM ký + địa chỉ Bitcoin; chỉ bấm Cập nhật hồ sơ
  // mới áp dụng. Rời trang hay tải lại mà chưa cập nhật thì hồ sơ giữ địa
  // chỉ cũ.
  const [btcPendingLink, setBtcPendingLink] = useState<{
    address: string;
    nonce: string;
    expiresAt: string;
  } | null>(null);
  const [location, setLocation] = useState('');
  const [workplace, setWorkplace] = useState('');
  const [education, setEducation] = useState('');
  const [relationshipStatus, setRelationshipStatus] = useState('');
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);
  const [socialLinksDirty, setSocialLinksDirty] = useState(false);
  const [userId, setUserId] = useState<string>('');
  const { t } = useLanguage();

  // Reset all form state immediately when switching accounts
  useEffect(() => {
    setSocialLinks([]);
    setSocialLinksDirty(false);
    setUsername('');
    setSavedUsername('');
    setDisplayName('');
    setFullName('');
    setBio('');
    setPublicWalletAddress('');
    setSavedPublicWalletAddress('');
    setBtcAccountChoices(null);
    setEvmWalletSuggestion(null);
    setBtcPendingLink(null);
    setBtcAddress('');
    setSavedBtcAddress('');
    setBtcVerifiedFor(null);
    setBtcVerifyStep('idle');
    setBtcChallengeMessage(null);
    setBtcChallengeNonce(null);
    setBtcSignature('');
    setBtcVerifyBusy(false);
    setBtcMetaMaskBusy(false);
    setBtcVerifyError(null);
    setLocation('');
    setWorkplace('');
    setEducation('');
    setRelationshipStatus('');
    setUserId('');
    if (authUserId) fetchProfile();
  }, [authUserId]);

  // Khám phá ví Bitcoin Wallet Standard để hiện bộ chọn khi có nhiều ví.
  useEffect(() => {
    let cancelled = false;
    listBitcoinWalletNames()
      .then((names) => {
        if (!cancelled) setBtcWalletNames(names);
      })
      .catch(() => {
        if (!cancelled) setBtcWalletNames([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchProfile = async () => {
    try {
      if (!authUserId) return;

      setUserId(authUserId);

      const { data, error } = await supabase
        .from('profiles')
        .select(OWN_PROFILE_COLUMNS)
        .eq('id', authUserId)
        .single();

      if (error) throw error;

      /* `select(OWN_PROFILE_COLUMNS)` là chuỗi động ⇒ kiểu suy diễn không đúng.
         Narrow một lần sang record rõ ràng. */
      const row = data as unknown as Record<string, unknown> & {
        username?: string;
        display_name?: string;
        full_name?: string;
        bio?: string;
        avatar_url?: string;
        cover_url?: string;
        public_wallet_address?: string;
      };

      setUsername(row.username || '');
      setSavedUsername(row.username || '');
      setDisplayName(row.display_name || '');
      setFullName(row.full_name || '');
      setBio(row.bio || '');
      setPublicWalletAddress(row.public_wallet_address || '');
      setSavedPublicWalletAddress(row.public_wallet_address || '');
      const profileWithBtc = row as typeof row & {
        btc_address?: string;
      };
      setBtcAddress(profileWithBtc.btc_address || '');
      setSavedBtcAddress(profileWithBtc.btc_address || '');
      /* Fields exist in DB but may not be in generated types — narrow cast once */
      const profileData = row as typeof row & {
        location?: string;
        workplace?: string;
        education?: string;
        relationship_status?: string;
        social_links?: SocialLink[];
      };
      setLocation(profileData.location || '');
      setWorkplace(profileData.workplace || '');
      setEducation(profileData.education || '');
      setRelationshipStatus(profileData.relationship_status || '');
      setSocialLinks(Array.isArray(profileData.social_links) ? profileData.social_links : []);
    } catch (error) {
      console.error('[EditProfile] fetch profile failed', error);
      toast.error('Chưa đọc được hồ sơ để đổi username. Bé tải lại trang rồi thử lại nhé.');
    }
  };

  // ── Xác minh sở hữu địa chỉ BTC (BIP-322, vòng #18) ──
  // So sánh theo địa chỉ đã chuẩn hoá (bech32 lowercase, Base58 giữ nguyên case).
  const btcNorm = normalizeAddressForCompare(btcAddress);
  const btcSavedNorm = normalizeAddressForCompare(savedBtcAddress);
  const btcChanged = btcNorm !== btcSavedNorm;
  const btcNeedsVerify =
    btcChanged && btcAddress.trim() !== '' && btcVerifiedFor !== btcNorm;

  const resetBtcVerification = () => {
    setBtcVerifiedFor(null);
    setBtcVerifyStep('idle');
    setBtcChallengeMessage(null);
    setBtcChallengeNonce(null);
    setBtcSignature('');
    setBtcVerifyError(null);
  };

  const handleBtcAddressChange = (value: string) => {
    // Sửa tay khác địa chỉ đang chờ lưu: phiếu chờ không còn áp dụng được,
    // chặn lưu địa chỉ chưa xác minh và báo rõ. Sửa về đúng địa chỉ đã lưu
    // thì coi như bỏ phiếu chờ, hồ sơ giữ nguyên địa chỉ cũ.
    if (btcPendingLink && normalizeAddressForCompare(value) !== normalizeAddressForCompare(btcPendingLink.address)) {
      setBtcPendingLink(null);
      if (normalizeAddressForCompare(value) !== btcSavedNorm) {
        setBtcVerifyError(t('btcPendingManualEdit'));
      }
    }
    setBtcAddress(value);
    // Đổi sang địa chỉ khác thì xác thực cũ không còn giá trị.
    if (normalizeAddressForCompare(value) !== btcVerifiedFor) {
      resetBtcVerification();
    }
  };

  const requestBtcChallenge = async () => {
    const address = btcAddress.trim();
    if (!address) return;
    setBtcVerifyBusy(true);
    setBtcVerifyError(null);
    try {
      const payload = await invokeBtcOwnership({ action: 'challenge', address });
      if (!payload.nonce || !payload.message) throw new Error('challenge failed');
      setBtcChallengeNonce(String(payload.nonce));
      setBtcChallengeMessage(String(payload.message));
      setBtcVerifyStep('awaiting');
    } catch (e) {
      console.error('[EditProfile] BTC challenge failed', e);
      setBtcVerifyError(
        e instanceof Error && e.message && e.message !== 'challenge failed'
          ? e.message
          : t('btcChallengeFailed'),
      );
    } finally {
      setBtcVerifyBusy(false);
    }
  };

  const verifyBtcSignature = async () => {
    const address = btcAddress.trim();
    if (!address || !btcChallengeNonce || !btcSignature.trim()) return;
    setBtcVerifyBusy(true);
    setBtcVerifyError(null);
    try {
      const payload = await invokeBtcOwnership({
        action: 'verify', mode: 'pending', address, nonce: btcChallengeNonce, signature: btcSignature.trim(),
      });
      if (payload.success !== true || payload.pending !== true) throw new Error('verify failed');
      // Ký BIP-322 xong cũng chưa lưu: chờ bấm Cập nhật hồ sơ mới áp dụng.
      setBtcPendingLink({
        address,
        nonce: btcChallengeNonce,
        expiresAt: String(payload.expires_at ?? ''),
      });
      setBtcVerifiedFor(normalizeAddressForCompare(address));
      setBtcVerifyStep('verified');
      toast.success(t('btcPendingNotice'));
    } catch (e) {
      console.error('[EditProfile] BTC verify failed', e);
      setBtcVerifyError(
        e instanceof Error && e.message && e.message !== 'verify failed'
          ? e.message
          : t('btcVerifyFailed'),
      );
    } finally {
      setBtcVerifyBusy(false);
    }
  };

  // ── Kết nối ví Bitcoin, ký xác nhận bằng ví EVM (vòng #23) ──
  // Luồng một tầng duy nhất theo quyết định của Trí 21/12/2026: kết nối ví
  // Bitcoin lấy địa chỉ từ phiên ví -> lấy mã xác thực -> ký tuyên bố bằng
  // ví EVM trên hồ sơ -> máy chủ gắn địa chỉ (một địa chỉ một profile).
  // Gắn một địa chỉ Bitcoin đã chọn: mã xác thực mới -> ký bằng đúng ví
  // EVM đã lưu trên hồ sơ -> máy chủ gắn (một địa chỉ một profile, địa chỉ
  // thuộc hồ sơ khác thì máy chủ từ chối, không ghi đè). Địa chỉ trống số
  // dư vẫn liên kết bình thường, không cần nạp tiền hay giao dịch nhỏ.
  const bindChosenBtcAddress = async (
    address: string,
    connectedName: string,
    profileEvmAddress: string,
  ) => {
    // Không điền địa chỉ mới vào ô trước khi ký xong: hủy ký hay lỗi thì
    // ô giữ nguyên địa chỉ cũ, nút Cập nhật không lưu địa chỉ chưa xác minh.
    const payload = await invokeBtcOwnership({ action: 'challenge', address });
    if (!payload.nonce || !payload.message) throw new Error('challenge failed');
    setBtcChallengeNonce(String(payload.nonce));
    setBtcChallengeMessage(String(payload.message));
    const { evmAddress, evmSignature } = await signEvmDeclaration(
      String(payload.message),
      profileEvmAddress,
    );
    const bindPayload = await invokeBtcOwnership({
      action: 'evm_bind',
      mode: 'pending',
      address,
      nonce: payload.nonce,
      evmSignature,
      evmAddress,
    });
    if (bindPayload.success !== true || bindPayload.pending !== true) {
      throw new Error('evm_bind failed');
    }
    // Ký xong chưa lưu vào hồ sơ: chỉ hiện địa chỉ chờ lưu trong ô, mốc đã
    // lưu giữ nguyên địa chỉ cũ. Bấm Cập nhật hồ sơ mới gọi evm_bind_apply
    // để máy chủ áp dụng phiếu chờ một lần duy nhất.
    setBtcAddress(address);
    setBtcPendingLink({
      address,
      nonce: String(payload.nonce),
      expiresAt: String(bindPayload.expires_at ?? ''),
    });
    setBtcVerifiedFor(normalizeAddressForCompare(address));
    setBtcVerifyStep('verified');
    setBtcSignature('');
    setBtcAccountChoices(null);
    setEvmWalletSuggestion(null);
    toast.success(t('btcConnected', { wallet: connectedName }));
  };

  const handleBtcConnectError = (e: unknown) => {
    console.error('[EditProfile] Bitcoin wallet connect failed', e);
    if (e instanceof MetaMaskBitcoinError) {
      if (e.code === 'evm_account_mismatch') {
        setBtcVerifyError(
          t('btcEvmAccountMismatch', { wallet: shortAddress(savedPublicWalletAddress) }),
        );
        return;
      }
      const messageByCode: Record<string, string> = {
        not_found: t('btcMetaMaskNotFound'),
        rejected: t('btcMetaMaskRejected'),
        no_account: t('btcMetaMaskNoAccount'),
        connect_failed: t('btcMetaMaskConnectFailed'),
        evm_not_found: t('btcEvmNotFound'),
        evm_rejected: t('btcEvmRejected'),
        evm_sign_failed: t('btcEvmSignFailed'),
        evm_account_changed: t('btcEvmAccountChanged'),
      };
      const baseMessage = messageByCode[e.code] ?? e.message;
      setBtcVerifyError(e.detail ? `${baseMessage} (${e.detail})` : baseMessage);
    } else {
      // Thông điệp nghiệp vụ của máy chủ hiện nguyên văn, không lỗi thô.
      setBtcVerifyError(
        e instanceof Error && e.message && !e.message.endsWith('failed')
          ? e.message
          : t('btcBindFailed'),
      );
    }
  };

  // Sau khi người dùng chọn đúng tài khoản Bitcoin: hồ sơ đã có ví EVM đã
  // lưu thì gắn ngay; chưa có thì gợi ý ví EVM đang kết nối và chờ xác
  // nhận rõ ràng, không bao giờ tự ghi ví vào hồ sơ.
  const proceedWithChosenBtc = async (address: string, connectedName: string) => {
    const savedEvm = savedPublicWalletAddress.trim();
    if (savedEvm) {
      if (publicWalletAddress.trim().toLowerCase() !== savedEvm.toLowerCase()) {
        setBtcVerifyError(t('btcEvmWalletUnsaved'));
        return;
      }
      await bindChosenBtcAddress(address, connectedName, savedEvm);
      return;
    }
    const evmAccounts = await listAuthorizedEvmAccounts();
    if (evmAccounts.length === 0) {
      setBtcVerifyError(t('btcNoEvmWalletOnProfile'));
      return;
    }
    // Chưa điền ô địa chỉ: chỉ điền sau khi gắn thành công ở
    // bindChosenBtcAddress, hủy gợi ý thì ô giữ nguyên địa chỉ cũ.
    setEvmWalletSuggestion({
      evmAddress: evmAccounts[0],
      btcAddress: address,
      walletName: connectedName,
    });
  };

  const handleConnectMetaMask = async (walletName?: string) => {
    setBtcMetaMaskBusy(true);
    setBtcVerifyError(null);
    setBtcAccountChoices(null);
    setEvmWalletSuggestion(null);
    try {
      const connected = await connectMetaMaskBitcoin(walletName);
      // Nhiều tài khoản được cấp quyền: hiện bộ chọn, không tự lấy cái đầu.
      // Tài khoản Bitcoin và tài khoản EVM ký không cần cùng một tài khoản.
      if (connected.accounts.length > 1) {
        setBtcPendingWalletName(connected.walletName);
        setBtcAccountChoices(connected.accounts);
        return;
      }
      await proceedWithChosenBtc(connected.address, connected.walletName);
    } catch (e) {
      handleBtcConnectError(e);
    } finally {
      setBtcMetaMaskBusy(false);
    }
  };

  const handleChooseBtcAccount = async (account: BitcoinWalletAccount) => {
    setBtcMetaMaskBusy(true);
    setBtcVerifyError(null);
    try {
      await proceedWithChosenBtc(account.address, btcPendingWalletName);
    } catch (e) {
      handleBtcConnectError(e);
    } finally {
      setBtcMetaMaskBusy(false);
    }
  };

  // Người dùng xác nhận điền ví EVM gợi ý: ký chứng minh quyền kiểm soát
  // trước, lưu vào hồ sơ, đọc lại từ máy chủ, rồi lấy mã xác thực mới và
  // gắn địa chỉ Bitcoin. Hủy ký thì không ghi gì vào hồ sơ.
  const handleConfirmEvmSuggestion = async () => {
    if (!evmWalletSuggestion || !userId) return;
    const { evmAddress, btcAddress: chosenBtc, walletName } = evmWalletSuggestion;
    setBtcMetaMaskBusy(true);
    setBtcVerifyError(null);
    try {
      await signEvmDeclaration(
        `FUN Profile - Confirm EVM wallet for profile\nAddress: ${evmAddress}\nIssued At: ${new Date().toISOString()}`,
        evmAddress,
      );
      const lowerWallet = evmAddress.toLowerCase();
      const { error: saveError } = await supabase
        .from('profiles')
        .update({
          public_wallet_address: evmAddress,
          external_wallet_address: lowerWallet,
          wallet_address: lowerWallet,
        } as any)
        .eq('id', userId);
      if (saveError) throw saveError;
      const { data: readBack, error: readError } = await supabase
        .from('profiles')
        .select('public_wallet_address')
        .eq('id', userId)
        .single();
      if (readError) throw readError;
      const savedEvm = (readBack as { public_wallet_address?: string } | null)
        ?.public_wallet_address ?? '';
      if (savedEvm.toLowerCase() !== evmAddress.toLowerCase()) {
        throw new Error(t('btcEvmWalletSaveFailed'));
      }
      setPublicWalletAddress(savedEvm);
      setSavedPublicWalletAddress(savedEvm);
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      await bindChosenBtcAddress(chosenBtc, walletName, savedEvm);
    } catch (e) {
      handleBtcConnectError(e);
    } finally {
      setBtcMetaMaskBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const trimmedUsername = username.trim();
    
    // Validate profile fields
    const validation = makeProfileSchema(t).safeParse({ 
      username: trimmedUsername, 
      full_name: fullName || undefined,
      bio: bio || undefined 
    });
    if (!validation.success) {
      toast.error(validation.error.errors[0].message);
      return;
    }

    setLoading(true);

    try {
      if (!userId) throw new Error('No user found');
      if (isWrongAngelHuuKietAccount(userId)) throw new Error('Tài khoản này đã bị chặn sửa hồ sơ/tặng/nhận quà.');

      // Validate wallet address if provided
      const isValidWallet = publicWalletAddress ? /^0x[a-fA-F0-9]{40}$/.test(publicWalletAddress) : false;
      if (publicWalletAddress && !isValidWallet) {
        toast.error(t('invalidWalletAddress'));
        setLoading(false);
        return;
      }

      // Chặn địa chỉ hợp đồng token và địa chỉ zero làm ví cá nhân.
      // (Lớp thực thi nằm ở trigger DB trên profiles; đây chỉ báo lỗi ngay.)
      const lowerWalletInput = (publicWalletAddress || '').toLowerCase();
      const isContractWallet = WALLET_TOKENS.some(
        (token) => token.address && token.address.toLowerCase() === lowerWalletInput,
      ) || lowerWalletInput === '0x0000000000000000000000000000000000000000';
      if (publicWalletAddress && isContractWallet) {
        toast.error('Địa chỉ này là địa chỉ hợp đồng token, không thể dùng làm ví cá nhân');
        setLoading(false);
        return;
      }

      // Validate BTC address if provided
      const isValidBtc = btcAddress ? /^(1[a-km-zA-HJ-NP-Z1-9]{25,34}|3[a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[a-zA-HJ-NP-Z0-9]{25,90})$/.test(btcAddress) : true;
      if (btcAddress && !isValidBtc) {
        toast.error(t('btcInvalid'));
        setLoading(false);
        return;
      }

      // Check username uniqueness via username_normalized
      const normalizedUsername = normalizeUsername(trimmedUsername);
      let { data: existing, error: existingErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('username_normalized', normalizedUsername)
        .neq('id', userId)
        .limit(1);

      if (existingErr) {
        console.error('[EditProfile] username check failed', existingErr);
        throw existingErr;
      }

      // Trường hợp đã xác minh: Bé Gấu thật đổi sang angelhuukiet nhưng
      // username gốc còn gắn tài khoản ví đuôi 089. Nếu RPC sửa gốc đã được
      // triển khai, Bé Gấu tự bấm lưu là hệ thống trả tên về đúng tài khoản;
      // nếu chưa triển khai, báo rõ admin cần bấm nút sửa thay vì lỗi chung.
      const isAngelHuuKietConflict = Boolean(
        existing?.length
        && isCanonicalAngelHuuKietAccount(userId)
        && normalizedUsername === ANGEL_HUU_KIET_CANONICAL.username
        && existing.some((row: { id: string }) => isWrongAngelHuuKietAccount(row.id)),
      );
      if (isAngelHuuKietConflict) {
        const { error: repairError } = await (supabase as any).rpc('repair_angelhuukiet_username');
        if (!repairError) {
          const recheck = await supabase
            .from('profiles')
            .select('id')
            .eq('username_normalized', normalizedUsername)
            .neq('id', userId)
            .limit(1);
          if (!recheck.error) existing = recheck.data;
        }
      }

      if (existing && existing.length > 0) {
        toast.error(isAngelHuuKietConflict
          ? 'Tên @angelhuukiet đang bị tài khoản ví đuôi 089 giữ trong hệ thống nên Bé Gấu chưa đổi được. Admin vào Admin → Users bấm “Trả username angelhuukiet cho Bé Gấu”, xong Bé Gấu đổi lại nhé.'
          : t('usernameTakenErr'));
        setLoading(false);
        return;
      }

      const updateData: Record<string, unknown> = {
        username: trimmedUsername,
        // username_normalized là generated column trong database, tự sinh từ username.
        display_name: displayName,
        full_name: fullName,
        bio,
        public_wallet_address: publicWalletAddress || null,
        location: location || null,
        workplace: workplace || null,
        education: education || null,
        relationship_status: relationshipStatus || null,
      };

      // Phiếu chờ lưu vòng #30: bấm Cập nhật mới áp dụng phía máy chủ,
      // nguyên tử và dùng một lần. Áp dụng xong thì không gửi cột
      // btc_address trong lần cập nhật biểu mẫu này nữa.
      let appliedPendingBtc = false;
      if (btcPendingLink) {
        if (btcNorm !== normalizeAddressForCompare(btcPendingLink.address)) {
          toast.error(t('btcPendingManualEdit'));
          setLoading(false);
          return;
        }
        try {
          const applyPayload = await invokeBtcOwnership({
            action: 'evm_bind_apply',
            address: btcPendingLink.address,
            nonce: btcPendingLink.nonce,
          });
          if (applyPayload.success !== true) throw new Error('evm_bind_apply failed');
        } catch (applyError) {
          const msg = applyError instanceof Error && applyError.message
            && !applyError.message.endsWith('failed')
            ? applyError.message
            : t('btcPendingApplyFailed');
          toast.error(msg);
          setBtcVerifyError(msg);
          setLoading(false);
          return;
        }
        appliedPendingBtc = true;
        setSavedBtcAddress(btcPendingLink.address);
        setBtcPendingLink(null);
      }

      // Đổi địa chỉ BTC (vòng #18): chỉ gửi lên server khi đã xác minh sở hữu
      // bằng chữ ký BIP-322 trong phiên này; xóa về trống (gỡ ví) thì không cần
      // xác minh; không đổi thì không gửi cột này. Trigger DB chặn mọi trường
      // hợp còn lại nên client chặn sớm ở đây để báo lỗi rõ cho người dùng.
      if (btcChanged && !appliedPendingBtc) {
        if (btcAddress.trim() === '') {
          updateData.btc_address = null;
        } else if (btcVerifiedFor === btcNorm) {
          updateData.btc_address = btcAddress.trim();
        } else {
          toast.error(t('btcVerifyRequired'));
          setLoading(false);
          return;
        }
      }


      // Only include social_links if user actually edited them
      if (socialLinksDirty) {
        updateData.social_links = socialLinks as unknown as import('@/integrations/supabase/types').Json;
      }

      // Auto-link wallet fields when valid address is provided
      if (isValidWallet) {
        const lowerWallet = publicWalletAddress.toLowerCase();
        updateData.external_wallet_address = lowerWallet;
        updateData.wallet_address = lowerWallet;
      }

      const { error } = await supabase
        .from('profiles')
        .update(updateData as any)
        .eq('id', userId);

      if (error) throw error;

      // Invalidate security query and profile to update immediately
      queryClient.invalidateQueries({ queryKey: ['profile-security'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      setSavedPublicWalletAddress(publicWalletAddress || '');
      if (savedUsername && savedUsername !== trimmedUsername) {
        const { error: historyError } = await (supabase as any)
          .from('username_history')
          .insert({ user_id: userId, old_username: savedUsername, new_username: trimmedUsername });
        if (historyError) console.warn('[EditProfile] username history insert failed', historyError);
      }
      setSavedUsername(trimmedUsername);
      toast.success(t('profileUpdated'));
      onSaved?.();
    } catch (error) {
      const msg = (error as { message?: string })?.message || 'unknown';
      console.error('[EditProfile] update failed', error);
      toast.error(`${t('profileUpdateFailed')}: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Card className="overflow-visible mx-3 sm:mx-0 rounded-xl shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base sm:text-lg">{t('editProfileTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-col items-center gap-4">
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 w-full">
                <p className="text-sm font-medium text-foreground">@{username || 'username'}</p>
                <span className="text-muted-foreground">·</span>
                <a
                  href={`https://fun.rich/${username || 'username'}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted-foreground hover:text-primary hover:underline transition-colors truncate max-w-[60vw]"
                >
                  fun.rich/{username || 'username'}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`http://fun.rich/${username || 'username'}`);
                    toast.success(t('copyProfileLinkSuccess'));
                  }}
                  className="p-1 rounded hover:bg-muted text-primary"
                  aria-label={t('copyProfileLinkAria')}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fullName">{t('fullNameLabel')}</Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('fullNamePlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="displayName">{t('displayNameLabel')}</Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value.slice(0, 50))}
                placeholder={t('displayNamePlaceholder')}
              />
              <p className="text-xs text-muted-foreground">{t('displayNameMaxHint')}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="bio">{t('bioLabel')}</Label>
              <Textarea
                id="bio"
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 200))}
                placeholder={t('bioPlaceholder')}
                rows={4}
                maxLength={200}
              />
              <p className="text-xs text-muted-foreground">{t('bioCounter', { count: bio.length })}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="usernameHandle">{t('usernameHandleLabel')}</Label>
              <Input
                id="usernameHandle"
                value={username}
                onChange={(e) => setUsername(normalizeUsername(e.target.value).slice(0, USERNAME_MAX_LENGTH))}
                placeholder={t('usernameHandlePlaceholder')}
                className="font-mono text-sm"
              />
              {isCanonicalAngelHuuKietAccount(userId) && savedUsername !== ANGEL_HUU_KIET_CANONICAL.username && (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Bé Gấu đổi username thành <strong>angelhuukiet</strong> nhé. Nếu hệ thống báo tên đang bị tài khoản ví đuôi 089 giữ, admin vào Admin → Users bấm nút trả username cho Bé Gấu rồi Bé Gấu lưu lại.
                </p>
              )}
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <a href={`https://fun.rich/${username || 'username'}`} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline transition-colors cursor-pointer">{t('profileLinkPrefix', { name: username || 'username' })}</a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`http://fun.rich/${username || 'username'}`);
                    toast.success(t('copyProfileLinkSuccess'));
                  }}
                  className="p-1 rounded hover:bg-muted text-primary"
                  aria-label={t('copyProfileLinkAria')}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">{t('locationLabel')}</Label>
              <Input
                id="location"
                value={location}
                onChange={(e) => setLocation(e.target.value.slice(0, 100))}
                placeholder={t('locationPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="workplace">{t('workplaceLabel')}</Label>
              <Input
                id="workplace"
                value={workplace}
                onChange={(e) => setWorkplace(e.target.value.slice(0, 100))}
                placeholder={t('workplacePlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="education">{t('educationLabel')}</Label>
              <Input
                id="education"
                value={education}
                onChange={(e) => setEducation(e.target.value.slice(0, 100))}
                placeholder={t('educationPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="relationshipStatus">{t('relationshipLabel')}</Label>
              <Input
                id="relationshipStatus"
                value={relationshipStatus}
                onChange={(e) => setRelationshipStatus(e.target.value.slice(0, 50))}
                placeholder={t('relationshipPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="publicWallet" className="flex items-center gap-2">
                <Wallet className="w-4 h-4" />
                {t('publicWalletAddress')}
              </Label>
              <Input
                id="publicWallet"
                value={publicWalletAddress}
                onChange={(e) => setPublicWalletAddress(e.target.value)}
                placeholder="0x..."
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                {t('publicWalletHelp')}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="btcWallet" className="flex items-center gap-2">
                <Bitcoin className="w-4 h-4 text-orange-500" />
                {t('btcAddressLabel')}
              </Label>
              <Input
                id="btcWallet"
                value={btcAddress}
                onChange={(e) => handleBtcAddressChange(e.target.value)}
                placeholder="bc1q..., 1..., 3..."
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                {t('btcAddressHelp')}
              </p>
              <div className="space-y-2 pt-1">
                <Button
                  type="button"
                  onClick={() => handleConnectMetaMask()}
                  disabled={btcMetaMaskBusy || btcVerifyBusy}
                  className="w-full sm:w-auto bg-orange-500 hover:bg-orange-600 text-white"
                >
                  <Bitcoin className="w-4 h-4 mr-2" />
                  {btcMetaMaskBusy ? t('btcConnectingMetaMask') : t('btcConnectMetaMask')}
                </Button>
                {btcWalletNames.length > 1 && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{t('btcChooseWallet')}</p>
                    <div className="flex flex-wrap gap-2">
                      {btcWalletNames.map((name) => (
                        <Button
                          key={name}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleConnectMetaMask(name)}
                          disabled={btcMetaMaskBusy || btcVerifyBusy}
                        >
                          {name}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
                {btcAccountChoices && btcAccountChoices.length > 1 && (
                  <div className="rounded-xl border border-orange-500/40 bg-orange-500/5 p-3 space-y-2">
                    <p className="text-xs font-medium">{t('btcChooseAccount')}</p>
                    <p className="text-xs text-muted-foreground">{t('btcChooseAccountHelp')}</p>
                    <div className="flex flex-col gap-2">
                      {btcAccountChoices.map((account) => (
                        <Button
                          key={account.address}
                          type="button"
                          variant="outline"
                          size="sm"
                          className="justify-start font-mono text-xs h-auto py-2 whitespace-normal break-all text-left"
                          onClick={() => handleChooseBtcAccount(account)}
                          disabled={btcMetaMaskBusy}
                        >
                          {account.label ? `${account.label} - ` : ''}
                          {shortAddress(account.address)} - Bitcoin
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
                {evmWalletSuggestion && (
                  <div className="rounded-xl border border-orange-500/40 bg-orange-500/5 p-3 space-y-2">
                    <p className="text-xs font-medium">{t('btcEvmSuggestionTitle')}</p>
                    <p className="text-xs text-muted-foreground">
                      {t('btcEvmSuggestionHelp', {
                        wallet: shortAddress(evmWalletSuggestion.evmAddress),
                      })}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleConfirmEvmSuggestion}
                        disabled={btcMetaMaskBusy}
                      >
                        {t('btcEvmSuggestionConfirm')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEvmWalletSuggestion(null)}
                        disabled={btcMetaMaskBusy}
                      >
                        {t('btcEvmSuggestionCancel')}
                      </Button>
                    </div>
                  </div>
                )}
                {btcPendingLink && (
                  <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 space-y-2">
                    <p className="text-xs font-medium">{t('btcPendingNotice')}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setBtcPendingLink(null);
                        setBtcAddress(savedBtcAddress);
                        resetBtcVerification();
                      }}
                      disabled={btcMetaMaskBusy || loading}
                    >
                      {t('btcPendingCancel')}
                    </Button>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  {t('btcConnectMetaMaskHelp')}
                </p>
                {btcVerifyError && (
                  <p className="text-xs text-red-500">{btcVerifyError}</p>
                )}
              </div>
              {btcNeedsVerify && !btcMetaMaskBusy && (
                <div className="rounded-xl border border-orange-500/40 bg-orange-500/5 p-3 space-y-2">
                  <p className="text-xs font-medium">{t('btcManualVerifyLabel')}</p>
                  <p className="text-xs text-muted-foreground">{t('btcVerifyHelp')}</p>
                  {btcVerifyStep === 'idle' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={requestBtcChallenge}
                      disabled={btcVerifyBusy}
                    >
                      {btcVerifyBusy ? t('updating') : t('btcGetChallenge')}
                    </Button>
                  )}
                  {btcVerifyStep === 'awaiting' && btcChallengeMessage && (
                    <>
                      <Label className="text-xs font-medium">{t('btcChallengeMessage')}</Label>
                      <Textarea
                        value={btcChallengeMessage}
                        readOnly
                        rows={6}
                        className="font-mono text-xs"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            navigator.clipboard.writeText(btcChallengeMessage);
                            toast.success(t('copyProfileLinkSuccess'));
                          }}
                        >
                          {t('btcCopyMessage')}
                        </Button>
                      </div>
                      <Label className="text-xs font-medium">{t('btcSignatureLabel')}</Label>
                      <Textarea
                        value={btcSignature}
                        onChange={(e) => setBtcSignature(e.target.value)}
                        placeholder={t('btcSignaturePlaceholder')}
                        rows={3}
                        className="font-mono text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={verifyBtcSignature}
                        disabled={btcVerifyBusy || !btcSignature.trim()}
                      >
                        {btcVerifyBusy ? t('updating') : t('btcVerifySignature')}
                      </Button>
                    </>
                  )}
                </div>
              )}
              {(btcVerifyStep === 'verified' ||
                (!btcNeedsVerify && btcChanged && btcAddress.trim() !== '')) && (
                <p className="text-xs font-medium text-green-600">{t('btcVerified')}</p>
              )}
            </div>
            <SocialLinksEditor value={socialLinks} onChange={(links) => { setSocialLinks(links); setSocialLinksDirty(true); }} />
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t('updating') : t('updateProfile')}
            </Button>
          </form>
        </CardContent>
      </Card>

    </>
  );
};
