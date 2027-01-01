import funEcosystemMintAsset from '@/assets/tokens/fun-ecosystem-mint.gif.asset.json';
import { useState, useRef, useLayoutEffect, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { useAdminRole } from '@/hooks/useAdminRole';
import { Button } from '@/components/ui/button';
import { InlineSearch } from './InlineSearch';
import { NotificationDropdown } from './NotificationDropdown';
import { useLanguage } from '@/i18n/LanguageContext';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import {
  Home,
  Users,
  MessageCircle,
  Wallet,
  Film,
  User,
  LogOut,
  Globe,
  Sparkles,
  Shield,
  Settings,
  Crown,
  RefreshCw,
} from 'lucide-react';
import { topNavItems, languageOptions } from '@/config/navigation';
import { AngelChatWidget } from '@/components/angel-ai';
import { PetNavHoverButton } from '@/modules/pet/components/PetNavHoverButton';
import { GiftNavButton } from '@/components/donations/GiftNavButton';
import { ValentineMusicButton } from '@/components/layout/ValentineMusicButton';
import { HeaderGridMenu } from './HeaderGridMenu';
import { StartLiveDialog } from '@/modules/live/components/StartLiveDialog';
import { luckyEnvelopeOpenImage } from '@/assets/lucky-envelope-open';
import { useLuckyEnvelopeRounds } from '@/components/feed/LuckyEnvelopeRounds';
import { LuckyEnvelopeErrorBoundary } from '@/components/feed/LuckyEnvelopeErrorBoundary';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Sheet,
  SheetContent,
} from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LeftSidebar } from '@/components/feed/FacebookLeftSidebar';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { forceAppUpdate } from '@/hooks/useVersionCheck';

const luckyNavButtonClassName = "absolute left-1/2 top-1/2 z-[60] flex h-12 w-14 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center border-0 bg-transparent p-0 sm:w-16";
const luckyNavButtonStyle = {} as const;

/**
 * Bao là lớp phủ tuyệt đối, KHÔNG tham gia flex layout: thanh trên giữ nguyên
 * độ rộng cũ của cụm trái/giữa/phải. Vị trí ngang được đo từ mép phải biểu
 * tượng mèo tới mép trái nút nhạc rồi đặt đúng điểm giữa khoảng trống đó.
 */
function useLuckyEnvelopeGapLeft() {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [compact, setCompact] = useState(false);
  const [width, setWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const button = buttonRef.current;
    const container = button?.offsetParent as HTMLElement | null;
    if (!button || !container) return;

    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const pet = document.querySelector<HTMLElement>('[data-lucky-nav-anchor="pet"]');
        const music = document.querySelector<HTMLElement>('[data-lucky-nav-anchor="music"]');
        if (!pet || !music) { setLeft(null); return; }
        const petRect = pet.getBoundingClientRect();
        const musicRect = music.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        if (!petRect.width || !musicRect.width || musicRect.left <= petRect.right) {
          setLeft(null);
          return;
        }
        const next = (petRect.right + musicRect.left) / 2 - containerRect.left;
        setLeft((prev) => (prev !== null && Math.abs(prev - next) < 0.5 ? prev : next));
        // Bao chỉ rộng trong khoảng trống mèo–nhạc, không phủ lên nút Tặng
        // quà/nút nhạc bên cạnh làm bấm tặng thường thành mở Bao Lì Xì.
        const gap = musicRect.left - petRect.right;
        const nextWidth = Math.max(40, Math.min(64, gap - 8));
        setWidth((prev) => (prev !== null && Math.abs(prev - nextWidth) < 0.5 ? prev : nextWidth));
        const nextCompact = gap < 64;
        setCompact((prev) => prev === nextCompact ? prev : nextCompact);
      });
    };

    measure();
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    resizeObserver?.observe(container);
    document.querySelectorAll('[data-lucky-nav-anchor]').forEach((el) => resizeObserver?.observe(el));
    window.addEventListener('resize', measure);
    const timers = [300, 900, 1800].map((delay) => window.setTimeout(measure, delay));
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measure);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  return { buttonRef, left, compact, width };
}

/**
 * Bao giữa thanh trên là một vùng cô lập riêng: hook đọc đợt bao lì xì treo nằm trong
 * component này, nên lỗi dữ liệu/render của Bao Lì Xì không kéo sập navbar.
 */
function LuckyEnvelopeNavButton({ currentUserId }: { currentUserId?: string | null }) {
  const navigate = useNavigate();
  const { activeCount: luckyActiveCount } = useLuckyEnvelopeRounds(currentUserId);
  const { buttonRef, left, compact, width } = useLuckyEnvelopeGapLeft();
  return (
    <button
    ref={buttonRef}
    type="button"
    aria-label={`Bao lì xì giữa biểu tượng mèo và nút nhạc, ${luckyActiveCount} đợt bao lì xì đang treo, bấm để xem danh sách`}
    title={luckyActiveCount ? `${luckyActiveCount} đợt bao lì xì đang treo — bấm để chọn nhận` : 'Mở bao lì xì'}
    onClick={() => {
      try { window.sessionStorage.setItem('fun-lucky-envelope:open-list', '1'); } catch { /* vẫn gửi sự kiện trực tiếp bên dưới */ }
      const openList = () => window.dispatchEvent(new CustomEvent('fun-lucky-envelope:open-mini'));
      if (window.location.pathname === '/') {
        openList();
      } else {
        navigate('/');
        [300, 900, 1800].forEach((delay) => window.setTimeout(openList, delay));
      }
    }}
    className={`${luckyNavButtonClassName} ${compact ? 'w-10 sm:w-10' : ''}`}
    style={{ ...luckyNavButtonStyle, ...(left !== null ? { left } : {}), ...(width !== null ? { width } : {}) }}
  >
    <img
      src={luckyEnvelopeOpenImage}
      alt=""
      width={1672}
      height={941}
      draggable={false}
      className={`block h-11 w-full max-w-full rounded-lg object-cover ${compact ? 'min-w-10' : 'min-w-12 sm:min-w-14'}`}
      style={{ objectPosition: 'center 62%', borderRadius: 8, filter: 'drop-shadow(0 2px 6px rgba(153,27,27,.65)) drop-shadow(0 0 10px rgba(255,205,46,1))' }}
    />
    {luckyActiveCount > 0 && (
      <span aria-hidden="true" className="absolute -right-1 -top-1 z-10 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-red-600 px-1 text-xs font-black leading-none text-white shadow-[0_2px_8px_rgba(153,27,27,.65)]">
        {luckyActiveCount}
      </span>
    )}
  </button>
  );
}

function LuckyEnvelopeNavFallback() {
  const navigate = useNavigate();
  const { buttonRef, left, compact, width } = useLuckyEnvelopeGapLeft();
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label="Bao lì xì giữa biểu tượng mèo và nút nhạc, bấm để mở Bao Lì Xì"
      title="Mở Bao Lì Xì"
      onClick={() => navigate('/lucky-envelope')}
      className={`${luckyNavButtonClassName} ${compact ? 'w-10 sm:w-10' : ''}`}
      style={{ ...luckyNavButtonStyle, ...(left !== null ? { left } : {}), ...(width !== null ? { width } : {}) }}
    >
      <img
        src={luckyEnvelopeOpenImage}
        alt=""
        width={1672}
        height={941}
        draggable={false}
        className={`block h-11 w-full max-w-full rounded-lg object-cover ${compact ? 'min-w-10' : 'min-w-12 sm:min-w-14'}`}
        style={{ objectPosition: 'center 62%', borderRadius: 8, filter: 'drop-shadow(0 2px 6px rgba(153,27,27,.65)) drop-shadow(0 0 10px rgba(255,205,46,1))' }}
      />
    </button>
  );
}

export const AppNavbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, language, setLanguage } = useLanguage();
  // Tablet rộng từ 900px dùng thanh trên/ba cột như hình mẫu; điện thoại và
  // tablet hẹp vẫn giữ bố cục gọn cũ.
  const [isWideNav, setIsWideNav] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 900px)');
    const onChange = () => setIsWideNav(query.matches);
    query.addEventListener('change', onChange);
    onChange();
    return () => query.removeEventListener('change', onChange);
  }, []);
  const isCompactNav = !isWideNav;
  const [showLanguages, setShowLanguages] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAngelChatOpen, setIsAngelChatOpen] = useState(false);
  const [showStartLiveDialog, setShowStartLiveDialog] = useState(false);

  // Use centralized auth hook instead of separate subscription
  const { userId: currentUserId, isAuthenticated: isLoggedIn } = useCurrentUser();

  // MED-5: Profile cached via React Query — only re-fetches when userId changes or data is stale (5 min)
  const { data: profile } = useQuery({
    queryKey: ['navbar-profile', currentUserId],
    queryFn: async () => {
      if (!currentUserId) return null;
      const { data } = await supabase
        .from('profiles')
        .select('avatar_url, username, display_name')
        .eq('id', currentUserId)
        .single();
      return data ?? null;
    },
    enabled: !!currentUserId,
    staleTime: 5 * 60_000, // 5 minutes
    gcTime: 10 * 60_000,
  });

  // MED-5: Admin check — centralized via useAdminRole
  const { isAdmin } = useAdminRole();

  const isActive = (path: string) => location.pathname === path;

  // Navigation items from central config
  const iconNavItems = topNavItems.map(item => ({
    icon: { Home, Users, Film, MessageCircle, Wallet }[item.iconName!] || Home,
    path: item.route,
    label: item.labelKey === 'home' ? t('homeFeed') : (t(item.labelKey as any) || item.labelKey),
  }));

  // Mint nav item with GIF logo (inserted after iconNavItems in render)

  return (
    <header className="fixed top-0 left-0 right-0 z-50 fb-header h-[calc(var(--header-h)+var(--safe-top))] safe-area-top">
      <div className="relative h-full max-w-screen-2xl mx-auto px-2 sm:px-4 flex items-center justify-between">
        {/* Bao phủ tuyệt đối giữa mèo và nhạc; không chiếm chỗ flex nên các biểu tượng khác giữ nguyên như cũ. */}
        <LuckyEnvelopeErrorBoundary label="navbar-envelope" fallback={<LuckyEnvelopeNavFallback />}>
          <LuckyEnvelopeNavButton currentUserId={currentUserId} />
        </LuckyEnvelopeErrorBoundary>
        {/* Left Section - Menu Button & Logo & Search */}
        <div data-lucky-nav-anchor={isCompactNav ? 'pet' : undefined} className="flex min-w-0 items-center gap-1 sm:gap-2 flex-shrink-0 min-[900px]:w-[210px] lg:w-[240px] xl:w-[280px]">
          {/* Sidebar - mở bằng cách bấm vào Logo trên mobile/tablet */}
          {isCompactNav && (
            <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
              <SheetContent side="left" className="w-[300px] max-w-[100vw] p-4 overflow-y-auto">
                <LeftSidebar onItemClick={() => setIsSidebarOpen(false)} />
              </SheetContent>
            </Sheet>
          )}

          {/* Logo - bấm để mở menu trên mobile/tablet, về trang chủ trên desktop */}
          <img
            src="/fun-profile-logo-40.webp"
            alt="FUN Profile"
            width={36}
            height={36}
            className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-full cursor-pointer flex-shrink-0"
            onClick={() => { if (isCompactNav) setIsSidebarOpen(true); else navigate('/'); }}
            title={isCompactNav ? t('navMenu') : 'FUN Profile'}
            loading="eager"
          />
          <InlineSearch />
        </div>

        {/* Center Section - Navigation (Desktop only, hidden on tablet) */}
        <nav className="hidden min-[900px]:flex items-center justify-center flex-1 min-w-0 max-w-[700px] h-full gap-1">
          {/* Icon Navigation Items (Home, Friends, Chat, Wallet) */}
          <TooltipProvider delayDuration={200}>
            {iconNavItems.map((item) => (
              <Tooltip key={item.path}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => navigate(item.path, item.path === '/'
                      ? { replace: location.pathname === '/', state: { refreshHome: true } }
                      : undefined)}
                    aria-label={item.label}
                    className={`flex-1 h-full max-w-[100px] flex items-center justify-center relative transition-all duration-300 rounded-full border-[0.5px] group ${
                      isActive(item.path)
                        ? 'text-primary-foreground bg-primary border-[#C9A84C]'
                        : 'text-foreground hover:text-primary hover:bg-primary/10 border-transparent hover:border-[#C9A84C]/50'
                    }`}
                  >
                    <item.icon className={`w-6 h-6 transition-all duration-300 ${
                      isActive(item.path) 
                        ? '' 
                        : 'group-hover:drop-shadow-[0_0_6px_hsl(142_76%_36%/0.5)]'
                    }`} />
                    {isActive(item.path) && (
                      <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-primary via-gold to-primary rounded-t-full" />
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="bg-card text-card-foreground border border-border">
                  <p>{item.label}</p>
                </TooltipContent>
              </Tooltip>
            ))}

            {/* Mint Button - GIF Logo + Gold text */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                 onClick={() => navigate('/wallet/fun_money')}
                  aria-label={t('navMintFunMoney')}
                  className={`flex-1 h-full max-w-[100px] flex items-center justify-center relative transition-all duration-300 rounded-full border-[0.5px] group ${
                    isActive('/wallet/fun_money') || location.pathname.startsWith('/wallet/fun_money')
                      ? 'text-primary-foreground bg-primary border-[#C9A84C]'
                      : 'text-foreground hover:bg-gradient-to-r hover:from-amber-500/10 hover:to-yellow-500/10 border-transparent hover:border-amber-500/50'
                  }`}
                >
                  <img
                    src={funEcosystemMintAsset.url}
                    alt={t('navMintFunMoney')}
                    className="w-7 h-7 rounded-full"
                  />
                  {(isActive('/wallet/fun_money') || location.pathname.startsWith('/wallet/fun_money')) && (
                    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-400 rounded-t-full" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="bg-gradient-to-r from-amber-500/10 to-yellow-500/10 border-amber-500/30">
                <p className="text-amber-500 font-semibold">{t('navMintFunMoney')}</p>
              </TooltipContent>
            </Tooltip>

            {/* ANGEL AI Button - Special styling */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setIsAngelChatOpen(true)}
                  aria-label={t('navAngelAi')}
                  className="flex-1 h-full max-w-[100px] flex items-center justify-center relative transition-all duration-300 rounded-full border-[0.5px] group text-foreground hover:bg-gradient-to-r hover:from-amber-500/10 hover:to-orange-500/10 border-transparent hover:border-amber-500/50"
                >
                  <div className="relative">
                    <img 
                      src="/angel-ai-logo-36.png" 
                      alt={t('navAngelAi')} 
                      className="w-7 h-7 rounded-full border border-amber-500/50 group-hover:border-amber-400 transition-all duration-300 group-hover:shadow-[0_0_12px_hsl(45_93%_47%/0.5)]"
                    />
                    <Sparkles className="absolute -top-0.5 -right-0.5 w-3 h-3 text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 border-amber-500/30 text-amber-500">
                <p className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> {t('navAngelAi')}
                </p>
              </TooltipContent>
            </Tooltip>

            {/* Linh thú Lumi — cạnh phải ANGEL AI */}
            <span data-lucky-nav-anchor="pet" className="flex flex-shrink-0 items-center"><PetNavHoverButton className="flex-shrink-0" /></span>
          </TooltipProvider>
        </nav>

        {/* Right Section - Actions (độ rộng cũ, không thu hẹp) */}
        <div data-lucky-nav-anchor={isCompactNav ? 'music' : undefined} className="flex items-center gap-0.5 sm:gap-2 flex-shrink-0 min-[900px]:w-[240px] lg:w-[280px] justify-end">
          {isCompactNav && <HeaderGridMenu isLoggedIn={isLoggedIn} onStartLive={() => setShowStartLiveDialog(true)} />}

          {/* Nhạc trên mobile/tablet - bên phải icon 9 chấm, bên trái icon Thông báo */}
          {isCompactNav && <ValentineMusicButton variant="mobile" />}

          {/* Notification for mobile/tablet */}
          {isCompactNav && <NotificationDropdown />}

          {/* Desktop only: Music button for all users */}
          {!isCompactNav && (
            <span data-lucky-nav-anchor="music" className="flex flex-shrink-0 items-center">
              <ValentineMusicButton variant="desktop" />
            </span>
          )}

          {/* Shared account menu on desktop, tablet and mobile */}
          {isLoggedIn && currentUserId && (
            <div className="flex items-center gap-3">
              {!isCompactNav && <>
                <GiftNavButton variant="desktop" />
                <NotificationDropdown />
              </>}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={t('navProfileMenu')}>
                    <Avatar className="w-9 h-9 border-2 border-gold/30 hover:border-gold transition-colors cursor-pointer">
                      <AvatarImage src={profile?.avatar_url || ''} />
                      <AvatarFallback className="bg-primary/20 text-primary text-sm">
                        {profile?.username?.[0]?.toUpperCase() || 'U'}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" collisionPadding={8} className="w-72 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain bg-card border border-border shadow-lg z-50">
                  {/* Go to Profile - with user avatar and name */}
                  <DropdownMenuItem 
                    onClick={() => navigate(`/profile/${currentUserId}`)}
                    className="cursor-pointer gap-3 p-3 min-h-11"
                  >
                    <Avatar className="w-10 h-10 border-2 border-gold/30">
                      <AvatarImage src={profile?.avatar_url || ''} />
                      <AvatarFallback className="bg-primary/20 text-primary text-sm">
                        {profile?.username?.[0]?.toUpperCase() || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 truncate font-semibold text-foreground">{profile?.display_name || profile?.username || t('notifGenericUser')}</span>
                  </DropdownMenuItem>
                  
                  <DropdownMenuSeparator />
                  
                  {/* Language Switcher - Collapsible */}
                  <div>
                      <button type="button" aria-expanded={showLanguages} onClick={() => setShowLanguages(value => !value)} className="flex min-h-11 items-center justify-between w-full px-2 py-2 text-sm hover:bg-accent rounded-md transition-colors">
                        <div className="flex items-center gap-2">
                          <Globe className="w-4 h-4" />
                          <span>{t('language')}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <img 
                            src={languageOptions.find(l => l.code === language)?.flagUrl} 
                            alt={language}
                            className="w-5 h-4 object-cover rounded-sm"
                          />
                          <span className="text-xs text-muted-foreground">{language.toUpperCase()}</span>
                        </div>
                      </button>
                    {showLanguages && (
                      <div className="grid grid-cols-2 gap-1 p-2">
                        {languageOptions.map((lang) => (
                          <button
                            key={lang.code}
                            type="button"
                            aria-pressed={language === lang.code}
                            onClick={() => setLanguage(lang.code)}
                            className={`flex items-center gap-2 min-h-11 px-2 py-1.5 rounded-md text-sm transition-colors ${
                              language === lang.code
                                ? 'bg-primary/10 text-primary font-medium'
                                : 'hover:bg-accent text-foreground'
                            }`}
                          >
                            <img 
                              src={lang.flagUrl} 
                              alt={lang.fullName}
                              className="w-5 h-4 object-cover rounded-sm"
                            />
                            <span>{lang.fullName}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  <DropdownMenuSeparator />
                  
                  {/* Settings */}
                  <DropdownMenuItem
                    onClick={() => navigate('/settings')}
                    className="cursor-pointer gap-2 min-h-11"
                  >
                    <Settings className="w-4 h-4" />
                    <span>{t('settings')}</span>
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={forceAppUpdate}
                    className="cursor-pointer gap-2 min-h-11"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>{t('navUpdateApp')}</span>
                  </DropdownMenuItem>

                  {/* Admin Dashboard - Only show for admins */}
                  {isAdmin && (
                    <DropdownMenuItem 
                      onClick={() => navigate('/admin')}
                      className="cursor-pointer gap-2 text-amber-500 focus:text-amber-600"
                    >
                      <Shield className="w-4 h-4" />
                      <span>{t('navAdminDashboard')}</span>
                    </DropdownMenuItem>
                  )}

                  {/* Founder Dashboard - Only show for admins */}
                  {isAdmin && (
                    <DropdownMenuItem 
                      onClick={() => navigate('/founder')}
                      className="cursor-pointer gap-2 text-amber-500 focus:text-amber-600"
                    >
                      <Crown className="w-4 h-4" />
                      <span>{t('founderDashboard')}</span>
                    </DropdownMenuItem>
                  )}
                  
                  {/* Logout */}
                  <DropdownMenuItem 
                    onClick={async () => {
                      await supabase.auth.signOut();
                      navigate('/auth');
                    }}
                    className="cursor-pointer gap-2 min-h-11 text-destructive focus:text-destructive"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t('signOut')}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {/* Sign In Button - Only show when not logged in */}
          {!isLoggedIn && (
            <>
              <Button
                onClick={() => navigate('/auth')}
                className="h-10 w-10 shrink-0 rounded-full bg-primary p-0 text-primary-foreground hover:bg-primary-hover sm:w-auto sm:px-4"
                aria-label={t('signIn')}
              >
                <User className="h-5 w-5 sm:hidden" />
                <span className="hidden sm:inline">{t('signIn')}</span>
              </Button>
            </>
          )}
        </div>
      </div>
      
      {/* ANGEL AI Chat Widget */}
      <AngelChatWidget isOpen={isAngelChatOpen} onClose={() => setIsAngelChatOpen(false)} />
      <StartLiveDialog open={showStartLiveDialog} onOpenChange={setShowStartLiveDialog} />
    </header>
  );
};

/** @deprecated Use AppNavbar instead */
export const FacebookNavbar = AppNavbar;
