import { Component, Suspense, useMemo, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { lazyNamedWithChunkRecovery } from '@/lib/appUpdateRecovery';
import { useLanguage } from '@/i18n/LanguageContext';
import { Button } from '@/components/ui/button';
import { isWeb3Rescued } from '@/lib/rescueMode';

const Web3Provider = lazyNamedWithChunkRecovery(
  () => import('./Web3Provider'),
  'Web3Provider',
);

function Web3Status({ failed = false }: { failed?: boolean }) {
  const { tDynamic } = useLanguage();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, []);
  return <div role={failed || slow ? 'alert' : 'status'} className="min-h-screen flex items-center justify-center bg-background p-4">
    <div className="flex max-w-md flex-col items-center gap-4 text-center">
      <p className="text-foreground">{failed || slow
        ? tDynamic({vi:'Chưa tải được công cụ kết nối ví. Vui lòng thử lại.',en:'Wallet tools could not be loaded. Please try again.'})
        : tDynamic({vi:'Đang tải công cụ kết nối ví…',en:'Loading wallet tools…'})}</p>
      {(failed || slow) && <Button onClick={() => window.location.reload()}>{tDynamic({vi:'Tải lại trang',en:'Reload page'})}</Button>}
      <a href="/" className="text-primary underline">{tDynamic({vi:'Về trang chủ',en:'Go to homepage'})}</a>
    </div>
  </div>;
}

interface ConditionalWeb3ProviderProps {
  children: React.ReactNode;
}

interface Web3BoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface Web3BoundaryState {
  hasError: boolean;
}

class Web3Boundary extends Component<Web3BoundaryProps, Web3BoundaryState> {
  state: Web3BoundaryState = { hasError: false };

  static getDerivedStateFromError(): Web3BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn('[ConditionalWeb3Provider] Web3 provider unavailable; showing recovery options.', error, errorInfo);
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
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

function needsWeb3(pathname: string): boolean {
  if (AUTH_ONLY_ROUTES.has(pathname) || pathname.startsWith('/auth/')) return false;
  return WEB3_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export const ConditionalWeb3Provider = ({ children }: ConditionalWeb3ProviderProps) => {
  const location = useLocation();
  const requiresWeb3 = useMemo(() => {
    // Rescue mode: user chọn "Vào trang chủ không dùng ví" → cấm mọi route
    // mount Web3 trong phiên này, kể cả /wallet (nếu lỡ điều hướng vào).
    if (isWeb3Rescued()) return false;
    return needsWeb3(location.pathname);
  }, [location.pathname]);

  if (!requiresWeb3) {
    return <>{children}</>;
  }

  return (
    <Web3Boundary fallback={<Web3Status failed />}>
      <Suspense fallback={<Web3Status />}>
        <Web3Provider>{children}</Web3Provider>
      </Suspense>
    </Web3Boundary>
  );
};
