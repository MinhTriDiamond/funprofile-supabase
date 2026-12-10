/** @vitest-environment jsdom */
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, useLocation, useNavigate} from 'react-router-dom';
import {LawOfLightGuard} from '../LawOfLightGuard';
const m=vi.hoisted(()=>({session:vi.fn(),profile:vi.fn(),signOut:vi.fn(async()=>({error:null})),listener:null as null|((event:string,session:any)=>void)}));
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({t:(key:string)=>key,tDynamic:(v:{en:string})=>v.en})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:m.session,signOut:m.signOut,onAuthStateChange:(callback:typeof m.listener)=>{m.listener=callback;return {data:{subscription:{unsubscribe:vi.fn()}}};}},from:()=>({select:()=>({eq:()=>({abortSignal:()=>({maybeSingle:m.profile})})})})}}));
const user=(id='owner')=>({data:{session:{user:{id}}},error:null});
const accepted={data:{law_of_light_accepted:true,is_banned:false},error:null};
function Content(){const l=useLocation();const navigate=useNavigate();return <><span>Page {l.pathname}</span><button onClick={()=>navigate('/wallet')}>Wallet</button></>;}
function open(path='/wallet'){render(<MemoryRouter initialEntries={[path]}><LawOfLightGuard><Content/></LawOfLightGuard></MemoryRouter>);}
async function tick(ms=1){await act(async()=>{await vi.advanceTimersByTimeAsync(ms);});}
beforeEach(()=>{vi.useFakeTimers();const values=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value),removeItem:(key:string)=>values.delete(key)});m.session.mockResolvedValue(user());m.profile.mockResolvedValue(accepted);});
afterEach(()=>{cleanup();vi.clearAllTimers();vi.useRealTimers();vi.clearAllMocks();vi.unstubAllGlobals();});
it('allows a verified accepted user to open Wallet',async()=>{open();await tick();expect(screen.getByText('Page /wallet')).toBeTruthy();});
it('shows retry after a stalled session without granting access',async()=>{
 m.session.mockImplementation(()=>new Promise(()=>{}));open();expect(screen.getByText('authChecking')).toBeTruthy();await tick(8001);
 expect(screen.getByRole('alert')).toBeTruthy();expect(screen.queryByText('Page /wallet')).toBeNull();
 expect(screen.queryByText('authChecking')).toBeNull();expect(m.signOut).not.toHaveBeenCalled();
});
it('can retry successfully without clearing login or wallet storage',async()=>{
 localStorage.setItem('wallet-session','keep');m.session.mockImplementation(()=>new Promise(()=>{}));open();await tick(8001);
 m.session.mockResolvedValue(user());fireEvent.click(screen.getByText('Try again'));await tick();
 expect(screen.getByText('Page /wallet')).toBeTruthy();expect(localStorage.getItem('wallet-session')).toBe('keep');
});
it('ignores a late successful profile response after timeout',async()=>{
 let resolve!:(data:typeof accepted)=>void;m.profile.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));open();await tick(8001);
 await act(async()=>{resolve(accepted);});expect(screen.getByRole('alert')).toBeTruthy();expect(screen.queryByText('Page /wallet')).toBeNull();
});
it('keeps verification failures closed and lets the user reach public sign-in',async()=>{
 m.profile.mockResolvedValue({data:null,error:new Error('offline')});open();await tick(1500);
 expect(screen.getByRole('alert')).toBeTruthy();expect(screen.queryByText('Page /wallet')).toBeNull();
 fireEvent.click(screen.getByText('Open sign-in page'));await tick();expect(screen.getByText('Page /auth')).toBeTruthy();
});
it('does not run SDK calls synchronously within an auth event callback',async()=>{
 open();await tick();const count=m.session.mock.calls.length;
 act(()=>{m.listener?.('SIGNED_IN',{user:{id:'owner'}});});expect(m.session).toHaveBeenCalledTimes(count);
 await tick();expect(m.session.mock.calls.length).toBeGreaterThan(count);
});
it('blocks a banned user even if signOut never resolves',async()=>{
 m.profile.mockResolvedValue({data:{law_of_light_accepted:true,is_banned:true},error:null});m.signOut.mockImplementationOnce(()=>new Promise(()=>{}));open();await tick();
 expect(screen.getByText('authBanned')).toBeTruthy();expect(screen.queryByText('Page /wallet')).toBeNull();
});
it('redirects a user who has not accepted the law to the acceptance page',async()=>{
 m.profile.mockResolvedValue({data:{law_of_light_accepted:false,is_banned:false},error:null});open();await tick();
 expect(screen.getByText('Page /law-of-light')).toBeTruthy();expect(screen.queryByText('Page /wallet')).toBeNull();
});
it('does not re-check an accepted user merely when navigating to Wallet',async()=>{
 open('/');await tick();const count=m.profile.mock.calls.length;fireEvent.click(screen.getByText('Wallet'));await tick();
 expect(screen.getByText('Page /wallet')).toBeTruthy();expect(m.profile).toHaveBeenCalledTimes(count);
});

it('does not let an old account response grant access after an account switch',async()=>{
 let resolve!:(data:typeof accepted)=>void;m.profile.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));open();await tick();
 m.session.mockResolvedValue(user('other'));m.profile.mockResolvedValue({data:{law_of_light_accepted:false,is_banned:false},error:null});
 act(()=>{m.listener?.('SIGNED_IN',{user:{id:'other'}});});await tick();
 await act(async()=>{resolve(accepted);});expect(screen.queryByText('Page /wallet')).toBeNull();expect(screen.getByText('Page /law-of-light')).toBeTruthy();
});

it('allows public browsing without a session',async()=>{
 m.session.mockResolvedValue({data:{session:null},error:null});open('/');await tick();
 expect(screen.getByText('Page /')).toBeTruthy();expect(m.profile).not.toHaveBeenCalled();
});
it('redirects a guest away from protected administration',async()=>{
 m.session.mockResolvedValue({data:{session:null},error:null});open('/admin');await tick();
 expect(screen.getByText('Page /auth')).toBeTruthy();expect(screen.queryByText('Page /admin')).toBeNull();
});
