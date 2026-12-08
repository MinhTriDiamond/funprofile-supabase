/** @vitest-environment jsdom */
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ReactNode} from 'react';
import {useNotificationReadState} from '../useNotificationReadState';
const m=vi.hoisted(()=>({count:150,error:null as unknown,filters:[] as unknown[][],ids:[] as string[],on:vi.fn((_event:string,_callback:()=>void)=>vi.fn()),toast:vi.fn()}));
vi.mock('@/services/notificationService',()=>({useNotificationService:()=>({on:m.on})}));
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({tDynamic:translate})}));
function translate(v:{en:string}){return v.en;}
vi.mock('sonner',()=>({toast:{error:m.toast}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>({
 select:()=>{const q:any={eq:()=>q,then:(resolve:any)=>Promise.resolve({count:m.count,error:null}).then(resolve)};return q;},
 update:()=>{const q:any={eq:(...args:unknown[])=>{m.filters.push(args);return q;},in:(_key:string,ids:string[])=>{m.ids=ids;return q;},then:(resolve:any)=>{if(!m.error)m.count=m.ids.length?m.count-m.ids.length:0;return Promise.resolve({error:m.error}).then(resolve);}};return q;},
})}}));
function setup(uid='owner'){
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 const wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
 return {client,...renderHook(({id})=>useNotificationReadState(id),{initialProps:{id:uid},wrapper})};
}
beforeEach(()=>{m.count=150;m.error=null;m.filters=[];m.ids=[];});
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('counts the full unread history, not a limited preview list; marks all old items read',async()=>{
 const {result}=setup();await waitFor(()=>expect(result.current.unreadCount).toBe(150));
 await act(async()=>{expect(await result.current.markRead()).toBe(true);});
 await waitFor(()=>expect(result.current.unreadCount).toBe(0));expect(m.filters).toContainEqual(['user_id','owner']);expect(m.filters).toContainEqual(['read',false]);
});
it('marks only viewed IDs and refetches the exact count without realtime',async()=>{
 const {result}=setup();await waitFor(()=>expect(result.current.unreadCount).toBe(150));
 await act(async()=>{await result.current.markRead(['one','two']);});
 expect(m.ids).toEqual(['one','two']);await waitFor(()=>expect(result.current.unreadCount).toBe(148));
});
it('does not clear the badge when the database update fails',async()=>{
 const {result}=setup();await waitFor(()=>expect(result.current.unreadCount).toBe(150));m.error=new Error('offline');
 await act(async()=>{expect(await result.current.markRead()).toBe(false);});
 expect(result.current.unreadCount).toBe(150);expect(m.toast).toHaveBeenCalled();
});
it('does not carry the old account count to a new account',async()=>{
 const {result,rerender}=setup();await waitFor(()=>expect(result.current.unreadCount).toBe(150));
 m.count=2;rerender({id:'other'});await waitFor(()=>expect(result.current.unreadCount).toBe(2));
});
it('refreshes from the shared realtime update event',async()=>{
 const {result}=setup();await waitFor(()=>expect(result.current.unreadCount).toBe(150));m.count=0;
 act(()=>{const callback=m.on.mock.calls.find(call=>call[0]==='update')?.[1];(callback as (()=>void)|undefined)?.();});
 await waitFor(()=>expect(result.current.unreadCount).toBe(0));
});
