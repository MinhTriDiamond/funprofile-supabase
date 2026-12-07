/** @vitest-environment jsdom */
import {readFileSync} from 'node:fs';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';

const html = readFileSync('index.html', 'utf8');
const guard = html.match(/<script>\s*\/\/ Boot guard[\s\S]*?<\/script>/)![0].replace(/^<script>|<\/script>$/g, '');
let listeners: Record<string, (event: any) => void>;
let win: any;
let fetchEntry: ReturnType<typeof vi.fn>;
let entry: HTMLScriptElement;
function storage() {
  const values = new Map<string, string>();
  return {get length() {return values.size;}, key: (i: number) => [...values.keys()][i] ?? null,
    getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => {values.set(key, value);},
    removeItem: (key: string) => {values.delete(key);}, clear: () => values.clear()};
}
let localStore = storage(), sessionStore = storage();
function boot(navigatorValue = {}) {
  new Function('window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'caches', 'fetch', 'URL', guard)(
    win, document, navigatorValue, localStore, sessionStore, {keys: async () => []}, fetchEntry, URL,
  );
}
beforeEach(() => {
  vi.useFakeTimers();
  localStore = storage(); sessionStore = storage();
  document.body.innerHTML = '<div id="root">loading</div><script type="module" src="https://fun.rich/assets/index-test.js"></script>';
  entry = document.querySelector('script')!;
  listeners = {};
  win = {location: {href: 'https://fun.rich/?__fun_rescue=old', replace: vi.fn()}, setTimeout, clearTimeout, addEventListener: (name: string, listener: any) => {listeners[name] = listener;}, history: {replaceState: vi.fn()}};
  fetchEntry = vi.fn().mockResolvedValue({arrayBuffer: async () => new ArrayBuffer(0)});
});
afterEach(() => {vi.clearAllTimers(); vi.useRealTimers();});
it('refreshes failed entry HTTP cache, navigates once and preserves auth/wallet state', async () => {
  for (const key of ['wagmi.store', 'wc@2:session', 'walletconnect', '-walletlink', 'sb-auth-token', 'nav:stack']) localStore.setItem(key, 'keep');
  boot();
  listeners.error({target: entry});
  listeners.error({target: entry});
  await vi.advanceTimersByTimeAsync(0);
  expect(fetchEntry).toHaveBeenCalledWith(entry.src, {cache: 'reload', credentials: 'same-origin'});
  expect(win.location.replace).toHaveBeenCalledTimes(1);
  for (const key of ['wagmi.store', 'wc@2:session', 'walletconnect', '-walletlink', 'sb-auth-token', 'nav:stack']) expect(localStore.getItem(key)).toBe('keep');
});
it('does not reload a slow entry at 20 seconds and allows it to finish normally', async () => {
  boot();
  await vi.advanceTimersByTimeAsync(20000);
  expect(win.location.replace).not.toHaveBeenCalled();
  expect(fetchEntry).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain('đang tải lâu');
  win.__FUN_MAIN_EXECUTED__ = true;
  document.getElementById('root')!.textContent = 'healthy app';
  listeners.error({target: entry});
  expect(document.getElementById('root')!.textContent).toBe('healthy app');
});
it('ignores unrelated script errors', () => {
  boot();
  const script = document.createElement('script');
  script.type = 'module';
  listeners.error({target: script});
  expect(document.getElementById('root')!.textContent).toBe('loading');
});
it('bounds recovery even when service worker cleanup never settles', async () => {
  boot({serviceWorker: {getRegistrations: () => new Promise(() => {})}});
  listeners.error({target: entry});
  await vi.advanceTimersByTimeAsync(4000);
  expect(win.location.replace).toHaveBeenCalledTimes(1);
});
it('does not navigate after main executes while repair is pending', async () => {
  fetchEntry.mockImplementation(() => new Promise(() => {}));
  boot(); listeners.error({target: entry});
  await vi.advanceTimersByTimeAsync(0);
  win.__FUN_MAIN_EXECUTED__ = true;
  await vi.advanceTimersByTimeAsync(4000);
  expect(win.location.replace).not.toHaveBeenCalled();
});
it('keeps automatic budget limits while allowing explicit retry', async () => {
  localStore.setItem('fun:boot-reload-budget-v1', JSON.stringify({count: 2, firstAt: Date.now()}));
  boot(); listeners.error({target: entry});
  await vi.advanceTimersByTimeAsync(0);
  expect(win.location.replace).not.toHaveBeenCalled();
  document.getElementById('fun-clean-boot')!.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(win.location.replace).toHaveBeenCalledTimes(1);
});
