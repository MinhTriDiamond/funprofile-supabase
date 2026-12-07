/** @vitest-environment jsdom */
import {cleanup, renderHook} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import {useAutoChainSwitch} from '../useAutoChainSwitch';
const mocks = vi.hoisted(() => ({status: 'reconnecting', switchChain: vi.fn()}));
vi.mock('wagmi', () => ({useAccount: () => ({isConnected: true, status: mocks.status, chainId: 1, connector: {getChainId: () => 1}}), useSwitchChain: () => ({switchChain: mocks.switchChain})}));
vi.mock('sonner', () => ({toast: {info: vi.fn(), warning: vi.fn(), success: vi.fn(), error: vi.fn()}}));
afterEach(() => {cleanup(); vi.clearAllMocks();});
it('waits for reconnection before auto-switching and blocks manual switch while reconnecting', () => {
  const {result, rerender} = renderHook(() => useAutoChainSwitch());
  result.current.manualSwitch();
  expect(mocks.switchChain).not.toHaveBeenCalled();
  mocks.status = 'connected'; rerender();
  expect(mocks.switchChain).toHaveBeenCalledTimes(1);
  expect(mocks.switchChain.mock.calls[0][0]).toEqual({chainId: 56});
});
