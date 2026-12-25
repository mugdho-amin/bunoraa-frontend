"use client";

import * as React from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { getAppliedFilters, parseFilters, removeAppliedFilter, clearAllFilters } from "@/lib/productFilters";

export function AppliedFilters({ variant = "default" }: { variant?: "default" | "minimal" } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filters = parseFilters(searchParams);
  // The search page already shows the query in its heading.
  const applied = getAppliedFilters(filters).filter(
    (filter) => !(filter.key === "q" && pathname?.startsWith("/search"))
  );

  if (!applied.length) return null;

  if (variant === "minimal") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Active filters
        </p>
        {applied.map((filter) => (
          <button
            key={`${filter.key}-${filter.value || filter.label}`}
            type="button"
            aria-label={`Remove filter: ${filter.label}`}
            onClick={() => {
              const params = removeAppliedFilter(searchParams, filter);
              const url = `${pathname}?${params.toString()}`;
              router.push(url);
              
            }}
            className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground/80"
          >
            {filter.label}
          </button>
        ))}
        <Button
          variant="ghost"
          size="sm"
          className="px-2.5 text-xs"
          onClick={() => {
            const params = clearAllFilters(searchParams);
            const url = `${pathname}?${params.toString()}`;
            router.push(url);
            
          }}
        >
          Clear all
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border/70 bg-card/40 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Applied filters
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="px-2.5 text-xs sm:text-sm"
          onClick={() => {
            const params = clearAllFilters(searchParams);
            const url = `${pathname}?${params.toString()}`;
            router.push(url);
            
          }}
        >
          Clear all
        </Button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {applied.map((filter) => (
          <button
            key={`${filter.key}-${filter.value || filter.label}`}
            type="button"
            aria-label={`Remove filter: ${filter.label}`}
            onClick={() => {
              const params = removeAppliedFilter(searchParams, filter);
              const url = `${pathname}?${params.toString()}`;
              router.push(url);
              
            }}
            className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-3.5 py-1.5 text-sm text-foreground/80"
          >
            {filter.label}
          </button>
        ))}
      </div>
    </div>
  );
}
