// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CollapsibleGiftMessage, expandGiftMessagesForCapture } from '../CollapsibleGiftMessage';
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({t:(key:string)=>key})}));
let resized:()=>void;
beforeEach(()=>{
 vi.stubGlobal('ResizeObserver',class{constructor(cb:()=>void){resized=cb;}observe(){}disconnect(){}});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
const message='**Chúc mừng!**\n\n'+('Bình an ❤️ _hạnh phúc_\n'.repeat(18))+'https://fun.rich/\n0x'+'a'.repeat(64);
it('starts collapsed, expands/collapses with the full formatting and safe text intact',()=>{
 const clicked=vi.fn();const{container}=render(<div onClick={clicked}><CollapsibleGiftMessage message={message+'\n<script>evil()</script>'}/></div>);
 const button=screen.getByRole('button',{name:'giftMessageShowMore'});
 const text=container.querySelector('[data-gift-message-preview]') as HTMLElement;
 const original=text.textContent;
 expect(button.getAttribute('aria-expanded')).toBe('false');expect(button.getAttribute('aria-controls')).toBe(text.id);
 expect(text.style.maxHeight).toBe('12.5em');expect(text.querySelector('strong')?.textContent).toBe('Chúc mừng!');expect(text.querySelector('em')?.textContent).toBe('hạnh phúc');expect(text.querySelector('script')).toBeNull();
 fireEvent.click(button);expect(clicked).not.toHaveBeenCalled();expect(button.getAttribute('aria-expanded')).toBe('true');expect(text.style.maxHeight).toBe('');expect(text.textContent).toBe(original);
 fireEvent.click(screen.getByRole('button',{name:'giftMessageShowLess'}));expect(text.style.maxHeight).toBe('12.5em');expect(text.textContent).toBe(original);
});
it('does not show a toggle for a short message',()=>{
 render(<CollapsibleGiftMessage message="Chúc bình an ❤️"/>);expect(screen.queryByRole('button')).toBeNull();
});
it('remeasures actual lines on resize, including short text wrapping on a narrow card',()=>{
 vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(100);
 let height=200;vi.spyOn(HTMLElement.prototype,'scrollHeight','get').mockImplementation(()=>height);
 vi.spyOn(window,'getComputedStyle').mockReturnValue({lineHeight:'20px'} as CSSStyleDeclaration);
 const{container}=render(<CollapsibleGiftMessage message="Một câu ngắn nhưng nhiều dòng khi khung hẹp"/>);
 expect(screen.getByRole('button')).toBeTruthy();expect((container.querySelector('[data-gift-message-preview]') as HTMLElement).style.maxHeight).toBe('160px');
 vi.stubGlobal('innerHeight',667);act(()=>window.dispatchEvent(new Event('resize')));
 expect((container.querySelector('[data-gift-message-preview]') as HTMLElement).style.maxHeight).toBe('120px');
 height=40;act(()=>resized());expect(screen.queryByRole('button')).toBeNull();
});
it('resets expansion when message or receipt key changes',()=>{
 const{rerender}=render(<CollapsibleGiftMessage key="a" message={message}/>);fireEvent.click(screen.getByRole('button'));
 rerender(<CollapsibleGiftMessage key="a" message={message+'new'}/>);expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('false');
 fireEvent.click(screen.getByRole('button'));rerender(<CollapsibleGiftMessage key="b" message={message+'new'}/>);expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('false');
});
it('expands screenshot clone only and hides toggle without mutating the live receipt',()=>{
 const{container}=render(<CollapsibleGiftMessage message={message}/>);const clone=container.cloneNode(true) as HTMLElement;
 expandGiftMessagesForCapture(clone);
 expect((clone.querySelector('[data-gift-message-preview]') as HTMLElement).style.maxHeight).toBe('none');expect((clone.querySelector('button') as HTMLElement).style.display).toBe('none');
 expect((container.querySelector('[data-gift-message-preview]') as HTMLElement).style.maxHeight).toBe('12.5em');expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('false');expect(clone.textContent).toBe(container.textContent);
});
it('caps expanded height with internal scroll when the receipt must fit the screen',()=>{
 const{container}=render(<CollapsibleGiftMessage message={message} expandedMaxHeight="34dvh"/>);
 const text=container.querySelector('[data-gift-message-preview]') as HTMLElement;
 fireEvent.click(screen.getByRole('button',{name:'giftMessageShowMore'}));
 expect(text.style.maxHeight).toBe('34dvh');expect(text.style.overflowY).toBe('auto');
 fireEvent.click(screen.getByRole('button',{name:'giftMessageShowLess'}));
 expect(text.style.maxHeight).toBe('12.5em');
});
it('shows maximum greeting lines with inline Xem them at the end of the last line',()=>{
 const{container}=render(<CollapsibleGiftMessage message={message} previewLines={13} inlineToggle/>);
 const text=container.querySelector('[data-gift-message-preview]') as HTMLElement;
 expect(text.style.maxHeight).toBe('20.3125em');
 const button=screen.getByRole('button',{name:/giftMessageShowMore/});
 expect(button.textContent).toContain('▼');expect(button.className).toContain('absolute');
 fireEvent.click(button);
 expect(screen.getByRole('button',{name:/giftMessageShowLess/}).textContent).toContain('▲');
});
it('still shows Xem them when a short screen caps the greeting below the preview lines',()=>{
 vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(500);
 vi.spyOn(HTMLElement.prototype,'scrollHeight','get').mockReturnValue(200);
 vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(80);
 vi.spyOn(window,'getComputedStyle').mockReturnValue({lineHeight:'20px'} as CSSStyleDeclaration);
 render(<CollapsibleGiftMessage message="Lời chúc mười dòng bị màn hình thấp cắt còn bốn dòng" previewLines={13} inlineToggle/>);
 expect(screen.getByRole('button',{name:/giftMessageShowMore/})).toBeTruthy();
});
