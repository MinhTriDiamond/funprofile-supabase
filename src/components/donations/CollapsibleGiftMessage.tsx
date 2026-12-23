import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { GiftMessageContent } from './GiftMessageContent';

const PREVIEW_LINES = 4;

/** Receipt-only preview: formatting and the original message are never truncated. */
export function CollapsibleGiftMessage({ message, className = '', onExpandedChange, defaultExpanded = false }: { message: string; className?: string; onExpandedChange?: (expanded: boolean) => void; defaultExpanded?: boolean }) {
  const { t } = useLanguage();
  const id = useId();
  const contentRef = useRef<HTMLDivElement>(null);
  const [expandedMessage, setExpandedMessage] = useState<string | null>(null);
  const [measurement, setMeasurement] = useState<{ message: string; height: number; overflow: boolean } | null>(null);
  const expanded = defaultExpanded || expandedMessage === message;
  const measured = measurement?.message === message ? measurement : null;
  useEffect(() => { onExpandedChange?.(expanded); }, [expanded, onExpandedChange]);
  const overflow = measured?.overflow ?? (message.length > 240 || message.split(/\r\n|[\n\r\u2028\u2029]/).length > PREVIEW_LINES);

  useLayoutEffect(() => {
    const content = contentRef.current?.firstElementChild as HTMLElement | null;
    if (!content) return;
    const measure = () => {
      if (!content.clientWidth || !content.scrollHeight) return;
      const lineHeight = parseFloat(getComputedStyle(content).lineHeight) || 22.75;
      const lines = window.innerHeight < 720 ? 3 : PREVIEW_LINES;
      const height = lineHeight * lines;
      const overflow = content.scrollHeight > height + 1;
      setMeasurement(previous => previous?.message === message && previous.height === height && previous.overflow === overflow
        ? previous : { message, height, overflow });
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(content);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [message]);

  return <div className={`min-w-0 ${className}`}>
    <div id={id} ref={contentRef} data-gift-message-preview className="overflow-hidden"
      style={expanded ? undefined : { maxHeight: measured ? `${measured.height}px` : '6.5em' }}>
      <GiftMessageContent message={message} />
    </div>
    {!defaultExpanded && overflow && <button type="button" data-gift-message-toggle aria-expanded={expanded} aria-controls={id}
      className="min-h-11 rounded-sm py-1 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={event => { event.stopPropagation(); setExpandedMessage(expanded ? null : message); }}>
      {t(expanded ? 'giftMessageShowLess' : 'giftMessageShowMore')}
    </button>}
  </div>;
}

/** Expand only the screenshot clone; the user's card and expansion state stay intact. */
export function expandGiftMessagesForCapture(root: HTMLElement) {
  root.style.height = 'auto';
  root.style.maxHeight = 'none';
  root.style.overflow = 'visible';
  root.style.flex = 'none';
  root.querySelectorAll<HTMLElement>('[data-gift-message-preview]').forEach(content => {
    content.style.maxHeight = 'none';
    content.style.overflow = 'visible';
  });
  root.querySelectorAll<HTMLElement>('[data-gift-message-toggle]').forEach(button => { button.style.display = 'none'; });
}
