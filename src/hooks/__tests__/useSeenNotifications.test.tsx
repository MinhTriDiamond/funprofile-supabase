/** @vitest-environment jsdom */
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {act, cleanup, render} from '@testing-library/react';
import {useRef} from 'react';
import {useSeenNotifications} from '../useSeenNotifications';
let intersect: (entries: Partial<IntersectionObserverEntry>[])=>void;
const mark=vi.fn(async(_ids:string[])=>true);
function List(){const ref=useRef<HTMLDivElement>(null);useSeenNotifications(ref,'list',true,mark);return <div ref={ref}><div data-unread-notification="visible">One</div><div data-unread-notification="unseen">Two</div></div>;}
beforeEach(()=>{
 vi.useFakeTimers();
 vi.stubGlobal('IntersectionObserver',class {constructor(cb:typeof intersect){intersect=cb;} observe(){} unobserve(){} disconnect(){}});
 Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});
});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();vi.clearAllMocks();});
it('marks only rows visible for a second, never rows outside the viewport',async()=>{
 const {container}=render(<List/>);const row=container.querySelector('[data-unread-notification="visible"]')!;
 act(()=>{intersect([{target:row,isIntersecting:true,intersectionRatio:1}]);});
 await act(async()=>{vi.advanceTimersByTime(999);});expect(mark).not.toHaveBeenCalled();
 await act(async()=>{vi.advanceTimersByTime(101);});expect(mark).toHaveBeenCalledWith(['visible']);
});
it('does not count a fast scroll past a notification as read',async()=>{
 const {container}=render(<List/>);const row=container.querySelector('[data-unread-notification]')!;
 act(()=>{intersect([{target:row,isIntersecting:true,intersectionRatio:1}]);vi.advanceTimersByTime(300);intersect([{target:row,isIntersecting:false,intersectionRatio:0}]);});
 await act(async()=>{vi.advanceTimersByTime(2000);});expect(mark).not.toHaveBeenCalled();
});
it('cancels marking when the app is backgrounded or the list closes',async()=>{
 const {container,unmount}=render(<List/>);const row=container.querySelector('[data-unread-notification]')!;
 act(()=>{intersect([{target:row,isIntersecting:true,intersectionRatio:1}]);Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
 await act(async()=>{vi.advanceTimersByTime(2000);});expect(mark).not.toHaveBeenCalled();unmount();
});
