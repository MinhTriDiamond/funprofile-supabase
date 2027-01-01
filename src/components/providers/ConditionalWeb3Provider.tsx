import { Component, Suspense, useMemo, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { lazyNamedWithChunkRecovery } from '@/lib/appUpdateRecovery';
import { useLanguage } from '@/i18n/LanguageContext';
import { Button } from '@/components/ui/button';
import { isWeb3Rescued } from '@/lib/rescueMode';

function createWeb3Provider() {
  return lazyNamedWithChunkRecovery(
    () => import('./Web3Provider'),
    'Web3Provider',
  );
}

function Web3Status({ failed = false, errorDetail, onRetry }: { failed?: boolean; errorDetail?: string; onRetry?: () => void }) {
  const { tDynamic } = useLanguage();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (failed) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [failed]);
  const slow = !failed && elapsed >= 8;
  const verySlow = !failed && elapsed >= 30;
  return <div role={failed ? 'alert' : 'status'} className="min-h-screen flex items-center justify-center bg-background p-4">
    <div className="flex max-w-md flex-col items-center gap-4 text-center">
      <p className="text-foreground">{failed
        ? tDynamic({vi:'Chưa tải được công cụ kết nối ví. Vui lòng thử lại.',en:'Wallet tools could not be loaded. Please try again.'})
        : slow
          ? tDynamic({vi:`Đang tải công cụ kết nối ví, mạng hoặc máy đang chậm nên cần thêm chút thời gian (${elapsed} giây)…`,en:`Loading wallet tools, this is taking a little longer (${elapsed} seconds)…`})
          : tDynamic({vi:'Đang tải công cụ kết nối ví…',en:'Loading wallet tools…'})}</p>
      {!failed && <div aria-hidden="true" className="h-2 w-56 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" style={{ marginLeft: `${(elapsed % 3) * 33}%`, transition: 'margin-left 1s linear' }} />
      </div>}
      {failed && errorDetail && <p className="max-w-full break-words text-xs text-muted-foreground">{errorDetail}</p>}
      {failed && onRetry && <Button onClick={onRetry}>{tDynamic({vi:'Thử tải lại công cụ ví',en:'Retry loading wallet tools'})}</Button>}
      {(failed || verySlow) && <Button variant={failed ? 'outline' : 'default'} onClick={() => window.location.reload()}>{tDynamic({vi:'Tải lại trang',en:'Reload page'})}</Button>}
      <a href="/" className="text-primary underline">{tDynamic({vi:'Về trang chủ',en:'Go to homepage'})}</a>
    </div>
  </div>;
}

interface ConditionalWeb3ProviderProps {
  children: React.ReactNode;
}

interface Web3BoundaryProps {
  children: ReactNode;
  onRetry: () => void;
  fallback?: ReactNode;
}

interface Web3BoundaryState {
  error: Error | null;
}

class Web3Boundary extends Component<Web3BoundaryProps, Web3BoundaryState> {
  state: Web3BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): Web3BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn('[ConditionalWeb3Provider] Web3 provider unavailable; showing recovery options.', error, errorInfo);
  }

  render() {
    if (this.state.error) {
      if (this.props.fallback !== undefined) return <>{this.props.fallback}</>;
      return <Web3Status failed errorDetail={this.state.error.message} onRetry={this.props.onRetry} />;
    }
    return this.props.children;
  }
}

const WEB3_ROUTE_PREFIXES = [
  '/wallet',
  '/donations',
  '/benefactors',
  '/identity',
  '/admin',
  '/founder',
];

// Các route auth/guest tuyệt đối KHÔNG mount Web3 — tránh wagmi/RainbowKit/WalletConnect
// khởi tạo và gây CORS storm tới eth.merkle.io + làm nặng /auth khi user chưa đăng nhập.
const AUTH_ONLY_ROUTES = new Set([
  '/auth',
  '/auth/callback',
  '/set-password',
  '/reset-password',
  '/verify-email',
]);

function isCriticalWeb3Route(pathname: string): boolean {
  return WEB3_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function needsWeb3(pathname: string): boolean {
  if (AUTH_ONLY_ROUTES.has(pathname) || pathname.startsWith('/auth/')) return false;
  if (isCriticalWeb3Route(pathname)) return true;
  // Gift dialog opens on home/profile: mount Web3 early so the wallet
  // session is reconnected before the user taps confirm. Non-critical:
  // app renders while the chunk loads and if it fails.
  return pathname === '/' || pathname === '/profile' || pathname.startsWith('/profile/') || pathname.startsWith('/@') || /^\/[^/]+$/.test(pathname);
}

export const ConditionalWeb3Provider = ({ children }: ConditionalWeb3ProviderProps) => {
  const location = useLocation();
  const [attempt, setAttempt] = useState(0);
  const [web3Latched, setWeb3Latched] = useState(false);
  const Web3Provider = useMemo(createWeb3Provider, [attempt]);
  const rescued = isWeb3Rescued();
  const authRoute = AUTH_ONLY_ROUTES.has(location.pathname) || location.pathname.startsWith('/auth/');
  const requiresWeb3 = !rescued && needsWeb3(location.pathname);

  useEffect(() => {
    if (requiresWeb3) setWeb3Latched(true);
  }, [requiresWeb3]);

  // Once Web3 has mounted in this session, keep the same provider tree while
  // moving between profile/home/chat/etc. Removing and re-adding the wrapper
  // remounts the whole page (profile header, avatar, Honor and posts), which
  // looks like continuous flicker. Auth/rescue routes remain Web3-free.
  const shouldMountWeb3 = !rescued && !authRoute && (requiresWeb3 || web3Latched);
  if (!shouldMountWeb3) {
    return <>{children}</>;
  }

  const critical = isCriticalWeb3Route(location.pathname);
  return (
    <Web3Boundary key={attempt} onRetry={() => setAttempt((value) => value + 1)} fallback={children}>
      <Suspense fallback={critical ? <Web3Status /> : <div aria-busy="true" className="min-h-screen bg-background" />}>
        <Web3Provider>{children}</Web3Provider>
      </Suspense>
    </Web3Boundary>
  );
};
