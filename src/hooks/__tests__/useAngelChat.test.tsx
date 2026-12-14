// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAngelChat } from '../useAngelChat';
const state=vi.hoisted(()=>({session:{access_token:'test-token'} as {access_token:string}|null,toast:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:vi.fn(async()=>({data:{session:state.session}}))}}}));
vi.mock('sonner',()=>({toast:{error:state.toast}}));
const sse=(text:string)=>new Response(text,{headers:{'Content-Type':'text/event-stream'}});
beforeEach(()=>{state.session={access_token:'test-token'};state.toast.mockClear();vi.stubGlobal('fetch',vi.fn());});
afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('sends one authenticated request and accumulates SSE deltas',async()=>{
 vi.mocked(fetch).mockResolvedValue(sse('data:{"content":"Xin "}\r\n\r\ndata: {"choices":[{"delta":{"content":"chào ❤️"}}]}\n\ndata:[DONE]'));
 const{result}=renderHook(()=>useAngelChat());let sent=false;await act(async()=>{sent=await result.current.sendMessage('  Xin chào  ');});expect(sent).toBe(true);expect(result.current.messages).toEqual([{role:'user',content:'Xin chào'},{role:'assistant',content:'Xin chào ❤️'}]);expect(result.current.isLoading).toBe(false);
 expect(new Headers(vi.mocked(fetch).mock.calls[0][1]?.headers).get('authorization')).toBe('Bearer test-token');
});
it('keeps a failed question recoverable and does not label service failures as invalid user API keys',async()=>{
 vi.mocked(fetch).mockResolvedValue(Response.json({error:'An unexpected error occurred'},{status:503}));
 const{result}=renderHook(()=>useAngelChat());let sent=true;await act(async()=>{sent=await result.current.sendMessage('My question');});expect(sent).toBe(false);expect(result.current.messages).toEqual([]);expect(state.toast).toHaveBeenCalledWith(expect.stringContaining('tạm gián đoạn'));expect(fetch).toHaveBeenCalledTimes(1);
});
it('requires user login, never uses the public key as a user JWT',async()=>{
 state.session=null;const{result}=renderHook(()=>useAngelChat());await act(async()=>{expect(await result.current.sendMessage('Question')).toBe(false);});expect(fetch).not.toHaveBeenCalled();expect(state.toast).toHaveBeenCalledWith(expect.stringContaining('đăng nhập'));
});
it('guards duplicate sends in the same tick',async()=>{
 let finish!:(r:Response)=>void;vi.mocked(fetch).mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const{result}=renderHook(()=>useAngelChat());let pending!:Promise<boolean>;
 act(()=>{pending=result.current.sendMessage('one');void result.current.sendMessage('two');});await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(1));await act(async()=>{finish(sse('data:{"content":"answer"}\n\n'));await pending;});expect(result.current.messages[0].content).toBe('one');
});
it('clear aborts old work and late chunks cannot resurrect cleared messages',async()=>{
 let push!:ReadableStreamDefaultController<Uint8Array>;vi.mocked(fetch).mockResolvedValue(new Response(new ReadableStream({start(controller){push=controller;}}),{headers:{'Content-Type':'text/event-stream'}}));const{result}=renderHook(()=>useAngelChat());let pending!:Promise<boolean>;
 act(()=>{pending=result.current.sendMessage('Question');});await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(1));act(()=>result.current.clearMessages());await act(async()=>{push.enqueue(new TextEncoder().encode('data:{"content":"late"}\n\n'));await pending;});expect(result.current.messages).toEqual([]);expect(result.current.isLoading).toBe(false);expect(state.toast).not.toHaveBeenCalled();
});
it('rejects empty/error streams instead of silently losing the question',async()=>{
 for(const payload of ['data:[DONE]\n\n','data:{"error":"failure"}\n\n']){vi.mocked(fetch).mockResolvedValue(sse(payload));const{result,unmount}=renderHook(()=>useAngelChat());await act(async()=>{expect(await result.current.sendMessage('Question')).toBe(false);});expect(result.current.messages).toEqual([]);unmount();}
});
it('times out a stalled request and releases loading with the question recoverable',async()=>{
 vi.useFakeTimers();vi.mocked(fetch).mockImplementation((_url,init)=>new Promise((_resolve,reject)=>{init?.signal?.addEventListener('abort',()=>reject(init.signal!.reason),{once:true});}));const{result}=renderHook(()=>useAngelChat());let pending!:Promise<boolean>;
 act(()=>{pending=result.current.sendMessage('Question');});await act(async()=>{await vi.advanceTimersByTimeAsync(0);});await act(async()=>{await vi.advanceTimersByTimeAsync(60000);expect(await pending).toBe(false);});expect(result.current.isLoading).toBe(false);expect(state.toast).toHaveBeenCalledWith(expect.stringContaining('quá lâu'));vi.useRealTimers();
});
