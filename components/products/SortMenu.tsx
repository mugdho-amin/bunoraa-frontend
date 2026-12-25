"use client";

import * as React from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { updateParamValue } from "@/lib/productFilters";
import { cn } from "@/lib/utils";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ArrowUpDown, Check } from "lucide-react";

const orderingOptions = [
  { value: "-created_at", label: "Newest" },
  { value: "price", label: "Price: Low to High" },
  { value: "-price", label: "Price: High to Low" },
  { value: "name", label: "Name: A-Z" },
  { value: "-name", label: "Name: Z-A" },
  { value: "-sales_count", label: "Bestsellers" },
  { value: "-average_rating", label: "Top rated" },
];

const minimalOrderingOptions = [
  { value: "", label: "Default Sorting" },
  { value: "-created_at", label: "Latest" },
  { value: "price", label: "Sort by price: low to high" },
  { value: "-price", label: "Sort by price: high to low" },
];

export function SortMenu({
  className,
  variant = "default",
}: {
  className?: string;
  variant?: "default" | "minimal" | "drawer";
} = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isOpen, setIsOpen] = React.useState(false);

  const options = variant === "minimal" ? minimalOrderingOptions : orderingOptions;
  const fallbackOrdering = variant === "minimal" ? "" : "-created_at";
  const currentOrdering = searchParams.get("ordering") ?? fallbackOrdering;

  const handleSelect = (value: string) => {
    const params = updateParamValue(searchParams, "ordering", value);
    const url = `${pathname}?${params.toString()}`;
    router.push(url);
    setIsOpen(false);
  };

  if (variant === "drawer") {
    return (
      <>
        <button
          type="button"
          className={cn(
            "pressable inline-flex h-11 min-w-0 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground",
            className
          )}
          onClick={() => setIsOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
        >
          <ArrowUpDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Sort</span>
        </button>

        <BottomSheet isOpen={isOpen} onClose={() => setIsOpen(false)} title="Sort by">
          <ul className="-mx-2">
            {options.map((option) => {
              const isSelected = currentOrdering === option.value;
              return (
                <li key={option.value}>
                  <button
                    type="button"
                    onClick={() => handleSelect(option.value)}
                    aria-pressed={isSelected}
                    className={cn(
                      "flex min-h-12 w-full items-center justify-between rounded-xl px-3 text-left text-base transition-colors hover:bg-muted",
                      isSelected ? "font-semibold text-primary" : "text-foreground"
                    )}
                  >
                    {option.label}
                    {isSelected ? <Check className="h-5 w-5 shrink-0" aria-hidden="true" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </BottomSheet>
      </>
    );
  }

  const selectClass =
    variant === "minimal"
      ? "h-9 w-full bg-muted/20 px-2 text-xs uppercase tracking-[0.18em] text-foreground sm:w-[13rem] border border-border/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30 rounded-md"
      : "h-10 min-h-10 w-full rounded-xl border border-border/60 bg-transparent px-3 text-sm text-foreground sm:w-[12.5rem] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30";

  return (
    <select
      value={currentOrdering}
      onChange={(event) => {
        handleSelect(event.target.value);
      }}
      className={cn(selectClass, className)}
      aria-label="Sort products"
    >
      {options.map((option) => (
        <option key={option.value || "default"} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

