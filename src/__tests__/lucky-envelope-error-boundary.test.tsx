/** @vitest-environment jsdom */
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LuckyEnvelopeErrorBoundary } from "@/components/feed/LuckyEnvelopeErrorBoundary";

function Crash({ shouldCrash }: { shouldCrash: boolean }) {
  if (shouldCrash) throw new Error("lucky envelope boom");
  return <div>Bao Lì Xì đã mở lại</div>;
}

describe("LuckyEnvelopeErrorBoundary", () => {
  it("isolates a Lucky Envelope crash and keeps siblings alive", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <main>
        <div>Trang chủ vẫn sống</div>
        <LuckyEnvelopeErrorBoundary label="test-banner">
          <Crash shouldCrash />
        </LuckyEnvelopeErrorBoundary>
      </main>,
    );

    expect(screen.getByText("Trang chủ vẫn sống")).toBeTruthy();
    expect(screen.getByText("Bao Lì Xì đang tự làm mới ạ")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Mở lại Bao Lì Xì/ })).toBeTruthy();
    consoleError.mockRestore();
  });

  it("retries only the isolated region", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    function Harness() {
      const [shouldCrash, setShouldCrash] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setShouldCrash(false)}>Sửa lỗi</button>
          <LuckyEnvelopeErrorBoundary label="test-retry">
            <Crash shouldCrash={shouldCrash} />
          </LuckyEnvelopeErrorBoundary>
        </>
      );
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Sửa lỗi" }));
    fireEvent.click(screen.getByRole("button", { name: /Mở lại Bao Lì Xì/ }));
    expect(screen.getByText("Bao Lì Xì đã mở lại")).toBeTruthy();
    consoleError.mockRestore();
  });
});
