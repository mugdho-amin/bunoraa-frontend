"use client";

import { ProductPopup } from "@/components/products/ProductPopup";
import type { ProductListItem } from "@/lib/types";

export function VariantPopup({
  product,
  isOpen,
  onClose,
}: {
  product: ProductListItem;
  isOpen: boolean;
  onClose: () => void;
}) {
  return <ProductPopup slug={product.slug} product={product} isOpen={isOpen} onClose={onClose} />;
}
