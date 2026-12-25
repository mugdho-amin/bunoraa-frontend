import dynamic from "next/dynamic";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import type { ProductListItem, ProductFilterResponse } from "@/lib/types";
import type { CategoryFacet } from "@/components/products/FilterPanel";
import { Button } from "@/components/ui/Button";
import { JsonLd } from "@/components/seo/JsonLd";
import { getServerLocaleHeaders } from "@/lib/serverLocale";
import { buildItemList, buildSearchResultsPage } from "@/lib/seo";
import { buildCategoryPath } from "@/lib/categoryPaths";
import { buildProductPath } from "@/lib/productPaths";
import { getTranslations } from "@/lib/i18n.server";
import { MetaPixelEvent } from "@/components/analytics/MetaPixelEvent";
import { SearchBar } from "@/components/search/SearchBar";
import { getDepartments, getLatestProducts } from "@/lib/storefrontFallback";

const ProductGrid = dynamic(() => import("@/components/products/ProductGrid").then((mod) => mod.ProductGrid));
const FilterPanel = dynamic(() => import("@/components/products/FilterPanel").then((mod) => mod.FilterPanel));
const MobileFilterSortBar = dynamic(() => import("@/components/products/MobileFilterSortBar").then((mod) => mod.MobileFilterSortBar));
const AppliedFilters = dynamic(() => import("@/components/products/AppliedFilters").then((mod) => mod.AppliedFilters));
const SortMenu = dynamic(() => import("@/components/products/SortMenu").then((mod) => mod.SortMenu));
const ViewToggle = dynamic(() => import("@/components/products/ViewToggle").then((mod) => mod.ViewToggle));
const RecentlyViewedSection = dynamic(() => import("@/components/products/RecentlyViewedSection").then((mod) => mod.RecentlyViewedSection));

type SearchParams = Record<string, string | string[] | undefined>;
type SearchResponse = { products: ProductListItem[]; categories: Array<{ id: string; name: string; slug: string; slug_path?: string | null }>; query: string };

async function getSearchMeta(query: string) { const response = await apiFetch<SearchResponse>("/catalog/search/", { params: { q: query }, headers: await getServerLocaleHeaders(), next: { revalidate: 300 } }); return response.data; }

async function getProducts(searchParams: SearchParams) {
  const params: Record<string, string | number | boolean | Array<string | number | boolean> | undefined> = {};
  Object.entries(searchParams).forEach(([key, value]) => {
    if (key === "view" || key === "cols") return;
    if (value === undefined) return;
    if (Array.isArray(value)) { const filtered = value.filter(v => String(v).trim() !== ""); if (filtered.length > 0) params[key] = filtered; return; }
    if (typeof value === "string") { const trimmed = value.trim(); if (key === "q" && trimmed !== "") { params.search = trimmed; return; } if (key === "page") { params[key] = Number(trimmed) || 1; return; } if (trimmed !== "") params[key] = trimmed; }
  });
  return apiFetch<ProductListItem[]>("/catalog/products/", { params, headers: await getServerLocaleHeaders() });
}

async function getFilters(query: string) { const response = await apiFetch<ProductFilterResponse>("/catalog/products/filters/", { params: query ? { q: query } : undefined, headers: await getServerLocaleHeaders(), next: { revalidate: 300 } }); return response.data; }

async function getCategoryFacets(slug: string) { const response = await apiFetch<CategoryFacet[]>(`/catalog/categories/${slug}/facets/`, { headers: await getServerLocaleHeaders() }); return response.data; }

export async function SearchPageContent({ searchParams }: { searchParams: SearchParams }) {
  const { t } = await getTranslations();
  const query = typeof searchParams.q === "string" ? searchParams.q : "";
  const rawCols = searchParams.cols;
  const cols = rawCols === "1" || rawCols === "2" || rawCols === "6" ? Number(rawCols) : 4;
  const currentPage = Number(searchParams.page || 1) || 1;

  if (!query) {
    const [departments, latest] = await Promise.all([getDepartments(), getLatestProducts()]);
    const suggestions = latest.filter((product) => product.is_in_stock).slice(0, 8);
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="page-shell space-y-8 py-4 sm:py-8 lg:py-12">
          <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("common.search.catalog_search")}</h1>
            <SearchBar autoFocus />
          </div>
          {departments.length ? (
            <nav aria-label="Departments">
              <h2 className="mb-3 text-sm font-medium text-muted-foreground">Browse by department</h2>
              <ul className="flex flex-wrap gap-2">
                {departments.map((department) => (
                  <li key={department.id}>
                    <Link
                      href={buildCategoryPath(department.slug_path || department.slug)}
                      prefetch={false}
                      className="pressable inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:border-primary/50 hover:text-primary"
                    >
                      {department.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          {suggestions.length ? (
            <section aria-labelledby="search-available">
              <h2 id="search-available" className="section-title mb-4">Available now</h2>
              <ProductGrid products={suggestions} cardStyle="minimal" />
            </section>
          ) : null}
        </div>
      </div>
    );
  }

  const [meta, productsResponse, filterData] = await Promise.all([
    getSearchMeta(query), getProducts(searchParams), getFilters(query).catch(() => null),
  ]);

  const facetCategory = (typeof searchParams.category === "string" && searchParams.category) || meta.categories[0]?.slug || "";
  const facets = facetCategory ? await getCategoryFacets(facetCategory).catch(() => []) : [];

  const rawData = productsResponse.data as ProductListItem[] | { results?: ProductListItem[]; count?: number; next?: string | null; previous?: string | null };
  const products = Array.isArray(rawData) ? rawData : Array.isArray(rawData?.results) ? rawData.results : [];

  const listId = `/search/?q=${encodeURIComponent(query)}#itemlist`;
  const productList = buildItemList(products.slice(0, 50).map((product) => ({ name: product.name, url: buildProductPath(product), image: (product.primary_image as string | undefined) || undefined, description: product.short_description || undefined })), `${t("common.search.results_for")} "${query}"`, listId);
  const searchPageSchema = buildSearchResultsPage({ name: `${t("common.search.results_for")} "${query}"`, description: `Products matching "${query}".`, url: `/search/?q=${encodeURIComponent(query)}`, itemListId: listId });

  const pagination = productsResponse.meta?.pagination || (rawData && !Array.isArray(rawData) ? { count: rawData.count ?? products.length, next: rawData.next ?? null, previous: rawData.previous ?? null, page: currentPage, page_size: products.length, total_pages: rawData.count ? Math.max(1, Math.ceil(rawData.count / Math.max(products.length, 1))) : 1 } : undefined);
  const totalCount = pagination?.count ?? products.length;
  const showFilters = totalCount > 1;
  const showPagination = (pagination?.total_pages ? pagination.total_pages > 1 : totalCount > products.length) && products.length > 0;
  const showRecentlyViewed = totalCount > 1;

  const baseParams = new URLSearchParams();
  Object.entries(searchParams).forEach(([key, value]) => {
    if (key === "page" || value === undefined) return;
    if (Array.isArray(value)) { value.forEach((item) => baseParams.append(key, item)); } else if (value !== "") { baseParams.set(key, value); }
  });
  const pageLink = (page: number) => { const params = new URLSearchParams(baseParams.toString()); params.set("page", String(page)); return `?${params.toString()}`; };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <MetaPixelEvent
        eventName="Search"
        eventKey={`search:${query}`}
        params={{ search_string: query, content_category: "Product" }}
      />
      <div className="mx-auto w-full max-w-content px-[var(--page-gutter)] py-4 sm:py-6 lg:py-10">
        <div className="mb-4 lg:hidden">
          <SearchBar key={query} defaultQuery={query} />
        </div>
        <div className="mb-3 flex items-center justify-between gap-4 lg:mb-8">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="break-words text-xl font-semibold tracking-tight sm:text-3xl">{t("common.search.results_for")} &quot;{query}&quot;</h1>
            <p className="text-sm text-muted-foreground">{totalCount} {totalCount === 1 ? "item" : "items"}</p>
          </div>
          <div className="hidden shrink-0 items-center gap-3 lg:flex">
            <SortMenu /><ViewToggle />
          </div>
        </div>

        {meta.categories.length ? (
          <div className="scroll-row -mx-[var(--page-gutter)] mb-3 gap-2 px-[var(--page-gutter)] lg:mb-6">
            {meta.categories.map((category) => (
              <Link key={category.id} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:border-primary/50 hover:text-primary" href={buildCategoryPath(category.slug_path || category.slug)}>{category.name}</Link>
            ))}
          </div>
        ) : null}

        {showFilters ? <MobileFilterSortBar filters={filterData} facets={facets} productCount={totalCount} /> : null}

        <div className={showFilters ? "grid gap-8 lg:grid-cols-[260px_1fr]" : "grid gap-8"}>
          {showFilters ? <aside className="hidden lg:block"><FilterPanel filters={filterData} facets={facets} productCount={totalCount} /></aside> : null}
          <div className="min-w-0 space-y-6">
            <AppliedFilters />
            <ProductGrid products={products} cols={cols} cardStyle="minimal" emptyMessage={t("common.search.no_results")} />
            {showPagination ? (
              <div className="mt-10 flex items-center justify-between">
                {pagination?.previous ? <Button asChild variant="ghost" size="sm"><Link href={pageLink(currentPage - 1)}>{t("common.search.previous")}</Link></Button> : <span className="rounded-xl px-4 py-2 text-sm text-muted-foreground">{t("common.search.previous")}</span>}
                <span className="text-sm text-muted-foreground">{t("common.search.page")} {currentPage}{pagination?.total_pages ? ` ${t("common.search.of")} ${pagination.total_pages}` : ""}</span>
                {pagination?.next ? <Button asChild variant="ghost" size="sm"><Link href={pageLink(currentPage + 1)}>{t("common.search.next")}</Link></Button> : <span className="rounded-xl px-4 py-2 text-sm text-muted-foreground">{t("common.search.next")}</span>}
              </div>
            ) : null}
          </div>
        </div>
        {showRecentlyViewed ? <div className="mt-12"><RecentlyViewedSection /></div> : null}
      </div>
      {products.length ? <JsonLd data={[searchPageSchema, productList]} /> : null}
    </div>
  );
}
