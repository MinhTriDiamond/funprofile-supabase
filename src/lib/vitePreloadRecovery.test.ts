// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { handleVitePreloadError } from './vitePreloadRecovery';
it('preserves the original Vite rejection instead of resolving an undefined module',()=>{
 const cause=new TypeError('Failed to fetch dynamically imported module: /assets/CreatePost-old.js');
 const event=Object.assign(new Event('vite:preloadError',{cancelable:true}),{payload:cause});
 const recover=vi.fn();handleVitePreloadError(event,recover);
 expect(recover).toHaveBeenCalledWith(cause);
 expect(event.defaultPrevented).toBe(false);
 // This is Vite's contract: cancellation swallows the rejection.
 const finish=()=>{if(!event.defaultPrevented)throw cause;};
 expect(finish).toThrow(cause);
});
it('retains a fallback diagnostic when an event has no payload',()=>{
 const recover=vi.fn(),event=new Event('vite:preloadError',{cancelable:true});
 handleVitePreloadError(event,recover);
 expect(recover).toHaveBeenCalledWith('vite:preloadError');expect(event.defaultPrevented).toBe(false);
});
