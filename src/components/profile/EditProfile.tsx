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
import { WALLET_TOKENS } from '@/lib/tokens';
import { normalizeAddressForCompare } from '@/lib/btc/addressNormalize';
import {
  connectMetaMaskBitcoin,
  signEvmDeclaration,
  listBitcoinWalletNames,
  MetaMaskBitcoinError,
} from '@/lib/btc/metamaskBitcoin';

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
    setDisplayName('');
    setFullName('');
    setBio('');
    setPublicWalletAddress('');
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
      setDisplayName(row.display_name || '');
      setFullName(row.full_name || '');
      setBio(row.bio || '');
      setPublicWalletAddress(row.public_wallet_address || '');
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
      // Error fetching profile - silent fail for security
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
      const { data, error } = await supabase.functions.invoke('btc-ownership-verify', {
        body: { action: 'challenge', address },
      });
      const payload = data as { nonce?: string; message?: string; error?: string } | null;
      if (error || payload?.error || !payload?.nonce || !payload?.message) {
        throw new Error(payload?.error || error?.message || 'challenge failed');
      }
      setBtcChallengeNonce(payload.nonce);
      setBtcChallengeMessage(payload.message);
      setBtcVerifyStep('awaiting');
    } catch (e) {
      console.error('[EditProfile] BTC challenge failed', e);
      setBtcVerifyError(t('btcChallengeFailed'));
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
      const { data, error } = await supabase.functions.invoke('btc-ownership-verify', {
        body: { action: 'verify', address, nonce: btcChallengeNonce, signature: btcSignature.trim() },
      });
      const payload = data as { success?: boolean; error?: string } | null;
      if (error || payload?.error || payload?.success !== true) {
        throw new Error(payload?.error || error?.message || 'verify failed');
      }
      setBtcVerifiedFor(normalizeAddressForCompare(address));
      setBtcVerifyStep('verified');
      toast.success(t('btcVerified'));
    } catch (e) {
      console.error('[EditProfile] BTC verify failed', e);
      setBtcVerifyError(t('btcVerifyFailed'));
    } finally {
      setBtcVerifyBusy(false);
    }
  };

  // ── Kết nối ví Bitcoin, ký xác nhận bằng ví EVM (vòng #23) ──
  // Luồng một tầng duy nhất theo quyết định của Trí 21/12/2026: kết nối ví
  // Bitcoin lấy địa chỉ từ phiên ví -> lấy mã xác thực -> ký tuyên bố bằng
  // ví EVM trên hồ sơ -> máy chủ gắn địa chỉ (một địa chỉ một profile).
  const handleConnectMetaMask = async (walletName?: string) => {
    setBtcMetaMaskBusy(true);
    setBtcVerifyError(null);
    let stage: 'connect' | 'challenge' | 'evm_bind' = 'connect';
    try {
      const { walletName: connectedName, address } =
        await connectMetaMaskBitcoin(walletName);
      setBtcAddress(address);

      stage = 'challenge';
      const { data, error } = await supabase.functions.invoke('btc-ownership-verify', {
        body: { action: 'challenge', address },
      });
      const payload = data as { nonce?: string; message?: string; error?: string } | null;
      if (error || payload?.error || !payload?.nonce || !payload?.message) {
        throw new Error(payload?.error || error?.message || 'challenge failed');
      }
      setBtcChallengeNonce(payload.nonce);
      setBtcChallengeMessage(payload.message);

      stage = 'evm_bind';
      const { evmAddress, evmSignature } = await signEvmDeclaration(payload.message);
      const bindResult = await supabase.functions.invoke('btc-ownership-verify', {
        body: {
          action: 'evm_bind',
          address,
          nonce: payload.nonce,
          evmSignature,
          evmAddress,
        },
      });
      const bindPayload = bindResult.data as
        { success?: boolean; error?: string } | null;
      if (bindResult.error || bindPayload?.error || bindPayload?.success !== true) {
        throw new Error(bindPayload?.error || bindResult.error?.message || 'evm_bind failed');
      }

      setBtcVerifiedFor(normalizeAddressForCompare(address));
      setBtcVerifyStep('verified');
      setBtcSignature('');
      toast.success(t('btcConnected', { wallet: connectedName }));
    } catch (e) {
      console.error('[EditProfile] Bitcoin wallet connect failed', e);
      if (e instanceof MetaMaskBitcoinError) {
        const messageByCode: Record<string, string> = {
          not_found: t('btcMetaMaskNotFound'),
          rejected: t('btcMetaMaskRejected'),
          no_account: t('btcMetaMaskNoAccount'),
          connect_failed: t('btcMetaMaskConnectFailed'),
          evm_not_found: t('btcEvmNotFound'),
          evm_rejected: t('btcEvmRejected'),
          evm_sign_failed: t('btcEvmSignFailed'),
        };
        const baseMessage = messageByCode[e.code] ?? e.message;
        setBtcVerifyError(e.detail ? `${baseMessage} (${e.detail})` : baseMessage);
      } else if (stage === 'challenge') {
        setBtcVerifyError(t('btcChallengeFailed'));
      } else if (stage === 'evm_bind') {
        // Thông điệp máy chủ đã là tiếng Việt rõ ràng (trùng địa chỉ, ví EVM
        // không khớp...), hiện nguyên văn.
        setBtcVerifyError(e instanceof Error && e.message ? e.message : t('btcBindFailed'));
      } else {
        setBtcVerifyError(t('btcBindFailed'));
      }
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
      const { data: existing, error: existingErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('username_normalized', trimmedUsername)
        .neq('id', userId)
        .limit(1);

      if (existingErr) {
        console.error('[EditProfile] username check failed', existingErr);
        throw existingErr;
      }

      if (existing && existing.length > 0) {
        toast.error(t('usernameTakenErr'));
        setLoading(false);
        return;
      }

      const updateData: Record<string, unknown> = {
        username: trimmedUsername,
        display_name: displayName,
        full_name: fullName,
        bio,
        public_wallet_address: publicWalletAddress || null,
        location: location || null,
        workplace: workplace || null,
        education: education || null,
        relationship_status: relationshipStatus || null,
      };

      // Đổi địa chỉ BTC (vòng #18): chỉ gửi lên server khi đã xác minh sở hữu
      // bằng chữ ký BIP-322 trong phiên này; xóa về trống (gỡ ví) thì không cần
      // xác minh; không đổi thì không gửi cột này. Trigger DB chặn mọi trường
      // hợp còn lại nên client chặn sớm ở đây để báo lỗi rõ cho người dùng.
      if (btcChanged) {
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
