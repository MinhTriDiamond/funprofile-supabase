import { Component, type ErrorInfo, type ReactNode } from "react";
import { useLanguage } from '@/i18n/LanguageContext';
import {
  applyHardUpdate,
  getErrorDiagnostics,
  getLazyImportLabel,
  isDomMutationError,
  recoverFromChunkLoadError,
  recoverFromDomMutationError,
  shouldAutoRecoverFromUpdateError,
} from "@/lib/appUpdateRecovery";

interface Props {
  children: ReactNode;
}

interface InnerProps extends Props {
  t: (key: string) => string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  isChunkError: boolean;
  isDomError: boolean;
  lazyLabel: string | null;
  recoveryStarted: boolean;
  autoRetryInSec: number | null;
}

const AUTO_RETRY_SECONDS = 5;
const TECHNICAL_DETAILS_FLAG = "fun_profile_debug";

/**
 * Chi tiết kỹ thuật (message + stack) chỉ hiện ở môi trường dev hoặc khi người
 * dùng bật cờ `fun_profile_debug = '1'` trong localStorage.
 *
 * Sự cố 2026-11-09: màn hình lỗi phơi nguyên stack JS cho một thành viên nước
 * ngoài trên Android — vừa khó hiểu vừa lộ chi tiết nội bộ. Chẩn đoán vẫn được
 * ghi đầy đủ ra console qua `getErrorDiagnostics()`.
 */
function shouldShowTechnicalDetails(): boolean {
  if (import.meta.env.DEV) return true;
  try {
    return window.localStorage.getItem(TECHNICAL_DETAILS_FLAG) === "1";
  } catch {
    return false;
  }
}

class ErrorBoundaryInner extends Component<InnerProps, State> {
  private retryTimer: number | null = null;
  private versionTimer: number | null = null;

  constructor(props: InnerProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      isChunkError: false,
      isDomError: false,
      lazyLabel: null,
      recoveryStarted: false,
      autoRetryInSec: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    const isChunkError = shouldAutoRecoverFromUpdateError(error);
    return {
      hasError: true,
      error,
      isChunkError,
      isDomError: isDomMutationError(error),
      lazyLabel: getLazyImportLabel(error),
      recoveryStarted: false,
      autoRetryInSec: isChunkError ? AUTO_RETRY_SECONDS : null,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[ErrorBoundary] Uncaught error:", error, errorInfo, getErrorDiagnostics());
    // Điện thoại có thể đang giữ bundle cũ đã biết lỗi. Nếu máy chủ đã có bản
    // mới hơn, tự tải bản mới ngay; cùng một bản thì không reload để tránh vòng lặp.
    void this.recoverIfNewerBuildAvailable();
    this.versionTimer = window.setInterval(() => { void this.recoverIfNewerBuildAvailable(); }, 30000);
    if (isDomMutationError(error)) {
      // DOM bị sửa bên ngoài React (dịch trình duyệt / extension): tải lại
      // tại chỗ để dựng lại DOM sạch. Hết lượt tự phục hồi → giữ màn hình
      // lỗi thủ công như cũ (recoverFromDomMutationError trả false).
      if (recoverFromDomMutationError(error)) {
        this.setState({ recoveryStarted: true });
        this.stopAutoRetry();
      }
      return;
    }
    if (recoverFromChunkLoadError(error)) {
      this.setState({ recoveryStarted: true });
      this.stopAutoRetry();
    } else if (this.state.isChunkError || shouldAutoRecoverFromUpdateError(error)) {
      // Recovery loop đã chặn (>= 2 lần reload trong 60s). Tự đếm ngược rồi thử lại lần cuối.
      this.startAutoRetry();
    }
  }

  componentWillUnmount() {
    this.stopAutoRetry();
    if (this.versionTimer) window.clearInterval(this.versionTimer);
  }

  private recoverIfNewerBuildAvailable = async () => {
    try {
      const currentBuildId = import.meta.env.VITE_BUILD_ID || "dev";
      if (!currentBuildId || currentBuildId === "dev") return;
      const response = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) return;
      const version = await response.json() as { buildId?: unknown };
      if (typeof version.buildId === "string" && version.buildId && version.buildId > currentBuildId) {
        this.setState({ recoveryStarted: true, isChunkError: true, autoRetryInSec: null });
        applyHardUpdate({ resetRecovery: true, fallbackToHome: true, rescue: true, reason: 'unknown' });
      }
    } catch {
      // Mất mạng: giữ màn hình lỗi và nút tải lại thủ công.
    }
  };

  private startAutoRetry = () => {
    this.stopAutoRetry();
    this.retryTimer = window.setInterval(() => {
      this.setState((prev) => {
        if (prev.autoRetryInSec === null) return prev;
        const next = prev.autoRetryInSec - 1;
        if (next <= 0) {
          this.stopAutoRetry();
          window.setTimeout(() => applyHardUpdate({ resetRecovery: true, fallbackToHome: true, rescue: true, reason: 'unknown' }), 0);
          return { ...prev, autoRetryInSec: 0 };
        }
        return { ...prev, autoRetryInSec: next };
      });
    }, 1000);
  };

  private stopAutoRetry = () => {
    if (this.retryTimer !== null) {
      window.clearInterval(this.retryTimer);
      this.retryTimer = null;
    }
  };

  handleReload = () => {
    this.stopAutoRetry();
    applyHardUpdate({ userInitiated: true, resetRecovery: true, fallbackToHome: true, rescue: true, reason: 'unknown' });
  };

  handleOpenFreshHome = () => {
    this.stopAutoRetry();
    applyHardUpdate({ userInitiated: true, resetRecovery: true, fallbackToHome: true, rescue: true, reason: 'unknown' });
  };

  handleOpenWallet = () => {
    this.stopAutoRetry();
    try {
      sessionStorage.removeItem('fun_profile_chunk_recovery');
      localStorage.removeItem('fun_profile_chunk_recovery');
    } catch {
      // best effort
    }
    const url = new URL('/wallet', window.location.origin);
    url.searchParams.set('__fun_update', String(Date.now()));
    window.location.replace(url.toString());
  };


  render() {
    if (this.state.hasError) {
      const { isChunkError, isDomError, recoveryStarted, autoRetryInSec } = this.state;
      const { t } = this.props;
      const showCountdown =
        isChunkError && !recoveryStarted && autoRetryInSec !== null && autoRetryInSec > 0;
      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
          <div className="max-w-md w-full text-center space-y-6">
            <div className="text-6xl">!</div>
            <h1 className="text-2xl font-bold text-foreground">
              {isChunkError ? t('erbUpdateTitle') : t('errorOccurred')}
            </h1>
            <p className="text-muted-foreground">
              {isChunkError
                ? recoveryStarted
                  ? t('erbUpdating')
                  : t('erbStaleDesc')
                : t('erbGenericDesc')}
            </p>
            {isChunkError && !recoveryStarted && (
              <p className="text-xs text-muted-foreground">
                {t('erbHardRefreshHint')}
              </p>
            )}
            {showCountdown && (
              <p className="text-xs text-muted-foreground">
                {t('erbAutoRetryPrefix')}{autoRetryInSec}{t('erbAutoRetrySuffix')}
              </p>
            )}
            {isDomError && recoveryStarted && (
              <p className="text-xs text-muted-foreground">{t('erbUpdating')}</p>
            )}
            <p className="text-xs text-muted-foreground">Bản {import.meta.env.VITE_BUILD_ID || 'dev'}</p>
            {this.state.lazyLabel && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-primary">
                {t('erbModuleLabel')}<span className="font-semibold">{this.state.lazyLabel}</span>
              </div>
            )}
            {this.state.error && !isChunkError && shouldShowTechnicalDetails() && (
              <pre className="text-left text-xs bg-muted p-3 rounded-lg overflow-auto max-h-40 text-destructive">
                {this.state.error.message}
                {"\n"}
                {this.state.error.stack}
              </pre>
            )}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={this.handleReload}
                className="inline-flex items-center justify-center px-6 py-3 bg-primary text-primary-foreground font-semibold rounded-lg hover:opacity-90 transition-opacity"
              >
                {isChunkError ? t('chrUpdateNow') : t('reloadPage')}
              </button>
              {isChunkError && (
                <button
                  onClick={this.handleOpenFreshHome}
                  className="inline-flex items-center justify-center px-6 py-3 border border-primary text-primary font-semibold rounded-lg hover:bg-primary/10 transition-colors"
                >
                  {t('erbOpenFreshHome')}
                </button>
              )}
              {isChunkError && (
                <button
                  onClick={this.handleOpenWallet}
                  className="inline-flex items-center justify-center px-6 py-3 border border-emerald-600 text-emerald-700 font-semibold rounded-lg hover:bg-emerald-50 transition-colors"
                >
                  {t('erbOpenWallet')}
                </button>
              )}
            </div>

          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export function ErrorBoundary(props: Props) {
  const { t } = useLanguage();
  return <ErrorBoundaryInner {...props} t={t} />;
}
