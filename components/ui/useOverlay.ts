"use client";

import * as React from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open overlays, oldest first. Only the top one reacts to Escape and Tab, and
// the page scrolls again only when the last one closes.
const openOverlays: symbol[] = [];
let pageOverflow = "";

/**
 * Shared behaviour of every dialog, sheet and drawer: locks page scroll, keeps
 * focus inside, closes on Escape and gives focus back to what opened it.
 */
export function useOverlay({
  isOpen,
  onClose,
  panelRef,
}: {
  isOpen: boolean;
  /** Leave out for an overlay the customer must not close, such as order processing. */
  onClose?: () => void;
  panelRef: React.RefObject<HTMLElement | null>;
}) {
  const onCloseRef = React.useRef(onClose);

  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  React.useEffect(() => {
    if (!isOpen) return;

    const id = Symbol("overlay");
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (openOverlays.length === 0) {
      pageOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    openOverlays.push(id);
    if (!panelRef.current?.contains(document.activeElement)) {
      panelRef.current?.focus({ preventScroll: true });
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (openOverlays[openOverlays.length - 1] !== id) return;
      if (event.key === "Escape") {
        onCloseRef.current?.();
        return;
      }
      const panel = panelRef.current;
      if (event.key !== "Tab" || !panel) return;
      const focusable = panel.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!focusable.length) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      if (!panel.contains(current)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (current === first || current === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const index = openOverlays.indexOf(id);
      if (index >= 0) openOverlays.splice(index, 1);
      if (openOverlays.length === 0) document.body.style.overflow = pageOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [isOpen, panelRef]);
}
