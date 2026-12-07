import { Fragment } from 'react';

/** Render a small, text-only formatting subset. Raw HTML is always React-escaped. */
export function GiftMessageContent({ message, className = '' }: { message: string; className?: string }) {
  const parts = message.split(/(\*\*[^*\n]+\*\*|_[^_\n]+_)/g);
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
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
    if (!(node instanceof Element)) return '';
    const tag = node.tagName.toLowerCase();
    if (['script', 'style', 'iframe', 'object', 'img'].includes(tag)) return '';
    if (tag === 'br') return '\n';
    const text = Array.from(node.childNodes).map(walk).join('');
    const style = node instanceof HTMLElement ? node.style : null;
    if (style?.fontWeight === 'bold' || /^[6-9]00$/.test(style?.fontWeight || '')) return `**${text}**`;
    if (style?.fontStyle === 'italic') return `_${text}_`;
    if (tag === 'b' || tag === 'strong') return `**${text}**`;
    if (tag === 'i' || tag === 'em') return `_${text}_`;
    if (tag === 'li') return `• ${text}\n`;
    if (tag === 'p') return text + '\n\n';
    if (['div', 'blockquote', 'ul', 'ol'].includes(tag)) return text + '\n';
    return text;
  };
  return Array.from(doc.body.childNodes).map(walk).join('').replace(/\n{3,}/g, '\n\n').trim();
}
