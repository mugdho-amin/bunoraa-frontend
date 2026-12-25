"use client";

import { ProductPopup } from "@/components/products/ProductPopup";

export function QuickViewModal(props: {
  slug: string | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  return <ProductPopup {...props} />;
}
