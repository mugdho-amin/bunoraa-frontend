"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Check, Info, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastVariant = "success" | "error" | "info" | "warning";
type ToastAction = { label: string; href: string };
type ToastOptions = { action?: ToastAction };

type Toast = {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: ToastAction;
  closing?: boolean;
};

type ToastContextValue = {
  push: (message: string, variant?: ToastVariant, options?: ToastOptions) => void;
  dismiss: (id: number) => void;
};

const ToastContext = React.createContext<ToastContextValue | undefined>(undefined);

const MAX_VISIBLE = 3;
const EXIT_ANIMATION_MS = 200;
const SWIPE_AWAY_PX = 60;

/** Longer messages, problems and toasts with a link stay up longer. */
export function getToastDuration(message: string, variant: ToastVariant, hasAction = false): number {
  const minimum = variant === "error" || variant === "warning" ? 6000 : hasAction ? 5000 : 3500;
  return Math.min(10000, Math.max(minimum, 2000 + message.length * 60));
}

// Solid colours with a white mark, so they read the same on every theme.
const variantConfig: Record<ToastVariant, { icon: LucideIcon; badge: string }> = {
  success: { icon: Check, badge: "bg-success text-white" },
  error: { icon: X, badge: "bg-error-600 text-white" },
  warning: { icon: AlertTriangle, badge: "bg-warning-700 text-white" },
  info: { icon: Info, badge: "bg-foreground text-background" },
};

function ToastCard({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const { icon: Icon, badge } = variantConfig[toast.variant];
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const start = React.useRef<{ x: number; y: number } | null>(null);
  const [paused, setPaused] = React.useState(false);
  const remaining = React.useRef(
    getToastDuration(toast.message, toast.variant, Boolean(toast.action))
  );

  React.useEffect(() => {
    if (paused || toast.closing) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(1000, remaining.current - (Date.now() - startedAt));
    };
  }, [onDismiss, paused, toast.closing, toast.id]);

  const endSwipe = (event: React.PointerEvent) => {
    if (!start.current) return;
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    start.current = null;
    setPaused(false);
    if (event.type === "pointerup" && (Math.abs(dx) > SWIPE_AWAY_PX || dy < -SWIPE_AWAY_PX / 2)) {
      onDismiss(toast.id);
      return;
    }
    if (cardRef.current) cardRef.current.style.transform = "";
  };

  return (
    <div
      ref={cardRef}
      role={toast.variant === "error" || toast.variant === "warning" ? "alert" : "status"}
      aria-atomic="true"
      data-state={toast.closing ? "closing" : "open"}
      className="toast-item pointer-events-auto flex w-full touch-none items-center gap-3 rounded-2xl border border-border bg-card py-2 pl-3 pr-1.5 text-sm text-foreground shadow-premium sm:w-[22rem]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onPointerDown={(event) => {
        if (event.pointerType === "mouse") return;
        if ((event.target as HTMLElement).closest("button, a")) return;
        start.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setPaused(true);
      }}
      onPointerMove={(event) => {
        if (!start.current || !cardRef.current) return;
        const dx = event.clientX - start.current.x;
        const dy = Math.min(0, event.clientY - start.current.y);
        cardRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
      }}
      onPointerUp={endSwipe}
      onPointerCancel={endSwipe}
    >
      <span
        className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full", badge)}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" strokeWidth={2.5} />
      </span>
      <p className="min-w-0 flex-1 break-words py-1.5 font-medium leading-snug">{toast.message}</p>
      {toast.action ? (
        <Link
          href={toast.action.href}
          onClick={() => onDismiss(toast.id)}
          className="flex h-11 shrink-0 items-center rounded-full px-3 font-semibold text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          {toast.action.label}
        </Link>
      ) : null}
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        aria-label="Dismiss"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const nextId = React.useRef(0);

  const dismiss = React.useCallback((id: number) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, closing: true } : t)));
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), EXIT_ANIMATION_MS);
  }, []);

  const push = React.useCallback(
    (message: string, variant: ToastVariant = "info", options?: ToastOptions) => {
      const id = (nextId.current += 1);
      setToasts((prev) => [
        // The same message again replaces the first one instead of stacking.
        ...prev.filter((t) => t.message !== message || t.variant !== variant),
        { id, message, variant, action: options?.action },
      ].slice(-MAX_VISIBLE));
    },
    []
  );

  const value = React.useMemo(() => ({ push, dismiss }), [push, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+var(--header-offset)+0.5rem)] z-[200] flex flex-col items-center gap-2 px-3 sm:items-end sm:px-4 print:hidden"
        role="region"
        aria-label="Messages"
      >
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
