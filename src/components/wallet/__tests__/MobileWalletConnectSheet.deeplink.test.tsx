/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {MobileWalletConnectSheet} from '../MobileWalletConnectSheet';
const m=vi.hoisted(()=>({injected:false,otherWallet:false}));
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({t:(key:string)=>key})}));
vi.mock('@/components/ui/drawer',()=>{
 const Part=({children}:{children:ReactNode})=><div>{children}</div>;
 return {Drawer:Part,DrawerContent:Part,DrawerDescription:Part,DrawerHeader:Part,DrawerTitle:Part};
});
vi.mock('@/utils/mobileWalletConnect',async original=>({
 ...await original<typeof import('@/utils/mobileWalletConnect')>(),
 getInjectedMobileBrowserType:()=>m.injected?'metamask':'unknown',
 isInjectedMobileBrowser:()=>m.injected,
 isTrustWalletMobileBrowser:()=>m.otherWallet,
 isBitgetMobileBrowser:()=>false,
}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();m.injected=false;m.otherWallet=false;});
it('renders a direct same-tab Android Intent link from the user tap',()=>{
 vi.stubGlobal('navigator',{userAgent:'Mozilla/5.0 Android Chrome Mobile'});
 const connect=vi.fn();render(<MobileWalletConnectSheet open onOpenChange={vi.fn()} onInjectedConnect={connect}/>);
 const link=screen.getByRole('link',{name:/authWalletOpenInMetaMask/}) as HTMLAnchorElement;
 expect(link.getAttribute('href')).toMatch(/^intent:\/\/metamask.app.link\/dapp\//);
 expect(link.getAttribute('href')).toContain(';package=io.metamask;');expect(link.getAttribute('target')).toBeNull();
 link.addEventListener('click',e=>e.preventDefault());fireEvent.click(link);expect(connect).not.toHaveBeenCalled();
});
it('connects through the existing injected callback inside MetaMask without relaunching it',()=>{
 m.injected=true;const connect=vi.fn();render(<MobileWalletConnectSheet open onOpenChange={vi.fn()} onInjectedConnect={connect}/>);
 const event=new MouseEvent('click',{bubbles:true,cancelable:true});
 fireEvent(screen.getByRole('link',{name:/authWalletOpenInMetaMask/}),event);
 expect(event.defaultPrevented).toBe(true);expect(connect).toHaveBeenCalledTimes(1);
});

it('does not connect another wallet that also advertises isMetaMask',()=>{
 m.injected=true;m.otherWallet=true;const connect=vi.fn();
 render(<MobileWalletConnectSheet open onOpenChange={vi.fn()} onInjectedConnect={connect}/>);
 const link=screen.getByRole('link',{name:/authWalletOpenInMetaMask/});
 link.addEventListener('click',e=>e.preventDefault());fireEvent.click(link);
 expect(connect).not.toHaveBeenCalled();
});
