import Link from "next/link";
import { apiFetch } from "@/lib/api";
import type { MenuPage } from "@/lib/types";
import { HeaderClient } from "@/components/layout/HeaderClient";
import { HeaderBrand } from "@/components/layout/HeaderBrand";
import { SearchBar } from "@/components/search/SearchBar";
import { MobileNavWrapper } from "@/components/layout/MobileNavWrapper";
import { MobileHeaderVisibility } from "@/components/layout/MobileHeaderVisibility";
import { TranslatedHeaderLink } from "@/components/layout/TranslatedHeaderLink";
import { asArray } from "@/lib/array";
import { buildCategoryPath } from "@/lib/categoryPaths";
import { hasPublishedBundles } from "@/lib/bundles";
import { getSiteSettings } from "@/lib/siteSettings.server";
import { getDepartments } from "@/lib/storefrontFallback";
import { MobileBackButton, MobileHeaderActions } from "@/components/layout/MobileHeaderControls";

type Category = { id: string; name: string; slug: string; slug_path?: string | null; product_count?: number | null };

async function getMenuPages() {
  try {
    const response = await apiFetch<MenuPage[]>("/cms/menu/", {
      next: { revalidate: 300 },
    });
    return asArray<MenuPage>(response.data);
  } catch {
    return [];
  }
}

async function getTopCategories() {
  try {
    const response = await apiFetch<Category[]>("/catalog/categories/", {
      params: { page_size: 8, has_products: true },
      next: { revalidate: 300 },
    });
    return asArray<Category>(response.data);
  } catch {
    return [];
  }
}

export async function Header() {
  const [menuResult, categoryResult, bundleAvailabilityResult, siteSettingsResult] =
    await Promise.allSettled([
    getMenuPages(),
    getTopCategories(),
    hasPublishedBundles(),
    getSiteSettings(),
  ]);
  const menuPages = menuResult.status === "fulfilled" ? menuResult.value : [];
  const stockedCategories = categoryResult.status === "fulfilled"
    ? categoryResult.value.filter(c => (c.product_count ?? 1) > 0)
    : [];
  const categories: Category[] = stockedCategories.length
    ? stockedCategories
    : await getDepartments();
  const hasBundles =
    bundleAvailabilityResult.status === "fulfilled"
      ? bundleAvailabilityResult.value
      : false;
  const siteSettings = siteSettingsResult.status === "fulfilled" ? siteSettingsResult.value : null;
  const brandName = siteSettings?.company_name?.trim() || siteSettings?.site_name?.trim() || "Bunoraa";

  return (
    <MobileHeaderVisibility>
      <header className="border-b border-border/70 bg-background/90 backdrop-blur-xl supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto w-full max-w-content px-[var(--page-gutter)] pt-[var(--safe-top)] lg:py-3">
          {/* Phones and tablets: slim app bar */}
          <div className="-mx-1.5 grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-1 lg:hidden">
            <div className="flex items-center">
              <MobileBackButton />
              <MobileNavWrapper
                categories={categories}
                menuPages={menuPages}
                hasBundles={hasBundles}
              />
            </div>
            <div className="justify-self-center">
              <HeaderBrand defaultBrandName={brandName} />
            </div>
            <div className="justify-self-end">
              <MobileHeaderActions />
            </div>
          </div>

          {/* Desktop layout */}
          <div className="hidden items-center justify-between gap-4 lg:flex">
            <div className="flex min-w-0 flex-1 items-center gap-5 xl:gap-7">
              <HeaderBrand defaultBrandName={brandName} />
              <nav className="flex min-w-0 items-center gap-4 text-sm xl:gap-5" aria-label="Primary">
                <TranslatedHeaderLink
                  href="/preorders/"
                  className="group relative inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary transition duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary hover:text-primary-foreground hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  labelKey="Preorders"
                  badgeKey="New"
                />
                {categories.slice(0, 5).map((category, index) => (
                  <Link
                    key={category.id}
                    className={`link-underline whitespace-nowrap py-2 text-sm font-medium text-foreground/80 transition hover:text-foreground ${
                      index > 2 ? "hidden xl:inline-flex" : "inline-flex"
                    }`}
                    href={buildCategoryPath(category.slug_path || category.slug)}
                    prefetch={false}
                  >
                    {category.name}
                  </Link>
                ))}
                {menuPages.slice(0, 3).map((page) => (
                  <Link
                    key={page.id}
                    className="link-underline hidden whitespace-nowrap py-2 text-sm text-muted-foreground transition hover:text-foreground 2xl:inline-flex"
                    href={`/pages/${page.slug}/`}
                    prefetch={false}
                  >
                    {page.title}
                  </Link>
                ))}
              </nav>
            </div>
            <div className="w-56 shrink-0 xl:w-72">
              <SearchBar hideSubmitButtonOnDesktop />
            </div>
            <HeaderClient />
          </div>
        </div>
      </header>
    </MobileHeaderVisibility>
  );
}
