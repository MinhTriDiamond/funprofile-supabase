import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {applyHardUpdate} from './appUpdateRecovery';
const replace = vi.fn();
let values: Map<string, string>;
beforeEach(() => {
  vi.useFakeTimers();
  values = new Map([['fun_profile_reload_budget', JSON.stringify({count: 3, firstAt: Date.now()})]]);
  const storage = {getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key)};
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('sessionStorage', storage);
  vi.stubGlobal('window', {location: {href: 'https://fun.rich/amos', origin: 'https://fun.rich', pathname: '/amos', search: '', hash: '', replace}, setTimeout, clearTimeout});
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: true}));
});
afterEach(() => {vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.clearAllMocks();});
it('allows explicit update after automatic reload budget is exhausted', async () => {
  applyHardUpdate({userInitiated: true, resetRecovery: true});
  await vi.advanceTimersByTimeAsync(0);
  expect(replace).toHaveBeenCalledTimes(1);
  expect(replace.mock.calls[0][0]).toContain('/amos?__fun_update=');
  expect(JSON.parse(values.get('fun_profile_reload_budget')!).count).toBe(1);
});
it('keeps automatic recovery blocked after the budget is exhausted', async () => {
  applyHardUpdate({resetRecovery: true});
  await vi.advanceTimersByTimeAsync(0);
  expect(replace).not.toHaveBeenCalled();
});
it('does not navigate twice when shell warming completes after the fallback timer', async () => {
  let finish!: (value: unknown) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise(resolve => {finish = resolve;})));
  applyHardUpdate({userInitiated: true});
  await vi.advanceTimersByTimeAsync(2500);
  expect(replace).toHaveBeenCalledTimes(1);
  finish({ok: true});
  await vi.advanceTimersByTimeAsync(0);
  expect(replace).toHaveBeenCalledTimes(1);
});
