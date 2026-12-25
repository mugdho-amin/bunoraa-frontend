"use client";

import * as React from "react";
import type { ProductFilterResponse } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import {
  FilterPanel,
  CategoryFacet,
  CategoryFilterItem,
} from "@/components/products/FilterPanel";
import { cn } from "@/lib/utils";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { clearAllFilters } from "@/lib/productFilters";

export function FilterDrawer({
  filters,
  facets,
  categories,
  productCount,
  className,
  currentCategoryPath,
  variant = "default",
}: {
  filters: ProductFilterResponse | null;
  facets?: CategoryFacet[];
  categories?: CategoryFilterItem[];
  productCount?: number;
  className?: string;
  currentCategoryPath?: string;
  variant?: "default" | "minimal";
}) {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  
  const shouldHideFilters = typeof productCount === "number" && productCount <= 1 && !searchParams.toString();

  const handleClearAll = () => {
    const params = clearAllFilters(searchParams);
    const url = `${pathname}?${params.toString()}`;
    router.push(url);
    
  };

  if (shouldHideFilters) {
    return null;
  }

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        className="pressable inline-flex h-11 w-full min-w-0 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Filters</span>
      </button>

      <BottomSheet
        isOpen={open}
        onClose={() => setOpen(false)}
        id="mobile-filter-drawer"
        title="Filters"
        className="h-[88dvh]"
        headerAction={
          <button
            type="button"
            className="px-2 text-sm font-semibold text-primary"
            onClick={handleClearAll}
          >
            Reset
          </button>
        }
        footer={
          <Button className="h-12 w-full rounded-full text-base" onClick={() => setOpen(false)}>
            {typeof productCount === "number"
              ? `Show ${productCount} ${productCount === 1 ? "item" : "items"}`
              : "Show results"}
          </Button>
        }
      >
        <FilterPanel
          filters={filters}
          facets={facets}
          categories={categories}
          productCount={productCount}
          currentCategoryPath={currentCategoryPath}
          variant={variant}
        />
      </BottomSheet>
    </div>
  );
}
