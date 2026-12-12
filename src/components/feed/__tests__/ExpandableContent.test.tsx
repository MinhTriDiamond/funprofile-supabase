// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpandableContent } from '../ExpandableContent';
vi.mock('@/i18n/LanguageContext', () => ({useLanguage:()=>({t:(key:string)=>({seeMore:'Xem thêm',seeLess:'Thu gọn'}[key] || key)})}));
let width=320, height=200;
let resize: ResizeObserverCallback;
const oldWidth=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'clientWidth');
const oldHeight=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'scrollHeight');
beforeEach(()=>{
 width=320;height=200;
 Object.defineProperty(HTMLElement.prototype,'clientWidth',{configurable:true,get:()=>width});
 Object.defineProperty(HTMLElement.prototype,'scrollHeight',{configurable:true,get:()=>height});
 vi.stubGlobal('ResizeObserver',class {constructor(cb:ResizeObserverCallback){resize=cb;} observe(){} disconnect(){} });
});
afterEach(()=>{
 cleanup();vi.unstubAllGlobals();
 if(oldWidth)Object.defineProperty(HTMLElement.prototype,'clientWidth',oldWidth);else delete (HTMLElement.prototype as unknown as {clientWidth?:number}).clientWidth;
 if(oldHeight)Object.defineProperty(HTMLElement.prototype,'scrollHeight',oldHeight);else delete (HTMLElement.prototype as unknown as {scrollHeight?:number}).scrollHeight;
});
describe('Post text preview',()=>{
 it('collapses by rendered lines even for fewer than 300 characters',()=>{
  render(<ExpandableContent content="Nội dung ngắn nhưng xuống dòng trên điện thoại" maxLines={3} />);
  const button=screen.getByRole('button',{name:'Xem thêm'});
  expect(button.getAttribute('aria-expanded')).toBe('false');
  const text=document.getElementById(button.getAttribute('aria-controls')!)!;
  expect(text.style.maxHeight).not.toBe('');
  fireEvent.click(button);expect(button.getAttribute('aria-expanded')).toBe('true');expect(text.style.maxHeight).toBe('');
  fireEvent.click(button);expect(button.textContent).toContain('Xem thêm');expect(text.style.maxHeight).not.toBe('');
 });
 it('keeps the full original text, paragraphs, emoji and URL intact',()=>{
  const url='https://example.com/'+ 'long-link/'.repeat(40);
  const content='Cha và con ❤️\n\n'+url+'\nKết thúc';
  render(<ExpandableContent content={content} maxLength={10} />);
  expect(document.querySelector('p')?.textContent).toBe(content);
  expect(screen.getByRole('link').getAttribute('href')).toBe(url);
  fireEvent.click(screen.getByRole('button',{name:'Xem thêm'}));
  expect(document.querySelector('p')?.textContent).toBe(content);
 });
 it('does not offer expansion for text that actually fits, even above fallback character count',()=>{
  height=24;render(<ExpandableContent content={'a'.repeat(301)} />);
  expect(screen.queryByRole('button')).toBeNull();
 });
 it('remeasures when the card width changes or a hidden tab becomes visible',()=>{
  width=0;const view=render(<ExpandableContent content="Bài ngắn" maxLines={3} />);
  expect(screen.queryByRole('button')).toBeNull();
  act(()=>{width=320;height=200;resize([],{} as ResizeObserver);});
  expect(screen.getByRole('button')).toBeTruthy();
  act(()=>{width=900;height=24;resize([],{} as ResizeObserver);});
  expect(screen.queryByRole('button')).toBeNull();view.unmount();
 });
 it('starts collapsed for changed content and does not bubble toggles or submit forms',()=>{
  const click=vi.fn(),submit=vi.fn();
  const view=render(<form onSubmit={submit}><div onClick={click}><ExpandableContent content="Bài một" /></div></form>);
  fireEvent.click(screen.getByRole('button'));expect(click).not.toHaveBeenCalled();expect(submit).not.toHaveBeenCalled();
  view.rerender(<ExpandableContent content="Bài hai" />);
  expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('false');
 });
 it('supports rich renderers without cutting their source',()=>{
  const content='**Nội dung đậm và dài**';
  const renderer=vi.fn((text:string)=><strong>{text}</strong>);
  render(<ExpandableContent content={content} maxLength={4} renderText={renderer} />);
  expect(renderer).toHaveBeenLastCalledWith(content);expect(document.querySelector('strong')?.textContent).toBe(content);
 });
});
