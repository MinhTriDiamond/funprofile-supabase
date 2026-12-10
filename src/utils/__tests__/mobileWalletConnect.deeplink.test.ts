/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {getMetaMaskDeepLink, getTrustWalletDeepLink, getBitgetDeepLink, getInjectedMobileBrowserType, getWalletAppLinks} from '../mobileWalletConnect';
const android='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1';
function device(ua:string,path='/wallet?tab=assets#receive'){
 vi.stubGlobal('navigator',{userAgent:ua});
 vi.stubGlobal('window',{location:new URL(`https://fun.rich${path}`)});
}
afterEach(()=>vi.unstubAllGlobals());
it.each(['/wallet','/auth?redirect=%2Fwallet','/profile/user?gift=1#message','/wallet?next=%2Fprofile%2Fuser&label=a%20b#receive'])('targets MetaMask with the complete DApp URL %s',path=>{
 device(android,path);const link=getMetaMaskDeepLink();
 const marker=link.lastIndexOf('#Intent;');
 expect(link.slice(0,marker)).toBe(`intent://metamask.app.link/dapp/fun.rich${path}`);
 expect(link.slice(marker)).toContain(';scheme=https;package=io.metamask;');
 const fallback=link.match(/S.browser_fallback_url=([^;]+);end$/)?.[1];
 expect(decodeURIComponent(fallback!)).toBe(`https://link.metamask.io/dapp/fun.rich${path}`);
});
it('keeps the existing iPhone universal link',()=>{
 device(iphone);expect(getMetaMaskDeepLink()).toBe('https://metamask.app.link/dapp/fun.rich/wallet?tab=assets#receive');
});
it('does not use Android Intent on desktop',()=>{
 device('Mozilla/5.0 (Macintosh; Intel Mac OS X)');expect(getMetaMaskDeepLink()).toMatch(/^https:\/\/metamask.app.link\/dapp\//);
});
it.each([['Trust',getTrustWalletDeepLink,'com.wallet.crypto.trustapp','trust'],['Bitget',getBitgetDeepLink,'com.bitkeep.wallet','https']] as const)('opens %s DApp on Android with a complete encoded URL and official fallback',(_name,getLink,pkg,scheme)=>{
 device(android);const link=getLink();const end=link.lastIndexOf('#Intent;');
 expect(link.slice(end)).toContain(`scheme=${scheme};package=${pkg};`);
 const prefix=scheme==='trust'?'trust:':'https:';
 const target=new URL(link.slice(0,end).replace('intent:',prefix));
 expect(target.searchParams.get('url')).toBe('https://fun.rich/wallet?tab=assets#receive');
 const fallback=decodeURIComponent(link.match(/S.browser_fallback_url=([^;]+);end$/)![1]);
 const fallbackUrl=new URL(fallback);
 expect(fallbackUrl.searchParams.get('url')).toBe('https://fun.rich/wallet?tab=assets#receive');
 expect(fallbackUrl.hostname).toBe(_name==='Trust'?'link.trustwallet.com':'bkcode.vip');
 if(_name==='Trust')expect(target.searchParams.get('coin_id')).toBe('20000714');
 else {expect(target.searchParams.get('action')).toBe('dapp');expect(target.pathname).not.toBe('/kLine');}
});
it.each([['Trust',getTrustWalletDeepLink],['Bitget',getBitgetDeepLink]] as const)('uses the official %s universal link on iPhone',(_name,getLink)=>{
 device(iphone,'/auth?redirect=%2Fwallet&label=a%20b#login');const target=new URL(getLink());
 expect(target.protocol).toBe('https:');expect(target.hostname).toBe(_name==='Trust'?'link.trustwallet.com':'bkcode.vip');
 expect(target.searchParams.get('url')).toBe('https://fun.rich/auth?redirect=%2Fwallet&label=a%20b#login');
 if(_name==='Bitget')expect(target.searchParams.get('action')).toBe('dapp');
});
it.each([{isMetaMask:true,isTrust:true},{isMetaMask:true,isTrustWallet:true},{isMetaMask:true,isBitKeep:true},{isMetaMask:true,isBitget:true}])('prefers specific wallet flags over isMetaMask: %o',provider=>{
 device(android);Object.assign(window,{ethereum:provider});
 expect(getInjectedMobileBrowserType()).toBe('isTrust' in provider||'isTrustWallet' in provider?'trustwallet':'bitget');
});
it('uses the verified Bitget package and official download fallback',()=>{
 expect(getWalletAppLinks().bitget.android).toContain('id=com.bitkeep.wallet');
 expect(getWalletAppLinks().bitget.ios).toBe('https://web3.bitget.com/en/wallet-download');
});
it('returns empty during server-side rendering',()=>{vi.stubGlobal('window',undefined);expect(getMetaMaskDeepLink()).toBe('');expect(getTrustWalletDeepLink()).toBe('');expect(getBitgetDeepLink()).toBe('');});
