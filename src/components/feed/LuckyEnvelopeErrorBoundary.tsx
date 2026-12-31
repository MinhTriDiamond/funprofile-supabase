import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** Tên vùng được cô lập, chỉ dùng cho log chẩn đoán. */
  label: string;
  /** Giao diện thay thế khi Bao Lì Xì lỗi; phần còn lại của trang vẫn chạy. */
  fallback?: ReactNode | ((retry: () => void) => ReactNode);
}

interface State {
  hasError: boolean;
  retryCount: number;
}

export const FUN_BUILD_ID = import.meta.env.VITE_BUILD_ID || "dev";

/**
 * Hàng rào cô lập riêng cho Bao Lì Xì.
 *
 * Lỗi render/hook/dữ liệu của bao, banner hoặc trang lì xì chỉ thay đúng vùng
 * đó bằng fallback. Boundary gốc của app không còn bị kéo sập theo, nên trang
 * chủ, thanh trên và các tính năng khác vẫn dùng được trong lúc chờ bản sửa.
 */
export class LuckyEnvelopeErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, retryCount: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[LuckyEnvelopeErrorBoundary] Isolated failure", {
      label: this.props.label,
      buildId: FUN_BUILD_ID,
      path: typeof window !== "undefined" ? window.location.pathname : null,
      error,
      componentStack: errorInfo.componentStack,
    });
  }

  private retry = () => {
    this.setState((prev) => ({ hasError: false, retryCount: prev.retryCount + 1 }));
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    if (typeof this.props.fallback === "function") {
      return (this.props.fallback as (retry: () => void) => ReactNode)(this.retry);
    }
    if (this.props.fallback !== undefined) return this.props.fallback;

    return (
      <div
        data-lucky-envelope-boundary={this.props.label}
        data-build-id={FUN_BUILD_ID}
        className="mx-auto my-3 w-full max-w-xl rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-4 text-center text-emerald-950 shadow-sm"
        role="status"
      >
        <div className="text-2xl" aria-hidden="true">🧧</div>
        <p className="mt-1 font-black">Bao Lì Xì đang tự làm mới ạ</p>
        <p className="mt-1 text-sm font-semibold text-emerald-900/80">
          Phần còn lại của FUN Profile vẫn hoạt động bình thường.
        </p>
        <button
          type="button"
          onClick={this.retry}
          className="mt-3 rounded-full border-2 border-amber-200 bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 px-5 py-2 font-black text-red-900 shadow-[0_0_18px_rgba(255,205,46,.75)]"
        >
          Mở lại Bao Lì Xì 🧧
        </button>
        <p className="mt-2 text-[11px] font-semibold text-emerald-900/60">Bản {FUN_BUILD_ID}</p>
      </div>
    );
  }
}
