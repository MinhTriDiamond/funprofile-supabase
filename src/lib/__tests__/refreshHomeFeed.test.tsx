/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider, useInfiniteQuery} from '@tanstack/react-query';
import type {ReactNode} from 'react';
import {refreshHomeFeed} from '../refreshHomeFeed';
afterEach(cleanup);
function setup(fail=false){
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 client.setQueryData(['feed-posts','owner'],{pages:[{items:['old-first'],cursor:'old-2'},{items:['old-second'],cursor:'old-3'},{items:['old-third'],cursor:null}],pageParams:[null,'old-2','old-3']});
 client.setQueryData(['feed-posts','other'],{pages:[{items:['other']}],pageParams:[null]});
 const fetch=vi.fn(async({pageParam}:{pageParam:unknown})=>{if(fail)throw new Error('offline');return {items:['fresh-first'],cursor:'fresh-2'};});
 const wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
 const hook=renderHook(()=>useInfiniteQuery({queryKey:['feed-posts','owner'],queryFn:fetch,initialPageParam:null,getNextPageParam:(page)=>page.cursor,staleTime:Infinity}),{wrapper});
 return {client,fetch,...hook};
}
it('returns to a fresh first page without downloading previously loaded pages or resetting another user',async()=>{
 const {client,result,fetch}=setup();
 await act(async()=>{await refreshHomeFeed(client,'owner');});
 await waitFor(()=>expect(result.current.data?.pages[0].items).toEqual(['fresh-first']));
 expect(fetch).toHaveBeenCalledTimes(1);expect(fetch.mock.calls[0][0].pageParam).toBeNull();
 expect(result.current.data?.pages).toHaveLength(1);expect(result.current.data?.pageParams).toEqual([null]);
 expect(client.getQueryData(['feed-posts','other'])).toEqual({pages:[{items:['other']}],pageParams:[null]});
});
it('preserves cached first-page content when refreshing fails',async()=>{
 const {client,result}=setup(true);
 await act(async()=>{await refreshHomeFeed(client,'owner');});
 await waitFor(()=>expect(result.current.isError).toBe(true));
 expect(result.current.data?.pages[0].items).toEqual(['old-first']);
});
