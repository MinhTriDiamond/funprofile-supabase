// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DonationReceivedNotification } from "../DonationReceivedNotification";
const state = vi.hoisted(() => ({
  userId: null as string | null,
  rows: [] as Record<string, unknown>[],
  event: undefined as undefined | ((payload: { new: Record<string, unknown> }) => void),
  subscribed: undefined as undefined | ((status: string) => void),
  reads: vi.fn(),
  writes: vi.fn(),
  removeChannel: vi.fn(),
  profile: undefined as undefined | (() => Promise<{ data: Record<string, unknown> | null }>),
  filters: [] as Record<string, unknown>[],
}));
vi.mock("@/hooks/useCurrentUser", () => ({ useCurrentUser: () => ({ userId: state.userId }) }));
vi.mock("../DonationReceivedCard", () => ({
  DonationReceivedCard: ({
    data,
    onClose,
  }: {
    data: { id: string; recipientId: string };
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label={data.id}>
      <span>{data.recipientId}</span>
      <button onClick={onClose}>Đóng</button>
    </div>
  ),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      let update = false;
      const query: Record<string, unknown> = {};
      const result = () => {
        if (update) {
          state.writes();
          return { data: null, error: null };
        }
        state.reads();
        return { data: [...state.rows], error: null };
      };
      for (const key of ["select", "eq", "is", "or", "not", "gte", "order"])
        query[key] = () => query;
      query.update = () => {
        update = true;
        return query;
      };
      query.limit = () => Promise.resolve(result());
      query.maybeSingle = () =>
        state.profile
          ? state.profile()
          : Promise.resolve({ data: { username: "user", display_name: "User" } });
      query.then = (resolve: (value: unknown) => void) => Promise.resolve(result()).then(resolve);
      return query;
    },
    channel: () => {
      const channel = {
        on: (_kind: string, filter: Record<string, unknown>, callback: typeof state.event) => {
          state.filters.push(filter);
          state.event = callback;
          return channel;
        },
        subscribe: (callback: typeof state.subscribed) => {
          state.subscribed = callback;
          return channel;
        },
      };
      return channel;
    },
    removeChannel: state.removeChannel,
  },
}));
const gift = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  recipient_id: "recipient",
  status: "confirmed",
  card_viewed_at: null,
  amount: "5",
  token_symbol: "USDT",
  chain_id: 56,
  sender_id: "sender",
  is_external: false,
  tx_hash: "0xtx",
  created_at: "2026-12-13T00:00:00Z",
  ...extra,
});
const flush = () =>
  act(async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  });
const emit = async (row: Record<string, unknown>) => {
  act(() => state.event?.({ new: row }));
  await flush();
};
beforeEach(() => {
  vi.useFakeTimers();
  state.userId = "recipient";
  state.rows = [];
  state.filters = [];
  state.profile = undefined;
  Object.defineProperty(document, "hidden", { configurable: true, value: false });
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    clear: () => storage.clear(),
  });
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("handles auth resolving after the global listener first mounts, without opening Wallet", async () => {
  state.userId = null;
  const view = render(<DonationReceivedNotification />);
  await flush();
  expect(state.reads).not.toHaveBeenCalled();
  state.rows = [gift("backlog")];
  state.userId = "recipient";
  view.rerender(<DonationReceivedNotification />);
  await flush();
  expect(screen.getByRole("dialog", { name: "backlog" })).toBeTruthy();
  expect(state.filters[0]).toMatchObject({ event: "*", filter: "recipient_id=eq.recipient" });
});
it("waits for confirmation, then handles pending → confirmed UPDATE exactly once", async () => {
  render(<DonationReceivedNotification />);
  await flush();
  await emit(gift("new", { status: "pending" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await emit(gift("new"));
  expect(screen.getByRole("dialog", { name: "new" })).toBeTruthy();
  await emit(gift("new"));
  fireEvent.click(screen.getByText("Đóng"));
  await flush();
  await act(async () => {
    vi.advanceTimersByTime(350);
  });
  await flush();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(state.writes).toHaveBeenCalledTimes(1);
});
it("queues multiple gifts and deduplicates realtime, backlog and periodic catch-up", async () => {
  render(<DonationReceivedNotification />);
  await flush();
  await emit(gift("first"));
  await emit(gift("second"));
  state.rows = [gift("second"), gift("first")];
  await act(async () => {
    vi.advanceTimersByTime(30000);
  });
  await flush();
  expect(screen.getByRole("dialog", { name: "first" })).toBeTruthy();
  fireEvent.click(screen.getByText("Đóng"));
  await act(async () => {
    vi.advanceTimersByTime(350);
  });
  await flush();
  expect(screen.getByRole("dialog", { name: "second" })).toBeTruthy();
  fireEvent.click(screen.getByText("Đóng"));
  await act(async () => {
    vi.advanceTimersByTime(30350);
  });
  await flush();
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("recovers missed events on reconnect/focus and defers hidden-tab presentation", async () => {
  render(<DonationReceivedNotification />);
  await flush();
  Object.defineProperty(document, "hidden", { configurable: true, value: true });
  await emit(gift("hidden"));
  expect(screen.queryByRole("dialog")).toBeNull();
  Object.defineProperty(document, "hidden", { configurable: true, value: false });
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  await flush();
  expect(screen.getByRole("dialog", { name: "hidden" })).toBeTruthy();
  fireEvent.click(screen.getByText("Đóng"));
  await act(async () => {
    vi.advanceTimersByTime(350);
  });
  await flush();
  state.rows = [gift("missed")];
  act(() => state.subscribed?.("SUBSCRIBED"));
  await flush();
  expect(screen.getByRole("dialog", { name: "missed" })).toBeTruthy();
});
it("does not leak late profile results or queued cards when the account changes", async () => {
  const resolvers: ((value: { data: Record<string, unknown> | null }) => void)[] = [];
  state.profile = () =>
    new Promise((r) => {
      resolvers.push(r);
    });
  const view = render(<DonationReceivedNotification />);
  await flush();
  act(() => state.event?.({ new: gift("old") }));
  state.userId = "other";
  state.profile = undefined;
  view.rerender(<DonationReceivedNotification />);
  await flush();
  await act(async () => {
    resolvers.forEach((resolve) => resolve({ data: { username: "old" } }));
  });
  await flush();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(state.removeChannel).toHaveBeenCalledTimes(1);
  await emit(gift("other-gift", { recipient_id: "other" }));
  expect(screen.getByRole("dialog", { name: "other-gift" }).textContent).toContain("other");
  state.userId = null;
  view.rerender(<DonationReceivedNotification />);
  await flush();
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("ignores external, wrong recipient, failed, viewed and previously seen gifts", async () => {
  localStorage.setItem("donation_celebration_seen_ids_v1", JSON.stringify(["seen"]));
  render(<DonationReceivedNotification />);
  await flush();
  for (const row of [
    gift("external", { is_external: true }),
    gift("no-sender", { sender_id: null }),
    gift("wrong", { recipient_id: "other" }),
    gift("failed", { status: "failed" }),
    gift("viewed", { card_viewed_at: "2026-12-13" }),
    gift("seen"),
  ])
    await emit(row);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("cleans timers and persists a closed gift across remounts", async () => {
  const view = render(<DonationReceivedNotification />);
  await flush();
  await emit(gift("once"));
  fireEvent.click(screen.getByText("Đóng"));
  await flush();
  view.unmount();
  expect(vi.getTimerCount()).toBe(0);
  state.rows = [gift("once")];
  render(<DonationReceivedNotification />);
  await flush();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("fetches missed gifts when the window regains focus or comes online", async () => {
  render(<DonationReceivedNotification />);
  await flush();
  state.rows = [gift("focus")];
  act(() => window.dispatchEvent(new Event("focus")));
  await flush();
  expect(screen.getByRole("dialog", { name: "focus" })).toBeTruthy();
  fireEvent.click(screen.getByText("Đóng"));
  await act(async () => {
    vi.advanceTimersByTime(350);
  });
  await flush();
  state.rows = [gift("online")];
  act(() => window.dispatchEvent(new Event("online")));
  await flush();
  expect(screen.getByRole("dialog", { name: "online" })).toBeTruthy();
});
