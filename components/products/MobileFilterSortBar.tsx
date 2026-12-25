"use client";

import * as React from "react";
import { FilterDrawer } from "./FilterDrawer";
import { SortMenu } from "./SortMenu";
import type { ProductFilterResponse } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CategoryFacet, CategoryFilterItem } from "./FilterPanel";
import { ViewToggle } from "./ViewToggle";

interface MobileFilterSortBarProps {
  filters: ProductFilterResponse | null;
  facets?: CategoryFacet[];
  categories?: CategoryFilterItem[];
  productCount?: number;
  currentCategoryPath?: string;
  className?: string;
}

export function MobileFilterSortBar({
  filters,
  facets,
  categories,
  productCount,
  currentCategoryPath,
  className,
}: MobileFilterSortBarProps) {
  return (
    <div
      className={cn(
        "sticky top-[var(--mobile-header-offset)] z-30 -mx-[var(--page-gutter)] mb-4 border-y border-border/60 bg-background/95 px-[var(--page-gutter)] backdrop-blur-xl transition-[top] duration-300 lg:hidden",
        className
      )}
    >
      <div className="flex items-center gap-2 py-2">
        <FilterDrawer
          filters={filters}
          facets={facets}
          categories={categories}
          productCount={productCount}
          currentCategoryPath={currentCategoryPath}
          className="flex-1"
        />
        <div className="flex-1">
          <SortMenu variant="drawer" className="w-full" />
        </div>
        <ViewToggle className="shrink-0 p-0" />
      </div>
    </div>
  );
}
