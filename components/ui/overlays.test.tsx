import * as React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider, useConfirm } from "@/components/ui/ConfirmProvider";
import { Modal } from "@/components/ui/Modal";
import { ToastProvider, useToast } from "@/components/ui/ToastProvider";

describe("Modal", () => {
  function Example() {
    const [outer, setOuter] = React.useState(false);
    const [inner, setInner] = React.useState(false);
    return (
      <>
        <button onClick={() => setOuter(true)}>Open</button>
        <Modal isOpen={outer} onClose={() => setOuter(false)} title="Outer">
          <button onClick={() => setInner(true)}>More</button>
        </Modal>
        <Modal isOpen={inner} onClose={() => setInner(false)} title="Inner">
          text
        </Modal>
      </>
    );
  }

  it("locks scroll, closes only the top one on Escape and gives focus back", () => {
    render(<Example />);
    const opener = screen.getByText("Open");
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog", { name: "Outer" })).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.click(screen.getByText("More"));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Inner" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Outer" })).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
    expect(opener).toHaveFocus();
  });

  it("keeps Tab inside", () => {
    render(
      <Modal isOpen onClose={() => {}} title="Trap" footer={<button>Last</button>}>
        text
      </Modal>
    );
    screen.getByText("Last").focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  });
});

describe("useConfirm", () => {
  it.each([
    ["Delete", true],
    ["Cancel", false],
  ])("%s answers %s", async (button, expected) => {
    const answered = vi.fn();
    function Example() {
      const confirm = useConfirm();
      return (
        <button onClick={() => confirm({ title: "Sure?", confirmLabel: "Delete" }).then(answered)}>Ask</button>
      );
    }
    render(<ConfirmProvider><Example /></ConfirmProvider>);
    fireEvent.click(screen.getByText("Ask"));
    expect(screen.getByRole("alertdialog", { name: "Sure?" })).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByText(button)); });
    expect(answered).toHaveBeenCalledWith(expected);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("toasts", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function Example() {
    const { push } = useToast();
    return (
      <>
        <button onClick={() => push("Coupon removed.", "info")}>info</button>
        <button onClick={() => push("Could not save.", "error")}>error</button>
      </>
    );
  }

  it("shows a repeated message once and removes it after its time", () => {
    render(<ToastProvider><Example /></ToastProvider>);
    fireEvent.click(screen.getByText("info"));
    fireEvent.click(screen.getByText("info"));
    expect(screen.getAllByText("Coupon removed.")).toHaveLength(1);
    act(() => { vi.advanceTimersByTime(3500); });
    act(() => { vi.advanceTimersByTime(300); });
    expect(screen.queryByText("Coupon removed.")).toBeNull();
  });

  it("waits while the pointer is on it, and announces errors at once", () => {
    render(<ToastProvider><Example /></ToastProvider>);
    fireEvent.click(screen.getByText("error"));
    const toast = screen.getByRole("alert");
    fireEvent.mouseEnter(toast);
    act(() => { vi.advanceTimersByTime(20000); });
    expect(screen.getByRole("alert")).toBeInTheDocument();
    fireEvent.mouseLeave(toast);
    act(() => { vi.advanceTimersByTime(6000); });
    act(() => { vi.advanceTimersByTime(300); });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
