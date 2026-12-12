// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PostPreviewFrame } from '../PostPreviewFrame';
let observer:ResizeObserverCallback;
beforeEach(()=>{
 vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(390);
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(){return {height:this.hasAttribute('data-post-preview-media')?800:1000,width:390} as DOMRect;});
 vi.stubGlobal('innerWidth',390);vi.stubGlobal('innerHeight',844);
 vi.stubGlobal('ResizeObserver',class{constructor(cb:ResizeObserverCallback){observer=cb;}observe(){}disconnect(){}});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('reserves space for full card chrome plus mobile navigation',()=>{
 const {container}=render(<PostPreviewFrame><header>Author</header><div data-post-preview-media>Media</div><footer>Actions</footer></PostPreviewFrame>);
 expect((container.firstChild as HTMLElement).style.getPropertyValue('--post-preview-media-height')).toBe('464px');
});
it('remeasures viewport and never enlarges beyond 520px',()=>{
 const {container}=render(<PostPreviewFrame><div data-post-preview-media>Media</div></PostPreviewFrame>);
 act(()=>{vi.stubGlobal('innerHeight',1400);observer([],{} as ResizeObserver);});
 expect((container.firstChild as HTMLElement).style.getPropertyValue('--post-preview-media-height')).toBe('520px');
});
it('does not shrink media as a user deliberately expands the caption',()=>{
 const {container}=render(<PostPreviewFrame><button aria-expanded="true">Thu gọn</button><div data-post-preview-media>Media</div></PostPreviewFrame>);
 expect((container.firstChild as HTMLElement).style.getPropertyValue('--post-preview-media-height')).toBe('');
});
