/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {useRef} from 'react';
import {MemoryRouter, useNavigate, useLocation} from 'react-router-dom';
import {useHomeButtonRefresh} from '../useHomeButtonRefresh';
const m=vi.hoisted(()=>({refresh:vi.fn(async()=>{}),scroll:vi.fn()}));
vi.mock('@/lib/refreshHomeFeed',()=>({refreshHomeFeed:m.refresh}));
vi.mock('@tanstack/react-query',()=>({useQueryClient:()=>client}));
const client={};
function Page(){const ref=useRef<HTMLElement | null>(null);const busy=useHomeButtonRefresh(ref,'owner');const navigate=useNavigate();const location=useLocation();return <><main ref={node=>{ref.current=node;if(node)node.scrollTo=m.scroll;}} data-busy={busy}/><span>{location.pathname}</span><button onClick={()=>navigate('/',{replace:location.pathname==='/',state:{refreshHome:true}})}>Home</button><button onClick={()=>navigate(-1)}>Back</button></>;}
afterEach(()=>{cleanup();vi.clearAllMocks();});
it.each(['/','/profile/owner'])('refreshes and scrolls when Home is tapped from %s',async(path)=>{
 render(<MemoryRouter initialEntries={[path]}><Page/></MemoryRouter>);
 expect(m.refresh).not.toHaveBeenCalled();fireEvent.click(screen.getByText('Home'));
 await waitFor(()=>expect(m.refresh).toHaveBeenCalledTimes(1));expect(m.scroll).toHaveBeenCalledWith({top:0,left:0,behavior:'auto'});
 expect(m.refresh).toHaveBeenCalledWith(client,'owner');
});
it('does not refresh on Back to an earlier Home request',()=>{
 render(<MemoryRouter initialEntries={[{pathname:'/',state:{refreshHome:true}},'/profile/owner']} initialIndex={1}><Page/></MemoryRouter>);
 fireEvent.click(screen.getByText('Back'));expect(screen.getByText('/')).toBeTruthy();expect(m.refresh).not.toHaveBeenCalled();
});
it('coalesces repeated taps while a refresh is running but still scrolls to top',async()=>{
 let finish!:()=>void;m.refresh.mockImplementationOnce(()=>new Promise<void>(resolve=>{finish=resolve;}));
 render(<MemoryRouter initialEntries={['/']}><Page/></MemoryRouter>);
 fireEvent.click(screen.getByText('Home'));fireEvent.click(screen.getByText('Home'));
 expect(m.refresh).toHaveBeenCalledTimes(1);expect(m.scroll).toHaveBeenCalledTimes(2);
 await act(async()=>{finish();});
 fireEvent.click(screen.getByText('Home'));await waitFor(()=>expect(m.refresh).toHaveBeenCalledTimes(2));
});
