"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { SearchX } from "lucide-react";
import type { ProductListItem } from "@/lib/types";
import { ProductCard } from "@/components/products/ProductCard";
import { ProductCardVariant, type ProductCardVariantName } from "@/components/products/ProductCardVariants";
import { ProductCardSkeleton } from "@/components/products/ProductCardSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils";

const QuickViewModal = dynamic(
  () => import("@/components/products/QuickViewModal").then((mod) => mod.QuickViewModal),
  {
    ssr: false,
  }
);

function gridColsClass(cols: number, cardStyle: string): string {
  // Mobile-first: 2-up on phones, scale up at sm/md/lg without horizontal overflow
  if (cardStyle === "fashion") {
    if (cols === 1) return "grid-cols-1";
    if (cols === 2) return "grid-cols-2";
    if (cols === 6) return "grid-cols-2 xs:grid-cols-3 md:grid-cols-4 lg:grid-cols-6";
    return "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";
  }
  if (cardStyle === "minimal") {
    if (cols === 1) return "grid-cols-1";
    if (cols === 2) return "grid-cols-2";
    if (cols === 6) return "grid-cols-2 xs:grid-cols-3 md:grid-cols-4 lg:grid-cols-6";
    return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";
  }
  if (cols === 1) return "grid-cols-1";
  if (cols === 2) return "grid-cols-2";
  if (cols === 6) return "grid-cols-2 xs:grid-cols-3 md:grid-cols-4 lg:grid-cols-6";
  return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";
}

export function ProductGrid({
  products,
  cols = 4,
  cardVariant,
  cardStyle = "default",
  allowQuickView = true,
  showWishlist = true,
  isLoading = false,
  layout = "grid",
  emptyMessage = "No products found",
}: {
  products: ProductListItem[];
  cols?: number;
  cardVariant?: ProductCardVariantName;
  cardStyle?: "default" | "minimal" | "fashion";
  allowQuickView?: boolean;
  showWishlist?: boolean;
  isLoading?: boolean;
  layout?: "grid" | "rail";
  emptyMessage?: string;
}) {
  const [quickViewSlug, setQuickViewSlug] = React.useState<string | null>(null);
  const showQuickViewButton = cardStyle !== "minimal";

  if (isLoading) {
    return (
      <div className={cn("grid gap-3 xs:gap-4 sm:gap-5 lg:gap-6", gridColsClass(cols, cardStyle))}>
        {Array.from({ length: 6 }).map((_, index) => (
          <ProductCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (!products.length) {
    return (
      <EmptyState
        icon={SearchX}
        title={emptyMessage}
        description="Try fewer filters or another search word."
      />
    );
  }

  return (
    <>
      <div
        className={cn(
          layout === "rail"
            ? "product-rail"
            : cn("grid gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 lg:gap-x-5", gridColsClass(cols, cardStyle))
        )}
      >
        {products.map((product, index) => (
          cardVariant ? (
            <ProductCardVariant
              key={product.id}
              product={product}
              variant={cardVariant}
              onQuickView={allowQuickView ? setQuickViewSlug : undefined}
              priority={index === 0}
            />
          ) : (
            <ProductCard
              key={product.id}
              product={product}
              variant={
                cardStyle === "fashion"
                  ? "fashion"
                  : cardStyle === "minimal"
                  ? "minimal"
                  : "grid"
              }
              showWishlist={showWishlist}
              showQuickView={showQuickViewButton}
              onQuickView={allowQuickView ? setQuickViewSlug : undefined}
              priority={index === 0}
            />
          )
        ))}
      </div>
      {allowQuickView ? (
        <QuickViewModal
          slug={quickViewSlug}
          isOpen={Boolean(quickViewSlug)}
          onClose={() => setQuickViewSlug(null)}
        />
      ) : null}
    </>
  );
}
