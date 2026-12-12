/** @vitest-environment jsdom */
import { useRef } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppNavbar } from "../FacebookNavbar";
import { MobileBottomNav } from "../MobileBottomNav";
import { useHomeButtonRefresh } from "@/hooks/useHomeButtonRefresh";
const m = vi.hoisted(() => ({ refresh: vi.fn(async () => {}), scroll: vi.fn() }));
vi.mock("@/lib/refreshHomeFeed", () => ({ refreshHomeFeed: m.refresh }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<typeof import("@tanstack/react-query")>()),
  useQuery: () => ({ data: null }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "owner", isAuthenticated: true }),
}));
vi.mock("@/hooks/useAdminRole", () => ({ useAdminRole: () => ({ isAdmin: false }) }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobileOrTablet: () => false }));
vi.mock("@/i18n/LanguageContext", () => ({
  useLanguage: () => ({ t: (key: string) => key, language: "en", setLanguage: vi.fn() }),
}));
vi.mock("../InlineSearch", () => ({ InlineSearch: () => null }));
vi.mock("../NotificationDropdown", () => ({ NotificationDropdown: () => null }));
vi.mock("../HeaderGridMenu", () => ({ HeaderGridMenu: () => null }));
vi.mock("../ValentineMusicButton", () => ({ ValentineMusicButton: () => null }));
vi.mock("@/components/angel-ai", () => ({ AngelChatWidget: () => null }));
vi.mock("@/modules/pet/components/PetNavHoverButton", () => ({ PetNavHoverButton: () => null }));
vi.mock("@/components/donations/GiftNavButton", () => ({ GiftNavButton: () => null }));
vi.mock("@/modules/live/components/StartLiveDialog", () => ({ StartLiveDialog: () => null }));
vi.mock("@/components/feed/FacebookLeftSidebar", () => ({
  LeftSidebar: () => null,
  FacebookLeftSidebar: () => null,
}));
vi.mock("@/hooks/useVersionCheck", () => ({ forceAppUpdate: vi.fn() }));
function Feed() {
  const ref = useRef<HTMLElement | null>(null);
  useHomeButtonRefresh(ref, "owner");
  return (
    <main
      ref={(node) => {
        ref.current = node;
        if (node) node.scrollTo = m.scroll;
      }}
    >
      Feed
    </main>
  );
}
vi.mock("@/components/feed/FacebookRightSidebar", () => ({ FacebookRightSidebar: () => null }));
vi.mock("@/components/profile/CoverHonorBoard", () => ({ MobileStats: () => null }));
function Harness({ mobile = false }: { mobile?: boolean }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      {mobile ? <MobileBottomNav /> : <AppNavbar />}
      {pathname === "/" ? <Feed /> : <span>Profile</span>}
      <button onClick={() => navigate("/profile/owner")}>Profile page</button>
      <button onClick={() => navigate(-1)}>Back</button>
    </>
  );
}
function setup(path = "/", mobile = false) {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Harness mobile={mobile} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it.each(["/", "/profile/owner"])(
  "desktop Home returns to top and refreshes from %s",
  async (path) => {
    setup(path);
    fireEvent.click(screen.getByRole("button", { name: "homeFeed" }));
    await waitFor(() => expect(m.refresh).toHaveBeenCalledTimes(1));
    expect(m.scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "auto" });
  },
);
it("desktop repeated Home taps coalesce fetching but still scroll each time", async () => {
  let finish!: () => void;
  m.refresh.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
  setup();
  fireEvent.click(screen.getByRole("button", { name: "homeFeed" }));
  fireEvent.click(screen.getByRole("button", { name: "homeFeed" }));
  expect(m.refresh).toHaveBeenCalledTimes(1);
  expect(m.scroll).toHaveBeenCalledTimes(2);
  finish();
  await waitFor(() => expect(screen.getByText("Feed")).toBeTruthy());
});
it("Back restores Home without replaying its explicit refresh request", async () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "homeFeed" }));
  await waitFor(() => expect(m.refresh).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByText("Profile page"));
  fireEvent.click(screen.getByText("Back"));
  expect(screen.getByText("Feed")).toBeTruthy();
  expect(m.refresh).toHaveBeenCalledTimes(1);
});

it.each(["/", "/profile/owner"])(
  "mobile Home returns to top and refreshes from %s",
  async (path) => {
    setup(path, true);
    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    await waitFor(() => expect(m.refresh).toHaveBeenCalledTimes(1));
    expect(m.scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "auto" });
  },
);
