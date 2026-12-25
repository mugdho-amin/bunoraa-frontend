"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  ProductDetail,
  ProductListItem,
  Review,
  ReviewStatistics,
  ShippingRateResponse,
  ShippingMethodOption,
} from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { RatingStars } from "@/components/products/RatingStars";
import { ProductPrice } from "@/components/products/ProductPrice";
import { useToast } from "@/components/ui/ToastProvider";
import { useAuthContext } from "@/components/providers/AuthProvider";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { addRecentlyViewed } from "@/lib/recentlyViewed";
import { cn } from "@/lib/utils";
import { RecentlyViewedSection } from "@/components/products/RecentlyViewedSection";
import { ProductGrid } from "@/components/products/ProductGrid";
import { CustomizationForm } from "@/components/products/CustomizationForm";
import { buildProductCategoryTrail, buildProductPath } from "@/lib/productPaths";
import { buildCategoryPath } from "@/lib/categoryPaths";
import { getMetaContentId, trackMetaPixel } from "@/lib/metaPixel";
import { ChevronLeft, ChevronRight, ChevronDown, Minus, Plus, X, Info, Truck, RefreshCw, Ruler, Share2, MessageCircle, Facebook, Link2, Check } from "lucide-react";
import { getColorSwatch } from "@/lib/colors";
import { Modal } from "@/components/ui/Modal";
import { ImagePlaceholder, SafeImage } from "@/components/ui/SafeImage";
import { ProductImageZoom } from "@/components/products/ProductImageZoom";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { ProductVideoGallery } from "@/components/products/ProductVideoGallery";
import { RETURN_POLICY_SUMMARY, STANDARD_DELIVERY_POLICY } from "@/lib/policies";

type Variant = NonNullable<ProductDetail["variants"]>[number];
type VariantOptionMap = Record<string, string>;

function toNumber(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(String(value));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatDateLabel(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function getVariantOptionMap(variant: Variant | null | undefined): VariantOptionMap {
  const map: VariantOptionMap = {};
  if (!variant?.option_values?.length) return map;
  variant.option_values.forEach((optionValue) => {
    if (!optionValue.option?.slug || !optionValue.value) return;
    map[optionValue.option.slug] = optionValue.value;
  });
  return map;
}

function getVariantInStock(variant: Variant | null | undefined, product: ProductDetail) {
  if (!variant) return product.is_in_stock;
  if (typeof variant.stock_quantity === "number") return variant.stock_quantity > 0;
  return product.is_in_stock;
}

function resolveDeliveryLabel(method: ShippingMethodOption | null | undefined) {
  if (!method) return null;
  if (method.delivery_estimate) return method.delivery_estimate;
  if (typeof method.min_days === "number" && typeof method.max_days === "number") {
    if (method.min_days === method.max_days) return `${method.min_days} day delivery`;
    return `${method.min_days}-${method.max_days} day delivery`;
  }
  if (typeof method.min_days === "number") return `${method.min_days}+ day delivery`;
  if (typeof method.max_days === "number") return `Up to ${method.max_days} days`;
  return null;
}

function CollapsibleSection({
  id,
  title,
  icon: Icon,
  children,
  defaultExpanded = false,
}: {
  id: string;
  title: string;
  icon?: React.ElementType;
  children: React.ReactNode;
  defaultExpanded?: boolean;
}) {
  const [isExpanded, setIsExpanded] = React.useState(defaultExpanded);

  return (
    <div id={id} className="border-b border-border/60">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center justify-between py-4 text-left transition-colors hover:text-primary"
        aria-expanded={isExpanded}
        aria-controls={`${id}-content`}
      >
        <div className="flex items-center gap-3">
          {Icon && <Icon size={18} className="text-muted-foreground" />}
          <h2 className="text-base font-semibold">{title}</h2>
        </div>
        <ChevronDown
          size={16}
          className={cn(
            "text-muted-foreground transition-transform duration-300",
            isExpanded && "rotate-180 text-primary"
          )}
        />
      </button>
      <div
        id={`${id}-content`}
        className={cn(
          "grid transition-all duration-300 ease-in-out",
          isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
        inert={!isExpanded}
      >
        <div className="overflow-hidden">
          <div className="pb-5 pt-1 text-sm leading-relaxed text-muted-foreground">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReviewSkeleton() {
  return (
    <div className="space-y-6">
      {[1, 2].map((i) => (
        <div key={i} className="space-y-3 border border-border/40 p-5">
          <div className="flex items-center justify-between">
            <div className="h-4 w-32 animate-pulse rounded bg-muted" />
            <div className="h-4 w-24 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
          <div className="space-y-1.5">
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

function parseAspectRatio(value?: string | null) {
  if (!value) return 4 / 5;
  const parts = String(value).trim().split(/[/:]/).map(Number);
  if (parts.length !== 2 || !parts.every((n) => Number.isFinite(n) && n > 0)) return 4 / 5;
  return parts[0] / parts[1];
}

// Same string as ProductImageZoom, so phone and desktop markup share one download.
const GALLERY_SIZES = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 800px";

function ProductGallery({
  product,
  variantId,
}: {
  product: ProductDetail;
  variantId?: string | null;
}) {
  const aspectRatio = React.useMemo(() => parseAspectRatio(product.aspect_ratio), [product.aspect_ratio]);
  const images = React.useMemo(() => {
    const next: Array<{ id: string; image: string; alt: string; variant_ids: string[] }> = [];
    const pushImage = (id: string, image: string | null | undefined, alt: string, variant_ids?: string[]) => {
      if (!image) return;
      if (next.some((item) => item.image === image)) return;
      next.push({ id, image, alt, variant_ids: variant_ids || [] });
    };

    const primaryImage =
      typeof product.primary_image === "string"
        ? product.primary_image
        : (product.primary_image as { image?: string | null } | null)?.image || null;

    pushImage("primary", primaryImage, product.name);
    (product.images || []).forEach((image) => {
      pushImage(image.id, image.image, image.alt_text || product.name, image.variant_ids);
    });
    return next;
  }, [product]);
  const [active, setActive] = React.useState(0);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);

  const visibleImages = React.useMemo(() => {
    if (!variantId) return images;
    const variantSpecific = images.filter((img) => img.variant_ids.includes(variantId));
    if (variantSpecific.length > 0) {
      const shared = images.filter((img) => img.variant_ids.length === 0);
      return [...variantSpecific, ...shared];
    }
    return images;
  }, [images, variantId]);

  const activeImage = visibleImages[active] || visibleImages[0] || null;

  React.useEffect(() => {
    setActive(0);
    setLightboxOpen(false);
  }, [product.id]);

  React.useEffect(() => {
    setActive(0);
  }, [variantId]);

  const hasMultipleImages = visibleImages.length > 1;

  const goNext = React.useCallback(() => {
    if (!visibleImages.length) return;
    setActive((prev) => (prev + 1) % visibleImages.length);
  }, [visibleImages.length]);

  const goPrev = React.useCallback(() => {
    if (!visibleImages.length) return;
    setActive((prev) => (prev - 1 + visibleImages.length) % visibleImages.length);
  }, [visibleImages.length]);

  React.useEffect(() => {
    if (!lightboxOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxOpen(false);
      if (event.key === "ArrowRight") goNext();
      if (event.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [goNext, goPrev, lightboxOpen]);

  const trackRef = React.useRef<HTMLDivElement | null>(null);

  // Phone gallery: the scroll position decides which photo is active.
  const handleTrackScroll = () => {
    const track = trackRef.current;
    if (!track || !track.clientWidth) return;
    const index = Math.round(track.scrollLeft / track.clientWidth);
    if (index !== active && index < visibleImages.length) setActive(index);
  };

  React.useEffect(() => {
    trackRef.current?.scrollTo({ left: 0 });
  }, [product.id, variantId]);

  if (!activeImage) {
    return (
      <div
        className="relative -mx-[var(--page-gutter)] max-h-[60vh] overflow-hidden sm:mx-0 sm:rounded-2xl lg:max-h-none"
        style={{ aspectRatio: `${aspectRatio}` }}
      >
        <ImagePlaceholder label={`No photo of ${product.name} yet`} />
      </div>
    );
  }

  return (
    <div>
      {/* Phones and tablets: swipe */}
      <div className="relative -mx-[var(--page-gutter)] sm:mx-0 lg:hidden">
        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scrollbar-none sm:rounded-2xl"
        >
          {visibleImages.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => {
                setActive(index);
                setLightboxOpen(true);
              }}
              className="relative w-full shrink-0 snap-center overflow-hidden bg-muted"
              style={{ aspectRatio: `${aspectRatio}` }}
              aria-label={`Open photo ${index + 1} of ${visibleImages.length} full screen`}
            >
              <SafeImage
                src={image.image}
                alt={image.alt}
                fill
                priority={index === 0}
                quality={85}
                sizes={GALLERY_SIZES}
                className="object-cover"
              />
            </button>
          ))}
        </div>
        {hasMultipleImages ? (
          <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-background/85 px-3 py-1 text-xs font-medium tabular-nums text-foreground">
            {active + 1} / {visibleImages.length}
          </span>
        ) : null}
      </div>

      {/* Desktop: thumbnails and hover zoom */}
      <div className={cn("hidden lg:grid", hasMultipleImages && "gap-4 lg:grid-cols-[80px_1fr]")}>
        {hasMultipleImages ? (
          <div className="flex max-h-[640px] flex-col gap-3 overflow-y-auto scrollbar-none">
            {visibleImages.map((image, index) => (
              <button
                key={image.id}
                type="button"
                onClick={() => setActive(index)}
                className={cn(
                  "relative w-full shrink-0 overflow-hidden rounded-xl border-2 transition-colors",
                  index === active ? "border-primary" : "border-transparent hover:border-primary/40"
                )}
                style={{ aspectRatio: `${aspectRatio}` }}
                aria-label={`Show photo ${index + 1}`}
                aria-current={index === active}
              >
                <SafeImage src={image.image} alt="" fill quality={60} sizes="96px" className="object-cover" fallback={<ImagePlaceholder className="[&>span]:text-[10px]" />} />
              </button>
            ))}
          </div>
        ) : null}
        <div className="overflow-hidden rounded-2xl">
          <ProductImageZoom
            key={activeImage.id}
            src={activeImage.image}
            alt={activeImage.alt}
            priority={active === 0}
            aspectRatio={aspectRatio}
            onZoomClick={() => setLightboxOpen(true)}
          />
        </div>
      </div>

        {lightboxOpen && activeImage && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background animate-fade-in" role="dialog" aria-modal="true" aria-label={`${product.name} photo`}>
            <button
              type="button"
              className="absolute right-4 top-[calc(1rem+var(--safe-top))] z-10 rounded-full bg-muted p-3 text-foreground"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close photo"
            >
              <X size={24} />
            </button>
            <div className="relative max-h-[85vh] max-w-[95vw]">
              <TransformWrapper
                initialScale={1}
                minScale={1}
                maxScale={8}
                centerOnInit
                wheel={{ wheelDisabled: false }}
                pinch={{ disabled: false }}
                doubleClick={{ disabled: false, mode: "zoomIn" }}
              >
                <TransformComponent
                  wrapperClass="!w-full !h-full"
                  contentClass="!w-full !h-full"
                >
                  <Image
                    src={activeImage.image}
                    alt={activeImage.alt}
                    width={1200}
                    height={1500}
                    quality={85}
                    className="max-h-[85vh] object-contain"
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                  />
                </TransformComponent>
              </TransformWrapper>
              {hasMultipleImages && (
                <>
                  <button type="button" aria-label="Previous photo" onClick={goPrev} className="absolute -left-12 top-1/2 -translate-y-1/2 p-3 text-muted-foreground hover:text-primary transition-colors hidden sm:block z-10">
                    <ChevronLeft size={48} strokeWidth={1} />
                  </button>
                  <button type="button" aria-label="Next photo" onClick={goNext} className="absolute -right-12 top-1/2 -translate-y-1/2 p-3 text-muted-foreground hover:text-primary transition-colors hidden sm:block z-10">
                    <ChevronRight size={48} strokeWidth={1} />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
  );
}

function BackInStockForm({
  product,
  variantId,
}: {
  product: ProductDetail;
  variantId?: string | null;
}) {
  const { hasToken } = useAuthContext();
  const { push } = useToast();
  const [email, setEmail] = React.useState("");

  const requestNotification = useMutation({
    mutationFn: async () => {
      return apiFetch(`/catalog/products/${product.slug}/request-back-in-stock/`, {
        method: "POST",
        body: {
          variant_id: variantId || undefined,
          email: hasToken ? undefined : email,
        },
      });
    },
    onSuccess: (response) => {
      const message =
        response && typeof response === "object" && "detail" in response
          ? String((response as { detail?: string }).detail || "")
          : "We will notify you when it is back in stock.";
      push(message, "success");
    },
    onError: () => {
      push("Could not submit back in stock request.", "error");
    },
  });

  return (
    <Card variant="bordered" className="space-y-4 p-5 bg-muted/30 border-dashed border-2">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-accent/10 flex items-center justify-center text-accent">
          <Info size={20} />
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase tracking-widest">Get notified</h3>
          <p className="text-xs text-muted-foreground">When this item returns</p>
        </div>
      </div>
      
      {!hasToken ? (
        <input
          type="email"
          placeholder="Email address"
          aria-label="Email for back-in-stock notification"
          value={email}
          onChange={(event) => { const val = event.target.value; if (val.length < 254) setEmail(val); }}
          className="h-11 w-full rounded-xl border border-border bg-background px-4 text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
        />
      ) : null}
      <Button
        size="md"
        variant="primary"
        className="w-full h-11 shadow-sm"
        onClick={() => requestNotification.mutate()}
        disabled={requestNotification.isPending || (!hasToken && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))}
      >
        {requestNotification.isPending ? "Processing..." : "Notify Me"}
      </Button>
    </Card>
  );
}

function ShippingEstimatorModal({
  product,
  quantity,
  unitPrice,
  isOpen,
  onClose,
}: {
  product: ProductDetail;
  quantity: number;
  unitPrice: string | number | null | undefined;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { push } = useToast();
  const [country, setCountry] = React.useState("Bangladesh");
  const [state, setState] = React.useState("Dhaka");
  const [postalCode] = React.useState("");
  const [result, setResult] = React.useState<ShippingRateResponse | null>(null);
  const [loading, setLoading] = React.useState(false);
  const safeQuantity = Math.max(1, Number.isFinite(quantity) ? quantity : 1);
  const unitPriceValue =
    toNumber(unitPrice) ??
    toNumber(product.current_price) ??
    toNumber(product.price) ??
    0;
  const subtotal = unitPriceValue * safeQuantity;

  const orderedMethods = React.useMemo(() => {
    if (!result?.methods?.length) return [] as ShippingMethodOption[];
    return [...result.methods].sort((a, b) => {
      const aRate = toNumber(a.rate) ?? Number.POSITIVE_INFINITY;
      const bRate = toNumber(b.rate) ?? Number.POSITIVE_INFINITY;
      return aRate - bRate;
    });
  }, [result]);

  const handleEstimate = async () => {
    setLoading(true);
    try {
      const response = await apiFetch<ShippingRateResponse>("/shipping/calculate/", {
        method: "POST",
        body: {
          country,
          state: state || undefined,
          postal_code: postalCode || undefined,
          subtotal,
          item_count: safeQuantity,
          product_ids: [product.id],
        },
      });
      setResult(response.data || null);
    } catch {
      push("Could not estimate shipping.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Delivery cost"
      description="Check the cost and time for your area."
      maxWidth="lg"
    >
      <div className="space-y-6 pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            value={country}
            onChange={(event) => setCountry(event.target.value)}
            className="h-11 rounded-xl border border-border bg-background px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            placeholder="Country"
            aria-label="Country"
          />
          <input
            value={state}
            onChange={(event) => setState(event.target.value)}
            className="h-11 rounded-xl border border-border bg-background px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            placeholder="District"
            aria-label="District"
          />
          <Button
            size="md"
            variant="primary"
            onClick={handleEstimate}
            disabled={loading}
            className="h-11 shadow-sm"
          >
            {loading ? "Checking..." : "Check"}
          </Button>
        </div>

        {orderedMethods.length > 0 ? (
          <div className="space-y-3 pt-2 animate-in fade-in duration-300">
            {orderedMethods.map((method) => (
              <div
                key={method.code || method.name}
                className="group relative flex items-center justify-between p-4 rounded-xl bg-muted/20 border border-border/60 hover:border-primary/40 transition-all shadow-sm"
              >
                <div className="space-y-1">
                  <p className="font-bold text-sm text-foreground">{method.name}</p>
                  <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
                    {resolveDeliveryLabel(method)}
                    {method.is_express && (
                      <span className="text-accent">• Express</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-primary text-base">{method.rate_display || method.rate}</p>
                </div>
              </div>
            ))}
          </div>
        ) : result ? (
          <div className="p-4 rounded-xl bg-muted/20 text-center text-xs text-muted-foreground">
            No shipping options available for this location.
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

function ProductReviews({ product, reviewStatsQuery: sharedReviewStatsQuery }: { product: ProductDetail; reviewStatsQuery: ReturnType<typeof useQuery<ReviewStatistics | undefined, Error>> }) {
  const { hasToken } = useAuthContext();
  const { push } = useToast();
  const [page, setPage] = React.useState(1);
  const [rating, setRating] = React.useState(5);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");

  const reviewsQuery = useQuery({
    queryKey: ["product", product.id, "reviews", page],
    queryFn: async () => {
      const response = await apiFetch<Review[]>(
        `/reviews/product/${product.id}/`,
        { params: { page } }
      );
      return {
        reviews: response.data || [],
        pagination: response.meta?.pagination || null,
      };
    },
  });

  const addReview = useMutation({
    mutationFn: async () => {
      return apiFetch(`/reviews/`, {
        method: "POST",
        body: { product_id: product.id, rating, title, body },
      });
    },
    onSuccess: () => {
      push("Review submitted. Pending approval.", "success");
      setTitle("");
      setBody("");
      sharedReviewStatsQuery.refetch();
      reviewsQuery.refetch();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.message) {
        push(error.message, "error");
        return;
      }
      push("Could not submit review.", "error");
    },
  });

  const summary = sharedReviewStatsQuery.data;
  const isInitialLoading = sharedReviewStatsQuery.isLoading || (reviewsQuery.isLoading && page === 1);
  const totalPages = Math.max(1, reviewsQuery.data?.pagination?.total_pages || 1);
  
  const ratingRows = [5, 4, 3, 2, 1].map((star) => {
    const count = Number(summary?.distribution?.[String(star)] || 0);
    const total = summary?.total_count || 0;
    const percent = total > 0 ? Math.round((count / total) * 100) : 0;
    return { star, count, percent };
  });

  return (
    <Card variant="bordered" className="space-y-6 p-4 sm:space-y-8 sm:p-8">
      <div className="flex flex-col md:flex-row gap-10 md:items-center">
        <div className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Customer reviews</h2>
          {summary?.total_count ? (
            <div className="flex items-center gap-4">
              <span className="text-5xl font-black text-foreground">{summary.average_rating}</span>
              <div className="space-y-1">
                <RatingStars rating={summary.average_rating} showCount={false} size="lg" />
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  {summary.total_count} {summary.total_count === 1 ? "review" : "reviews"}
                </p>
              </div>
            </div>
          ) : isInitialLoading ? (
            <div className="h-20 w-48 animate-pulse rounded bg-muted" />
          ) : null}
        </div>

        {summary?.total_count ? <div className="flex-1 max-w-md space-y-2.5">
          {ratingRows.map((row) => (
            <div key={row.star} className="flex items-center gap-4 text-xs font-bold uppercase tracking-tighter">
              <span className="w-12 text-muted-foreground">{row.star} Star</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-1000 ease-out"
                  style={{ width: isInitialLoading ? "0%" : `${row.percent}%` }}
                />
              </div>
              <span className="w-8 text-right text-muted-foreground">{row.percent}%</span>
            </div>
          ))}
        </div> : null}
      </div>

      <div className="border-t border-border/60 pt-6">
        {isInitialLoading ? (
          <ReviewSkeleton />
        ) : reviewsQuery.data?.reviews?.length ? (
          <div className="space-y-8">
            {reviewsQuery.data.reviews.map((review) => (
              <article key={review.id} className="group animate-in fade-in slide-in-from-bottom-2 duration-500">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/5 flex items-center justify-center font-bold text-primary text-xs uppercase">
                      {(review.user_name || "C")[0]}
                    </div>
                    <div>
                       <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-foreground/90">{review.user_name || "Customer"}</span>
                        {review.verified_purchase && (
                          <span className="text-[10px] font-black uppercase text-success-600 bg-success-500/5 px-1.5 py-0.5 rounded border border-success-500/20">
                            Verified
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{formatDateLabel(review.created_at)}</p>
                    </div>
                  </div>
                  <RatingStars rating={review.rating} showCount={false} size="sm" />
                </div>
                <div className="pl-13 space-y-2">
                  {review.title && <h4 className="font-bold text-sm">{review.title}</h4>}
                  <p className="text-sm leading-relaxed text-muted-foreground max-w-2xl">{review.body}</p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="space-y-1 py-2">
            <p className="text-base font-medium">No reviews yet</p>
            <p className="text-sm text-muted-foreground">
              {hasToken ? "Be the first to share your experience with this item." : "Sign in to write the first review."}
            </p>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-6">
           <Button
            size="sm"
            variant="ghost"
            className="h-10 w-10 p-0 rounded-full border border-border"
            disabled={page <= 1}
            onClick={() => {
               setPage(p => Math.max(1, p - 1));
               document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            <ChevronLeft size={18} />
          </Button>
          <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="h-10 w-10 p-0 rounded-full border border-border"
            disabled={page >= totalPages}
            onClick={() => {
              setPage(p => p + 1);
              document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            <ChevronRight size={18} />
          </Button>
        </div>
      )}

      {hasToken && (
        <div className="pt-10 border-t border-border/60 space-y-6">
           <div className="space-y-1">
              <h4 className="text-lg font-bold">Write a review</h4>
              <p className="text-xs text-muted-foreground">Share your thoughts with other customers</p>
           </div>
           
           <div className="grid gap-6">
              <div className="flex flex-wrap gap-2">
                {[5, 4, 3, 2, 1].map((v) => (
                   <button
                    key={v}
                    type="button"
                    aria-label={`${v} star${v === 1 ? "" : "s"}`}
                    aria-pressed={rating === v}
                    onClick={() => setRating(v)}
                    className={cn(
                      "h-12 w-12 rounded-xl border-2 transition-all flex items-center justify-center font-bold text-sm",
                      rating === v ? "border-primary bg-primary text-primary-foreground scale-110 shadow-lg shadow-primary/20" : "border-border/60 text-muted-foreground hover:border-primary/40"
                    )}
                   >
                    {v}
                   </button>
                ))}
              </div>

              <div className="space-y-4">
                <input
                  placeholder="Summarize your experience (optional)"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="h-12 w-full max-w-xl rounded-2xl border-2 border-border/60 bg-transparent px-5 text-base outline-none focus:border-primary/40 transition-colors"
                />
                <textarea
                  placeholder="What did you like or dislike? How was the fit?"
                  value={body}
                  onChange={e => setBody(e.target.value)}
                  className="min-h-[160px] w-full max-w-xl rounded-2xl border-2 border-border/60 bg-transparent p-5 text-base outline-none focus:border-primary/40 transition-colors"
                />
              </div>

              <Button
                variant="primary"
                className="w-full max-w-[200px] h-12 shadow-xl shadow-primary/10"
                onClick={() => addReview.mutate()}
                disabled={addReview.isPending || !body.trim()}
              >
                {addReview.isPending ? "Posting..." : "Submit Review"}
              </Button>
           </div>
        </div>
      )}
    </Card>
  );
}

export function ProductDetailClient({
  product,
  relatedProducts,
}: {
  product: ProductDetail;
  relatedProducts?: ProductListItem[];
}) {
  const variants = React.useMemo<Variant[]>(() => product.variants ?? [], [product.variants]);
  
  const [variantId, setVariantId] = React.useState<string | null>(null);
  const [quantity, setQuantity] = React.useState(1);
  const [selectedOptions, setSelectedOptions] = React.useState<VariantOptionMap>({});
  const [customizationExpanded, setCustomizationExpanded] = React.useState(false);
  const [customizationValues, setCustomizationValues] = React.useState<Record<string, string> | null>(null);
  const [customizationModifier, setCustomizationModifier] = React.useState(0);

  const customizationOptions = product.customization_options ?? [];

  const customizationQuery = useQuery({
    queryKey: ["product", product.id, "customization-options"],
    queryFn: async () => {
      const response = await apiFetch<import("@/lib/types").CustomizationOption[]>(
        `/catalog/products/${product.id}/customization-options/`
      );
      return response.data || [];
    },
    enabled: product.can_be_customized && customizationOptions.length === 0,
    staleTime: 120000,
  });

  const resolvedCustomizationOptions = customizationOptions.length > 0
    ? customizationOptions
    : (customizationQuery.data ?? []);

  const sizeAttributeFallback = React.useMemo(
    () =>
      (product.attributes || []).filter((attr) =>
        /(size|waist|inseam|chest|bust|hip|length|width|foot)/i.test(
          `${attr.attribute.name} ${attr.attribute.slug || ""}`
        )
      ),
    [product.attributes]
  );
  
  const hasSizeChartContent = Boolean(product.size_charts?.length || sizeAttributeFallback.length);

  const siteSettings = useSiteSettings();
  const currencySymbol = siteSettings?.currency_symbol || "৳";
  // Only promise free delivery when the store has actually set a threshold.
  const freeShippingThreshold = Number(siteSettings?.free_shipping_threshold) || 0;
  const shippingText = freeShippingThreshold > 0
    ? `Free standard delivery on orders over ${currencySymbol}${freeShippingThreshold.toLocaleString()}.`
    : "Delivery is charged by location. You see the exact cost before you place the order.";

  const reviewStatsQuery = useQuery({
    queryKey: ["product", product.id, "review-stats"],
    queryFn: async () => {
      const response = await apiFetch<ReviewStatistics>(`/reviews/product/${product.id}/statistics/`);
      return response.data;
    },
  });

  const variantOptionMapById = React.useMemo(() => {
    const map = new Map<string, VariantOptionMap>();
    variants.forEach((v) => map.set(v.id, getVariantOptionMap(v)));
    return map;
  }, [variants]);

  const optionGroups = React.useMemo(() => {
    const groupMap = new Map<string, { slug: string; name: string; values: string[]; isColor: boolean }>();
    variants.forEach((v) => {
      (v.option_values || []).forEach((ov) => {
        const slug = ov.option?.slug || ov.option?.name || "";
        if (!slug) return;
        const existing = groupMap.get(slug) || {
          slug,
          name: ov.option?.name || slug,
          values: [],
          isColor: /color|colour|shade|tone/i.test(ov.option?.name || slug),
        };
        if (!existing.values.includes(ov.value)) existing.values.push(ov.value);
        groupMap.set(slug, existing);
      });
    });
    return Array.from(groupMap.values());
  }, [variants]);

  const selectedVariant = React.useMemo(
    () => variants.find((v) => v.id === variantId) || null,
    [variantId, variants]
  );

  const hasVariants = Boolean(product.has_variants);
  const inStock = hasVariants
    ? (selectedVariant ? getVariantInStock(selectedVariant, product) : false)
    : product.is_in_stock;
  const stockQty = typeof selectedVariant?.stock_quantity === "number" ? selectedVariant.stock_quantity : product.available_stock;
  const isLowStock = (hasVariants && !selectedVariant)
    ? false
    : Boolean(product.is_low_stock) || (typeof stockQty === 'number' && stockQty > 0 && stockQty <= 5);

  React.useEffect(() => {
    const hasStock = (variant: Variant) =>
      typeof variant.stock_quantity === "number"
        ? variant.stock_quantity > 0
        : product.is_in_stock;
    const defaultVariant =
      variants.find((variant) => variant.is_default && hasStock(variant)) ||
      variants.find(hasStock) ||
      variants.find((variant) => variant.is_default) ||
      variants[0] ||
      null;
    setVariantId(defaultVariant?.id || null);
    setSelectedOptions(getVariantOptionMap(defaultVariant));
    setQuantity(1);
  }, [product.id, product.is_in_stock, variants]);

  React.useEffect(() => {
    const contentId = getMetaContentId(product.id, product.sku);
    const value = toNumber(product.current_price || product.price);
    trackMetaPixel("ViewContent", {
      content_ids: [contentId],
      content_type: "product",
      content_name: product.name,
      contents: [{ id: contentId, quantity: 1 }],
      currency: product.currency || "BDT",
      ...(value !== null ? { value } : {}),
    });
  }, [product.id, product.sku, product.name, product.current_price, product.price, product.currency]);

  const handleOptionSelect = (groupSlug: string, value: string) => {
    const nextSelection: VariantOptionMap = { [groupSlug]: value };
    Object.entries(selectedOptions).forEach(([slug, selectedValue]) => {
      if (slug === groupSlug) return;
      const candidate = { ...nextSelection, [slug]: selectedValue };
      const hasAvailableMatch = variants.some((variant) => {
        if (!getVariantInStock(variant, product)) return false;
        const optionMap = variantOptionMapById.get(variant.id) || {};
        return optionGroups.every((group) =>
          candidate[group.slug] === undefined || optionMap[group.slug] === candidate[group.slug]
        );
      });
      if (hasAvailableMatch) nextSelection[slug] = selectedValue;
    });
    setSelectedOptions(nextSelection);

    const allOptionsSelected = optionGroups.every((group) => Boolean(nextSelection[group.slug]));
    const nextVariant = allOptionsSelected ? variants.find((v) => {
      if (!getVariantInStock(v, product)) return false;
      const vMap = variantOptionMapById.get(v.id) || {};
      return optionGroups.every((group) => vMap[group.slug] === nextSelection[group.slug]);
    }) : null;

    setVariantId(nextVariant?.id || null);
  };

  const isOptionValueAvailable = (groupSlug: string, value: string) => {
    return variants.some((variant) => {
      if (!getVariantInStock(variant, product)) return false;
      const optionMap = variantOptionMapById.get(variant.id) || {};
      return optionMap[groupSlug] === value;
    });
  };

  React.useEffect(() => {
    // TODO: Normalize API response, primary_image can be string or {image: string}
    const image = typeof product.primary_image === "string" ? product.primary_image : (product.primary_image as unknown as { image?: string | null })?.image;
    addRecentlyViewed({
      id: product.id,
      slug: product.slug,
      name: product.name,
      primary_image: image || product.images?.[0]?.image,
      current_price: product.current_price,
      currency: product.currency,
      average_rating: product.average_rating,
    });
  }, [product]);

  const unitPrice = selectedVariant?.current_price || selectedVariant?.price || product.current_price || product.price || "0";
  const stockLabel = !inStock
    ? (hasVariants && !selectedVariant ? (variants.length ? "Select options" : "Options unavailable") : "Sold out")
    : isLowStock && stockQty ? `Only ${stockQty} left` : "In stock";
  
  const categoryTrail = buildProductCategoryTrail(product);
  const breadcrumbLinks = [
    { label: "Home", href: "/" },
    ...categoryTrail.map(crumb => ({ label: crumb.name.toLowerCase(), href: buildCategoryPath(crumb.slugPath) })),
    { label: product.name.toLowerCase(), href: buildProductPath(product) },
  ];
  const [isSizeGuideOpen, setIsSizeGuideOpen] = React.useState(false);
  const [isShippingEstimatorOpen, setIsShippingEstimatorOpen] = React.useState(false);
  const [shareCopied, setShareCopied] = React.useState(false);

  const shareUrl = React.useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}${buildProductPath(product)}`;
  }, [product]);

  const shareMessage = React.useMemo(() => {
    const bits = [
      product.name,
      ...(siteSettings?.brand_slogan ? [siteSettings.brand_slogan] : []),
      ...(siteSettings?.brand_story_short ? [siteSettings.brand_story_short] : []),
    ];
    return bits.join(" — ");
  }, [product.name, siteSettings]);

  const handleProductShare = async () => {
    if (!shareUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, text: shareMessage, url: shareUrl });
      } catch {
        // User cancelled share
      }
    } else {
      handleCopyProductLink();
    }
  };

  const handleCopyProductLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // Silent fail if clipboard API unavailable
    }
  };

  const handleWhatsAppProductShare = () => {
    if (!shareUrl) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(`${shareMessage} ${shareUrl}`)}`, "_blank", "noopener,noreferrer");
  };

  const handleFacebookProductShare = () => {
    if (!shareUrl) return;
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareMessage)}`, "_blank", "noopener,noreferrer");
  };

  const description = (product.description || product.short_description || "").trim();
  const needsOption = hasVariants && !selectedVariant;
  const showNotify = !inStock && !needsOption;
  const maxQuantity = typeof stockQty === "number" && stockQty > 0 ? Math.min(99, stockQty) : 99;
  const buyLabel = inStock
    ? "Add to bag"
    : needsOption
      ? variants.length ? "Choose options" : "Options unavailable"
      : "Sold out";
  const scrollToId = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="space-y-10 sm:space-y-12">
      <nav aria-label="Breadcrumb" className="-mb-4 hidden items-center gap-2 text-xs text-muted-foreground sm:-mb-6 sm:flex">
        {breadcrumbLinks.map((crumb, index) => (
          <React.Fragment key={crumb.label}>
            {index > 0 && <span aria-hidden="true" className="opacity-60">/</span>}
            <Link href={crumb.href} className="hover:text-foreground transition-colors">
              {crumb.label}
            </Link>
          </React.Fragment>
        ))}
      </nav>

      <div className="grid grid-cols-1 items-start gap-5 max-sm:!mt-0 sm:gap-8 md:grid-cols-2 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        <div className="min-w-0 space-y-6">
          <ProductGallery product={product} variantId={variantId} />
          {product.videos && product.videos.length > 0 && (
            <ProductVideoGallery videos={product.videos} />
          )}
        </div>

        <div className="min-w-0 space-y-5 sm:space-y-6 lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)]">
          <div className="space-y-2">
            {product.primary_category ? (
              <p className="text-sm text-muted-foreground">{product.primary_category.name}</p>
            ) : null}
            <h1 className="text-xl font-semibold leading-snug tracking-tight sm:text-3xl">{product.name}</h1>
            {reviewStatsQuery.data?.total_count ? (
              <a href="#reviews" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-primary">
                <RatingStars rating={product.average_rating || 0} showCount={false} size="sm" />
                {reviewStatsQuery.data.total_count} {reviewStatsQuery.data.total_count === 1 ? "review" : "reviews"}
              </a>
            ) : null}
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <ProductPrice
                price={product.price}
                salePrice={product.sale_price}
                currentPrice={selectedVariant?.current_price || product.current_price}
                currency={product.currency}
                priceClassName="text-2xl font-semibold tracking-tight sm:text-3xl"
                salePriceClassName="text-base text-muted-foreground line-through"
              />
              <p className="inline-flex items-center gap-2 text-sm font-medium">
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-2 w-2 rounded-full",
                    hasVariants && !selectedVariant ? "bg-amber-500" : inStock ? "bg-success-500" : "bg-destructive"
                  )}
                />
                <span>
                  {stockLabel}
                </span>
              </p>
            </div>
            {customizationModifier > 0 && (
              <p className="text-sm font-medium text-primary">
                +{currencySymbol}{customizationModifier.toFixed(2)} customization
              </p>
            )}
            {product.tax_info && <p className="text-xs text-muted-foreground">{product.tax_info}</p>}
          </div>

          <div id="product-options" className="scroll-mt-24 space-y-5 empty:hidden">
            {optionGroups.map((group) => (
              <div key={group.slug} className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">
                    {group.name}
                    {selectedOptions[group.slug] ? (
                      <span className="font-normal text-muted-foreground">: {selectedOptions[group.slug]}</span>
                    ) : null}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {group.values.map((value) => {
                    const selected = selectedOptions[group.slug] === value;
                    const available = isOptionValueAvailable(group.slug, value);
                    const swatchColor = group.isColor ? getColorSwatch(value) : null;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => handleOptionSelect(group.slug, value)}
                        disabled={!available}
                        aria-pressed={selected}
                        aria-label={`${group.name}: ${value}${available ? "" : ", unavailable with the current options"}`}
                        className={cn(
                          "relative flex h-11 min-w-[3rem] items-center justify-center gap-2 rounded-xl border-2 px-4 transition-colors disabled:cursor-not-allowed disabled:line-through disabled:opacity-40",
                          selected
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border text-foreground hover:border-primary/40"
                        )}
                      >
                        {swatchColor && (
                          <span className="h-4 w-4 rounded-full border border-border shadow-inner" style={{ backgroundColor: swatchColor }} />
                        )}
                        <span className="text-sm font-medium">{value}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {product.can_be_customized && resolvedCustomizationOptions.length > 0 && (
            <div className="space-y-4 pt-2 border-t border-border/60">
              <button
                type="button"
                onClick={() => setCustomizationExpanded((v) => !v)}
                aria-expanded={customizationExpanded}
                className="flex min-h-11 w-full items-center justify-between text-left"
              >
                <span className="text-base font-semibold">
                  Add customization
                </span>
                <ChevronDown
                  size={18}
                  className={cn(
                    "text-muted-foreground transition-transform duration-300",
                    customizationExpanded && "rotate-180"
                  )}
                />
              </button>
              <div
                className={cn(
                  "overflow-hidden transition-all duration-300",
                  customizationExpanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"
                )}
                inert={!customizationExpanded}
              >
                <CustomizationForm
                  options={resolvedCustomizationOptions}
                  currencySymbol={currencySymbol}
                  onChange={({ values, totalModifier }) => {
                    setCustomizationValues(values);
                    setCustomizationModifier(totalModifier);
                  }}
                />
              </div>
            </div>
          )}

          <div className="space-y-4">
             {hasVariants && variants.length === 0 ? (
               <p className="text-sm text-muted-foreground" role="status">
                 Variant options are unavailable right now. Refresh the page or contact support before ordering.
               </p>
             ) : null}

             <div className={cn("flex items-center gap-3", !inStock && "hidden lg:flex")}>
               <span className="text-sm font-medium lg:hidden">Quantity</span>
               <div className={cn("flex items-center rounded-xl border border-border", !inStock && "hidden")}>
                 <button
                   type="button"
                   onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                   className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-40 rounded-l-xl"
                   aria-label="Decrease quantity"
                   disabled={quantity <= 1}
                 >
                   <Minus size={16} aria-hidden="true" />
                 </button>
                 <span className="flex h-11 min-w-[3rem] items-center justify-center border-x border-border/60 px-3 text-sm font-semibold tabular-nums" aria-live="polite">
                   {quantity}
                 </span>
                 <button
                   type="button"
                   onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                   className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-40 rounded-r-xl"
                   aria-label="Increase quantity"
                   disabled={quantity >= maxQuantity}
                 >
                   <Plus size={16} aria-hidden="true" />
                 </button>
               </div>
               <div className="hidden flex-1 lg:block">
                  <AddToCartButton
                    productId={product.id}
                    variantId={variantId}
                    quantity={quantity}
                    customizationData={customizationValues}
                    size="lg"
                   variant="primary"
                   className="h-14 w-full text-base font-semibold"
                    disabled={!inStock}
                    label={buyLabel}
                 />
               </div>
             </div>
          </div>

          {showNotify && (
            <div id="notify-me" className="scroll-mt-24">
              <BackInStockForm product={product} variantId={variantId} />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {hasSizeChartContent && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                className="h-11 gap-2 rounded-xl border-border text-sm font-medium"
                onClick={() => setIsSizeGuideOpen(true)}
              >
                <Ruler size={16} />
                Size guide
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="md"
              className={cn("h-11 gap-2 rounded-xl border-border text-sm font-medium", !hasSizeChartContent && "col-span-2")}
              onClick={() => setIsShippingEstimatorOpen(true)}
            >
              <Truck size={16} />
              Delivery cost
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
            <span className="mr-1 hidden text-sm font-medium text-muted-foreground sm:inline">Share</span>
            <Button type="button" variant="secondary" size="sm" className="h-11 gap-1.5 rounded-full px-3.5 text-sm sm:hidden" onClick={handleProductShare}>
              <Share2 size={14} />
              Share
            </Button>
            <Button type="button" variant="secondary" size="sm" className="h-11 gap-1.5 rounded-full px-3.5 text-sm" onClick={handleWhatsAppProductShare}>
              <MessageCircle size={14} />
              WhatsApp
            </Button>
            <Button type="button" variant="secondary" size="sm" className="hidden h-11 gap-1.5 rounded-full px-3.5 text-sm sm:inline-flex" onClick={handleFacebookProductShare}>
              <Facebook size={14} />
              Facebook
            </Button>
            <Button type="button" variant="secondary" size="sm" className="h-11 gap-1.5 rounded-full px-3.5 text-sm" onClick={handleCopyProductLink}>
              {shareCopied ? <Check size={14} /> : <Link2 size={14} />}
              {shareCopied ? "Copied" : "Copy link"}
            </Button>
          </div>

          <div className="border-t border-border/60">
            {description || product.attributes?.length ? (
            <CollapsibleSection id="description" title="Details" icon={Info} defaultExpanded>
               <div className="space-y-4">
                  {description ? <p className="whitespace-pre-line text-base leading-relaxed">{description}</p> : null}
                  {(product.attributes?.length ?? 0) > 0 && (
                     <div className={cn("grid grid-cols-2 gap-4", description && "border-t border-border/40 pt-4")}>
                        {product.attributes?.map(attr => (
                           <div key={attr.id}>
                              <p className="text-sm text-muted-foreground">{attr.attribute.name}</p>
                              <p className="text-sm font-medium text-foreground">{attr.value}</p>
                           </div>
                        ))}
                     </div>
                  )}
               </div>
            </CollapsibleSection>
            ) : null}

            <CollapsibleSection id="shipping" title="Delivery and returns" icon={RefreshCw}>
               <div className="space-y-4">
                  <div className="flex gap-3">
                     <Truck size={18} className="text-primary shrink-0" />
                      <p className="text-sm">{shippingText}</p>
                  </div>
                  <p className="text-sm">{STANDARD_DELIVERY_POLICY}</p>
                  <div className="flex gap-3">
                     <RefreshCw size={18} className="text-primary shrink-0" />
                     <p className="text-sm">{RETURN_POLICY_SUMMARY}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsShippingEstimatorOpen(true)}
                    className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
                  >
                    Check delivery cost and time
                  </button>
               </div>
            </CollapsibleSection>
          </div>
        </div>
      </div>

      {/* Size Guide Modal */}
      {hasSizeChartContent && (
        <Modal
          isOpen={isSizeGuideOpen}
          onClose={() => setIsSizeGuideOpen(false)}
          title="Size Guide & Fit Information"
          description="Find your accurate size and measurements below."
          maxWidth="2xl"
        >
          <div className="space-y-6 pt-2">
            {product.size_charts?.map((link) => (
              <div key={link.size_chart.id} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-foreground">
                    {link.size_chart.name}
                  </h3>
                  <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground px-2 py-0.5 bg-muted rounded">
                    Unit: {link.size_chart.unit}
                  </span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-border/80 shadow-sm">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted/60 border-b border-border/80">
                      <tr>
                        {link.size_chart.columns?.map((c) => (
                          <th key={c} className="p-3.5 font-bold uppercase tracking-wider text-foreground">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {link.size_chart.rows?.map((r, i) => (
                        <tr key={i} className="hover:bg-muted/20 transition-colors">
                          {r.map((cell, ci) => (
                            <td key={cell + ci} className="p-3.5 font-semibold text-foreground/80">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}

            {sizeAttributeFallback.length > 0 && (
              <div className="space-y-3 pt-2">
                <h4 className="font-bold text-sm text-foreground">Size Attributes</h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {sizeAttributeFallback.map((attr) => (
                    <div key={attr.id} className="p-3 rounded-xl bg-muted/20 border border-border/60">
                      <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">{attr.attribute.name}</p>
                      <p className="text-sm font-bold text-foreground">{attr.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Delivery Estimator Modal */}
      <ShippingEstimatorModal
        product={product}
        quantity={quantity}
        unitPrice={unitPrice}
        isOpen={isShippingEstimatorOpen}
        onClose={() => setIsShippingEstimatorOpen(false)}
      />

      <RecentlyViewedSection excludeProductId={product.id} excludeProductSlug={product.slug} />

      {relatedProducts && relatedProducts.length > 0 && (
        <section className="space-y-4 sm:space-y-6">
          <h2 className="section-title">You may also like</h2>
          <ProductGrid products={relatedProducts} cardStyle="minimal" layout="rail" />
        </section>
      )}

      <section id="reviews" className="scroll-mt-24">
        <ProductReviews product={product} reviewStatsQuery={reviewStatsQuery} />
      </section>

      {/* Phone and tablet buy bar. Its class also hides the tab bar and reserves the space. */}
      <div className="mobile-sticky-cta" data-testid="buy-bar">
        <div className="flex w-full items-center gap-4">
          <div className="min-w-0 shrink-0">
            <ProductPrice
              price={product.price}
              salePrice={product.sale_price}
              currentPrice={selectedVariant?.current_price || product.current_price}
              currency={product.currency}
              className="gap-x-2 gap-y-0"
              priceClassName="text-lg"
              salePriceClassName="text-xs"
            />
          </div>
          {inStock ? (
            <AddToCartButton
              productId={product.id}
              variantId={variantId}
              quantity={quantity}
              customizationData={customizationValues}
              size="lg"
              variant="primary"
              className="h-12 min-w-0 flex-1 text-base font-semibold"
              label={quantity > 1 ? `Add ${quantity} to bag` : "Add to bag"}
            />
          ) : (
            <Button
              type="button"
              size="lg"
              variant="secondary"
              className="h-12 min-w-0 flex-1 text-base font-semibold"
              disabled={needsOption && !variants.length}
              onClick={() => scrollToId(needsOption ? "product-options" : "notify-me")}
            >
              {needsOption ? buyLabel : "Notify me"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
