import { Fragment } from 'react';

/**
 * Hide internal Lucky Envelope round codes from people-facing text.
 * The stored message is unchanged, so payment/request matching keeps its code;
 * only the title and blessing are displayed.
 */
export function displayGiftMessage(message: string): string {
  return message
    .replace(/^🧧 Bao Lì Xì Yêu Thương · Yêu cầu mở bao · Đợt [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:\s*/i, '🧧 Bao Lì Xì Yêu Thương: ')
    .replace(/^🧧 Bao Lì Xì Yêu Thương · (?:Trang chủ|Nhóm LoveHUB|Chọn người nhận) · Đợt [0-9a-f]{8}:\s*/i, '🧧 Bao Lì Xì Yêu Thương: ')
    .replace(/^🧧 Bao Lì Xì tự động qua hộp:\s*/i, '🧧 Bao Lì Xì Yêu Thương: ')
    .replace(/(🧧 Bao Lì Xì Yêu Thương)(?: · [^:\n]+)? · Đợt [0-9a-f-]{8,36}:\s*/i, '$1: ')
    .replace(/\s*\[(?:LE_REQ|LE_CANCEL):[^\]]+\]/g, '')
    .trimEnd();
}

/** Render a small, text-only formatting subset. Raw HTML is always React-escaped. */
export function GiftMessageContent({ message, className = '' }: { message: string; className?: string }) {
  const parts = displayGiftMessage(message).split(/(\*\*[^*\n]+\*\*|_[^_\n]+_)/g);
  return <div className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed ${className}`}>
    {parts.map((part, i) => part.startsWith('**') && part.endsWith('**')
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : part.startsWith('_') && part.endsWith('_') && part.length > 2
        ? <em key={i}>{part.slice(1, -1)}</em> : <Fragment key={i}>{part}</Fragment>)}
  </div>;
}

/** Read clipboard markup as inert text; only bold/italic and line structure survive. */
export function giftClipboardText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  // Apply emphasis per line: the renderer deliberately accepts inline markers only.
  const emphasize = (text: string, marker: string) => text.split('\n').map(line =>
    line.trim() && !(line.startsWith(marker) && line.endsWith(marker)) ? `${marker}${line}${marker}` : line).join('\n');
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
    if (!(node instanceof Element)) return '';
    const tag = node.tagName.toLowerCase();
    if (['script', 'style', 'iframe', 'object', 'img'].includes(tag)) return '';
    if (tag === 'br') return '\n';
    let text = Array.from(node.childNodes).map(walk).join('');
    const style = node instanceof HTMLElement ? node.style : null;
    if (tag === 'b' || tag === 'strong' || style?.fontWeight === 'bold' || /^[6-9]00$/.test(style?.fontWeight || '')) {
      text = emphasize(text, '**');
    }
    if (tag === 'i' || tag === 'em' || style?.fontStyle === 'italic') text = emphasize(text, '_');
    if (tag === 'li') return `• ${text}\n`;
    if (tag === 'p') return text + '\n\n';
    if (['div', 'blockquote', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre'].includes(tag)) return text + '\n';
    return text;
  };
  return Array.from(doc.body.childNodes).map(walk).join('').replace(/\n{3,}/g, '\n\n').trim();
}

/** Prefer clipboard structure, falling back to plain text if it retains more lines. */
export function giftClipboardMessage(html: string, plain: string): string {
  if (!html) return plain;
  const formatted = giftClipboardText(html);
  if (!formatted) return plain;
  const breaks = (text: string) => (text.match(/\r\n|[\n\r\u2028\u2029]/g) || []).length;
  return breaks(plain) > breaks(formatted) ? plain : formatted;
}
