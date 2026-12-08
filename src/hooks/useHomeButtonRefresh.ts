import { useEffect, useRef, useState, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { refreshHomeFeed } from '@/lib/refreshHomeFeed';

export function useHomeButtonRefresh(scrollRef: RefObject<HTMLElement>, userId: string | null) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const client = useQueryClient();
  const handledKey = useRef<string | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (location.pathname !== '/' || !location.state?.refreshHome || navigationType === 'POP' || handledKey.current === location.key) return;
    handledKey.current = location.key;
    const root = scrollRef.current;
    if (root) root.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    else window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    // Multiple taps still return to top, but share one refresh in progress.
    if (inFlight.current) return;
    setRefreshing(true);
    const request = refreshHomeFeed(client, userId);
    inFlight.current = request;
    void request.finally(() => { inFlight.current = null; setRefreshing(false); });
  }, [location.key, location.pathname, location.state, navigationType, client, scrollRef, userId]);

  return refreshing;
}
