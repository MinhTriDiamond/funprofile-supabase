import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { GiftMessageContent, displayGiftMessage } from './GiftMessageContent';

const PREVIEW_LINES = 8;

/** Receipt-only preview: formatting and the original message are never truncated. */
export function CollapsibleGiftMessage({ message: rawMessage, className = '', expandedMaxHeight, previewLines, inlineToggle = false }: { message: string; className?: string; expandedMaxHeight?: string; previewLines?: number; inlineToggle?: boolean }) {
  const message = displayGiftMessage(rawMessage);
  const maxPreviewLines = previewLines ?? PREVIEW_LINES;
  const { t } = useLanguage();
  const id = useId();
  const contentRef = useRef<HTMLDivElement>(null);
  const [expandedMessage, setExpandedMessage] = useState<string | null>(null);
  const [measurement, setMeasurement] = useState<{ message: string; height: number; overflow: boolean } | null>(null);
  const expanded = expandedMessage === message;
  const measured = measurement?.message === message ? measurement : null;
  const overflow = measured?.overflow ?? (message.length > 480 || message.split(/\r\n|[\n\r\u2028\u2029]/).length > maxPreviewLines);

  useLayoutEffect(() => {
    const content = contentRef.current?.firstElementChild as HTMLElement | null;
    if (!content) return;
    const measure = () => {
      if (!content.clientWidth || !content.scrollHeight) return;
      const lineHeight = parseFloat(getComputedStyle(content).lineHeight) || 22.75;
      const lines = previewLines ?? (window.innerHeight < 720 ? 6 : PREVIEW_LINES);
      const height = lineHeight * lines;
      // On a short screen the receipt caps the greeting area below the
      // preview lines; "Xem thêm" must still appear for the clipped text.
      const visibleHeight = contentRef.current?.clientHeight ?? 0;
      const effectiveHeight = visibleHeight > 0 ? Math.min(height, visibleHeight) : height;
      const overflow = content.scrollHeight > effectiveHeight + 1;
      setMeasurement(previous => previous?.message === message && previous.height === height && previous.overflow === overflow
        ? previous : { message, height, overflow });
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(content);
    if (contentRef.current) observer?.observe(contentRef.current);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [message, previewLines]);

  return <div className={`relative flex min-h-0 min-w-0 flex-col ${className}`}>
    <div id={id} ref={contentRef} data-gift-message-preview className="min-h-0 overflow-hidden"
      style={{ flex: '1 1 auto', ...(expanded ? (expandedMaxHeight ? { maxHeight: expandedMaxHeight, overflowY: 'auto' as const } : {}) : { maxHeight: measured ? `${measured.height}px` : `${maxPreviewLines * 1.5625}em` }) }}>
      <GiftMessageContent message={message} />
    </div>
    {overflow && (inlineToggle && !expanded ? (
      // Like Ái Vân's mẫu (27/12 17:01): "… Xem thêm ▼" sits right at the end
      // of the last visible line, bold, on the message background itself.
      <button type="button" data-gift-message-toggle aria-expanded={expanded} aria-controls={id}
        className="absolute bottom-0 right-0 rounded-sm py-0 pl-8 text-[15px] font-extrabold leading-[1.45] text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.92) 30%, #ffffff 45%)' }}
        onClick={event => { event.stopPropagation(); setExpandedMessage(message); }}>
        … {t('giftMessageShowMore').replace(/…$/, '')} ▼
      </button>
    ) : (
      <button type="button" data-gift-message-toggle aria-expanded={expanded} aria-controls={id}
        className={inlineToggle
          ? 'ml-auto block rounded-sm py-1 text-[15px] font-extrabold leading-[1.45] text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          : 'min-h-11 rounded-sm py-1 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'}
        onClick={event => { event.stopPropagation(); setExpandedMessage(expanded ? null : message); }}>
        {inlineToggle && expanded ? `${t('giftMessageShowLess')} ▲` : t(expanded ? 'giftMessageShowLess' : 'giftMessageShowMore')}
      </button>
    ))}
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
