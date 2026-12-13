// @vitest-environment jsdom
import { lazy } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LazyCreatePost } from '../LazyCreatePost';
const state=vi.hoisted(()=>({imports:vi.fn(),canCreate:true,loading:false}));
vi.mock('@/lib/appUpdateRecovery',()=>({lazyNamedWithChunkRecovery:(factory:()=>Promise<Record<string,unknown>>,name:string)=>lazy(async()=>{state.imports();const m=await factory();return{default:m[name] as React.ComponentType<any>};})}));
vi.mock('../FacebookCreatePost',()=>({CreatePost:({initialAction}:{initialAction:string})=><div>composer:{initialAction}</div>}));
vi.mock('@/hooks/useCurrentUser',()=>({useCurrentUser:()=>({userId:'user',isLoading:false})}));
vi.mock('@/hooks/useAccountCapabilities',()=>({useAccountCapabilities:()=>({canCreatePost:state.canCreate,isLoading:state.loading})}));
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({t:(key:string)=>key})}));
vi.mock('@/components/live/LiveAvatarBadge',()=>({LiveAvatarBadge:()=>null}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{channel:()=>({on(){return this;},subscribe(){return this;}}),removeChannel:vi.fn(),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null}),single:async()=>({data:null})})})})}}));
function setup(){return render(<MemoryRouter><Routes><Route path="/" element={<LazyCreatePost/>}/><Route path="/live/setup" element={<p>Webcam setup</p>}/><Route path="/live/obs" element={<p>OBS setup</p>}/></Routes></MemoryRouter>);}
beforeEach(()=>{state.imports.mockClear();state.canCreate=true;state.loading=false;});afterEach(()=>{cleanup();vi.useRealTimers();});
it('opens webcam LIVE without requesting CreatePost and navigates to setup',()=>{
 setup();fireEvent.click(screen.getByRole('button',{name:'Live/Video'}));
 expect(screen.getByRole('dialog')).toBeTruthy();expect(state.imports).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Bắt đầu Webcam Live'}));expect(screen.getByText('Webcam setup')).toBeTruthy();
});
it('opens OBS without loading the composer',()=>{
 setup();fireEvent.click(screen.getByRole('button',{name:'Live/Video'}));
 fireEvent.click(screen.getByText('Phần mềm phát trực tiếp'));
 fireEvent.click(screen.getByRole('button',{name:'Tiếp tục với phần mềm phát'}));
 expect(screen.getByText('OBS setup')).toBeTruthy();expect(state.imports).not.toHaveBeenCalled();
});
it('closing LIVE leaves the feed composer available and does not download it in idle',async()=>{
 vi.useFakeTimers();setup();fireEvent.click(screen.getByRole('button',{name:'Live/Video'}));
 fireEvent.keyDown(screen.getByRole('dialog'),{key:'Escape'});
 await act(async()=>{vi.advanceTimersByTime(10000);});
 expect(screen.queryByRole('dialog')).toBeNull();expect(state.imports).not.toHaveBeenCalled();vi.useRealTimers();
});
it('keeps restricted/loading accounts out of the LIVE dialog',()=>{
 state.canCreate=false;const{rerender}=setup();fireEvent.click(screen.getByRole('button',{name:'Live/Video'}));
 expect(screen.queryByRole('dialog')).toBeNull();expect(screen.getByRole('link').getAttribute('href')).toBe('/settings/security');
 state.loading=true;rerender(<MemoryRouter><LazyCreatePost/></MemoryRouter>);fireEvent.click(screen.getByRole('button',{name:'Live/Video'}));
 expect(screen.getByRole('status')).toBeTruthy();expect(screen.queryByRole('dialog')).toBeNull();
});
it('still loads the composer on explicit photo intent',async()=>{
 setup();fireEvent.click(screen.getByRole('button',{name:'lcpPhoto'}));
 expect(await screen.findByText('composer:media')).toBeTruthy();expect(state.imports).toHaveBeenCalledTimes(1);
});
