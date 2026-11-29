import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useLanguage } from '@/i18n/LanguageContext';

export function PostCommentSpotlight({ open, onOpenChange, author, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  author: string;
  children: (body: HTMLDivElement | null, composer: HTMLDivElement | null) => ReactNode;
}) {
  const { t } = useLanguage();
  const [body, setBody] = useState<HTMLDivElement | null>(null);
  const [composer, setComposer] = useState<HTMLDivElement | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  // The retained subtree follows its original React ancestry. Use DOM containment
  // for outside events and native Tab wrapping after moving it into this dialog.
  useLayoutEffect(() => {
    const dialog = content.current;
    if (!open || !dialog) return;
    const wrapTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented) return;
      const controls = [...dialog.querySelectorAll<HTMLElement>('button,a[href],input,select,textarea,[tabindex]')]
        .filter(node => !node.hasAttribute('disabled') && node.tabIndex >= 0 && node.getClientRects().length > 0);
      const first = controls[0], last = controls[controls.length - 1];
      if (!first) { event.preventDefault(); title.current?.focus(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === title.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    dialog.addEventListener('keydown', wrapTab);
    return () => dialog.removeEventListener('keydown', wrapTab);
  }, [open, body]);
  useLayoutEffect(() => {
    if (!open || !body || !composer) return;
    const scroll = body.querySelector<HTMLElement>('[data-spotlight-scroll]');
    const comments = body.querySelector<HTMLElement>('[data-post-comments]');
    if (scroll && comments) {
      scroll.scrollTop += comments.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 80;
    }
  }, [open, body, composer]);
  return <>
    <div onFocusCapture={(event) => { if (!open) opener.current = event.target as HTMLElement; }}
      onPointerDownCapture={(event) => {
        if (!open && event.target instanceof Element) {
          const control = event.target.closest<HTMLElement>('button,a,input,textarea,[tabindex]');
          if (control) opener.current = control;
        }
      }}>
      {children(open ? body : null, open ? composer : null)}
    </div>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={content}
        onInteractOutside={(event) => {
          const target = event.detail.originalEvent.target;
          if (target instanceof Node && (content.current?.contains(target) ||
            (target instanceof Element && target.closest('[data-comment-media-picker]')))) event.preventDefault();
        }}
        className="post-comment-spotlight inset-0 flex h-[100dvh] max-h-[100dvh] flex-col gap-0 rounded-none border-0 p-0 pb-0 overflow-hidden sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:h-[90dvh] sm:max-h-[90dvh] sm:w-[min(760px,calc(100vw-48px))] sm:max-w-none sm:rounded-2xl sm:p-0 sm:pb-0 sm:overflow-hidden"
        overlayClassName="bg-background/70 backdrop-blur-sm"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          // Avoid opening the mobile keyboard before the user can read the post.
          title.current?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const element = opener.current;
          requestAnimationFrame(() => { if (element?.isConnected) element.focus({ preventScroll: true }); });
        }}
      >
        <DialogHeader className="shrink-0 border-b border-border bg-card px-5 py-5 pr-14">
          <DialogTitle ref={title} tabIndex={-1} className="text-center text-lg outline-none sm:text-xl">
            {t('postSpotlightTitle', { name: author })}
          </DialogTitle>
          <DialogDescription className="sr-only">{t('postSpotlightDescription')}</DialogDescription>
        </DialogHeader>
        <div ref={setBody} className="min-h-0 flex-1 overflow-hidden" />
        <div ref={setComposer} className="shrink-0 border-t border-border bg-card px-3 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-5" />
      </DialogContent>
    </Dialog>
  </>;
}
