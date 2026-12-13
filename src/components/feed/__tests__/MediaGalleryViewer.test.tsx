// @vitest-environment jsdom
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MediaGalleryViewer } from '../MediaGalleryViewer';
import { MediaGrid } from '../MediaGrid';
import { PostMediaViewerContext } from '../PostMediaViewerContext';
vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string, values?: { index: number }) => key + (values ? ` ${values.index}` : '') }) }));
vi.mock('@/lib/appUpdateRecovery', () => ({ lazyNamedWithChunkRecovery: () => () => <video data-testid="special-video" /> }));
vi.mock('../OptimizedPostVideoPlayer', () => ({ OptimizedPostVideoPlayer: ({src}: {src:string}) => <video src={src} /> }));
vi.mock('@/components/ui/SocialVideoPlayer', () => ({ SocialVideoPlayer: ({children}: {children:React.ReactNode}) => <div>{children}</div> }));
vi.mock('../FeedVideoPlayer', () => ({ FeedVideoPlayer: ({src,onOpenViewer}: {src:string;onOpenViewer:()=>void}) => <button onClick={onOpenViewer} aria-label="expand-video"><video src={src}/></button> }));
vi.mock('@/components/ui/LazyImage', () => ({ LazyImage: ({src,alt}: {src:string;alt:string}) => <img src={src} alt={alt} /> }));
const media = [ {url:'/one.png',type:'image' as const}, {url:'/two.mp4',type:'video' as const}, {url:'/three.png',type:'image' as const} ];
let pause:ReturnType<typeof vi.spyOn>;
beforeEach(() => { pause=vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{}); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function Gallery({ initial=0, details=true }: {initial?:number;details?:boolean}) {
 const [index,setIndex]=useState(initial),[open,setOpen]=useState(true);
 const content=<MediaGalleryViewer media={media} isOpen={open} currentIndex={index} onClose={()=>setOpen(false)} onPrev={()=>setIndex(i=>(i+2)%3)} onNext={()=>setIndex(i=>(i+1)%3)} setIndex={setIndex}/>;
 return details ? <PostMediaViewerContext.Provider value={{onOpenChange:()=>{}, renderDetails:()=> <><p>Original post</p><textarea aria-label="comment" /></>}}>{content}</PostMediaViewerContext.Provider> : content;
}
it('opens the selected video with its post and moves between mixed media',()=>{
 render(<Gallery initial={1}/>);
 expect(document.querySelector('video')?.getAttribute('src')).toBe('/two.mp4');
 expect(screen.getByText('Original post')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'mdgNextMedia'}));
 expect(document.querySelector('img')?.getAttribute('src')).toBe('/three.png');
 expect(pause).toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'mdgPreviousMedia'}));
 expect(document.querySelector('video')).toBeTruthy();
});
it('arrow keys wrap but never navigate while typing a comment',()=>{
 render(<Gallery/>);
 fireEvent.keyDown(screen.getByRole('dialog'),{key:'ArrowLeft'});
 expect(document.querySelector('img')?.getAttribute('src')).toBe('/three.png');
 fireEvent.keyDown(screen.getByRole('textbox'),{key:'ArrowRight'});
 expect(document.querySelector('img')?.getAttribute('src')).toBe('/three.png');
 fireEvent.keyDown(screen.getByRole('dialog'),{key:'ArrowRight'});
 expect(document.querySelector('img')?.getAttribute('src')).toBe('/one.png');
});
it('swipes on images but does not hijack a video seek gesture',()=>{
 render(<Gallery/>);
 let stage=screen.getByTestId('media-viewer-stage');
 fireEvent.touchStart(stage,{touches:[{clientX:250,clientY:150}],targetTouches:[{clientX:250,clientY:150}],changedTouches:[{clientX:250,clientY:150}]});
 fireEvent.touchEnd(stage,{changedTouches:[{clientX:50,clientY:150}]});
 const video=document.querySelector('video')!;
 fireEvent.touchStart(video,{touches:[{clientX:250,clientY:150}],targetTouches:[{clientX:250,clientY:150}],changedTouches:[{clientX:250,clientY:150}]});
 fireEvent.touchEnd(video,{changedTouches:[{clientX:50,clientY:150}]});
 expect(document.querySelector('video')).toBe(video);
});
it('closes with Escape and pauses the active video',()=>{
 render(<Gallery initial={1}/>);
 fireEvent.keyDown(screen.getByRole('dialog'),{key:'Escape'});
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(pause).toHaveBeenCalled();
});
it('stops a feed video that tries to resume behind the open viewer',()=>{
 const background=document.createElement('video');document.body.append(background);
 render(<Gallery/>);
 act(()=>background.dispatchEvent(new Event('play')));
 expect(pause).toHaveBeenCalled(); background.remove();
});
it('opens the exact clicked tile and supports single-video expand',()=>{
 const open=vi.fn();const {unmount}=render(<PostMediaViewerContext.Provider value={{onOpenChange:open,renderDetails:()=> <p>Details</p>}}><MediaGrid media={media}/></PostMediaViewerContext.Provider>);
 fireEvent.click(screen.getByRole('button',{name:'expand-video'}));
 expect(document.querySelector('[data-testid="media-viewer-stage"] video')?.getAttribute('src')).toBe('/two.mp4');
 expect(open).toHaveBeenLastCalledWith(true);unmount();
 render(<MediaGrid media={[media[1]]}/>);
 fireEvent.click(screen.getByRole('button',{name:'expand-video'}));
 expect(screen.getByRole('dialog')).toBeTruthy();
});
