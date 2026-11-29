import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Move one existing subtree between feed and dialog without mounting another player/subscription. */
export function RetainedPostContent({ target, children, fillTarget = false, reserveSpace = true }: {
  target: HTMLElement | null;
  children: ReactNode;
  fillTarget?: boolean;
  reserveSpace?: boolean;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const [host] = useState(() => {
    const node = document.createElement('div');
    node.className = 'flow-root';
    return node;
  });
  useLayoutEffect(() => {
    const home = anchor.current;
    if (!home) return;
    if (target && reserveSpace) home.style.minHeight = `${host.getBoundingClientRect().height}px`;
    else home.style.minHeight = '';
    host.style.height = target && fillTarget ? '100%' : '';
    (target || home).appendChild(host);
  }, [host, target, fillTarget, reserveSpace]);
  useLayoutEffect(() => () => { host.remove(); }, [host]);
  return <><div ref={anchor} className="flow-root" />{createPortal(children, host)}</>;
}
