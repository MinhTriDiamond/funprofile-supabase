/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useBtcTransactionPolling } from "../useBtcTransactionPolling";
const addr = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
const sender = "1BitcoinEaterAddressDontSendf59kuE";
const txid = "ab".repeat(32);
const initialNow = Date.now();
const intent = {
  baseline: [],
  issuedAt: initialNow,
  expiresAt: initialNow + 86400000,
  senderAddress: sender,
};
const tx = (confirmed = false, id = txid) => ({
  txid: id,
  vin: [{ prevout: { scriptpubkey_address: sender } }],
  vout: [{ scriptpubkey_address: addr, value: 10000 }],
  status: { confirmed, block_time: Math.floor(Date.now() / 1000) },
});
const flush = () =>
  act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
function api(rows: unknown[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({
      ok: true,
      json: async () => (url.includes(`/tx/${txid}`) ? rows[0] : rows),
    })),
  );
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("rejects old baseline and stale confirmed transactions", async () => {
  vi.useFakeTimers();
  const old = tx(true);
  old.status.block_time = Math.floor(Date.now() / 1000) - 600;
  api([old]);
  const { result, rerender } = renderHook(
    ({ intent }) => useBtcTransactionPolling(addr, "0.0001", true, intent),
    { initialProps: { intent } },
  );
  await flush();
  expect(result.current.status).toBe("polling");
  api([tx(true)]);
  rerender({ intent: { ...intent, baseline: [txid] } });
  await flush();
  expect(result.current.status).toBe("polling");
});
it("waits for actual confirmation, then stops and reports found", async () => {
  vi.useFakeTimers();
  api([tx(false)]);
  const { result } = renderHook(() => useBtcTransactionPolling(addr, "0.0001", true, intent));
  await flush();
  expect(result.current).toMatchObject({ status: "polling", txid, confirmed: false });
  api([tx(true)]);
  await act(async () => {
    vi.advanceTimersByTime(30000);
  });
  await flush();
  expect(result.current).toMatchObject({ status: "found", txid, confirmed: true });
});
it("invalidates in-flight scans on stop and aborts their requests", async () => {
  vi.useFakeTimers();
  const resolvers: ((value: unknown) => void)[] = [];
  const signals: AbortSignal[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((_url, opts) => {
      signals.push(opts.signal);
      return new Promise((resolve) => resolvers.push(resolve));
    }),
  );
  const { result } = renderHook(() => useBtcTransactionPolling(addr, "0.0001", true, intent));
  act(() => result.current.stop());
  await act(async () =>
    resolvers.forEach((resolve) => resolve({ ok: true, json: async () => [tx(true)] })),
  );
  await flush();
  expect(result.current.status).not.toBe("found");
  expect(signals.every((signal) => signal.aborted)).toBe(true);
});
it("coalesces focus ticks and prevents stale responses after recipient changes", async () => {
  vi.useFakeTimers();
  const resolvers: ((value: unknown) => void)[] = [];
  const fetch = vi.fn(() => new Promise((resolve) => resolvers.push(resolve)));
  vi.stubGlobal("fetch", fetch);
  const { result, rerender } = renderHook(
    ({ address }) => useBtcTransactionPolling(address, "0.0001", true, intent),
    { initialProps: { address: addr } },
  );
  act(() => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("online"));
  });
  expect(fetch).toHaveBeenCalledTimes(2);
  rerender({ address: "1BitcoinEaterAddressDontSendf59kuE" });
  await act(async () =>
    resolvers.forEach((resolve) => resolve({ ok: true, json: async () => [tx(true)] })),
  );
  await flush();
  expect(result.current.status).not.toBe("found");
});
it("rejects ambiguous payments, wrong sender, wrong satoshi, and synthetic confirmation", async () => {
  vi.useFakeTimers();
  api([tx(true), tx(true, "cd".repeat(32))]);
  const { result, rerender } = renderHook(
    ({ intent }) => useBtcTransactionPolling(addr, "0.0001", true, intent),
    { initialProps: { intent } },
  );
  await flush();
  expect(result.current.status).not.toBe("found");
  const wrong = tx(true);
  wrong.vin[0].prevout.scriptpubkey_address = addr;
  api([wrong]);
  rerender({ intent: { ...intent, baseline: [] } });
  await flush();
  expect(result.current.status).not.toBe("found");
  const wrongAmount = tx(true);
  wrongAmount.vout[0].value = 9999;
  api([wrongAmount]);
  rerender({ intent: { ...intent, baseline: [] } });
  await flush();
  expect(result.current.status).not.toBe("found");
  expect(await result.current.markManualSend()).toBe(false);
});
it('expires without success and never manufactures a manual payment',async()=>{
 vi.useFakeTimers();api([]);const expired={...intent,expiresAt:Date.now()-1};const {result}=renderHook(()=>useBtcTransactionPolling(addr,'0.0001',true,expired));await flush();expect(result.current.status).toBe('timeout');expect(await result.current.markManualSend()).toBe(false);
});
it('can check an explicitly supplied txid without discovering or sending any payment',async()=>{
 vi.useFakeTimers();api([tx(true)]);const withTxid={...intent,candidateTxid:txid};const {result}=renderHook(()=>useBtcTransactionPolling(addr,'0.0001',true,withTxid));await flush();expect(result.current).toMatchObject({status:'found',txid,confirmed:true});
});
