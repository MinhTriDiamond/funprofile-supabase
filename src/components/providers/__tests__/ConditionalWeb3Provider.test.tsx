/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {act, cleanup, render, screen} from '@testing-library/react';
import {MemoryRouter, useNavigate} from 'react-router-dom';
import type {ComponentType, ReactNode} from 'react';
const m=vi.hoisted(()=>({resolve:null as null|((v:{default:ComponentType<{children:ReactNode}>})=>void)}));
vi.mock('@/lib/appUpdateRecovery',async()=>{const {lazy}=await import('react');return {lazyNamedWithChunkRecovery:()=>lazy(()=>new Promise(resolve=>{m.resolve=resolve;}))};});
vi.mock('@/lib/rescueMode',()=>({isWeb3Rescued:()=>false}));
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({tDynamic:(v:{en:string})=>v.en})}));
import {ConditionalWeb3Provider} from '../ConditionalWeb3Provider';
afterEach(cleanup);
it('does not mount Wallet consumers while the Web3 provider is still loading',async()=>{
 const mounted=vi.fn();const Child=()=>{mounted();return <div>Wallet ready</div>;};
 render(<MemoryRouter initialEntries={['/wallet']}><ConditionalWeb3Provider><Child/></ConditionalWeb3Provider></MemoryRouter>);
 expect(screen.getByText('Loading wallet tools…')).toBeTruthy();expect(mounted).not.toHaveBeenCalled();
 await act(async()=>{m.resolve?.({default:({children})=><>{children}</>});});
 expect(screen.getByText('Wallet ready')).toBeTruthy();expect(mounted).toHaveBeenCalledTimes(1);
});


it('mounts profile children once and keeps the provider latched across routes',async()=>{
 const mounted=vi.fn();
 const Child=()=>{mounted();const navigate=useNavigate();return <button onClick={()=>navigate('/chat/123')}>Profile ready</button>;};
 render(<MemoryRouter initialEntries={['/angelaivan']}><ConditionalWeb3Provider><Child/></ConditionalWeb3Provider></MemoryRouter>);
 expect(screen.queryByText('Profile ready')).toBeNull();
 expect(mounted).not.toHaveBeenCalled();
 await act(async()=>{m.resolve?.({default:({children})=><>{children}</>});});
 expect(screen.getByText('Profile ready')).toBeTruthy();
 expect(mounted).toHaveBeenCalledTimes(1);
 await act(async()=>{screen.getByText('Profile ready').click();});
 expect(screen.getByText('Profile ready')).toBeTruthy();
 expect(mounted).toHaveBeenCalledTimes(1);
});
