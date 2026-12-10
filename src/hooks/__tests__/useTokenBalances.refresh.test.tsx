/** @vitest-environment jsdom */
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {act, cleanup, renderHook} from '@testing-library/react';
import {QueryClient, QueryClientProvider, focusManager} from '@tanstack/react-query';
import type {ReactNode} from 'react';
import {useTokenBalances} from '../useTokenBalances';
const m=vi.hoisted(()=>({raw:6221812990719798000n,addresses:[] as string[],connected:'0x0000000000000000000000000000000000000001' as `0x${string}`}));
const customTokens:any[]=[];
vi.mock('../useTokenPrices',()=>({useTokenPrices:()=>({data:{USDT:{usd:1}},isLoading:false})}));
vi.mock('../useCustomTokens',()=>({CUSTOM_TOKEN_CHAIN_ID:56,useCustomTokens:()=>({data:customTokens,refetch:vi.fn(),isLoading:false})}));
vi.mock('wagmi',async()=>{
 const {useQuery}=await import('@tanstack/react-query');
 return {
  useAccount:()=>({address:m.connected,isConnected:true,chainId:56}),
  useBalance:(o:any)=>useQuery({queryKey:['native',o.address,o.chainId],queryFn:async()=>({formatted:'1'}),...o.query}),
  useReadContract:(o:any)=>useQuery({queryKey:['erc20',o.address,o.args,o.chainId],queryFn:async()=>{m.addresses.push(o.args[0]);return m.raw;},...o.query}),
  useReadContracts:(o:any)=>useQuery({queryKey:['custom',o.contracts],queryFn:async()=>[],...o.query}),
 };
});
let client:QueryClient;
beforeEach(()=>{vi.useFakeTimers();focusManager.setFocused(true);Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});m.raw=6221812990719798000n;m.addresses=[];client=new QueryClient({defaultOptions:{queries:{retry:false}}});});
afterEach(()=>{cleanup();client.clear();vi.useRealTimers();focusManager.setFocused(undefined);});
async function tick(ms=10){await act(async()=>{await vi.advanceTimersByTimeAsync(ms);});}
const wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
it('updates the Wallet USDT balance after an incoming deposit using the active wallet address',async()=>{
 const active='0x00000000000000000000000000000000000000AB' as `0x${string}`;
 const {result}=renderHook(()=>useTokenBalances({customAddress:active}),{wrapper});await tick();
 expect(result.current.tokens.find(t=>t.symbol==='USDT')!.balance).toBeLessThan(7);
 expect(m.addresses.every(address=>address===active.toLowerCase())).toBe(true);
 m.raw=106221812990719798000n;await tick(15_010);
 expect(result.current.tokens.find(t=>t.symbol==='USDT')!.balance).toBeGreaterThan(106);
});
it('keeps closed dialog balances idle and reads them freshly when enabled',async()=>{
 const {result,rerender}=renderHook(({enabled})=>useTokenBalances({enabled}),{initialProps:{enabled:false},wrapper});
 await tick(30_010);expect(m.addresses).toHaveLength(0);
 m.raw=106221812990719798000n;rerender({enabled:true});await tick();
 expect(result.current.tokens.find(t=>t.symbol==='USDT')!.balance).toBeGreaterThan(106);
});
