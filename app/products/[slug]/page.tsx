import type { Metadata } from "next";
import { apiFetch, ApiError } from "@/lib/api";
import type { ProductDetail } from "@/lib/types";
import { notFound, redirect } from "next/navigation";
import { ProductDetailClient } from "@/components/products/ProductDetailClient";
import { getServerLocaleHeaders, getServerLang } from "@/lib/serverLocale";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildBreadcrumbList, buildPageMetadata, buildProductSchema, buildProductKeywords, stripHtml, optimizeProductTitle } from "@/lib/seo";
import { buildCategoryPath } from "@/lib/categoryPaths";
import { buildProductCategoryTrail, buildProductPath, getProductCategoryPath } from "@/lib/productPaths";

async function getProduct(slug: string) {
  try {
    const response = await apiFetch<ProductDetail>(`/catalog/products/${slug}/`, {
      headers: await getServerLocaleHeaders()
    });
    return response.data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [product, lang] = await Promise.all([getProduct(slug), getServerLang()]);
  const metadataImages = [
    product.primary_image || undefined,
    ...(product.images?.slice(0, 5).map((image) => image.image) || []),
  ];
  const productKeywords = buildProductKeywords(product, lang);

  return buildPageMetadata({
    title: optimizeProductTitle(product),
    description:
      product.meta_description ||
      stripHtml(product.short_description) ||
      stripHtml(product.description) ||
      "Explore product details on Bunoraa.",
    path: buildProductPath(product),
    images: metadataImages,
    keywords: productKeywords,
    lang,
  });
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProduct(slug);

  const canonicalPath = buildProductPath(product);
  const legacyPath = `/products/${product.slug}/`;
  if (canonicalPath !== legacyPath) {
    redirect(canonicalPath);
  }

  const canonicalCategoryPath = getProductCategoryPath(product);
  const categoryTrail = buildProductCategoryTrail(product);
  const breadcrumbItems = [{ name: "Home", url: "/" }];
  if (categoryTrail.length) {
    categoryTrail.forEach((crumb) => {
      breadcrumbItems.push({ name: crumb.name, url: buildCategoryPath(crumb.slugPath) });
    });
  } else if (product.primary_category) {
    breadcrumbItems.push({
      name: product.primary_category.name,
      url: buildCategoryPath(canonicalCategoryPath),
    });
  } else {
    breadcrumbItems.push({ name: "Products", url: "/products/" });
  }
  breadcrumbItems.push({ name: product.name, url: canonicalPath });
  const breadcrumbs = buildBreadcrumbList(breadcrumbItems);
  const productSchema = product.schema_org || buildProductSchema(product);
  const jsonLd = [breadcrumbs, ...(productSchema ? [productSchema] : [])];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-content px-[var(--page-gutter)] pb-10 sm:py-10">
        <ProductDetailClient product={product} />
      </div>
      <JsonLd data={jsonLd} />
    </div>
  );
}
