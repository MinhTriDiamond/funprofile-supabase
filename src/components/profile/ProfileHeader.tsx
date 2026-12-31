import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { LazyImage } from '@/components/ui/LazyImage';

import coverParadiseB64 from '@/assets/profile/cover-paradise.b64.txt?raw';
import { AvatarEditor } from '@/components/profile/AvatarEditor';
import { CoverHonorBoard } from '@/components/profile/CoverHonorBoard';
import { AvatarOrbit } from '@/components/profile/AvatarOrbit';
import { FriendRequestButton } from '@/components/friends/FriendRequestButton';
import { DonationButton } from '@/components/donations/DonationButton';
import { ProfileHistoryEntry } from '@/components/profile/ProfileHistoryEntry';
import { ConnectorStats } from '@/components/profile/ConnectorStats';
import { BtcReceiveQRDialog } from '@/components/profile/BtcReceiveQRDialog';
import { MoreHorizontal, MapPin, Briefcase, MessageCircle, Eye, X, PenSquare, Copy, Wallet, Shield, QrCode } from 'lucide-react';
import { toast } from 'sonner';
import { copyToClipboard } from '@/utils/clipboard';
import { useLanguage } from '@/i18n/LanguageContext';
import type { ProfileData, FriendPreview } from '@/hooks/useProfile';
import { DIDBadge } from '@/components/identity/DIDBadge';
import { TrustTierBadge } from '@/components/identity/TrustTierBadge';
import { useUserIdentityBadge } from '@/hooks/useUserIdentityBadge';
import { OnboardingTrustCTA } from '@/components/identity/OnboardingTrustCTA';
import { KycVerifiedBadge } from '@/components/identity/KycVerifiedBadge';
import { FederationBadge } from '@/components/identity/federation/FederationBadge';
import { PublicPetCard } from '@/modules/pet/components/PublicPetCard';
import btcLogo from '@/assets/tokens/btc-logo.png';
import { LiveAvatarBadge } from '@/components/live/LiveAvatarBadge';
import { getProfileLiveState } from '@/components/live/getProfileLiveState';

/**
 * Fixed Paradise cover for every profile (Ái Vân, 2026-12-21): the rainbow
 * and kingdom sit on the left, balanced with the Honor Board overlaying the
 * right side of the cover. Stored as base64 text because the GitHub
 * connector used for this change cannot upload binary files; replace with a
 * real .webp asset import when convenient — this constant is the only place
 * that needs to change. Users' saved cover_url values stay untouched in the
 * database, so reverting is a one-line change back to profile.cover_url.
 */
const FIXED_PROFILE_COVER = `data:image/webp;base64,${coverParadiseB64.trim()}`;
const EMPTY_SOCIAL_LINKS: never[] = [];


interface ProfileHeaderProps {
  profile: ProfileData;
  currentUserId: string;
  isOwnProfile: boolean;
  isAdmin: boolean;
  showPrivateElements: boolean;
  viewAsPublic: boolean;
  friendsPreview: FriendPreview[];
  onSetProfile: (updater: (prev: ProfileData | null) => ProfileData | null) => void;
  onNavigateToTab: (tab: string) => void;
  onStartChat: () => void;
  onSetViewAsPublic: (v: boolean) => void;
  onSetShowAvatarViewer: (v: boolean) => void;
  chatPending: boolean;
}

export const ProfileHeader = ({
  profile,
  currentUserId,
  isOwnProfile,
  isAdmin,
  showPrivateElements,
  viewAsPublic,
  friendsPreview,
  onSetProfile,
  onNavigateToTab,
  onStartChat,
  onSetViewAsPublic,
  onSetShowAvatarViewer,
  chatPending,
}: ProfileHeaderProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLanguage();
  const [showBtcQR, setShowBtcQR] = useState(false);
  const { data: identityBadge } = useUserIdentityBadge(profile?.id);
  const lumiAnchorRef = useRef<HTMLDivElement | null>(null);
  const [highlightLumi, setHighlightLumi] = useState(false);
  const [searchParams] = useSearchParams();
  const backParam = searchParams.get('back');
  const decodedBack = backParam ? (() => { try { return decodeURIComponent(backParam); } catch { return null; } })() : null;
  const profileLive = getProfileLiveState(profile);
  const openLiveSession = () => {
    if (profileLive.liveSessionId) navigate(`/live/${profileLive.liveSessionId}`);
  };

  useEffect(() => {
    if (location.hash !== '#lumi' || !profile?.id) return;
    const timer = setTimeout(() => {
      lumiAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightLumi(true);
      setTimeout(() => setHighlightLumi(false), 1800);
    }, 350);
    return () => clearTimeout(timer);
  }, [location.hash, profile?.id]);

  const displayAddress = profile?.public_wallet_address || profile?.external_wallet_address;

  return (
    <>
      {/* View As Banner */}
      {viewAsPublic && (
        <div className="fixed top-14 left-0 right-0 z-50 bg-primary text-primary-foreground py-3 px-4 flex items-center justify-center gap-4 shadow-lg">
          <Eye className="w-5 h-5" />
          <span className="font-medium">{t('viewingAsOther')}</span>
          <Button size="sm" variant="secondary" onClick={() => onSetViewAsPublic(false)} className="ml-2">
            <X className="w-4 h-4 mr-1" />
            {t('exitViewMode')}
          </Button>
        </div>
      )}

      {/* Cover keeps the same 1702:630 frame on mobile and desktop. On md+ the
          Honor Board overlays the cover (right) and the avatar straddles its
          bottom edge — the reference layout (fun.rich/ngoxuan1969). */}
      <div className="[zoom:0.54] min-[420px]:[zoom:0.6] sm:[zoom:0.85] md:[zoom:1]">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative">
          <div className="relative overflow-hidden rounded-2xl bg-muted [aspect-ratio:1702/860] sm:[aspect-ratio:1702/720] lg:[aspect-ratio:1702/630]">
            <LazyImage
              src={FIXED_PROFILE_COVER}
              alt="Ảnh bìa Paradise"
              className="w-full h-full object-cover object-center"
              skipTransform
              priority
            />
          </div>

          {/* Desktop/tablet: Honor Board overlay on the cover (right). The outer
              wrapper — not the overflow-hidden cover — is its positioning
              context, so the board is never clipped if it extends a few px
              below the cover edge on narrow widths. */}
          <div className="flex absolute z-20 top-2 bottom-2 right-2 w-[min(470px,94%)] max-sm:bottom-auto max-sm:w-[calc((min(128px,36vw)*2+18px)/0.54)] min-[420px]:max-[639px]:w-[calc((min(128px,36vw)*2+18px)/0.6)] sm:w-[min(470px,94%)] lg:top-9 lg:bottom-9 lg:right-4 lg:w-[min(540px,42vw)]">
            <CoverHonorBoard userId={profile.id} username={profile.username} avatarUrl={profile.avatar_url ?? undefined} />
          </div>

        </div>
      </div>
      </div>

      {/* Profile Info */}
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-card/80 border-b border-border shadow-sm md:rounded-b-xl">
          <div className="px-4 md:px-8 py-4 md:py-6">
            <div className="relative grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)] lg:gap-x-8 lg:items-start">
              {/* Avatar — on md+ pulled up so the 176px avatar block's centre
                  sits on the cover's bottom edge (half above, half below);
                  the green diamond above it stays on the cover. On mobile the
                  avatar stays below the cover (mt-20). */}
              <div className="order-1 -mt-[56px] -mb-[62px] md:mb-0 md:-mt-[112px] relative z-20 flex justify-start ml-2 md:ml-6 lg:ml-10 flex-shrink-0 origin-top-left scale-[0.64] md:scale-100" style={{ overflow: 'visible' }}>
                <AvatarOrbit
                  key={profile?.id}
                  socialLinks={Array.isArray(profile?.social_links) ? profile.social_links : EMPTY_SOCIAL_LINKS}
                  isOwner={isOwnProfile}
                  userId={profile?.id}
                  onLinksChanged={(links) => onSetProfile(prev => prev && prev.id === profile.id ? { ...prev, social_links: links } : prev)}
                >
                  {showPrivateElements ? (
                    <div className={profileLive.isLive ? 'rounded-full p-[3px] bg-red-600 shadow-[0_0_0_3px_rgba(220,38,38,0.18)]' : undefined}>
                      <AvatarEditor
                        userId={currentUserId}
                        currentAvatarUrl={profile?.avatar_url ?? undefined}
                        username={profile?.username}
                        onAvatarUpdated={(newUrl) => onSetProfile(prev => prev ? { ...prev, avatar_url: newUrl } : prev)}
                        size="large"
                      />
                      {profileLive.isLive && (
                        <span className="absolute bottom-1 left-1/2 z-30 -translate-x-1/2 rounded-sm bg-red-600 px-2 py-0.5 text-[10px] font-black uppercase leading-none tracking-wide text-white shadow-md ring-2 ring-background">
                          LIVE
                        </span>
                      )}
                    </div>
                  ) : (
                    <LiveAvatarBadge
                      avatarUrl={profile?.avatar_url}
                      username={profile?.username}
                      userId={profile?.id}
                      isLive={profileLive.isLive}
                      liveSessionId={profileLive.liveSessionId}
                      size="xl"
                      className={profileLive.isLive ? undefined : 'p-1 bg-[linear-gradient(135deg,#166534_0%,#22c55e_50%,#16a34a_100%)]'}
                      imageClassName="border-4 border-white"
                      onClick={profileLive.isLive ? openLiveSession : () => onSetShowAvatarViewer(true)}
                      ariaLabel={profileLive.isLive ? t('liveAriaIsLive', { name: profile?.username || 'User' }) : t('viewAvatarAria')}
                    />
                  )}
                </AvatarOrbit>
              </div>

              {/* Name & Info */}
              <div className="order-3 lg:order-3 lg:col-start-1 lg:row-start-2 min-w-0 text-left -mt-[34px] lg:mt-0 relative z-30 [overflow-wrap:anywhere] max-lg:pointer-events-none max-lg:[&_button]:pointer-events-auto max-lg:[&_a]:pointer-events-auto max-lg:[&_[role=button]]:pointer-events-auto">
                <h1 className="text-base md:text-2xl font-bold text-green-700 w-[220px] -ml-[46px] text-center md:w-[280px] md:-ml-[28px] lg:-ml-[12px]">
                  {profile?.display_name || profile?.username}
                </h1>
                {profileLive.isLive && (
                  <div className="mt-2 flex flex-wrap items-center justify-start gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-black uppercase text-white shadow-sm">
                      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                      LIVE
                    </span>
                    <span className="text-sm font-semibold text-red-600">{t('liveBroadcastingLabel')}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      className="h-8 rounded-full px-3 text-xs font-bold"
                      onClick={openLiveSession}
                    >
                      {t('liveWatchBtn')}
                    </Button>
                  </div>
                )}
                {profile?.is_banned && (
                  <div className="mt-2 border-2 border-red-500 rounded-lg px-4 py-3 bg-red-50">
                    <p className="text-red-600 font-bold text-sm">{t('bannedTitle')}</p>
                    <p className="text-red-500 text-xs mt-0.5">{t('bannedDesc')}</p>
                  </div>
                )}
                <div className="flex items-center justify-start gap-1.5 text-sm lg:text-base font-bold text-green-600 mt-0.5 flex-wrap max-sm:max-w-[60%]">
                  <span>@{profile?.username}</span>
                  <span className="text-muted-foreground font-normal">·</span>
                  <button
                    type="button"
                    onClick={() => { copyToClipboard(`https://fun.rich/${profile?.username}`).then((ok) => { if (ok) toast.success(t('copyProfileLinkSuccess')); else toast.error(t('copyFailed')); }); }}
                    className="inline-flex items-center gap-1 hover:text-primary hover:underline transition-colors cursor-pointer touch-manipulation active:scale-95"
                  >
                    <span>fun.rich/{profile?.username}</span>
                    <Copy className="w-4 h-4 text-primary flex-shrink-0" />
                  </button>
                </div>

                {/* Connector & Connections statistics (Ái Vân, 2026-12-28) */}
                {profile?.id && (
                  <ConnectorStats userId={profile.id} username={profile.username} isOwnProfile={isOwnProfile} />
                )}

                {/* Identity badges (DID + Trust Tier + KYC) — public */}
                {(identityBadge?.did_id || identityBadge?.identity_verified) && (
                  <div className="flex items-center justify-start gap-1.5 mt-1.5 flex-wrap">
                    {identityBadge?.did_id && (
                      <DIDBadge level={identityBadge.did_level} status={identityBadge.did_status} compact />
                    )}
                    {identityBadge?.trust_tier && (
                      <TrustTierBadge tier={identityBadge.trust_tier} tc={identityBadge.tc} compact />
                    )}
                    {identityBadge?.identity_verified && (
                      <KycVerifiedBadge
                        verified={identityBadge.identity_verified}
                        isTest={identityBadge.identity_is_test}
                        level={identityBadge.identity_level}
                        docMismatch={identityBadge.kyc_doc_mismatch}
                        compact
                      />
                    )}
                    {isOwnProfile && <FederationBadge userId={profile?.id} compact />}
                    {isOwnProfile && <OnboardingTrustCTA variant="compact" />}
                  </div>
                )}

                {/* Wallet Address */}
                {displayAddress ? (
                  <button
                    onClick={() => { copyToClipboard(displayAddress).then((ok) => { if (ok) toast.success(t('walletCopied')); else toast.error(t('copyFailed')); }); }}
                    className="inline-flex items-center gap-2 mt-2 px-3 py-2 rounded-full bg-primary/10 border border-primary/20 touch-manipulation active:scale-95 hover:bg-primary/20 transition-all cursor-pointer"
                  >
                    <Wallet className="w-4 h-4 text-primary flex-shrink-0" />
                    <span className="text-sm text-foreground font-mono font-medium">{displayAddress.slice(0, 6)}...{displayAddress.slice(-4)}</span>
                    <Copy className="w-4 h-4 text-primary flex-shrink-0" />
                  </button>
                ) : showPrivateElements ? (
                  <button onClick={() => onNavigateToTab('edit')} className="flex items-center gap-2 mt-1 text-sm text-primary hover:underline">
                    <Wallet className="w-4 h-4" />{t('addPublicWallet')}
                  </button>
                ) : (
                  <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                    <Wallet className="w-4 h-4" /><span>{t('notUpdated')}</span>
                  </div>
                )}

                {/* BTC Wallet Address */}
                {profile?.btc_address ? (
                  <div className="inline-flex items-center gap-1 mt-1">
                    <button
                      onClick={() => setShowBtcQR(true)}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-orange-500/10 border border-orange-500/20 touch-manipulation active:scale-95 hover:bg-orange-500/20 transition-all cursor-pointer"
                    >
                      <img src={btcLogo} alt="BTC" className="w-4 h-4 rounded-full flex-shrink-0" />
                      <span className="text-sm text-foreground font-mono font-medium">{profile.btc_address.slice(0, 8)}...{profile.btc_address.slice(-6)}</span>
                      <QrCode className="w-4 h-4 text-orange-500 flex-shrink-0" />
                    </button>
                    <button
                      onClick={() => { copyToClipboard(profile.btc_address!).then((ok) => { if (ok) toast.success(t('copyBtcSuccess')); else toast.error(t('copyFailed')); }); }}
                      className="p-2 rounded-full hover:bg-orange-500/10 transition-colors touch-manipulation active:scale-95"
                    >
                      <Copy className="w-4 h-4 text-orange-500" />
                    </button>
                  </div>
                ) : showPrivateElements ? (
                  <button onClick={() => onNavigateToTab('edit')} className="flex items-center gap-2 mt-1 text-sm text-orange-500 hover:underline">
                    <img src={btcLogo} alt="BTC" className="w-4 h-4 rounded-full" /> {t('addBtcAddress')}
                  </button>
                ) : null}

                {profile?.bio && (
                  <p className="text-sm lg:text-base text-green-700 mt-1 whitespace-pre-wrap break-words max-w-md">{profile.bio}</p>
                )}

                <div className="flex flex-wrap items-center justify-start gap-x-4 gap-y-1 mt-2 text-base text-green-600 font-medium">
                  <div className="flex items-center gap-1.5"><MapPin className="w-5 h-5 flex-shrink-0" /><span>{t('countryVietnam')}</span></div>
                  <div className="flex items-center gap-1.5"><Briefcase className="w-5 h-5 flex-shrink-0" /><span>FUN Ecosystem</span></div>
                </div>

                {friendsPreview.length > 0 && (
                  <div className="hidden md:flex -space-x-2 mt-3">
                    {friendsPreview.slice(0, 6).map((friend) => {
                      const friendLive = getProfileLiveState(friend);
                      return (
                        <LiveAvatarBadge
                          key={friend.id}
                          avatarUrl={friend.avatar_url}
                          username={friend.username}
                          userId={friend.id}
                          isLive={friendLive.isLive}
                          liveSessionId={friendLive.liveSessionId}
                          size="sm"
                          className="border-2 border-card hover:z-10 hover:scale-110 transition-transform"
                          onClick={() => friendLive.isLive && friendLive.liveSessionId ? navigate(`/live/${friendLive.liveSessionId}`) : navigate(`/${friend.username}`)}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              {!viewAsPublic && (
                <div className="order-2 relative z-50 pointer-events-auto touch-manipulation lg:order-2 lg:col-start-2 lg:row-start-1 lg:self-start grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 pb-2 [&_button]:h-10 [&_a]:h-10 lg:[&_button]:h-10 min-w-0 max-w-full box-border [&>*]:min-w-0 [&_button]:min-w-0 [&_a]:min-w-0 max-sm:absolute max-sm:right-0 max-sm:top-1 max-sm:w-[min(128px,36vw)] max-sm:pb-0 max-sm:grid-cols-1 max-sm:auto-rows-[30px] max-sm:gap-1 max-sm:[&>*]:!h-[30px] max-sm:[&>*]:!w-full max-sm:[&>*]:box-border max-sm:[&>*]:min-w-0 max-sm:[&_button]:!w-full max-sm:[&_a]:!w-full max-sm:[&_button]:box-border max-sm:[&_a]:box-border max-sm:[&_button]:!h-[30px] max-sm:[&_a]:!h-[30px] max-sm:[&_button]:max-h-[30px] max-sm:[&_a]:max-h-[30px] max-sm:[&_button]:min-h-0 max-sm:[&_a]:min-h-0 max-sm:[&_button]:py-0.5 max-sm:[&_a]:py-0.5 max-sm:[&_button]:px-1.5 max-sm:[&_a]:px-1.5 max-sm:[&_button]:text-[12px] max-sm:[&_a]:text-[12px] max-sm:[&_button]:leading-tight max-sm:[&_a]:leading-tight max-sm:[&_button]:whitespace-nowrap max-sm:[&_a]:whitespace-nowrap max-sm:[&_button]:rounded-full max-sm:[&_a]:rounded-full max-sm:[&_svg]:shrink-0 max-sm:[&_button]:gap-1 max-sm:[&_a]:gap-1 max-sm:[&_button]:justify-center max-sm:[&_a]:justify-center max-sm:[&_svg]:!w-[14px] max-sm:[&_svg]:!h-[14px] max-sm:[&_svg]:!mr-0 max-sm:[&_svg]:!ml-0 max-sm:[&_button]:px-1.5 max-sm:[&_a]:px-1.5 lg:pt-2 w-[min(345px,100%)] sm:-mt-[148px] sm:[zoom:0.54] lg:[zoom:1] lg:w-[440px] lg:mt-0 ml-auto lg:max-w-none [&_button]:w-full [&_button]:overflow-hidden [&_a]:w-full [&_a]:overflow-hidden [&_a]:justify-center [&_button]:justify-center [&>*]:w-full [&>*>button]:w-full lg:grid lg:grid-cols-2 lg:gap-2 lg:[&>*]:w-full lg:[&>*>button]:w-full lg:[&_button]:w-full lg:[&_a]:w-full">
                  {isOwnProfile ? (
                    <>
                      <Button variant="secondary" className="font-semibold text-[12px] px-3 h-7 lg:text-sm lg:px-4 lg:h-10" onClick={() => onNavigateToTab('edit')}>
                        <PenSquare className="w-4 h-4 mr-2" />{t('editPersonalPage')}
                      </Button>
                      {isAdmin && (
                        <Button variant="outline" className="font-semibold px-4 h-10 border-primary/30 text-primary hover:bg-primary/10" onClick={() => navigate('/admin')}>
                          <Shield className="w-4 h-4 mr-2" />Admin
                        </Button>
                      )}
                      <ProfileHistoryEntry userId={profile.id} walletAddress={displayAddress} userDisplayName={profile.display_name} userAvatarUrl={profile.avatar_url} username={profile.username} userCreatedAt={profile.created_at} />
                    </>
                  ) : (
                    <>
                      <FriendRequestButton userId={profile.id} currentUserId={currentUserId} />
                      <Button variant="secondary" className="font-semibold text-[12px] px-3 h-7 lg:text-sm lg:px-4 lg:h-10" onClick={onStartChat} disabled={chatPending}>
                        <MessageCircle className="w-4 h-4 mr-2" />{t('sendMessage')}
                      </Button>
                      <DonationButton
                        recipientId={profile.id}
                        recipientUsername={profile.username}
                        recipientDisplayName={profile.display_name}
                        recipientWalletAddress={profile.public_wallet_address || profile.external_wallet_address || profile.wallet_address}
                        recipientBtcAddress={profile.btc_address}
                        recipientAvatarUrl={profile.avatar_url}
                        variant="profile"
                      />
                      <ProfileHistoryEntry userId={profile.id} walletAddress={displayAddress} userDisplayName={profile.display_name} userAvatarUrl={profile.avatar_url} username={profile.username} userCreatedAt={profile.created_at} />
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Banner quay lại nhiệm vụ (khi đến từ Đôi bạn cùng tiến) */}
        {decodedBack && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <span className="truncate">✨ {t('profileMissionLumi')}</span>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 shrink-0 px-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/40"
              onClick={() => navigate(decodedBack)}
            >
              ← {t('profileBackToMission')}
            </Button>
          </div>
        )}

      </div>

      {/* Public Pet card */}
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8">
        {profile?.id && (
          <div
            id="lumi"
            ref={lumiAnchorRef}
            className={`mt-3 rounded-xl transition-all duration-500 ${highlightLumi ? 'ring-4 ring-pink-400 ring-offset-2 ring-offset-background' : ''}`}
          >
            <PublicPetCard userId={profile.id} currentUserId={currentUserId} />
          </div>
        )}
      </div>

      {/* BTC Receive QR Dialog */}
      {profile?.btc_address && (
        <BtcReceiveQRDialog
          isOpen={showBtcQR}
          onClose={() => setShowBtcQR(false)}
          btcAddress={profile.btc_address}
          username={profile.username}
        />
      )}
    </>
  );
};
