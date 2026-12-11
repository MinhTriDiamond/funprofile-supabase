// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DonationCelebration } from '../../src/components/donations/DonationCelebration';
const { fire, reset } = vi.hoisted(() => ({ fire: vi.fn(), reset: vi.fn() }));
vi.mock('canvas-confetti', () => ({ default: Object.assign(fire, { reset }) }));
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });
describe('Investigation: current Gift Card emission lifecycle', () => {
 it('keeps emitting for an hour while the card stays active', () => {
  vi.useFakeTimers();
  const view = render(<DonationCelebration isActive />);
  act(() => vi.advanceTimersByTime(3_600_000));
  const particles = fire.mock.calls.reduce((sum, [options]) => sum + options.particleCount, 0);
  expect(fire).toHaveBeenCalledTimes(8644);
  expect(particles).toBe(360170);
  view.rerender(<DonationCelebration isActive={false} />);
  const calls = fire.mock.calls.length;
  act(() => vi.advanceTimersByTime(60000));
  expect(fire).toHaveBeenCalledTimes(calls);
  expect(reset).not.toHaveBeenCalled();
 });
 it('does not reset the shared canvas when unmounted', () => {
  vi.useFakeTimers();
  const view = render(<DonationCelebration isActive />);
  view.unmount();
  act(() => vi.advanceTimersByTime(60000));
  expect(fire).toHaveBeenCalledTimes(4);
  expect(reset).not.toHaveBeenCalled();
 });
});
