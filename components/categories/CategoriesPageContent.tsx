import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";
import { getDepartments, getLatestProducts, type Department } from "@/lib/storefrontFallback";
import { normalizeCategorySlugPath } from "@/lib/categoryPaths";
import { apiFetch } from "@/lib/api";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildCollectionPage, buildItemList } from "@/lib/seo";
import { buildCategoryPath } from "@/lib/categoryPaths";
import { getTranslations } from "@/lib/i18n.server";
import { asArray } from "@/lib/array";
import { logger } from "@/lib/logger";

type Category = Department & { product_count?: number | null };

async function getCategories(): Promise<Category[]> {
  try {
    const response = await apiFetch<Category[]>("/catalog/categories/", { params: { parent_id: "null", has_products: true } });
    const categories = asArray<Category>(response.data);
    if (categories.length) return categories;
  } catch (error) {
    logger.error("categories page fetch failed", error);
  }
  return getDepartments();
}

export async function CategoriesPageContent() {
  const { t } = await getTranslations();
  const [categories, products] = await Promise.all([getCategories(), getLatestProducts()]);
  if (!categories.length) {
    return (
      <div className="page-shell flex min-h-[60vh] flex-col items-center justify-center text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{t("common.header.categories")}</h1>
        <p className="mt-2 text-muted-foreground">We could not load the categories.</p>
        <Link href="/products/" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">
          See all products
        </Link>
      </div>
    );
  }
  // First available photo of a product stands in for a missing category photo.
  const photoFor = (category: Category) => {
    if (category.image) return category.image;
    const match = products.find(
      (product) =>
        product.primary_image &&
        normalizeCategorySlugPath(product.primary_category_slug_path).split("/")[0] === category.slug
    );
    return (match?.primary_image as string | null | undefined) || null;
  };
  const listId = "/categories/#itemlist";
  const list = buildItemList(categories.map((category) => ({ name: category.name, url: buildCategoryPath(category.slug_path || category.slug), image: category.image || undefined, description: undefined })), t("common.header.categories") || "Categories", listId);
  const collectionPage = buildCollectionPage({ name: t("common.header.categories") || "Categories", description: "Browse Bunoraa product categories.", url: "/categories/", itemListId: listId });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="page-shell py-4 sm:py-8 lg:py-12">
        <h1 className="mb-4 text-2xl font-semibold tracking-tight sm:mb-6 sm:text-3xl lg:text-4xl">
          {t("common.header.categories")}
        </h1>
        <ul className="grid gap-3 md:grid-cols-2 lg:gap-5 xl:grid-cols-3">
          {categories.map((category) => {
            const href = buildCategoryPath(category.slug_path || category.slug);
            const children = asArray<Department>(category.children).slice(0, 8);
            return (
              <li key={category.id} className="overflow-hidden rounded-2xl border border-border/70 bg-card">
                <Link href={href} prefetch={false} className="group flex items-center gap-4 p-3 transition-colors hover:bg-muted/50">
                  <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-muted">
                    <SafeImage
                      src={photoFor(category)}
                      alt=""
                      fill
                      sizes="80px"
                      className="object-cover"
                      fallback={
                        <span className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/10 to-accent/20 text-2xl font-semibold text-primary" aria-hidden="true">
                          {category.name.charAt(0)}
                        </span>
                      }
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-semibold tracking-tight">{category.name}</span>
                    {typeof category.product_count === "number" && category.product_count > 0 ? (
                      <span className="block text-sm text-muted-foreground">{category.product_count} items</span>
                    ) : null}
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                {children.length ? (
                  <ul className="scroll-row gap-2 px-3 pb-3" aria-label={`${category.name} subcategories`}>
                    {children.map((child) => (
                      <li key={child.id}>
                        <Link
                          href={buildCategoryPath(child.slug_path || `${category.slug_path || category.slug}/${child.slug}`)}
                          prefetch={false}
                          className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-muted px-4 text-sm font-medium transition-colors hover:text-primary"
                        >
                          {child.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
        <Link
          href="/products/"
          className="pressable mt-4 flex min-h-12 items-center justify-center rounded-full border border-border bg-card px-6 text-base font-semibold transition-colors hover:border-primary/50 hover:text-primary sm:mt-6 sm:inline-flex"
        >
          See all products
        </Link>
      </div>
      <JsonLd data={[collectionPage, list]} />
    </div>
  );
}
