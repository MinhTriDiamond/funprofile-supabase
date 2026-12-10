/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {MobileWalletConnectSheet} from '../MobileWalletConnectSheet';
const m=vi.hoisted(()=>({injected:false,otherWallet:false,bitget:false}));
const clipboard=vi.hoisted(()=>vi.fn(async()=>true));
vi.mock('@/utils/clipboard',()=>({copyToClipboard:clipboard}));
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({t:(key:string)=>key,tDynamic:(v:{vi:string})=>v.vi})}));
vi.mock('@/components/ui/drawer',()=>{
 const Part=({children}:{children:ReactNode})=><div>{children}</div>;
 return {Drawer:Part,DrawerContent:Part,DrawerDescription:Part,DrawerHeader:Part,DrawerTitle:Part};
});
vi.mock('@/utils/mobileWalletConnect',async original=>({
 ...await original<typeof import('@/utils/mobileWalletConnect')>(),
 getInjectedMobileBrowserType:()=>m.injected?'metamask':'unknown',
 isInjectedMobileBrowser:()=>m.injected,
 isTrustWalletMobileBrowser:()=>m.otherWallet,
 isBitgetMobileBrowser:()=>m.bitget,
}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();m.injected=false;m.otherWallet=false;m.bitget=false;});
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

it.each([['authWalletOpenInTrust','com.wallet.crypto.trustapp'],['authWalletOpenInBitget','com.bitkeep.wallet']])('renders same-tab Android link %s', (label,pkg)=>{
 vi.stubGlobal('navigator',{userAgent:'Android Chrome'});render(<MobileWalletConnectSheet open onOpenChange={vi.fn()}/>);
 const link=screen.getByRole('link',{name:new RegExp(label)});
 expect(link.getAttribute('href')).toMatch(/^intent:/);expect(link.getAttribute('href')).toContain(`package=${pkg};`);expect(link.getAttribute('target')).toBeNull();
});
it.each(['trust','bitget'])('connects the current %s injected wallet without relaunching',wallet=>{
 m.injected=true;m.otherWallet=wallet==='trust';m.bitget=wallet==='bitget';const connect=vi.fn();
 render(<MobileWalletConnectSheet open onOpenChange={vi.fn()} onInjectedConnect={connect}/>);
 const event=new MouseEvent('click',{bubbles:true,cancelable:true});
 fireEvent(screen.getByRole('link',{name:new RegExp(wallet==='trust'?'authWalletOpenInTrust':'authWalletOpenInBitget')}),event);
 expect(event.defaultPrevented).toBe(true);expect(connect).toHaveBeenCalledTimes(1);
});
it('keeps a manual copy-address fallback for wallet-side deep-link failures',async()=>{
 render(<MobileWalletConnectSheet open onOpenChange={vi.fn()}/>);
 fireEvent.click(screen.getByText('Ví chưa mở đúng trang?'));
 fireEvent.click(screen.getByRole('button',{name:'Sao chép địa chỉ FUN.Rich'}));
 expect(clipboard).toHaveBeenCalledWith(window.location.href);
 expect(screen.getByRole('link',{name:'Trust Wallet'}).getAttribute('href')).toBe('https://trustwallet.com/download');
});
