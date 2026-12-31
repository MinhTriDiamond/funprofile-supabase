import { useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/i18n/LanguageContext';
import { linkifyText } from '@/utils/linkifyText';
import { displayGiftMessage } from '@/components/donations/GiftMessageContent';

interface ExpandableContentProps {
  content: string;
  /** Fallback when layout is unavailable (for example a hidden feed tab). */
  maxLength?: number;
  maxLines?: number;
  className?: string;
  renderText?: (text: string) => React.ReactNode;
}

export const ExpandableContent = ({
  content: rawContent, maxLength = 300, maxLines = 5, className, renderText,
}: ExpandableContentProps) => {
  // Bài đăng/bình luận/lịch sử dùng chung component này: mã đợt Bao Lì Xì
  // nội bộ không hiện ở bất kỳ bề mặt nào, dữ liệu gốc vẫn giữ nguyên.
  const content = displayGiftMessage(rawContent);
  const { t } = useLanguage();
  const id = useId();
  const textRef = useRef<HTMLParagraphElement>(null);
  // Bind expansion to the content so a recycled/updated card starts collapsed.
  const [expandedContent, setExpandedContent] = useState<string | null>(null);
  const [measurement, setMeasurement] = useState<{ content: string; lines: number; height: number; overflow: boolean } | null>(null);
  const lines = Math.max(1, maxLines);
  const isExpanded = expandedContent === content;
  const measured = measurement?.content === content && measurement.lines === lines ? measurement : null;
  const isLongContent = measured?.overflow ?? (content.length > maxLength || content.split('\n').length > lines);

  useLayoutEffect(() => {
    const text = textRef.current;
    if (!text) return;
    const measure = () => {
      // Measure the full paragraph inside the clipped wrapper, not a substring.
      // Hidden panels are remeasured by ResizeObserver when made visible.
      if (!text.clientWidth || !text.scrollHeight) return;
      const lineHeight = parseFloat(getComputedStyle(text).lineHeight) || 24.375;
      const height = lineHeight * lines;
      const overflow = text.scrollHeight > height + 1;
      setMeasurement(previous => previous?.content === content && previous.lines === lines
        && previous.height === height && previous.overflow === overflow
        ? previous : { content, lines, height, overflow });
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(text);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [content, lines, renderText]);

  return (
    <div className={cn('min-w-0', className)}>
      <div
        id={id}
        className="overflow-hidden text-[15px]"
        style={!isExpanded ? { maxHeight: measured ? `${measured.height}px` : `${lines * 1.625}em` } : undefined}
      >
        <p ref={textRef} className="whitespace-pre-wrap break-words text-[15px] leading-relaxed select-text cursor-text [overflow-wrap:anywhere]">
          {(renderText || linkifyText)(content)}
        </p>
      </div>
      {isLongContent && (
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={id}
          onClick={event => {
            event.stopPropagation();
            setExpandedContent(isExpanded ? null : content);
          }}
          className="min-h-[44px] py-1 text-[15px] font-semibold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm select-none touch-manipulation"
        >
          {!isExpanded && <span aria-hidden="true">… </span>}
          {isExpanded ? t('seeLess') : t('seeMore')}
        </button>
      )}
    </div>
  );
};
