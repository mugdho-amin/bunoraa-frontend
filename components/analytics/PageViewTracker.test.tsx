import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PageViewTracker } from "./PageViewTracker";

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiFetch }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/women/",
  useSearchParams: () => new URLSearchParams(),
}));

type TrackBody = { event_type: string; metadata: { time_on_page?: number } };
const timeEvents = () =>
  apiFetch.mock.calls
    .map(([, options]) => options as { body: TrackBody; keepalive?: boolean })
    .filter((options) => options.body.event_type === "page_time");

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("PageViewTracker", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] });
    setVisibility("visible");
    apiFetch.mockReset();
    apiFetch.mockResolvedValue({ success: true, data: { page_view_id: "view-1" } });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stays silent while the tab is simply left open", async () => {
    render(<PageViewTracker />);
    await act(() => vi.advanceTimersByTimeAsync(60 * 60 * 1000));

    // One page_view and nothing else: a heartbeat would keep the
    // autosuspending database awake for as long as any tab is open.
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("reports the visible time once when the tab is hidden", async () => {
    render(<PageViewTracker />);
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    setVisibility("hidden");
    window.dispatchEvent(new Event("pagehide"));

    expect(timeEvents()).toHaveLength(1);
    expect(timeEvents()[0].body.metadata.time_on_page).toBe(30);
    expect(timeEvents()[0].keepalive).toBe(true);
  });

  it("does not count hidden time and reports again after more visible time", async () => {
    render(<PageViewTracker />);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    setVisibility("hidden");
    await act(() => vi.advanceTimersByTimeAsync(100_000));
    setVisibility("visible");
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    setVisibility("hidden");

    expect(timeEvents().map((event) => event.body.metadata.time_on_page)).toEqual([10, 15]);
  });

  it("reports the time when the visitor navigates away inside the app", async () => {
    const { unmount } = render(<PageViewTracker />);
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    unmount();

    expect(timeEvents().map((event) => event.body.metadata.time_on_page)).toEqual([20]);
  });
});
