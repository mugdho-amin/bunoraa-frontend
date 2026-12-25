import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import dynamicImport from "next/dynamic";
import type { Collection, ProductListItem } from "@/lib/types";
import { asArray } from "@/lib/array";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl, buildItemList, buildLocalBusinessSchema, cleanObject } from "@/lib/seo";
import { buildProductPath } from "@/lib/productPaths";
import { SectionSkeleton } from "@/components/ui/Skeleton";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { CategoryBand } from "@/components/products/CategoryBand";
import { HeroBannerSlider } from "@/components/promotions/HeroBannerSlider";
import type { HeroBanner } from "@/components/promotions/HeroBannerSlider";
import { Search } from "lucide-react";
import { getDepartments, getLatestProducts } from "@/lib/storefrontFallback";
import { buildCategoryPath } from "@/lib/categoryPaths";

const ProductGrid = dynamicImport(() => import("@/components/products/ProductGrid").then((mod) => mod.ProductGrid));
const RecentlyViewedSection = dynamicImport(() => import("@/components/products/RecentlyViewedSection").then((mod) => mod.RecentlyViewedSection));
const HomeProductTabs = dynamicImport(() => import("@/components/products/HomeProductTabs").then((mod) => mod.HomeProductTabs));

type FeaturedCategory = { id: string; name: string; slug: string; slug_path?: string | null; image?: string | null; icon?: string | null; product_count?: number | null; is_featured?: boolean | null; };
type Spotlight = { id: string; name?: string; placement?: string; product?: ProductListItem | null; category?: FeaturedCategory | null; };
type Banner = HeroBanner & { position?: string | null; };
type CategoryBandData = { category: FeaturedCategory; products: ProductListItem[]; };
type HomepageData = { featured_products: ProductListItem[]; new_arrivals: ProductListItem[]; bestsellers: ProductListItem[]; on_sale: ProductListItem[]; featured_categories: FeaturedCategory[]; category_bands?: CategoryBandData[]; collections: Collection[]; spotlights?: Spotlight[]; show_by_categories?: FeaturedCategory[]; };
type SiteSettings = { site_name?: string | null; site_tagline?: string | null; tagline?: string | null; site_description?: string | null; cover_video_url?: string | null; cover_video_mp4?: string | null; cover_video_webm?: string | null; cover_video_poster?: string | null; brand_slogan?: string | null; brand_story_short?: string | null; } | null;

const pickText = (...values: Array<string | null | undefined>) => { for (const value of values) { if (value && value.trim()) return value.trim(); } return ""; };
const getImage = (product: ProductListItem | null | undefined) => {
  if (!product) return null;
  const primary = product.primary_image as unknown as string | { image?: string | null } | null;
  if (!primary) return null;
  if (typeof primary === "string") return primary;
  return primary.image || null;
};

function CategoryBandsLoader({ categoryBandsWithProducts }: { categoryBandsWithProducts: CategoryBandData[] }) {
  return <>{categoryBandsWithProducts.map((band) => <CategoryBand key={band.category.id} band={band} />)}</>;
}

export async function HomePageContent({ heroBanners, siteSettings, homepageData }: { heroBanners: Banner[]; siteSettings: SiteSettings; homepageData: HomepageData | null }) {
  const hd = homepageData ?? { featured_products: [], new_arrivals: [], bestsellers: [], on_sale: [], featured_categories: [], spotlights: [], collections: [], category_bands: [] } as HomepageData;
  const featuredProducts = asArray<ProductListItem>(hd.featured_products);
  const newArrivals = asArray<ProductListItem>(hd.new_arrivals);
  const bestsellers = asArray<ProductListItem>(hd.bestsellers);
  const onSale = asArray<ProductListItem>(hd.on_sale);
  const featuredCategories = asArray<FeaturedCategory>(hd.featured_categories);
  const spotlights = asArray<Spotlight>(hd.spotlights);
  const featuredCategoryIds = new Set(featuredCategories.map((c) => c.id));

  const resolveCategoryId = (p: ProductListItem) => {
    if (p.primary_category_id && featuredCategoryIds.has(p.primary_category_id)) return p.primary_category_id;
    const pathIds = (p.primary_category_path || "").split("/").filter(Boolean);
    for (let i = pathIds.length - 1; i >= 0; i--) if (featuredCategoryIds.has(pathIds[i])) return pathIds[i];
    return null;
  };
  // With no featured categories set, this filter would hide every product.
  const filterProducts = (products: ProductListItem[]) =>
    featuredCategoryIds.size ? products.filter((p) => Boolean(resolveCategoryId(p))) : products;
  const filteredFeaturedProducts = filterProducts(featuredProducts);
  const filteredNewArrivals = filterProducts(newArrivals);
  const filteredBestsellers = filterProducts(bestsellers);
  const filteredOnSale = filterProducts(onSale);
  const categoryBands = asArray<CategoryBandData>(hd.category_bands);

  const seenIds = new Set<string>();
  const categoryBandsWithProducts = categoryBands.map((b) => ({ ...b, products: b.products.filter((p) => { if (!p?.id || resolveCategoryId(p) !== b.category.id || seenIds.has(p.id)) return false; seenIds.add(p.id); return true; }) })).filter((b) => b.products.length > 0);

  const collections = asArray<Collection>(hd.collections);

  const hasCuratedProducts = Boolean(
    categoryBandsWithProducts.length ||
      filteredFeaturedProducts.length ||
      filteredNewArrivals.length ||
      filteredBestsellers.length ||
      filteredOnSale.length
  );
  // Nothing curated in the admin: show the real catalogue, not a blank page.
  const [latestProducts, departments] = await Promise.all([
    hasCuratedProducts ? [] : getLatestProducts(),
    featuredCategories.length ? featuredCategories : getDepartments(),
  ]);
  const availableProducts = latestProducts.filter((product) => product.is_in_stock).slice(0, 8);
  const moreProducts = latestProducts
    .filter((product) => !availableProducts.includes(product))
    .slice(0, 8);
  const brandName = pickText(siteSettings?.site_name);
  const heroDescription = pickText(siteSettings?.site_tagline, siteSettings?.tagline, siteSettings?.site_description);
  const brandSlogan = pickText(siteSettings?.brand_slogan);
  const brandStoryShort = pickText(siteSettings?.brand_story_short);

  const homePageSchema = cleanObject({ "@context": "https://schema.org", "@type": "WebPage", name: brandName, description: heroDescription, url: absoluteUrl("/"), isPartOf: { "@id": absoluteUrl("/#website") } });
  const featuredList = buildItemList(filteredFeaturedProducts.slice(0, 10).map((product) => ({ name: product.name, url: buildProductPath(product), image: getImage(product) || undefined, description: product.short_description || undefined })), "Featured products");
  const collectionsList = buildItemList(collections.slice(0, 10).map((collection) => ({ name: collection.name, url: `/collections/${collection.slug}/`, image: collection.image || undefined, description: collection.description || undefined })), "Collections");
  const jsonLd = [homePageSchema, buildLocalBusinessSchema(), ...(filteredFeaturedProducts.length ? [featuredList] : []), ...(collections.length ? [collectionsList] : [])];

  const sectionWrapperClass = "page-shell section-pad";

  return (
    <div className="bg-background text-foreground">
      <h1 className="sr-only">Bunoraa: Ethically Sourced Artisan Fashion & Home Decor</h1>

      <div className="page-shell pb-3 pt-2 lg:hidden">
        <Link
          href="/search/"
          prefetch={false}
          className="flex h-11 items-center gap-2.5 rounded-full bg-muted px-4 text-[15px] text-muted-foreground"
        >
          <Search className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          Search kurtis, dresses, cushions
        </Link>
      </div>

      <section
        aria-label="Featured promotions"
        className="relative px-[var(--page-gutter)] md:px-0"
      >
        <div className="w-full overflow-hidden rounded-3xl md:rounded-none">
          {heroBanners.length ? (
            <HeroBannerSlider
              banners={heroBanners}
              className="mx-auto"
              autoAdvance={true}
              intervalMs={5000}
            />
          ) : siteSettings?.cover_video_url || siteSettings?.cover_video_mp4 ? (
            <div className="relative w-full overflow-hidden bg-black" style={{ aspectRatio: "16/9" }}>
              <video
                autoPlay
                muted
                loop
                playsInline
                poster={siteSettings.cover_video_poster || undefined}
                className="h-full w-full object-cover"
              >
                {siteSettings.cover_video_webm && (
                  <source src={siteSettings.cover_video_webm} type="video/webm" />
                )}
                {siteSettings.cover_video_mp4 && (
                  <source src={siteSettings.cover_video_mp4} type="video/mp4" />
                )}
                {siteSettings.cover_video_url && (
                  <source src={siteSettings.cover_video_url} type="video/mp4" />
                )}
              </video>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20" />
              <div className="pointer-events-none absolute bottom-8 left-8 right-8 sm:bottom-12 sm:left-12">
                <h2 className="text-2xl font-bold text-white drop-shadow-lg sm:text-4xl">
                  {siteSettings.site_tagline || siteSettings.site_name}
                </h2>
              </div>
            </div>
          ) : (
            <div className="aspect-[16/9] w-full bg-muted sm:aspect-[16/7]" aria-hidden="true" />
          )}
        </div>
      </section>

      {departments.length ? (
        <nav aria-label="Shop by department" className="page-shell pt-4 md:pt-6">
          <ul className="scroll-row -mx-[var(--page-gutter)] gap-2 px-[var(--page-gutter)] lg:mx-0 lg:flex-wrap lg:px-0">
            {departments.map((department) => (
              <li key={department.id}>
                <Link
                  href={buildCategoryPath(department.slug_path || department.slug)}
                  prefetch={false}
                  className="pressable inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                >
                  {department.image ? (
                    <Image
                      src={department.image}
                      alt=""
                      width={28}
                      height={28}
                      className="-ml-2 h-7 w-7 rounded-full object-cover"
                    />
                  ) : null}
                  {department.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {availableProducts.length ? (
        <section className={sectionWrapperClass} aria-labelledby="available-heading">
          <SectionHeading id="available-heading" title="Available now" href="/products/" linkLabel="View all" as="h2" />
          <ProductGrid products={availableProducts} cardStyle="minimal" layout="rail" />
        </section>
      ) : null}

      {moreProducts.length ? (
        <section className="page-shell pb-8 sm:pb-10 lg:pb-12" aria-labelledby="more-heading">
          <SectionHeading id="more-heading" title="More from our artisans" href="/products/" linkLabel="View all" as="h2" />
          <ProductGrid products={moreProducts} cardStyle="minimal" />
        </section>
      ) : null}

      {/* Spotlights */}
      {spotlights.length ? (
        <section className={sectionWrapperClass} aria-labelledby="spotlights-heading">
          <SectionHeading
            eyebrow="Curated"
            title="Spotlights"
            as="h2"
          />
          <div className="mt-1 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 -mx-[var(--page-gutter)] px-[var(--page-gutter)] lg:mx-0 lg:px-0">
            {spotlights.map((spotlight, idx) => {
              const image = spotlight.product?.primary_image as string;
              const label = spotlight.name || spotlight.product?.name || "Spotlight";
              return (
                <Link
                  key={spotlight.id}
                  href={spotlight.product ? buildProductPath(spotlight.product) : "/"}
                  className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card shadow-soft transition-all duration-300 hover:shadow-soft-lg hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                    {image ? (
                      <Image
                        src={image}
                        alt={label}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 ease-out-expo group-hover:scale-[1.04]"
                        priority={idx === 0}
                        loading={idx === 0 ? "eager" : "lazy"}
                        decoding={idx === 0 ? "sync" : "async"}
                      />
                    ) : null}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/50 via-transparent to-transparent opacity-80" />
                    <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
                      <p className="text-sm font-semibold text-white drop-shadow-sm text-balance sm:text-base">
                        {label}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      <CategoryBandsLoader categoryBandsWithProducts={categoryBandsWithProducts} />

      <Suspense fallback={<SectionSkeleton title="Sale" />}>
        {filteredOnSale.length ? (
          <section className={sectionWrapperClass} aria-label="On sale">
            <SectionHeading
              eyebrow="Limited time"
              href="/products/?on_sale=true"
              linkLabel="Shop sale"
            />
            <div className="-mx-[var(--page-gutter)] px-[var(--page-gutter)] lg:mx-0 lg:px-0">
              <ProductGrid
                products={filteredOnSale.slice(0, 8)}
                cardStyle="minimal"
                allowQuickView={true}
                showWishlist={true}
              />
            </div>
          </section>
        ) : null}
      </Suspense>

      {filteredNewArrivals.length || filteredBestsellers.length ? (
        <Suspense fallback={<SectionSkeleton title="Recommended" />}>
          <section className={sectionWrapperClass} aria-label="Recommended products">
            <HomeProductTabs
              newDrops={filteredNewArrivals}
              trending={filteredBestsellers}
              allowQuickView={true}
              showWishlist={true}
            />
          </section>
        </Suspense>
      ) : null}

      <RecentlyViewedSection className="page-shell pb-8 sm:pb-10 lg:pb-12" />

      {brandSlogan || brandStoryShort ? (
        <section aria-label="About Bunoraa" className="border-t border-border bg-muted/50">
          <div className="page-shell py-10 text-center sm:py-14">
            {brandSlogan ? (
              <p className="text-2xl font-semibold tracking-tight text-foreground text-balance sm:text-3xl">{brandSlogan}</p>
            ) : null}
            {brandStoryShort ? (
              <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-muted-foreground text-pretty">{brandStoryShort}</p>
            ) : null}
          </div>
        </section>
      ) : null}

      <JsonLd data={jsonLd} />
    </div>
  );
}
