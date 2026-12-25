import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useUserActive } from "./useUserActive";

describe("useUserActive", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("goes idle without input and wakes on the next input", () => {
    const { result } = renderHook(() => useUserActive(1000));
    expect(result.current).toBe(true);

    act(() => void vi.advanceTimersByTime(900));
    act(() => void window.dispatchEvent(new Event("pointermove")));
    act(() => void vi.advanceTimersByTime(900));
    expect(result.current).toBe(true);

    act(() => void vi.advanceTimersByTime(200));
    expect(result.current).toBe(false);

    act(() => void window.dispatchEvent(new Event("keydown")));
    expect(result.current).toBe(true);
  });
});
