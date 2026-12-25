"use client";

import * as React from "react";
import Link from "next/link";
import { Minus, Plus, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, ApiError } from "@/lib/api";
import type { CartItem, ProductListItem } from "@/lib/types";
import { useCart } from "@/components/cart/useCart";
import { useWishlist } from "@/components/wishlist/useWishlist";
import { useAuthContext } from "@/components/providers/AuthProvider";
import { useMediaUrl } from "@/components/providers/SiteSettingsProvider";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { ImagePlaceholder, SafeImage } from "@/components/ui/SafeImage";
import { ProductGrid } from "@/components/products/ProductGrid";
import { ShareModal } from "@/components/cart/ShareModal";
import { useUiMessages } from "@/components/i18n/useUiMessages";
import { formatMoney, parseMoney } from "@/lib/money";
import { RETURN_POLICY_SUMMARY } from "@/lib/policies";

type ShareResult = {
  share_url?: string;
  share_token?: string;
};

type GiftResponse = {
  gift_state?: {
    is_gift?: boolean;
    gift_message?: string;
    gift_wrap?: boolean;
    gift_wrap_cost?: string;
  };
  gift_wrap_amount?: string;
  formatted_gift_wrap_amount?: string;
  formatted_gift_wrap_cost?: string;
  gift_wrap_label?: string;
  gift_wrap_enabled?: boolean;
};

type GiftState = {
  is_gift: boolean;
  gift_message: string;
  gift_wrap: boolean;
};

type RelatedQueryKey = ["cart", "related", string | null];
const GIFT_AUTOSAVE_DEBOUNCE_MS = 300;
const DEFAULT_GIFT_STATE: GiftState = {
  is_gift: false,
  gift_message: "",
  gift_wrap: false,
};

async function fetchRelatedProducts(slug: string) {
  const response = await apiFetch<ProductListItem[]>(
    `/catalog/products/${encodeURIComponent(slug)}/related/`,
    { params: { limit: 4 } }
  );
  return response.data;
}

function isSameGiftState(a: GiftState, b: GiftState) {
  return (
    a.is_gift === b.is_gift &&
    a.gift_wrap === b.gift_wrap &&
    a.gift_message === b.gift_message
  );
}

function getApiErrorMessage(error: unknown, fallback: string) {
  const asRecord =
    error && typeof error === "object" ? (error as Record<string, unknown>) : null;
  if (error instanceof ApiError) {
    const data = error.data;
    if (typeof data === "string" && data.trim()) return data.trim();
    if (data && typeof data === "object") {
      const record = data as Record<string, unknown>;
      const directMessage = record.message || record.error || record.detail;
      if (directMessage) return String(directMessage);
      if (record._text && typeof record._text === "string") {
        const text = record._text.trim();
        if (text && !text.includes("<")) return text;
      }
      if (Array.isArray(record.non_field_errors) && record.non_field_errors.length) {
        return String(record.non_field_errors[0]);
      }
      if (record.errors && typeof record.errors === "object") {
        for (const value of Object.values(record.errors as Record<string, unknown>)) {
          if (Array.isArray(value) && value.length) return String(value[0]);
          if (typeof value === "string" && value.trim()) return value.trim();
        }
      }
      for (const value of Object.values(record)) {
        if (Array.isArray(value) && value.length) return String(value[0]);
        if (typeof value === "string" && value.trim()) return value.trim();
      }
    }
    return error.message || fallback;
  }
  if (asRecord && typeof asRecord.message === "string") return asRecord.message;
  if (asRecord && typeof asRecord.error === "string") return asRecord.error;
  return fallback;
}

function CartItemRow({
  item,
  currency,
  onUpdate,
  onRemove,
  onMoveToWishlist,
  onShare,
  isUpdating,
  isRemoving,
  resetSignal,
  resetTargetId,
}: {
  item: CartItem;
  currency: string;
  onUpdate: (itemId: string, quantity: number) => void;
  onRemove: (itemId: string) => void;
  onMoveToWishlist: (item: CartItem) => void;
  onShare: (item: CartItem) => void;
  isUpdating: boolean;
  isRemoving: boolean;
  resetSignal: number;
  resetTargetId: string | null;
}) {
  const { t } = useUiMessages("cart");
  const mediaUrl = useMediaUrl();
  const fullImageUrl = (url: string | null | undefined) => {
    if (!url) return null;
    if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/")) return url;
    return `${mediaUrl}${url}`;
  };
  const [quantity, setQuantity] = React.useState<number>(item.quantity);
  const manualEditRef = React.useRef(false);
  const debounceRef = React.useRef<number | null>(null);
  const quantityRef = React.useRef<number>(item.quantity);

  React.useEffect(() => {
    quantityRef.current = quantity;
  }, [quantity]);

  React.useEffect(() => {
    setQuantity(item.quantity);
  }, [item.quantity]);

  React.useEffect(() => {
    if (!resetTargetId || resetTargetId !== item.id) return;
    manualEditRef.current = false;
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setQuantity(item.quantity);
  }, [resetSignal, resetTargetId, item.id, item.quantity]);

  const commitQuantity = React.useCallback(
    (nextValue: number) => {
      manualEditRef.current = false;
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      const parsed = Number.isFinite(nextValue) ? nextValue : 1;
      const safe = Math.max(1, Math.floor(parsed));
      setQuantity(safe);
      if (safe !== item.quantity) {
        onUpdate(item.id, safe);
      }
    },
    [item.id, item.quantity, onUpdate]
  );

  React.useEffect(() => {
    const flushPendingQuantity = () => {
      if (!manualEditRef.current) return;
      commitQuantity(quantityRef.current);
    };

    const handlePageHide = () => {
      flushPendingQuantity();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushPendingQuantity();
      }
    };

    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      flushPendingQuantity();
    };
  }, [commitQuantity]);
  
  React.useEffect(() => {
    if (!manualEditRef.current) return;
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      commitQuantity(quantity);
    }, 400);
    return () => {
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [quantity, commitQuantity]);

  return (
    <Card variant="bordered" className="relative p-3 sm:p-4">
      <button
        type="button"
        onClick={() => onRemove(item.id)}
        disabled={isUpdating || isRemoving}
        className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
        aria-label={`Remove ${item.product_name || item.bundle_name || "item"}`}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
      <div className="flex gap-3 sm:gap-4">
        <div className="relative aspect-[4/5] w-24 shrink-0 self-start overflow-hidden rounded-xl bg-muted sm:w-28">
          <SafeImage
            src={fullImageUrl(item.product_image)}
            alt={item.product_name || "Item"}
            fill
            quality={65}
            className="object-cover"
            sizes="112px"
            loading="lazy"
            fallback={<ImagePlaceholder className="[&>span]:text-xs" />}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          {item.cart_item_type === "bundle" ? (
            <div className="mb-1 inline-flex items-center gap-1.5">
              <Badge variant="accent" size="sm">Bundle</Badge>
              {item.bundle_items?.length ? (
                <span className="text-[10px] text-muted-foreground">
                  {item.bundle_items.length} items
                </span>
              ) : null}
            </div>
          ) : null}
          <Link
            href={
              item.cart_item_type === "bundle" && item.bundle_slug
                ? `/bundles/${item.bundle_slug}/`
                : `/products/${item.product_slug}/`
            }
            className="line-clamp-2 pr-8 text-sm font-semibold leading-5 hover:underline sm:text-base"
          >
            {item.product_name || item.bundle_name}
          </Link>
          {item.cart_item_type === "bundle" && item.bundle_items?.length ? (
            <ul className="mt-1.5 space-y-0.5">
              {item.bundle_items.slice(0, 3).map((line, index) => (
                <li key={`${line.product_id ?? index}`} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="truncate">{line.quantity}× {line.product_name}</span>
                </li>
              ))}
              {item.bundle_items.length > 3 ? (
                <li className="text-[11px] text-muted-foreground">
                  +{item.bundle_items.length - 3} more
                </li>
              ) : null}
            </ul>
          ) : item.variant_name ? (
            <p className="mt-0.5 text-sm text-muted-foreground">{item.variant_name}</p>
          ) : null}
          {!item.in_stock ? (
            <p className="mt-1 text-sm font-semibold text-error-600">{t("out_of_stock", "Out of Stock")}</p>
          ) : null}
          {item.quantity > 1 || item.cart_item_type === "bundle" ? (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {formatMoney(item.unit_price, currency)} each
              {item.savings && parseFloat(item.savings) > 0 ? (
                <span className="ml-1.5 font-semibold text-success-700">
                  save {formatMoney(item.savings, currency)}
                </span>
              ) : null}
            </p>
          ) : null}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2">
            <div className="flex items-center rounded-full border border-border">
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-muted disabled:opacity-40"
              onClick={() => {
                manualEditRef.current = false;
                if (item.quantity <= 1) {
                  onRemove(item.id);
                  return;
                }
                const next = item.quantity - 1;
                setQuantity(next);
                onUpdate(item.id, next);
              }}
              disabled={isUpdating || isRemoving}
              aria-label="Decrease quantity"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              pattern="[0-9]*"
              className="no-spin h-11 w-10 bg-transparent text-center text-base font-medium tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-primary"
              value={quantity}
              onChange={(event) => {
                const raw = event.target.value;
                if (raw === "") {
                  manualEditRef.current = true;
                  setQuantity(1);
                  return;
                }
                const value = Number(raw);
                manualEditRef.current = true;
                setQuantity(Number.isFinite(value) ? value : 1);
              }}
              onBlur={() => commitQuantity(quantity)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.currentTarget.blur();
                }
              }}
              disabled={isUpdating || isRemoving}
              aria-label="Quantity"
            />
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-muted disabled:opacity-40"
              onClick={() => {
                manualEditRef.current = false;
                const next = item.quantity + 1;
                setQuantity(next);
                onUpdate(item.id, next);
              }}
              disabled={isUpdating || isRemoving}
              aria-label="Increase quantity"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            </div>
            <p className="text-base font-semibold tabular-nums">{formatMoney(item.total, currency)}</p>
          </div>
          <div className="-ml-2 flex flex-wrap">
            {item.cart_item_type !== "bundle" ? (
              <button
                type="button"
                className="min-h-11 px-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-40"
                onClick={() => onMoveToWishlist(item)}
                disabled={isUpdating || isRemoving}
              >
                Save for later
              </button>
            ) : null}
            <button
              type="button"
              className="min-h-11 px-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-40"
              onClick={() => onShare(item)}
              disabled={isUpdating || isRemoving}
            >
              Share
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function CartPage() {
  const { push } = useToast();
  const confirm = useConfirm();
  const { hasToken } = useAuthContext();
  const {
    cartQuery,
    cartSummaryQuery,
    updateItem,
    removeItem,
    clearCart,
    applyCoupon,
    validateCoupon,
    removeCoupon,
    updateGiftOptions,
    shareCart,
  } = useCart();
  const { addItem: addWishlistItem } = useWishlist();

  const [couponCode, setCouponCode] = React.useState("");
  const [giftState, setGiftState] = React.useState<GiftState>(DEFAULT_GIFT_STATE);
  const [giftResponse, setGiftResponse] = React.useState<GiftResponse | null>(null);
  const [hasGiftInteraction, setHasGiftInteraction] = React.useState(false);
  const [shareState, setShareState] = React.useState({
    name: "",
    permission: "view",
    expires_days: 7,
    password: "",
  });
  const [shareResult, setShareResult] = React.useState<ShareResult | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = React.useState(false);
  const [updatingItemId, setUpdatingItemId] = React.useState<string | null>(null);
  const [removingItemId, setRemovingItemId] = React.useState<string | null>(null);
  const [resetCounter, setResetCounter] = React.useState(0);
  const [resetItemId, setResetItemId] = React.useState<string | null>(null);
  const giftSaveTimerRef = React.useRef<number | null>(null);
  const lastSubmittedGiftStateRef = React.useRef<GiftState>(DEFAULT_GIFT_STATE);
  const updateGiftMutateRef = React.useRef(updateGiftOptions.mutateAsync);
  const pushRef = React.useRef(push);
  const isSavingGiftRef = React.useRef(false);

  const cart = cartQuery.data;
  const summary = cartSummaryQuery.data;
  const appliedCouponCode = cart?.coupon_code || summary?.coupon_code || "";

  React.useEffect(() => {
    if (appliedCouponCode) {
      setCouponCode(appliedCouponCode);
    }
  }, [appliedCouponCode]);

  React.useEffect(() => {
    if (hasGiftInteraction || !summary?.gift_state) return;
    const backendGiftState: GiftState = {
      is_gift: Boolean(summary.gift_state.is_gift),
      gift_message: summary.gift_state.gift_message || "",
      gift_wrap: Boolean(summary.gift_state.gift_wrap),
    };
    if (!backendGiftState.is_gift) {
      backendGiftState.gift_message = "";
      backendGiftState.gift_wrap = false;
    }
    setGiftState((prev) =>
      isSameGiftState(prev, backendGiftState) ? prev : backendGiftState
    );
    lastSubmittedGiftStateRef.current = backendGiftState;
  }, [
    hasGiftInteraction,
    summary?.gift_state,
  ]);

  React.useEffect(() => {
    return () => {
      if (giftSaveTimerRef.current) {
        window.clearTimeout(giftSaveTimerRef.current);
      }
    };
  }, []);

  React.useEffect(() => {
    updateGiftMutateRef.current = updateGiftOptions.mutateAsync;
  }, [updateGiftOptions.mutateAsync]);

  React.useEffect(() => {
    pushRef.current = push;
  }, [push]);

  const currency = summary?.currency_code || cart?.currency || "";
  const itemCount = cart?.item_count ?? 0;

  const subtotalValue = parseMoney(cart?.subtotal) ?? parseMoney(summary?.subtotal) ?? 0;
  const discountValue =
    parseMoney(cart?.discount_amount) ?? parseMoney(summary?.discount_amount) ?? 0;
  const shippingValue = parseMoney(summary?.shipping_cost) ?? 0;
  const taxValue = parseMoney(summary?.tax_amount) ?? 0;
  const summaryGiftWrapValue = parseMoney(summary?.gift_wrap_cost) ?? 0;
  const giftWrapBaseAmount =
    parseMoney(summary?.gift_wrap_amount) ??
    parseMoney(giftResponse?.gift_wrap_amount) ??
    summaryGiftWrapValue;
  const canApplyGiftWrap = summary?.gift_wrap_enabled !== false;
  const isGiftWrapSelectedLocally =
    giftState.is_gift && giftState.gift_wrap && canApplyGiftWrap;
  const giftWrapValue = hasGiftInteraction
    ? (isGiftWrapSelectedLocally ? giftWrapBaseAmount : 0)
    : summaryGiftWrapValue;
  const derivedTotalValue = Math.max(
    0,
    subtotalValue - discountValue + shippingValue + taxValue + giftWrapValue
  );
  const fallbackSummaryTotal = parseMoney(summary?.total) ?? 0;
  const totalValue = cart ? derivedTotalValue : fallbackSummaryTotal || derivedTotalValue;

  const formattedSubtotal =
    summary?.formatted_subtotal || formatMoney(subtotalValue, currency);
  const formattedDiscount =
    summary?.formatted_discount || formatMoney(discountValue, currency);
  const formattedShipping =
    summary?.formatted_shipping || formatMoney(shippingValue, currency);
  const formattedTax = summary?.formatted_tax || formatMoney(taxValue, currency);
  const hasGiftWrapSummaryAlignment =
    Math.abs(summaryGiftWrapValue - giftWrapValue) < 0.01;
  const formattedGiftWrap =
    summary?.formatted_gift_wrap && hasGiftWrapSummaryAlignment
      ? summary.formatted_gift_wrap
      : formatMoney(giftWrapValue, currency);
  const formattedGiftWrapAmount =
    summary?.formatted_gift_wrap_amount ||
    giftResponse?.formatted_gift_wrap_amount ||
    (summary?.gift_wrap_amount
      ? formatMoney(summary.gift_wrap_amount, currency)
      : "");
  const summaryTotalValue = parseMoney(summary?.total) ?? totalValue;
  const hasTotalSummaryAlignment = Math.abs(summaryTotalValue - totalValue) < 0.01;
  const formattedTotal =
    summary?.formatted_total && hasTotalSummaryAlignment
      ? summary.formatted_total
      : formatMoney(totalValue, currency);

  const showShipping = Boolean(summary);
  // Before an address is chosen the API reports 0.00, which reads as free delivery.
  const shippingPending =
    !summary?.shipping_selected && !summary?.shipping_estimate && !(Number(summary?.shipping_cost) > 0);
  const showTax = summary?.tax_amount !== undefined && Number(summary.tax_amount) > 0;
  const showGiftWrap = giftWrapValue > 0;
  const shippingLabel = summary?.shipping_estimate ? "Estimated delivery" : "Delivery";
  const taxRateLabel = summary?.tax_rate
    ? `VAT (${Number(summary.tax_rate).toFixed(0)}%)`
    : "VAT";
  const shippingEstimateLabel = summary?.shipping_estimate
    ? summary?.shipping_estimate_label || ""
    : "";

  const relatedSlug = cart?.items?.[0]?.product_slug ?? null;
  const relatedQuery = useQuery<ProductListItem[], unknown, ProductListItem[], RelatedQueryKey>({
    queryKey: ["cart", "related", relatedSlug],
    queryFn: () => fetchRelatedProducts(relatedSlug || ""),
    enabled: Boolean(relatedSlug),
    staleTime: 5 * 60 * 1000,
  });

  const handleUpdateItem = async (itemId: string, quantity: number) => {
    try {
      setUpdatingItemId(itemId);
      await updateItem.mutateAsync({ itemId, quantity });
    } catch (error) {
      push(getApiErrorMessage(error, "Could not update item."), "error");
      cartQuery.refetch();
      setResetItemId(itemId);
      setResetCounter((prev) => prev + 1);
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleRemoveItem = async (itemId: string, options?: { silent?: boolean }) => {
    try {
      setRemovingItemId(itemId);
      await removeItem.mutateAsync(itemId);
      if (!options?.silent) {
        push("Item removed from bag.", "info");
      }
    } catch (error) {
      push(getApiErrorMessage(error, "Could not remove item."), "error");
    } finally {
      setRemovingItemId(null);
    }
  };

  const handleMoveToWishlist = async (item: CartItem) => {
    try {
      await addWishlistItem.mutateAsync({
        productId: item.product_id!,
        variantId: item.variant_id,
      });
      await handleRemoveItem(item.id, { silent: true });
      push(
        hasToken
          ? "Moved to wishlist."
          : "Saved to wishlist. Sign in to sync across devices.",
        "success"
      );
    } catch (error) {
      push(getApiErrorMessage(error, "Could not move item to wishlist."), "error");
    }
  };

  const handleApplyCoupon = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (appliedCouponCode) {
      push(`Coupon ${appliedCouponCode} is already applied.`, "info");
      return;
    }
    if (!couponCode.trim()) {
      push("Enter a coupon code.", "error");
      return;
    }
    const code = couponCode.trim();
    try {
      if (cart?.subtotal) {
        const validation = await validateCoupon.mutateAsync({
          code,
          subtotal: cart.subtotal,
        });
        if (!validation.success) {
          push(validation.message || "Coupon is not valid.", "error");
          return;
        }
      }
      const response = await applyCoupon.mutateAsync({ code });
      const message =
        response && typeof response === "object" && "message" in response
          ? String((response as { message?: string }).message || "")
          : "";
      push(message || "Coupon applied.", "success");
    } catch (error) {
      push(getApiErrorMessage(error, "Could not apply coupon."), "error");
    }
  };

  const handleRemoveCoupon = async () => {
    try {
      await removeCoupon.mutateAsync();
      setCouponCode("");
      push("Coupon removed.", "info");
    } catch (error) {
      push(getApiErrorMessage(error, "Could not remove coupon."), "error");
    }
  };

  React.useEffect(() => {
    if (!hasGiftInteraction) return;
    if (isSavingGiftRef.current) return;
    isSavingGiftRef.current = true;
    const normalizedGiftState: GiftState = giftState.is_gift
      ? {
          ...giftState,
          gift_message: giftState.gift_message || "",
        }
      : {
          ...DEFAULT_GIFT_STATE,
        };
    if (isSameGiftState(normalizedGiftState, lastSubmittedGiftStateRef.current)) return;

    if (giftSaveTimerRef.current) {
      window.clearTimeout(giftSaveTimerRef.current);
    }
    giftSaveTimerRef.current = window.setTimeout(() => {
      lastSubmittedGiftStateRef.current = normalizedGiftState;
      void updateGiftMutateRef
        .current(normalizedGiftState)
        .then((response) => {
          const data =
            response && typeof response === "object" && "data" in response
              ? (response as { data: GiftResponse }).data
              : null;
          setGiftResponse(data);
          if (data?.gift_state) {
            const persistedGiftState: GiftState = {
              is_gift: Boolean(data.gift_state.is_gift),
              gift_message: data.gift_state.gift_message || "",
              gift_wrap: Boolean(data.gift_state.gift_wrap),
            };
            if (!persistedGiftState.is_gift) {
              persistedGiftState.gift_message = "";
              persistedGiftState.gift_wrap = false;
            }
            setGiftState(persistedGiftState);
            lastSubmittedGiftStateRef.current = persistedGiftState;
          }
        })
        .catch((error) => {
          pushRef.current(getApiErrorMessage(error, "Could not update gift options."), "error");
        })
        .finally(() => {
          isSavingGiftRef.current = false;
        });
    }, GIFT_AUTOSAVE_DEBOUNCE_MS);

    return () => {
      isSavingGiftRef.current = false;
      if (giftSaveTimerRef.current) {
        window.clearTimeout(giftSaveTimerRef.current);
        giftSaveTimerRef.current = null;
      }
    };
  }, [giftState, hasGiftInteraction]);

  const handleShareCart = async () => {
    try {
      const response = await shareCart.mutateAsync({
        name: shareState.name || undefined,
        permission: shareState.permission || undefined,
        expires_days: shareState.expires_days || undefined,
        password: shareState.password || undefined,
      });
      const data =
        response && typeof response === "object" && "data" in response
          ? (response as { data: ShareResult }).data
          : null;
      setShareResult(data);
      push("Share link created.", "success");
    } catch (error) {
      push(getApiErrorMessage(error, "Could not create share link."), "error");
    }
  };

  const handleClearCart = async () => {
    const confirmed = await confirm({
      title: "Empty your bag?",
      description: "Everything in it will be removed.",
      confirmLabel: "Empty bag",
      cancelLabel: "Keep items",
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await clearCart.mutateAsync();
      push("Bag cleared.", "info");
    } catch (error) {
      push(getApiErrorMessage(error, "Could not clear bag."), "error");
    }
  };

  const handleCopyShare = async () => {
    if (!shareResult?.share_url) return;
    try {
      await navigator.clipboard.writeText(shareResult.share_url);
      push("Share link copied.", "success");
    } catch (error) {
      push(getApiErrorMessage(error, "Could not copy link."), "error");
    }
  };

  const handleOpenShareSection = React.useCallback(() => {
    setIsShareModalOpen(true);
  }, []);

  if (cartQuery.isLoading) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="mx-auto w-full max-w-[1400px] px-[var(--page-gutter)] py-12">
            <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
            <Card variant="bordered" className="h-32" />
            <Card variant="bordered" className="h-48" />
          </div>
        </div>
      </div>
    );
  }

  if (cartQuery.isError || !cart) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="mx-auto w-full max-w-[1100px] px-[var(--page-gutter)] py-6 sm:py-12">
          <Card variant="bordered" className="space-y-4 text-center">
            <h1 className="text-2xl font-semibold">Unable to load your bag</h1>
            <p className="text-sm text-muted-foreground">
              Please refresh or try again in a moment.
            </p>
            <Button onClick={() => cartQuery.refetch()}>Retry</Button>
          </Card>
        </div>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="mx-auto w-full max-w-[1100px] px-[var(--page-gutter)] py-6 sm:py-12">
          <Card variant="bordered" className="space-y-5 text-center">
            <h1 className="text-2xl font-semibold">Your bag is empty</h1>
            <p className="text-sm text-muted-foreground">
              Explore new arrivals and curated collections from Bunoraa artisans.
            </p>
            <Button
              asChild
              variant="primary-gradient"
              className="shadow-soft hover:shadow-soft-lg"
            >
              <Link href="/products/">Continue shopping</Link>
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="page-shell py-4 sm:py-8 lg:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Shopping bag</h1>
            <p className="text-sm text-muted-foreground">
              {itemCount} item{itemCount === 1 ? "" : "s"} in your bag.
            </p>
          </div>
          <div className="hidden sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2">
            <Button
              asChild
              variant="ghost"
              className="border border-border bg-card text-foreground hover:bg-muted"
            >
              <Link href="/products/">Continue shopping</Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="px-3 text-sm text-muted-foreground hover:text-foreground"
              onClick={handleClearCart}
            >
              Clear bag
            </Button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-8 lg:grid-cols-[1.25fr_0.75fr] lg:gap-8">
          <div className="min-w-0 space-y-3 sm:space-y-4">
            {cart.items.map((item) => (
              <CartItemRow
                key={item.id}
                item={item}
                currency={currency}
                onUpdate={handleUpdateItem}
                onRemove={handleRemoveItem}
                onMoveToWishlist={handleMoveToWishlist}
                onShare={handleOpenShareSection}
                isUpdating={updatingItemId === item.id}
                isRemoving={removingItemId === item.id}
                resetSignal={resetCounter}
                resetTargetId={resetItemId}
              />
            ))}

          </div>

          <div className="space-y-4">
            <Card variant="bordered" className="space-y-4">
              <h2 className="text-xl font-semibold">Order summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex items-start justify-between gap-5">
                  <span className="flex-1 pr-3 text-muted-foreground">Subtotal</span>
                  <span className="shrink-0 text-right tabular-nums">{formattedSubtotal}</span>
                </div>
                {appliedCouponCode ? (
                  <div className="flex items-start justify-between gap-5 text-success-700">
                    <span className="flex-1 pr-3">Discount</span>
                    <span className="shrink-0 text-right tabular-nums">-{formattedDiscount}</span>
                  </div>
                ) : null}
                {showShipping ? (
                  <div className="flex items-start justify-between gap-5">
                    <span className="flex-1 pr-3 text-muted-foreground">
                      {shippingLabel}
                      {shippingEstimateLabel ? ` (${shippingEstimateLabel})` : ""}
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      {shippingPending ? "Shown at checkout" : formattedShipping}
                    </span>
                  </div>
                ) : null}
                {showTax ? (
                  <div className="flex items-start justify-between gap-5">
                    <span className="flex-1 pr-3 text-muted-foreground">{taxRateLabel}</span>
                    <span className="shrink-0 text-right tabular-nums">{formattedTax}</span>
                  </div>
                ) : null}
                {showGiftWrap ? (
                  <div className="flex items-start justify-between gap-5">
                    <span className="flex-1 pr-3 text-muted-foreground">
                      {summary?.gift_wrap_label || "Gift wrap"}
                    </span>
                    <span className="shrink-0 text-right tabular-nums">{formattedGiftWrap}</span>
                  </div>
                ) : null}
                <div className="flex items-start justify-between gap-5 border-t border-border pt-3 text-base font-semibold">
                  <span className="flex-1 pr-3">{shippingPending ? "Total before delivery" : "Total"}</span>
                  <span className="shrink-0 text-right tabular-nums">{formattedTotal}</span>
                </div>
                {summary ? null : (
                  <p className="text-xs text-muted-foreground">
                    Delivery cost is shown at checkout.
                  </p>
                )}
              </div>
              <Button asChild variant="primary-gradient" className="hidden w-full lg:inline-flex">
                <Link href="/checkout/">Proceed to checkout</Link>
              </Button>
              <div className="grid gap-2 text-xs text-muted-foreground">
                <p>{RETURN_POLICY_SUMMARY}</p>
              </div>
            </Card>

            <Card variant="bordered" className="space-y-4">
              <h3 className="text-base font-semibold">Promo code</h3>
              {appliedCouponCode ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-success-500/30 bg-success-500/5 p-3">
                  <p className="text-sm text-foreground/80">
                    Applied coupon:{" "}
                    <span className="font-semibold text-success-600">
                      {appliedCouponCode}
                    </span>
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="w-full sm:w-auto shrink-0"
                    onClick={handleRemoveCoupon}
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(event) => setCouponCode(event.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50))}
                      placeholder="Enter coupon code"
                      aria-label="Promo code"
                      autoCapitalize="characters"
                      autoComplete="off"
                      className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-transparent px-3 text-base sm:text-sm"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      variant="secondary"
                      className="h-11 shrink-0 px-5"
                    >
                      Apply
                    </Button>
                  </div>
                </form>
              )}
            </Card>

            <Card variant="bordered" className="space-y-3">
              <h3 className="text-base font-semibold">Gift options</h3>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border bg-card text-primary accent-primary focus:ring-2 focus:ring-primary/30"
                  checked={giftState.is_gift}
                  onChange={(event) => {
                    setHasGiftInteraction(true);
                    setGiftState((prev) => ({
                      ...prev,
                      is_gift: event.target.checked,
                      gift_wrap: event.target.checked ? prev.gift_wrap : false,
                      gift_message: event.target.checked ? prev.gift_message : "",
                    }));
                  }}
                />
                This order is a gift
              </label>
              {giftState.is_gift ? (
                <div className="space-y-2">
                  <textarea
                    value={giftState.gift_message}
                    onChange={(event) => {
                      setHasGiftInteraction(true);
                      setGiftState((prev) => ({
                        ...prev,
                        gift_message: event.target.value,
                      }));
                    }}
                    placeholder="Add a gift message (optional)"
                    className="min-h-[90px] w-full rounded-xl border border-border bg-transparent px-3 py-2 text-base sm:text-sm"
                  />
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-border bg-card text-primary accent-primary focus:ring-2 focus:ring-primary/30"
                      checked={giftState.gift_wrap}
                      disabled={!canApplyGiftWrap}
                      onChange={(event) => {
                        setHasGiftInteraction(true);
                        setGiftState((prev) => ({
                          ...prev,
                          gift_wrap: event.target.checked,
                        }));
                      }}
                    />
                    {summary?.gift_wrap_label || giftResponse?.gift_wrap_label || "Gift wrap"}
                  </label>
                </div>
              ) : null}
              {formattedGiftWrapAmount ? (
                <p className="text-xs text-muted-foreground">
                  {summary?.gift_wrap_label || giftResponse?.gift_wrap_label || "Gift wrap"} fee: {formattedGiftWrapAmount}
                </p>
              ) : null}
            </Card>

          </div>
        </div>

        {relatedQuery.data && relatedQuery.data.length > 0 ? (
          <section className="mt-10">
            <h2 className="section-title mb-4">You may also like</h2>
            <ProductGrid products={relatedQuery.data} cardStyle="minimal" layout="rail" />
          </section>
        ) : null}
      </div>

      {/* Phone and tablet checkout bar. Its class also hides the tab bar and reserves the space. */}
      <div className="mobile-sticky-cta" data-testid="checkout-bar">
        <div className="flex items-center gap-4">
          <div className="shrink-0">
            <p className="text-xs text-muted-foreground">
              {shippingPending ? "Before delivery" : "Total"}
            </p>
            <p className="text-lg font-semibold leading-tight tabular-nums">{formattedTotal}</p>
          </div>
          <Button asChild variant="primary" size="lg" className="h-12 min-w-0 flex-1 text-base font-semibold">
            <Link href="/checkout/">Checkout</Link>
          </Button>
        </div>
      </div>

      <ShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        shareState={shareState}
        onShareStateChange={setShareState}
        shareResult={shareResult}
        isSharing={shareCart.isPending}
        onShare={handleShareCart}
        onCopyLink={handleCopyShare}
      />
    </div>
  );
}
