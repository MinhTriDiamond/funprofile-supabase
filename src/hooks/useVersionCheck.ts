import { useEffect, useRef, useState, useCallback } from "react";
import { applyHardUpdate, clearReloadBudget } from "@/lib/appUpdateRecovery";
import logger from "@/lib/logger";

const CHECK_INTERVAL = 20 * 1000; // 20s: máy tính cũng tự nhận bản mới, không kẹt bundle cũ
const AUTO_UPDATE_ATTEMPT_KEY = "fun:auto-update:attempted-in-session";

export function claimAutoUpdateAttempt(
  storage: Pick<Storage, "getItem" | "setItem">,
  latestLabel: string,
): boolean {
  try {
    if (storage.getItem(AUTO_UPDATE_ATTEMPT_KEY)) return false;
    storage.setItem(AUTO_UPDATE_ATTEMPT_KEY, latestLabel || "unknown");
    return true;
  } catch {
    // If session storage is unavailable, do not risk a reload loop.
    return false;
  }
}

function extractScriptSrc(html: string): string | null {
  const match = html.match(/src="(\/assets\/index-[^"]+\.js)"/);
  return match?.[1] ?? null;
}

function getCurrentBuildId(): string | null {
  const fromWindow = (window as Window & { __FUN_BUILD_ID__?: string }).__FUN_BUILD_ID__;
  if (fromWindow) return fromWindow;
  return document.querySelector<HTMLMetaElement>('meta[name="fun-build-id"]')?.content || null;
}

function getCurrentScriptSrc(): string | null {
  const scripts = Array.from(document.querySelectorAll<HTMLScriptElement>('script[type="module"][src]'));
  const entry = scripts.find((script) => /\/assets\/index-[^/]+\.js/.test(script.src));
  if (!entry) return null;
  try {
    return new URL(entry.src).pathname;
  } catch {
    return entry.getAttribute('src');
  }
}

export function forceAppUpdate() {
  applyHardUpdate({ userInitiated: true, resetRecovery: true, fallbackToHome: true, reason: 'unknown' });
}

export function useVersionCheck() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const initialSrc = useRef<string | null>(getCurrentScriptSrc());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const lastCheckRef = useRef(0);
  const checkVersion = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    if (Date.now() - lastCheckRef.current < 10_000) return;
    lastCheckRef.current = Date.now();
    try {
      // Ưu tiên /version.json: nhẹ, no-store và cho mã bản rõ ràng. Bản cũ
      // chưa có file này thì mới rơi về so tên chunk trong index.html.
      let latestBuildId: string | null = null;
      try {
        const versionRes = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
        if (versionRes.ok) {
          const version = await versionRes.json() as { buildId?: unknown };
          if (typeof version.buildId === "string" && version.buildId) latestBuildId = version.buildId;
        }
      } catch { /* dùng đường dự phòng index.html bên dưới */ }

      const currentBuildId = getCurrentBuildId();
      let hasNewVersion = Boolean(latestBuildId && currentBuildId && latestBuildId !== currentBuildId);
      let latestLabel = latestBuildId;

      if (!latestBuildId) {
        const res = await fetch(`/index.html?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const html = await res.text();
        const src = extractScriptSrc(html);
        if (!src) return;
        if (initialSrc.current === null) {
          initialSrc.current = getCurrentScriptSrc() || src;
        }
        hasNewVersion = src !== initialSrc.current;
        latestLabel = src;
      }

      if (hasNewVersion) {
        logger.debug("[VersionCheck] New version detected:", { current: currentBuildId || initialSrc.current, latest: latestLabel });
        setUpdateAvailable(true);
        // Mọi thiết bị tự cập nhật bundle mới khi an toàn (không nhập/ký/live/hộp thoại),
        // để máy tính không kẹt giao diện cũ sau deploy.
        const bodyText = document.body?.innerText || '';
        const signing = bodyText.includes('Đang chờ bé ký giao dịch');
        const liveActive = Boolean((window as Window & { __LIVE_ACTIVE__?: boolean }).__LIVE_ACTIVE__);
        const active = document.activeElement as HTMLElement | null;
        const editing = Boolean(active && (
          active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable
        ));
        const dialogOpen = Boolean(document.querySelector('[role="dialog"][aria-modal="true"], [data-state="open"][role="dialog"]'));
        const safeToAutoUpdate = !signing && !liveActive && !editing && !dialogOpen;
        // Chỉ tự tải lại tối đa một lần trong một phiên trình duyệt. Nếu CDN
        // luân phiên hai buildId hoặc version.json chưa đồng bộ, việc thử
        // 3 lần cho từng nhãn có thể làm trang cá nhân tải lại/nhấp nháy
        // liên tục. Sau lần tự tải đầu tiên, giữ thông báo "Cập nhật ngay"
        // để người dùng chủ động áp dụng nếu bản mới vẫn chưa khớp.
        if (safeToAutoUpdate && claimAutoUpdateAttempt(sessionStorage, latestLabel || 'unknown')) {
          clearReloadBudget();
          applyHardUpdate({ resetRecovery: true, fallbackToHome: false, reason: 'unknown' });
          return;
        }
        // Chưa an toàn để tự tải (đang nhập/ký/mở hộp thoại): giữ kiểm tra định kỳ,
        // đóng hộp thoại hoặc quay lại trang là bản mới được áp dụng, không kẹt bản cũ.
        return;
      }
    } catch {
      // Network error, ignore
    }
  }, []);

  const applyUpdate = useCallback(() => {
    forceAppUpdate();
  }, []);

  useEffect(() => {
    // Initial check
    checkVersion();
    intervalRef.current = setInterval(checkVersion, CHECK_INTERVAL);
    window.addEventListener("focus", checkVersion);
    window.addEventListener("online", checkVersion);
    document.addEventListener("visibilitychange", checkVersion);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      window.removeEventListener("focus", checkVersion);
      window.removeEventListener("online", checkVersion);
      document.removeEventListener("visibilitychange", checkVersion);
    };
  }, [checkVersion]);

  return { updateAvailable, applyUpdate };
}
