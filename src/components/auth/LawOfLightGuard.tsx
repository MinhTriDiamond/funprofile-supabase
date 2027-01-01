import { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/i18n/LanguageContext';

interface LawOfLightGuardProps {
  children: React.ReactNode;
}

const PUBLIC_PATHS = ['/law-of-light', '/docs', '/auth', '/reset-password', '/verify-email', '/set-password'];
const PROTECTED_PREFIXES = ['/admin', '/begin', '/connected-apps', '/founder'];

/** Chu kỳ re-check cổng Luật Ánh Sáng khi đã login (ms). */
const RECHECK_INTERVAL_MS = 60_000;
/** Số lần thử lại khi chưa thấy dòng profiles (trigger handle_new_user chưa commit). */
const PROFILE_FETCH_ATTEMPTS = 3;
const PROFILE_RETRY_DELAY_MS = 700;
const CHECK_TIMEOUT_MS = 4500;
const INITIAL_WATCHDOG_MS = 6000;

const isPublicPath = (pathname: string) =>
  PUBLIC_PATHS.some((p) => pathname.startsWith(p));

const isProtectedPath = (pathname: string) =>
  PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function isAuthUserSwitch(
  previousKnown: boolean,
  previousUserId: string | null,
  nextUserId: string | null,
): boolean {
  // The first session arriving late is not a user switch. Treating
  // null -> user as a switch hid the whole page behind "Đang kiểm tra"
  // and then showed it again, creating a visible flicker.
  return previousKnown && previousUserId !== nextUserId;
}

export const LawOfLightGuard = ({ children }: LawOfLightGuardProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const { t, tDynamic } = useLanguage();

  const [initialCheckDone, setInitialCheckDone] = useState(false);
  const [isAllowed, setIsAllowed] = useState(false);
  const [isBanned, setIsBanned] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const checkGenerationRef = useRef(0);
  const checkControllerRef = useRef<AbortController | null>(null);
  const authUserIdRef = useRef<string | null>(null);
  const authKnownRef = useRef(false);
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;

  const signOutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkInFlightRef = useRef(false);
  const pendingCheckRef = useRef(false);
  /**
   * Trạng thái cổng pháp lý:
   *  - 'unknown'  : chưa xác nhận được → COI NHƯ CHƯA KÝ (fail-closed)
   *  - 'accepted' : đã ký, xác nhận từ DB
   */
  const lawStatusRef = useRef<'unknown' | 'accepted'>('unknown');

  /** Đọc profiles với retry ngắn để không kết luận sai khi trigger chưa commit. */
  const fetchProfileGate = useCallback(async (userId: string, signal: AbortSignal) => {
    let lastError: unknown = null;
    for (let attempt = 1; attempt <= PROFILE_FETCH_ATTEMPTS; attempt++) {
      if (signal.aborted) throw new Error('Gate check cancelled');
      const { data, error } = await supabase
        .from('profiles')
        .select('law_of_light_accepted, is_banned')
        .eq('id', userId)
        .abortSignal(signal)
        .maybeSingle();

      if (!error && data) return data;
      lastError = error;
      if (attempt < PROFILE_FETCH_ATTEMPTS) await sleep(PROFILE_RETRY_DELAY_MS);
    }
    if (lastError) {
      throw lastError;
    }
    // Không đọc được / chưa có dòng profiles → fail-closed
    return null;
  }, []);

  const runFullCheck = useCallback(async (pathname: string): Promise<void> => {
    if (checkInFlightRef.current) {
      // Auth/route/focus đến trong lúc check cũ đang treo: xếp hàng một lượt
      // mới thay vì bỏ qua, tránh initialCheckDone=false vĩnh viễn.
      pendingCheckRef.current = true;
      return;
    }
    checkInFlightRef.current = true;
    const generation = ++checkGenerationRef.current;
    const controller = new AbortController();
    checkControllerRef.current = controller;
    const isCurrent = () => generation === checkGenerationRef.current && !controller.signal.aborted;
    const timeout = setTimeout(() => {
      if (!isCurrent()) return;
      ++checkGenerationRef.current;
      controller.abort();
      checkInFlightRef.current = false;
      setInitialCheckDone(true);
      // Session/profile treo: trang công khai vẫn vào được như khách;
      // route bảo vệ vẫn fail-closed. Lượt check nền tiếp theo sẽ đồng bộ
      // lại nếu phiên thật phản hồi, không xóa đăng nhập/ví.
      const protectedPath = isProtectedPath(pathRef.current);
      setIsAllowed(!protectedPath);
      setCheckFailed(protectedPath);
    }, CHECK_TIMEOUT_MS);
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (!isCurrent()) return;
      if (sessionError) throw sessionError;
      pathname = pathRef.current;
      authUserIdRef.current = session?.user.id ?? null;
      authKnownRef.current = true;

      if (!session) {
        lawStatusRef.current = 'unknown';
        if (isPublicPath(pathname) || !isProtectedPath(pathname)) {
          // Khách xem nội dung công khai
          setCheckFailed(false);
          setIsAllowed(true);
          return;
        }
        navigateRef.current('/auth', { replace: true });
        setCheckFailed(false);
        setIsAllowed(false);
        return;
      }


      const profile = await fetchProfileGate(session.user.id, controller.signal);
      if (!isCurrent()) return;
      pathname = pathRef.current;

      if (profile?.is_banned) {
        console.warn('[LawOfLightGuard] User is banned, signing out');
        setIsBanned(true);
        setCheckFailed(false);
        setInitialCheckDone(true);
        setIsAllowed(false);
        void supabase.auth.signOut().catch(() => undefined);
        return;
      }

      // Đồng bộ chữ ký đã lưu tạm ở localStorage (user ký trước khi có tài khoản)
      if (profile && !profile.law_of_light_accepted) {
        const pending = localStorage.getItem('law_of_light_accepted_pending');
        if (pending === 'true') {
          const { error: updateError } = await supabase.from('profiles').update({
            law_of_light_accepted: true,
            law_of_light_accepted_at: new Date().toISOString(),
          }).eq('id', session.user.id).abortSignal(controller.signal);
          if (!isCurrent()) return;
          if (!updateError) {
            localStorage.removeItem('law_of_light_accepted_pending');
            lawStatusRef.current = 'accepted';
            setCheckFailed(false);
            setIsAllowed(true);
            return;
          }
          console.warn('[LawOfLightGuard] sync pending acceptance failed', updateError);
        }
      }

      if (profile?.law_of_light_accepted === true) {
        lawStatusRef.current = 'accepted';
        setCheckFailed(false);
        setIsAllowed(true);
        return;
      }

      // FAIL-CLOSED: chưa ký, hoặc không xác nhận được (profile null / lỗi mạng)
      lawStatusRef.current = 'unknown';
      if (isPublicPath(pathname)) {
        setCheckFailed(false);
        setIsAllowed(true);
        return;
      }
      navigateRef.current('/law-of-light', { replace: true });
      setCheckFailed(false);
      setIsAllowed(false);
    } catch (error) {
      if (!isCurrent()) return;
      console.warn('[LawOfLightGuard] Verification unavailable');
      lawStatusRef.current = 'unknown';
      const protectedPath = isProtectedPath(pathRef.current);
      setIsAllowed(!protectedPath);
      setCheckFailed(protectedPath);
    } finally {
      clearTimeout(timeout);
      if (isCurrent()) {
        checkInFlightRef.current = false;
        setInitialCheckDone(true);
        if (pendingCheckRef.current) {
          pendingCheckRef.current = false;
          window.setTimeout(() => { void runFullCheck(pathRef.current); }, 0);
        }
      }
    }
  }, [fetchProfileGate]);

  // Effect 1: Auth listener
  useEffect(() => {
    let authCheckTimer: ReturnType<typeof setTimeout> | null = null;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'INITIAL_SESSION' ||
        event === 'USER_UPDATED'
      ) {
        if (signOutTimerRef.current) {
          clearTimeout(signOutTimerRef.current);
          signOutTimerRef.current = null;
        }
        if (session) {
          const changedUser = isAuthUserSwitch(authKnownRef.current, authUserIdRef.current, session.user.id);
          authUserIdRef.current = session.user.id;
          authKnownRef.current = true;
          // Đăng nhập mới → phải xác thực lại cổng Luật Ánh Sáng
          if (changedUser || event === 'SIGNED_IN') {
            lawStatusRef.current = 'unknown';
            if (changedUser) {
              ++checkGenerationRef.current;
              checkControllerRef.current?.abort();
              checkInFlightRef.current = false;
              pendingCheckRef.current = false;
              setCheckFailed(false);
              setIsAllowed(false);
              setInitialCheckDone(false);
              setIsBanned(false);
            }
            if (authCheckTimer) clearTimeout(authCheckTimer);
            // Supabase auth callbacks must return before further SDK calls.
            authCheckTimer = setTimeout(() => { authCheckTimer = null; void runFullCheck(pathRef.current); }, 0);
          }
        }
      } else if (event === 'SIGNED_OUT') {
        ++checkGenerationRef.current;
        checkControllerRef.current?.abort();
        checkInFlightRef.current = false;
        pendingCheckRef.current = false;
        lawStatusRef.current = 'unknown';
        if (signOutTimerRef.current) clearTimeout(signOutTimerRef.current);
        // Verification also uses the bounded checker, never an unbounded getSession.
        signOutTimerRef.current = setTimeout(() => {
          signOutTimerRef.current = null;
          void runFullCheck(pathRef.current);
        }, 1500);
      }
    });

    return () => {
      subscription.unsubscribe();
      if (authCheckTimer) clearTimeout(authCheckTimer);
      if (signOutTimerRef.current) clearTimeout(signOutTimerRef.current);
    };
  }, [runFullCheck]);

  // Initial check is bounded inside runFullCheck; watchdog độc lập bảo đảm
  // không bao giờ kẹt “Đang kiểm tra...” nếu auth lock/SDK không phản hồi.
  useEffect(() => {
    void runFullCheck(pathRef.current);
    return () => {
      ++checkGenerationRef.current;
      checkControllerRef.current?.abort();
      checkInFlightRef.current = false;
      pendingCheckRef.current = false;
    };
  }, [runFullCheck]);

  useEffect(() => {
    if (initialCheckDone) return;
    const watchdog = window.setTimeout(() => {
      ++checkGenerationRef.current;
      checkControllerRef.current?.abort();
      checkInFlightRef.current = false;
      pendingCheckRef.current = false;
      const protectedPath = isProtectedPath(pathRef.current);
      setInitialCheckDone(true);
      setIsAllowed(!protectedPath);
      setCheckFailed(protectedPath);
    }, INITIAL_WATCHDOG_MS);
    return () => window.clearTimeout(watchdog);
  }, [initialCheckDone]);

  // Effect 3: Mỗi lần chuyển route — re-check cổng pháp lý nếu chưa xác nhận.
  // runFullCheck tự đọc session hiện có để bắt cả login ở tab khác.
  useEffect(() => {
    if (!initialCheckDone) return;
    const path = location.pathname;

    // Đã xác nhận đã ký → tin luôn, KHÔNG gọi DB.
    if (lawStatusRef.current === 'accepted') {
      setIsAllowed(true);
      return;
    }

    if (isPublicPath(path)) {
      setIsAllowed(true);
      // Vẫn xác minh nền (đọc session + DB) để không bỏ sót login từ tab khác.
      void runFullCheck(path);
      return;
    }

    if (checkFailed && isProtectedPath(path)) return;
    // Chưa xác nhận được đã ký → kiểm tra lại ngay (fail-closed ở route bảo vệ)
    void runFullCheck(path);
  }, [location.pathname, initialCheckDone, checkFailed, navigate, runFullCheck]);

  // Effect 4: Re-check định kỳ + khi tab được focus lại, CHỈ khi chưa xác nhận.
  useEffect(() => {
    const maybeRecheck = () => {
      if (lawStatusRef.current === 'accepted') return; // đã ký → không tải DB
      void runFullCheck(window.location.pathname);
    };
    const id = setInterval(maybeRecheck, RECHECK_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') maybeRecheck();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', maybeRecheck);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', maybeRecheck);
    };
  }, [runFullCheck]);


  // Public auth/recovery pages remain reachable even if session restoration stalls.
  if (isPublicPath(location.pathname) && !isBanned) return <>{children}</>;

  if (checkFailed && !isBanned) {
    return <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div role="alert" className="flex max-w-md flex-col items-center gap-4 text-center">
        <h1 className="text-xl font-semibold text-foreground">{tDynamic({vi:'Chưa thể xác minh phiên đăng nhập',en:'Could not verify your session'})}</h1>
        <p className="text-muted-foreground">{tDynamic({vi:'Kết nối đang chậm hoặc phiên đăng nhập chưa phản hồi. Vui lòng thử lại; ứng dụng không xóa phiên ví của bạn.',en:'The connection is slow or your session is not responding. Please retry; your wallet session has not been cleared.'})}</p>
        <Button onClick={() => { setCheckFailed(false); setInitialCheckDone(false); void runFullCheck(pathRef.current); }}>{tDynamic({vi:'Thử lại',en:'Try again'})}</Button>
        <Button variant="outline" onClick={() => navigate('/auth')}>{tDynamic({vi:'Mở trang đăng nhập',en:'Open sign-in page'})}</Button>
      </div>
    </div>;
  }

  if (!initialCheckDone) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground">{t('authChecking')}</p>
        </div>
      </div>
    );
  }

  if (isBanned) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <span className="text-3xl">🚫</span>
          </div>
          <h1 className="text-2xl font-bold text-destructive">{t('authBanned')}</h1>
          <p className="text-muted-foreground">
            {t('authBannedDescription')}
          </p>
          <a href="/" className="text-primary underline text-sm">{t('authBackHome')}</a>
        </div>
      </div>
    );
  }

  if (!isAllowed) {
    return null;
  }

  return <>{children}</>;
};
