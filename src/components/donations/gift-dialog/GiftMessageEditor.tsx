import { GiftMessageContent, giftClipboardText } from '../GiftMessageContent';
import { type ClipboardEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmojiPicker } from '@/components/feed/EmojiPicker';
import { useLanguage } from '@/i18n/LanguageContext';

interface Props {
  value: string;
  onChange: (value: string) => void;
  onEmojiSelect: (emoji: string) => void;
}

export function GiftMessageEditor({ value, onChange, onEmojiSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const { tDynamic } = useLanguage();
  const label = tDynamic({ vi: 'Lời nhắn', en: 'Message' });
  const expandLabel = tDynamic({ vi: 'Mở rộng soạn lời nhắn', en: 'Expand message editor' });
  const placeholder = tDynamic({ vi: 'Nhập lời nhắn của bạn...', en: 'Write your message...' });
  const count = tDynamic({ vi: `${Array.from(value).length} ký tự`, en: `${Array.from(value).length} characters` });
  const paste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const html = event.clipboardData.getData('text/html');
    if (!html || !/(<(strong|b|em|i)(\s|>)|font-weight\s*:|font-style\s*:)/i.test(html)) return;
    const text = giftClipboardText(html);
    if (!text) return;
    event.preventDefault();
    const element = event.currentTarget;
    const start = element.selectionStart, end = element.selectionEnd;
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => { element.selectionStart = element.selectionEnd = start + text.length; });
  };
  useLayoutEffect(() => {
    const element = input.current;
    if (!element || expanded) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [value, expanded]);
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label htmlFor={id} className="text-sm font-medium text-muted-foreground">{label}</label>
      <Button ref={expandButton} type="button" variant="ghost" size="sm" className="gap-2" onClick={() => setExpanded(true)}>
        <Maximize2 className="h-4 w-4" />{expandLabel}
      </Button>
    </div>
    {!expanded && <div className="relative">
      <Textarea ref={input} id={id} value={value} onPaste={paste} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        rows={5} className="min-h-36 max-h-[45dvh] resize-y pr-12 leading-relaxed" />
      <div className="absolute bottom-2 right-2"><EmojiPicker onEmojiSelect={onEmojiSelect} /></div>
    </div>}
    <details className="rounded-lg border border-border p-3">
      <summary className="cursor-pointer text-sm font-medium">{tDynamic({ vi: 'Xem trước lời nhắn', en: 'Preview message' })}</summary>
      <p className="my-2 text-xs text-muted-foreground">{tDynamic({ vi: 'Giữ xuống dòng; dùng **chữ đậm** và _chữ nghiêng_.', en: 'Line breaks are preserved; use **bold** and _italic_.' })}</p>
      <GiftMessageContent message={value} className="max-h-64 overflow-y-auto text-sm" />
    </details>
    <p className="text-right text-xs text-muted-foreground">{count}</p>
    <Dialog open={expanded} onOpenChange={setExpanded}>
      <DialogContent className="inset-0 flex h-[100dvh] max-h-[100dvh] flex-col gap-3 rounded-none overflow-hidden sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[calc(100vw-3rem)] sm:h-[80dvh] sm:max-h-[85dvh] sm:max-w-3xl sm:rounded-2xl"
        onCloseAutoFocus={event => { event.preventDefault(); expandButton.current?.focus({ preventScroll: true }); }}>
        <DialogHeader className="shrink-0 pr-10">
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>{tDynamic({ vi: 'Thoải mái viết lời chúc. Nội dung được giữ khi quay lại phần tặng quà.', en: 'Take your time writing. Your message stays when you return to the gift form.' })}</DialogDescription>
        </DialogHeader>
        <div className="relative min-h-0 flex-1">
          <Textarea id={id} aria-label={label} value={value} onPaste={paste} onChange={e => onChange(e.target.value)} placeholder={placeholder}
            className="h-full min-h-0 resize-none pr-12 text-base leading-relaxed" />
          <div className="absolute bottom-2 right-2"><EmojiPicker onEmojiSelect={onEmojiSelect} /></div>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">{count}</p>
          <Button type="button" onClick={() => setExpanded(false)}>{tDynamic({ vi: 'Xong', en: 'Done' })}</Button>
        </div>
      </DialogContent>
    </Dialog>
  </div>;
}
