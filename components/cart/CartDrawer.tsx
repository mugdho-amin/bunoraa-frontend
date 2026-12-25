"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { MiniCart } from "@/components/cart/MiniCart";
import { useOverlay } from "@/components/ui/useOverlay";

export function CartDrawer({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const panelRef = React.useRef<HTMLElement | null>(null);
  useOverlay({ isOpen, onClose, panelRef });

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[100]">
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <aside
        ref={panelRef}
        className="absolute right-0 top-0 flex h-full w-full max-w-md animate-drawer-in flex-col bg-background text-foreground shadow-premium outline-none supports-[height:100dvh]:h-[100dvh] sm:rounded-l-3xl sm:border-l sm:border-border"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping bag"
        tabIndex={-1}
      >
        <MiniCart onClose={onClose} />
      </aside>
    </div>,
    document.body
  );
}
