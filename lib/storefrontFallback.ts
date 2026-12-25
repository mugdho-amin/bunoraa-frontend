import "server-only";

import { cache } from "react";
import { apiFetch } from "@/lib/api";
import { asArray } from "@/lib/array";
import { logger } from "@/lib/logger";
import { normalizeCategorySlugPath } from "@/lib/categoryPaths";
import type { ProductListItem } from "@/lib/types";

/**
 * The backend's "categories with products" list and homepage payload can both
 * come back empty while the catalogue itself has products. These helpers fill
 * that gap from the category tree and the product list. Call them only when
 * the primary source is empty: each is one cached request shared by all pages.
 */
const REVALIDATE_SECONDS = 900;

export type Department = {
  id: string;
  name: string;
  slug: string;
  slug_path?: string | null;
  image?: string | null;
  children?: Department[] | null;
};

const getCategoryTree = cache(async (): Promise<Department[]> => {
  try {
    const response = await apiFetch<Department[]>("/catalog/categories/tree/", {
      next: { revalidate: REVALIDATE_SECONDS, tags: ["category"] },
      suppressError: true,
    });
    return asArray<Department>(response.data);
  } catch (error) {
    logger.error("storefront category tree fetch failed", error);
    return [];
  }
});

export const getLatestProducts = cache(async (): Promise<ProductListItem[]> => {
  try {
    const response = await apiFetch<ProductListItem[] | { results?: ProductListItem[] }>(
      "/catalog/products/",
      { next: { revalidate: REVALIDATE_SECONDS, tags: ["product"] }, suppressError: true }
    );
    return sortInStockFirst(asArray<ProductListItem>(response.data));
  } catch (error) {
    logger.error("storefront latest products fetch failed", error);
    return [];
  }
});

/** Stable: keeps the backend order inside each group. */
export function sortInStockFirst(products: ProductListItem[]): ProductListItem[] {
  return [
    ...products.filter((product) => product.is_in_stock),
    ...products.filter((product) => !product.is_in_stock),
  ];
}

/** Departments known to hold products come first; the rest keep their order. */
export function orderDepartments(
  departments: Department[],
  products: ProductListItem[]
): Department[] {
  const stocked = new Set(
    products
      .map((product) => normalizeCategorySlugPath(product.primary_category_slug_path).split("/")[0])
      .filter(Boolean)
  );
  return [
    ...departments.filter((department) => stocked.has(department.slug)),
    ...departments.filter((department) => !stocked.has(department.slug)),
  ];
}

export const getDepartments = cache(async (): Promise<Department[]> => {
  const [tree, products] = await Promise.all([getCategoryTree(), getLatestProducts()]);
  return orderDepartments(tree, products);
});
