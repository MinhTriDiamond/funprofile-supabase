/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { PostCommentSpotlight } from '../PostCommentSpotlight';
import { RetainedPostContent } from '../RetainedPostContent';
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({t:(key:string,p?:{name:string})=>key==='postSpotlightTitle'?`Bài viết của ${p?.name}`:'Nội dung bài viết và bình luận'})}));
afterEach(()=>{ cleanup(); vi.restoreAllMocks(); });
const mounted=vi.fn(),unmounted=vi.fn();
function Player(){useEffect(()=>{mounted();return()=>unmounted();},[]);return <video aria-label="video bài viết" src="recording.mp4"/>;}
function Harness(){
 const [open,setOpen]=useState(false);const [draft,setDraft]=useState('');
 return <PostCommentSpotlight open={open} onOpenChange={setOpen} author="Quang Vũ">
 {(body,composer)=><RetainedPostContent target={body} fillTarget><article>
  <Player/><button onClick={()=>setOpen(true)}>Bình luận</button>
  <RetainedPostContent target={composer}><textarea aria-label="Bình luận đang viết" value={draft} onChange={e=>setDraft(e.target.value)}/></RetainedPostContent>
 </article></RetainedPostContent>}
 </PostCommentSpotlight>;
}
describe('post comment spotlight',()=>{
 it('moves one existing player and composer, retains draft and restores the opener on close',async()=>{
  mounted.mockClear();unmounted.mockClear();render(<Harness/>);
  const player=screen.getByLabelText('video bài viết');const input=screen.getByLabelText('Bình luận đang viết') as HTMLTextAreaElement;
  fireEvent.change(input,{target:{value:'Đang viết dở'}});
  const button=screen.getByText('Bình luận');button.focus();fireEvent.click(button);
  expect(screen.getByRole('dialog').contains(player)).toBe(true);
  expect(screen.getByRole('dialog').contains(input)).toBe(true);
  expect(document.querySelectorAll('video').length).toBe(1);
  expect(mounted).toHaveBeenCalledTimes(1);expect(unmounted).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Close'}));
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByLabelText('video bài viết')).toBe(player);
  expect((screen.getByLabelText('Bình luận đang viết') as HTMLTextAreaElement).value).toBe('Đang viết dở');
  await waitFor(()=>expect(document.activeElement).toBe(button));
  expect(unmounted).not.toHaveBeenCalled();
 });
 it('provides a named modal and closes with Escape without losing the underlying subtree',async()=>{
  render(<Harness/>);fireEvent.click(screen.getByText('Bình luận'));
  const dialog=screen.getByRole('dialog',{name:'Bài viết của Quang Vũ'});
  expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
  fireEvent.keyDown(dialog,{key:'Escape',code:'Escape'});
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  expect(document.querySelectorAll('video').length).toBe(1);
 });
 it('keeps the dialog open when interacting with the moved composer and wraps Tab in the dialog',async()=>{
  vi.spyOn(HTMLElement.prototype,'getClientRects').mockReturnValue([{width:100,height:30}] as unknown as DOMRectList);
  render(<Harness/>);fireEvent.click(screen.getByText('Bình luận'));
  const input=screen.getByLabelText('Bình luận đang viết');
  await new Promise(resolve=>setTimeout(resolve,10));
  fireEvent.pointerDown(input,{pointerType:'mouse',button:0});input.focus();
  fireEvent.change(input,{target:{value:'Vẫn trong hộp bài viết'}});
  expect(screen.getByRole('dialog').contains(input)).toBe(true);
  const close=screen.getByRole('button',{name:'Close'});close.focus();
  fireEvent.keyDown(close,{key:'Tab'});
  expect(document.activeElement).toBe(screen.getByText('Bình luận'));
 });

});
