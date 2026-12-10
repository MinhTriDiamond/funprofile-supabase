import { useEffect, useRef } from 'react';

export const WALLET_BALANCE_REFRESH_MS = 15_000;

/** Shared foreground-only policy for on-chain balance queries, not market prices. */
export function walletBalanceQuery(enabled: boolean) {
  return {
    enabled,
    staleTime: 0,
    refetchInterval: enabled ? WALLET_BALANCE_REFRESH_MS : false,
    refetchIntervalInBackground: false,
    refetchOnMount: 'always',
    // Resume events are coalesced below (extension focus + mobile visibility/pageshow).
    refetchOnWindowFocus: false,
    refetchOnReconnect: 'always',
  } as const;
}

export function useWalletBalanceRefresh(enabled: boolean, refresh: () => unknown) {
  const latestRefresh = useRef(refresh);
  latestRefresh.current = refresh;
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    let disposed = false;
    let running = false;
    const resume = () => {
      if (document.visibilityState === 'hidden') return;
      clearTimeout(timer);
      timer = setTimeout(async () => {
        if (disposed || running || document.visibilityState === 'hidden') return;
        running = true;
        try { await latestRefresh.current(); }
        catch { /* A failed refresh keeps the query's last successful balance. */ }
        finally { running = false; }
      }, 200);
    };
    window.addEventListener('focus', resume);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      disposed = true; clearTimeout(timer);
      window.removeEventListener('focus', resume);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [enabled]);
}
