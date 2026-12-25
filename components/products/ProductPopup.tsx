"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { ProductPrice } from "@/components/products/ProductPrice";
import { VariantSelector } from "@/components/products/VariantSelector";
import { useMediaUrl } from "@/components/providers/SiteSettingsProvider";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ImagePlaceholder, SafeImage } from "@/components/ui/SafeImage";
import { Skeleton } from "@/components/ui/Skeleton";
import { apiFetch } from "@/lib/api";
import { buildProductPath } from "@/lib/productPaths";
import type { ProductListItem, ProductVariant } from "@/lib/types";

type QuickViewData = ProductListItem & {
  has_variants?: boolean;
  variants?: ProductVariant[];
};

async function fetchQuickView(slug: string) {
  const response = await apiFetch<QuickViewData>(`/catalog/products/${slug}/quick-view/`);
  return response.data;
}

function resolveImage(product: ProductListItem, mediaUrl: string) {
  const image =
    typeof product.primary_image === "string"
      ? product.primary_image
      : (product.primary_image as unknown as { image?: string | null } | null)?.image;
  if (!image) return null;
  return image.startsWith("http") || image.startsWith("/") ? image : `${mediaUrl}${image}`;
}

/**
 * Quick look at one product: photo, price, options and "Add to bag".
 * `product` is what the page already knows, shown while the options load.
 */
export function ProductPopup({
  slug,
  product,
  isOpen,
  onClose,
}: {
  slug: string | null;
  product?: ProductListItem;
  isOpen: boolean;
  onClose: () => void;
}) {
  const mediaUrl = useMediaUrl();
  const [selectedVariantId, setSelectedVariantId] = React.useState<string | null>(null);
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ["quick-view", slug],
    queryFn: () => fetchQuickView(slug as string),
    enabled: isOpen && Boolean(slug),
  });

  React.useEffect(() => {
    setSelectedVariantId(null);
  }, [slug, isOpen]);

  // The bag opens as the confirmation, so this has to get out of its way.
  React.useEffect(() => {
    if (!isOpen) return;
    window.addEventListener("bunoraa:cart-added", onClose);
    return () => window.removeEventListener("bunoraa:cart-added", onClose);
  }, [isOpen, onClose]);

  const shown = data ?? product;
  const variants = data?.has_variants ? data.variants ?? [] : [];
  const needsChoice = Boolean(data?.has_variants && !selectedVariantId);
  const description = data?.short_description;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={shown?.name ?? "Product"}
      hideTitle
      maxWidth="3xl"
      footer={
        shown && !isError ? (
          <div className="flex gap-2">
            <Button asChild variant="secondary" className="h-12 flex-1 rounded-full px-3">
              <Link href={buildProductPath(shown)} onClick={onClose}>
                View details
              </Link>
            </Button>
            {data ? (
              <AddToCartButton
                productId={data.id}
                variantId={selectedVariantId}
                disabled={needsChoice || data.is_in_stock === false}
                label={
                  data.is_in_stock === false
                    ? "Sold out"
                    : needsChoice
                      ? "Choose options"
                      : undefined
                }
                className="h-12 flex-1 rounded-full px-3 text-sm"
              />
            ) : (
              <Skeleton className="h-12 flex-1 rounded-full" />
            )}
          </div>
        ) : undefined
      }
    >
      {isError ? (
        <div className="flex flex-col items-center px-5 pb-6 pt-16 text-center" role="alert">
          <p className="text-lg font-semibold">We couldn&apos;t load this product</p>
          <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
          <Button className="mt-6 h-12 rounded-full" onClick={() => refetch()} loading={isFetching}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="sm:grid sm:grid-cols-2" aria-busy={!data}>
          <div className="relative aspect-[4/3] bg-muted sm:aspect-auto sm:min-h-[26rem]">
            {shown ? (
              <SafeImage
                src={resolveImage(shown, mediaUrl)}
                alt={shown.name}
                fill
                quality={80}
                sizes="(max-width: 640px) 100vw, 384px"
                className="object-cover"
                fallback={<ImagePlaceholder />}
              />
            ) : (
              <Skeleton className="absolute inset-0 rounded-none" />
            )}
          </div>
          <div className="px-5 pt-5 sm:px-6 sm:pt-14">
            {shown ? (
              <>
                <p className="text-balance text-xl font-semibold leading-snug tracking-tight" aria-hidden="true">
                  {shown.name}
                </p>
                <ProductPrice
                  price={shown.price}
                  salePrice={shown.sale_price}
                  currentPrice={shown.current_price}
                  currency={shown.currency}
                  className="mt-2 flex items-baseline gap-2"
                  priceClassName="text-xl font-semibold text-foreground"
                />
              </>
            ) : (
              <>
                <Skeleton className="h-6 w-4/5" />
                <Skeleton className="mt-3 h-6 w-1/3" />
              </>
            )}
            {description ? (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{description}</p>
            ) : null}
            {variants.length > 0 ? (
              <div className="mt-5">
                <VariantSelector
                  key={data?.id}
                  variants={variants}
                  selectedVariantId={selectedVariantId}
                  onChange={setSelectedVariantId}
                />
              </div>
            ) : null}
          </div>
        </div>
      )}
    </Modal>
  );
}
