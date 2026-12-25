import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Full-page message: page not found, something failed, no connection. */
export function StatusScreen({
  icon: Icon,
  title,
  description,
  children,
  tone = "neutral",
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Buttons, main one first. */
  children: React.ReactNode;
  tone?: "neutral" | "error";
}) {
  return (
    <div className="flex min-h-[70dvh] items-center justify-center px-[var(--page-gutter)] py-12 text-center">
      <div className="flex w-full max-w-sm flex-col items-center">
        <div
          className={cn(
            "mb-6 flex h-20 w-20 items-center justify-center rounded-full",
            tone === "error" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
          )}
        >
          <Icon className="h-9 w-9" strokeWidth={1.6} aria-hidden="true" />
        </div>
        <h1 className="text-balance text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-pretty text-base text-muted-foreground">{description}</p>
        <div className="mt-8 flex w-full flex-col gap-2 [&>*]:h-12 [&>*]:w-full [&>*]:rounded-full [&>*]:text-base">
          {children}
        </div>
      </div>
    </div>
  );
}
