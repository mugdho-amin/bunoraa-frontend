"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOverlay } from "@/components/ui/useOverlay";

export type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Sits next to the close button, e.g. "Reset" on the filters. */
  headerAction?: React.ReactNode;
  /** Stays in view while the content scrolls. */
  footer?: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl";
  /** "sheet" stays at the bottom edge on every screen size. */
  placement?: "dialog" | "sheet";
  role?: "dialog" | "alertdialog";
  /** Keep the title for screen readers only, for content that shows its own. */
  hideTitle?: boolean;
  id?: string;
  className?: string;
};

const maxWidthMap = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
  "3xl": "sm:max-w-3xl",
  "4xl": "sm:max-w-4xl",
};

const CLOSE_DRAG_PX = 90;

/** Lets a sheet be pulled down by its header, which its grab handle promises. */
function useDragToClose(panelRef: React.RefObject<HTMLElement | null>, onClose: () => void) {
  const startY = React.useRef<number | null>(null);

  const finish = (event: React.PointerEvent) => {
    if (startY.current === null) return;
    const distance = event.clientY - startY.current;
    startY.current = null;
    const panel = panelRef.current;
    if (panel) {
      panel.style.transition = "transform 0.2s ease-out";
      panel.style.transform = "";
    }
    if (event.type === "pointerup" && distance > CLOSE_DRAG_PX) onClose();
  };

  return {
    onPointerDown: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse") return;
      if ((event.target as HTMLElement).closest("button, a")) return;
      startY.current = event.clientY;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerMove: (event: React.PointerEvent) => {
      const panel = panelRef.current;
      if (startY.current === null || !panel) return;
      panel.style.transition = "none";
      panel.style.transform = `translateY(${Math.max(0, event.clientY - startY.current)}px)`;
    },
    onPointerUp: finish,
    onPointerCancel: finish,
  };
}

/**
 * The one pop-up of the storefront: a sheet from the bottom edge on phones and
 * a centred dialog from 640px up. Portaled to <body> so a sticky or blurred
 * ancestor cannot trap it underneath the header or tab bar.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  headerAction,
  footer,
  maxWidth = "lg",
  placement = "dialog",
  role = "dialog",
  hideTitle = false,
  id,
  className,
}: ModalProps) {
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  const titleId = React.useId();
  const descriptionId = React.useId();
  const drag = useDragToClose(panelRef, onClose);
  const isDialog = placement === "dialog";

  useOverlay({ isOpen, onClose, panelRef });

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-[100] flex items-end justify-center",
        isDialog && "sm:items-center sm:p-6"
      )}
    >
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        id={id}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          "relative flex max-h-[88dvh] w-full max-w-xl animate-sheet-in flex-col overflow-hidden rounded-t-3xl border-t border-border bg-background text-foreground shadow-premium outline-none",
          isDialog &&
            "max-w-none sm:max-h-[min(85dvh,52rem)] sm:animate-scale-in sm:rounded-3xl sm:border",
          isDialog && maxWidthMap[maxWidth],
          className
        )}
      >
        <div
          className={cn("shrink-0 touch-none", hideTitle && "absolute inset-x-0 top-0 z-10")}
          {...drag}
        >
          <div
            className={cn(
              "mx-auto mt-2 h-1 w-10 rounded-full bg-foreground/20",
              isDialog && "sm:hidden"
            )}
            aria-hidden="true"
          />
          <div
            className={cn(
              "flex items-start gap-3 px-5",
              hideTitle ? "justify-end pt-1" : "justify-between pb-3 pt-2",
              isDialog && !hideTitle && "sm:px-6 sm:pb-4 sm:pt-5",
              isDialog && hideTitle && "sm:pt-3"
            )}
          >
            <div className={hideTitle ? "sr-only" : "min-w-0 flex-1 pt-2"}>
              <h2 id={titleId} className="text-lg font-semibold leading-snug tracking-tight">
                {title}
              </h2>
              {description ? (
                <div id={descriptionId} className="mt-1 text-sm text-muted-foreground">
                  {description}
                </div>
              ) : null}
            </div>
            <div className="-mr-2 flex shrink-0 items-center gap-1">
              {headerAction}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  hideTitle && "bg-background/90 text-foreground shadow-soft"
                )}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {children ? (
          <div
            className={cn(
              "scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain",
              !hideTitle && "px-5",
              !hideTitle && isDialog && "sm:px-6",
              footer ? "pb-4" : "pb-[max(1.25rem,var(--safe-bottom))]",
              isDialog && !footer && "sm:pb-6"
            )}
          >
            {children}
          </div>
        ) : null}

        {footer ? (
          <div
            className={cn(
              "shrink-0 px-5 pb-[max(1rem,var(--safe-bottom))] pt-3",
              Boolean(children) && "border-t border-border/70",
              isDialog && "sm:px-6 sm:pb-5"
            )}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
