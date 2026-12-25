"use client";

import * as React from "react";
import Link from "next/link";
import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import { apiFetch, ApiError } from "@/lib/api";
import { getRecentlyViewed, setRecentlyViewed } from "@/lib/recentlyViewed";
import { useLocale } from "@/components/providers/LocaleProvider";
import type { ProductDetail } from "@/lib/types";

export function RecentlyViewedSection({
  excludeProductId,
  excludeProductSlug,
  hideTitle = false,
  className,
}: {
  excludeProductId?: string | null;
  excludeProductSlug?: string | null;
  hideTitle?: boolean;
  className?: string;
} = {}) {
  const [items, setItems] = React.useState<ReturnType<typeof getRecentlyViewed>>([]);
  const { locale } = useLocale();
  const lastCurrencyRef = React.useRef<string | undefined>(undefined);

  React.useEffect(() => {
    const handler = () => setItems(getRecentlyViewed());
    handler();
    window.addEventListener("recently-viewed-updated", handler);
    return () => window.removeEventListener("recently-viewed-updated", handler);
  }, []);

  React.useEffect(() => {
    const currency = locale.currency;
    if (!currency) return;
    if (lastCurrencyRef.current === currency) return;
    lastCurrencyRef.current = currency;

    const current = getRecentlyViewed();
    if (!current.length) return;

    const needsRefresh = current.some((item) => item.currency && item.currency !== currency);
    if (!needsRefresh) {
      setItems(current);
      return;
    }

    let cancelled = false;
    const refresh = async () => {
      const updated = await Promise.all(
        current.map(async (item) => {
          if (!item.currency || item.currency === currency) return item;
          try {
            const response = await apiFetch<ProductDetail>(`/catalog/products/${item.slug}/`, {
              method: "GET",
              suppressErrorStatus: [404],
            });
            const product = response.data;
            const primaryImage =
              typeof product.primary_image === "string"
                ? product.primary_image
                : (product.primary_image as { image?: string | null } | null)?.image || null;
            const fallbackImage = product.images?.[0]?.image || null;
            return {
              ...item,
              name: product.name,
              slug: product.slug,
              current_price: product.current_price,
              currency: product.currency,
              primary_image: primaryImage || fallbackImage,
              average_rating: product.average_rating ?? item.average_rating,
            };
          } catch (error) {
            if (error instanceof ApiError && error.status === 404) {
              return null;
            }
            return item;
          }
        })
      );
      if (cancelled) return;
      const sanitized = updated.filter(Boolean) as ReturnType<typeof getRecentlyViewed>;
      setRecentlyViewed(sanitized);
      setItems(sanitized);
    };

    refresh();
    return () => {
      cancelled = true;
    };
  }, [locale.currency]);

  const visibleItems = items
    .filter((item) => {
      if (excludeProductId && item.id === excludeProductId) return false;
      if (excludeProductSlug && item.slug === excludeProductSlug) return false;
      return true;
    })
    .slice(0, 8);

  if (!visibleItems.length) return null;

  return (
    <section className={cn("space-y-4", className)} aria-label="Recently viewed">
      {!hideTitle && <h2 className="section-title">Recently viewed</h2>}
      <div className="product-rail">
        {visibleItems.map((item) => (
          <Link
            key={item.id}
            href={`/products/${item.slug}/`}
            prefetch={false}
            className="group block"
          >
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
              <SafeImage
                src={item.primary_image}
                alt=""
                fill
                className="object-cover transition-transform duration-500 ease-out-expo group-hover:scale-[1.03]"
                sizes="(max-width: 640px) 45vw, 25vw"
                loading="lazy"
                decoding="async"
              />
            </div>
            <p className="mt-2.5 line-clamp-2 text-sm font-medium leading-snug text-foreground group-hover:text-primary">
              {item.name}
            </p>
            <p className="mt-1 text-[15px] font-semibold text-foreground">
              {formatMoney(item.current_price, item.currency || "BDT")}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
