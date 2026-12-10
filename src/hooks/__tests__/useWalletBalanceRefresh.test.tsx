/** @vitest-environment jsdom */
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {act, cleanup, renderHook} from '@testing-library/react';
import {useState, type ReactNode} from 'react';
import {QueryClient, QueryClientProvider, useQuery, focusManager} from '@tanstack/react-query';
import {useWalletBalanceRefresh, walletBalanceQuery, WALLET_BALANCE_REFRESH_MS} from '../useWalletBalanceRefresh';
const clients:QueryClient[]=[];
beforeEach(()=>{vi.useFakeTimers();focusManager.setFocused(true);Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});});
afterEach(()=>{cleanup();clients.forEach(c=>c.clear());clients.length=0;vi.useRealTimers();focusManager.setFocused(undefined);});
async function tick(ms=1){await act(async()=>{await vi.advanceTimersByTimeAsync(ms);});}
function setup(open=true){
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});clients.push(client);
 let balance=6221812990719798000n;
 const read=vi.fn(async()=>balance);
 const wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
 const hook=renderHook(({enabled,address})=>{
   const query=useQuery({queryKey:['test-wallet-balance',address],queryFn:read,...walletBalanceQuery(enabled)});
   useWalletBalanceRefresh(enabled,query.refetch);
   const [draft,setDraft]=useState('Happy birthday');
   return {balance:query.data,draft,setDraft};
 },{initialProps:{enabled:open,address:'owner'},wrapper});
 return {...hook,read,deposit:()=>{balance=106221812990719798000n;}};
}
it('refreshes an incoming 100 USDT while the form stays open, retaining its draft',async()=>{
 const h=setup();await tick(10);expect(h.result.current.balance).toBe(6221812990719798000n);
 h.deposit();await tick(WALLET_BALANCE_REFRESH_MS+10);
 expect(h.result.current.balance).toBe(106221812990719798000n);expect(h.result.current.draft).toBe('Happy birthday');
});
it('refetches on reopening even when a cached balance exists',async()=>{
 const h=setup();await tick(10);h.rerender({enabled:false,address:'owner'});h.deposit();
 await tick(WALLET_BALANCE_REFRESH_MS+10);expect(h.read).toHaveBeenCalledTimes(1);
 h.rerender({enabled:true,address:'owner'});await tick(10);expect(h.result.current.balance).toBe(106221812990719798000n);
});
it('does not poll in the background and catches up on return',async()=>{
 const h=setup();await tick(10);h.deposit();
 act(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});focusManager.setFocused(false);document.dispatchEvent(new Event('visibilitychange'));});
 await tick(WALLET_BALANCE_REFRESH_MS*2);expect(h.read).toHaveBeenCalledTimes(1);
 act(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});focusManager.setFocused(true);document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));});
 await tick(250);expect(h.result.current.balance).toBe(106221812990719798000n);
});
it('coalesces focus/pageshow events and cleans listeners when closed',async()=>{
 const h=setup();await tick(10);h.deposit();
 act(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('pageshow'));});
 await tick(250);expect(h.read).toHaveBeenCalledTimes(2);
 h.rerender({enabled:false,address:'owner'});
 act(()=>{window.dispatchEvent(new Event('focus'));});await tick(250);expect(h.read).toHaveBeenCalledTimes(2);
});
it('does not show the previous wallet balance after switching addresses',async()=>{
 const h=setup();await tick(10);h.deposit();h.rerender({enabled:true,address:'other'});
 expect(h.result.current.balance).not.toBe(6221812990719798000n);await tick(10);expect(h.result.current.balance).toBe(106221812990719798000n);
});
