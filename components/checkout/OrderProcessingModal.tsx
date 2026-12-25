"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Loader2 } from "lucide-react";
import { useUiMessages } from "@/components/i18n/useUiMessages";
import { useOverlay } from "@/components/ui/useOverlay";

/** Blocks the page while the order is sent. It has no close button on purpose. */
export function OrderProcessingModal({ isOpen }: { isOpen: boolean }) {
  const { t } = useUiMessages("checkout");
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  useOverlay({ isOpen, panelRef });

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-5">
      <div className="overlay-backdrop" aria-hidden="true" />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="order-processing-title"
        aria-describedby="order-processing-text"
        aria-busy="true"
        tabIndex={-1}
        className="relative w-full max-w-sm animate-scale-in rounded-3xl border border-border bg-background px-6 py-8 text-center text-foreground shadow-premium outline-none"
      >
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" aria-hidden="true" />
        <h2 id="order-processing-title" className="mt-5 text-xl font-semibold tracking-tight">
          {t("processing_your_order", "Processing your order")}
        </h2>
        <p id="order-processing-text" className="mt-2 text-sm text-muted-foreground">
          {t("processing_order_wait", "Please wait while we finalize your order and redirect you.")}
        </p>
      </div>
    </div>,
    document.body
  );
}
