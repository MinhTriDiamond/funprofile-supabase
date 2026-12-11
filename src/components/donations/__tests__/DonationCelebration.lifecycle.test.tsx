// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DonationCelebration } from '../DonationCelebration';
const { instances, create, singletonReset } = vi.hoisted(() => {
 const instances: Array<ReturnType<typeof vi.fn> & {reset: ReturnType<typeof vi.fn>}> = [];
 return {instances, singletonReset:vi.fn(), create:vi.fn(() => {
  const fire=Object.assign(vi.fn(),{reset:vi.fn()}); instances.push(fire); return fire;
 })};
});
vi.mock('canvas-confetti', () => ({default:{create,reset:singletonReset}}));
let hidden=false, reduced=false;
let motion: EventTarget & {readonly matches:boolean};
beforeEach(() => {
 vi.useFakeTimers(); hidden=false; reduced=false;
 Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
 motion=Object.assign(new EventTarget(),{} as {readonly matches:boolean});
 Object.defineProperty(motion,'matches',{get:()=>reduced});
 vi.stubGlobal('matchMedia',vi.fn(()=>motion));
});
afterEach(() => {cleanup();vi.useRealTimers();vi.unstubAllGlobals();vi.clearAllMocks();instances.length=0;});
const canvasCount=()=>document.querySelectorAll('canvas').length;
describe('Gift Card bounded animation lifecycle',()=>{
 it('stops/reset/removes canvas at 8s with the card still active for an hour',()=>{
  render(<DonationCelebration isActive />); const fire=instances[0];
  expect(canvasCount()).toBe(1);
  act(()=>vi.advanceTimersByTime(8000));
  const calls=fire.mock.calls.length;
  expect(calls).toBeGreaterThan(4); expect(fire.reset).toHaveBeenCalledTimes(1);
  expect(canvasCount()).toBe(0); expect(vi.getTimerCount()).toBe(0);
  act(()=>vi.advanceTimersByTime(3600000)); expect(fire).toHaveBeenCalledTimes(calls);
 });
 it('stops on hide and does not replay when visible again',()=>{
  const view=render(<DonationCelebration isActive />); const fire=instances[0];
  act(()=>{hidden=true;document.dispatchEvent(new Event('visibilitychange'));});
  expect(fire.reset).toHaveBeenCalledTimes(1); expect(canvasCount()).toBe(0);
  act(()=>{hidden=false;document.dispatchEvent(new Event('visibilitychange'));vi.advanceTimersByTime(60000);});
  view.rerender(<DonationCelebration isActive showRichText />);
  expect(create).toHaveBeenCalledTimes(1);expect(fire).toHaveBeenCalledTimes(4);
 });
 it('rejects overdue emissions if browser timers resume after sleep',()=>{
  render(<DonationCelebration isActive />);const fire=instances[0];
  vi.setSystemTime(Date.now()+60000);
  act(()=>vi.advanceTimersByTime(1500));
  expect(fire).toHaveBeenCalledTimes(4);expect(fire.reset).toHaveBeenCalledTimes(1);expect(canvasCount()).toBe(0);
 });
 it('cleans only its own instance and supports closing/reopening or another receipt',()=>{
  const first=render(<DonationCelebration isActive celebrationId="a" />);
  const second=render(<DonationCelebration isActive celebrationId="b" />);
  const a=instances[0],b=instances[1];
  first.rerender(<DonationCelebration isActive={false} celebrationId="a" />);
  expect(a.reset).toHaveBeenCalledTimes(1); expect(b.reset).not.toHaveBeenCalled();expect(canvasCount()).toBe(1);
  first.rerender(<DonationCelebration isActive celebrationId="a" />);expect(create).toHaveBeenCalledTimes(3);
  first.rerender(<DonationCelebration isActive celebrationId="c" />);expect(instances[2].reset).toHaveBeenCalledTimes(1);
  second.unmount();first.unmount();expect(canvasCount()).toBe(0);expect(vi.getTimerCount()).toBe(0);expect(singletonReset).not.toHaveBeenCalled();
 });
 it('skips hidden/reduced motion initially and stops on preference change/pagehide',()=>{
  hidden=true;const view=render(<DonationCelebration isActive />);expect(create).not.toHaveBeenCalled();
  hidden=false;reduced=true;view.rerender(<DonationCelebration isActive celebrationId="b" />);expect(create).not.toHaveBeenCalled();
  reduced=false;view.rerender(<DonationCelebration isActive celebrationId="c" />);
  act(()=>{reduced=true;motion.dispatchEvent(new Event('change'));});expect(canvasCount()).toBe(0);
  reduced=false;view.rerender(<DonationCelebration isActive celebrationId="d" />);
  act(()=>window.dispatchEvent(new Event('pagehide')));expect(canvasCount()).toBe(0);expect(vi.getTimerCount()).toBe(0);
 });
 it('does not leave duplicate timers/canvases in StrictMode',()=>{
  const view=render(<StrictMode><DonationCelebration isActive /></StrictMode>);
  expect(canvasCount()).toBe(1);view.unmount();expect(canvasCount()).toBe(0);expect(vi.getTimerCount()).toBe(0);
  instances.forEach(fire=>expect(fire.reset).toHaveBeenCalledTimes(1));
 });
});
