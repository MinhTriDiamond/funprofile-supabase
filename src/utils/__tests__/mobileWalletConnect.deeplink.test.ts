/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {getMetaMaskDeepLink, getTrustWalletDeepLink, getBitgetDeepLink} from '../mobileWalletConnect';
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
it('keeps Trust and Bitget links unchanged',()=>{
 device(android);const target=encodeURIComponent('https://fun.rich/wallet?tab=assets#receive');
 expect(getTrustWalletDeepLink()).toBe(`https://link.trustwallet.com/open_url?coin_id=20000714&url=${target}`);
 expect(getBitgetDeepLink()).toBe(`https://bkcode.vip/kLine?url=${target}`);
});
it('returns empty during server-side rendering',()=>{vi.stubGlobal('window',undefined);expect(getMetaMaskDeepLink()).toBe('');});
