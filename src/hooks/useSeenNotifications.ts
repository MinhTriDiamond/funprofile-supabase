import { useEffect, type RefObject } from 'react';

/** Only rows visible for a full second count as seen; never clears unseen history. */
export function useSeenNotifications(
  container: RefObject<HTMLElement>, revision: unknown, enabled: boolean,
  markRead: (ids: string[]) => Promise<boolean>,
) {
  useEffect(() => {
    if (!enabled || !container.current || typeof IntersectionObserver === 'undefined') return;
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();
    const pending = new Set<string>();
    let batchTimer: ReturnType<typeof setTimeout>;
    const cancel = (element: Element) => { clearTimeout(timers.get(element)); timers.delete(element); };
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const element = entry.target;
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5 || document.visibilityState === 'hidden') { cancel(element); return; }
        if (timers.has(element)) return;
        timers.set(element, setTimeout(() => {
          timers.delete(element);
          if (document.visibilityState === 'hidden') return;
          const id = element.getAttribute('data-unread-notification');
          if (!id) return;
          observer.unobserve(element);
          pending.add(id);
          clearTimeout(batchTimer);
          batchTimer = setTimeout(() => { const ids = [...pending]; pending.clear(); void markRead(ids); }, 100);
        }, 1000));
      });
    }, { threshold: 0.5 });
    container.current.querySelectorAll('[data-unread-notification]').forEach(row => observer.observe(row));
    const hidden = () => {
      if (document.visibilityState === 'hidden') { timers.forEach(clearTimeout); timers.clear(); }
      else container.current?.querySelectorAll('[data-unread-notification]').forEach(row => { observer.unobserve(row); observer.observe(row); });
    };
    document.addEventListener('visibilitychange', hidden);
    return () => { observer.disconnect(); timers.forEach(clearTimeout); clearTimeout(batchTimer); document.removeEventListener('visibilitychange', hidden); };
  }, [container, revision, enabled, markRead]);
}
