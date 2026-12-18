import "server-only";

import { cache } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import { normalizeCategorySlugPath } from "@/lib/categoryPaths";
import { logger } from "@/lib/logger";

type CategoryTreeNode = {
  slug?: string | null;
  children?: CategoryTreeNode[] | null;
};

type PageSummary = {
  slug?: string | null;
};

const getCategoryTree = cache(async (): Promise<CategoryTreeNode[]> => {
  try {
    const response = await apiFetch<CategoryTreeNode[]>("/catalog/categories/tree/", {
      next: { revalidate: 30, tags: ["category"] },
      suppressError: true,
      suppressErrorStatus: [404],
    });
    return Array.isArray(response.data) ? response.data : [];
  } catch (e) {
    logger.error("getCategoryTree fetch failed", e);
    if (e instanceof ApiError && e.status === 404) return [];
    // Do not pretend the category is missing when the backend is down: that
    // used to turn /women/, /kids/ and /home-decor/ into noindex soft-404s.
    throw new Error("Category tree unavailable", { cause: e });
  }
});

function matchesCategoryPath(nodes: CategoryTreeNode[], parts: string[], index = 0): boolean {
  const segment = parts[index];
  if (!segment) return false;

  const node = nodes.find((candidate) => {
    const slug = String(candidate?.slug || "").trim();
    return slug === segment;
  });
  if (!node) return false;
  if (index === parts.length - 1) return true;

  const children = Array.isArray(node.children) ? node.children : [];
  return matchesCategoryPath(children, parts, index + 1);
}

export async function categoryPathExists(slugPath: string): Promise<boolean> {
  const normalized = normalizeCategorySlugPath(slugPath);
  if (!normalized) return false;
  const tree = await getCategoryTree();
  if (!tree.length) return false;
  return matchesCategoryPath(tree, normalized.split("/"));
}

const getPublishedPageSlugs = cache(async (): Promise<Set<string>> => {
  try {
    const response = await apiFetch<PageSummary[]>("/cms/", {
      next: { revalidate: 30, tags: ["cms"] },
      suppressError: true,
      suppressErrorStatus: [404],
    });
    const pages = Array.isArray(response.data) ? response.data : [];
    return new Set(
      pages
        .map((page) => String(page?.slug || "").trim())
        .filter(Boolean)
    );
  } catch (e) {
    logger.error("getPublishedPageSlugs fetch failed", e);
    if (e instanceof ApiError && e.status === 404) return new Set<string>();
    throw new Error("CMS page list unavailable", { cause: e });
  }
});

export async function publishedPageSlugExists(slug: string): Promise<boolean> {
  const normalized = String(slug || "").trim().replace(/^\/+|\/+$/g, "");
  if (!normalized || normalized.includes("/")) return false;
  const slugs = await getPublishedPageSlugs();
  return slugs.has(normalized);
}
