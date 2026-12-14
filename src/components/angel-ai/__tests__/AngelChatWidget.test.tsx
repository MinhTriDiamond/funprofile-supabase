// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AngelChatWidget } from '../AngelChatWidget';
const state=vi.hoisted(()=>({send:vi.fn()}));
vi.mock('@/hooks/useAngelChat',()=>({useAngelChat:()=>({messages:[],sendMessage:state.send,isLoading:false,clearMessages:vi.fn(),cancelRequest:vi.fn()})}));
vi.mock('../AngelMessage',()=>({AngelMessage:()=>null}));
vi.mock('@/components/ui/scroll-area',()=>({ScrollArea:({children}:{children:React.ReactNode})=><div>{children}</div>}));
beforeEach(()=>{state.send.mockReset();state.send.mockResolvedValue(false);Element.prototype.scrollIntoView=vi.fn();});afterEach(cleanup);
it('restores a failed question in the input so the user can retry without retyping',async()=>{
 render(<AngelChatWidget isOpen onClose={()=>{}}/>);const input=screen.getByPlaceholderText('Nhắn tin cho ANGEL AI...');fireEvent.change(input,{target:{value:'Câu hỏi cần giữ'}});fireEvent.click(screen.getByRole('button',{name:'Gửi câu hỏi'}));await waitFor(()=>expect((input as HTMLTextAreaElement).value).toBe('Câu hỏi cần giữ'));expect(state.send).toHaveBeenCalledTimes(1);
});
it('never overwrites a newer draft when an earlier request fails',async()=>{
 let finish!:(value:boolean)=>void;state.send.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));render(<AngelChatWidget isOpen onClose={()=>{}}/>);const input=screen.getByPlaceholderText('Nhắn tin cho ANGEL AI...');fireEvent.change(input,{target:{value:'Old'}});fireEvent.click(screen.getByRole('button',{name:'Gửi câu hỏi'}));fireEvent.change(input,{target:{value:'New draft'}});finish(false);await waitFor(()=>expect((input as HTMLTextAreaElement).value).toBe('New draft'));
});
it('does not send Enter during IME composition or Shift+Enter',()=>{
 render(<AngelChatWidget isOpen onClose={()=>{}}/>);const input=screen.getByPlaceholderText('Nhắn tin cho ANGEL AI...');fireEvent.change(input,{target:{value:'Tiếng Việt'}});fireEvent.keyDown(input,{key:'Enter',isComposing:true});fireEvent.keyDown(input,{key:'Enter',shiftKey:true});expect(state.send).not.toHaveBeenCalled();
});
