import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** Reserve room for the author, caption, actions and app navigation. */
export function PostPreviewFrame({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const card = ref.current;
    if (!card) return;
    const measure = () => {
      const media = card.querySelector<HTMLElement>('[data-post-preview-media]');
      if (!media || !card.clientWidth) return;
      // Expanding text/comments is deliberate; do not shrink media to offset it.
      if (card.querySelector('[aria-expanded="true"]') || card.querySelector('[data-post-comments]:not([hidden])')) return;
      const chrome = Math.max(0, card.getBoundingClientRect().height - media.getBoundingClientRect().height);
      const viewport = window.visualViewport?.height || window.innerHeight;
      const navigation = window.innerWidth < 1024 ? 180 : 100;
      const height = Math.round(Math.max(96, Math.min(520, viewport - navigation - chrome)));
      const value = `${height}px`;
      if (card.style.getPropertyValue('--post-preview-media-height') !== value) {
        card.style.setProperty('--post-preview-media-height', value);
      }
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(card);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); window.visualViewport?.removeEventListener('resize', measure); };
  }, []);
  return <div ref={ref} className={`post-preview-card ${className || ''}`}>{children}</div>;
}
