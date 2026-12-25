import * as React from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { parseMoney } from "@/lib/money";
import { getMetaContentId, trackMetaPixel } from "@/lib/metaPixel";
import type {
  Cart,
  CartSummary,
  CheckoutSession,
  Country,
  ShippingRateResponse,
  PaymentGateway,
  SavedPaymentMethod,
  CheckoutValidation,
  GiftOptionsResponse,
  StoreLocation,
} from "@/lib/types";

type GatewayParams = {
  currency?: string | null;
  country?: string | null;
  amount?: string | number | null;
};

function extractCartFromResponse(response: unknown): Cart | null {
  if (!response || typeof response !== "object") return null;

  const root = response as Record<string, unknown>;
  if (root.cart && typeof root.cart === "object") {
    return root.cart as Cart;
  }

  const payload = root.data;
  if (payload && typeof payload === "object") {
    const payloadObj = payload as Record<string, unknown>;
    if (payloadObj.cart && typeof payloadObj.cart === "object") {
      return payloadObj.cart as Cart;
    }
  }

  return null;
}

function extractCartSummaryFromResponse(response: unknown): CartSummary | null {
  if (!response || typeof response !== "object") return null;
  const root = response as Record<string, unknown>;

  if (root.cart_summary && typeof root.cart_summary === "object") {
    return root.cart_summary as CartSummary;
  }

  const payload = root.data;
  if (payload && typeof payload === "object") {
    const payloadObj = payload as Record<string, unknown>;
    if (payloadObj.cart_summary && typeof payloadObj.cart_summary === "object") {
      return payloadObj.cart_summary as CartSummary;
    }
  }

  return null;
}

function mergeSummaryWithCart(previous: CartSummary | undefined, cart: Cart): CartSummary {
  const previousTotal = parseMoney(previous?.total);
  const previousDiscount = parseMoney(previous?.discount_amount);
  const nextDiscount = parseMoney(cart.discount_amount);

  const merged: CartSummary = {
    ...previous,
    id: previous?.id || cart.id,
    item_count: cart.item_count,
    subtotal: cart.subtotal,
    discount_amount: cart.discount_amount,
    total: cart.total,
    coupon_code: cart.coupon_code ?? null,
    currency: previous?.currency || cart.currency,
    currency_code: previous?.currency_code || cart.currency,
  };

  // Coupon apply/remove responses only carry cart-level totals
  // (subtotal - discount, without shipping/tax). Preserve the full summary
  // total by applying the discount delta to the previously displayed total.
  if (
    previousTotal !== null &&
    previousDiscount !== null &&
    nextDiscount !== null
  ) {
    merged.total = Math.max(
      0,
      previousTotal - (nextDiscount - previousDiscount)
    ).toFixed(2);
  }

  // Drop stale derived strings (formatted_*) so consumers format from the
  // fresh raw values; the follow-up invalidate/refetch restores the
  // authoritative server-formatted values.
  return Object.fromEntries(
    Object.entries(merged).filter(([key]) => !key.startsWith("formatted_"))
  ) as CartSummary;
}

async function fetchCheckoutSession() {
  const response = await apiFetch<CheckoutSession>("/commerce/checkout/", {
    allowGuest: true,
    suppressErrorStatus: [400],
  });
  return response.data;
}

async function fetchCart() {
  const response = await apiFetch<Cart>("/commerce/cart/", { allowGuest: true });
  return response.data;
}

async function fetchCartSummary() {
  const response = await apiFetch<CartSummary>("/commerce/cart/summary/", {
    allowGuest: true,
  });
  return response.data;
}

async function fetchCountries() {
  const response = await apiFetch<Country[]>("/i18n/countries/");
  return response.data;
}

async function fetchPickupLocations() {
  const response = await apiFetch<StoreLocation[]>(
    "/contacts/locations/pickup/"
  );
  return response.data;
}

async function fetchPaymentGateways(params?: GatewayParams) {
  const response = await apiFetch<PaymentGateway[]>(
    "/payments/gateways/available/",
    {
      params: {
        currency: params?.currency || undefined,
        country: params?.country || undefined,
        amount: params?.amount || undefined,
      },
    }
  );
  return response.data;
}

async function fetchSavedPaymentMethods() {
  const response = await apiFetch<SavedPaymentMethod[]>("/payments/methods/");
  return response.data;
}

export function useCheckoutData(options?: {
  gatewayParams?: GatewayParams;
  enablePaymentMethods?: boolean;
  enabled?: boolean;
}) {
  const queryClient = useQueryClient();
  const enabled = options?.enabled ?? true;

  const checkoutQuery = useQuery({
    queryKey: ["checkout", "session"],
    queryFn: fetchCheckoutSession,
    retry: false,
    enabled,
  });

  const cartQuery = useQuery({
    queryKey: ["cart"],
    queryFn: fetchCart,
    enabled,
  });

  const cartSummaryQuery = useQuery({
    queryKey: ["cart", "summary"],
    queryFn: fetchCartSummary,
    enabled,
  });

  const hasTrackedInitiateCheckout = React.useRef(false);
  React.useEffect(() => {
    const cart = cartQuery.data;
    if (!enabled || hasTrackedInitiateCheckout.current || !cart?.items?.length) return;

    hasTrackedInitiateCheckout.current = true;
    const contents = cart.items.map((item) => ({
      id: getMetaContentId(
        item.cart_item_type === "bundle" ? item.bundle_id : item.product_id,
        undefined
      ) || item.id,
      quantity: item.quantity,
      item_price: parseMoney(item.unit_price) ?? undefined,
    }));
    const contentIds = contents.map((item) => item.id);
    const value = parseMoney(cartSummaryQuery.data?.subtotal || cart.subtotal);

    trackMetaPixel("InitiateCheckout", {
      content_ids: contentIds,
      content_type: "product",
      contents,
      num_items: cart.item_count,
      currency:
        cartSummaryQuery.data?.currency_code ||
        cartSummaryQuery.data?.currency ||
        cart.currency ||
        "BDT",
      ...(value !== null ? { value } : {}),
    });
  }, [enabled, cartQuery.data, cartSummaryQuery.data]);

  const derivedGatewayParams = React.useMemo(() => {
    return (
      options?.gatewayParams || {
        currency:
          cartSummaryQuery.data?.currency_code ||
          cartSummaryQuery.data?.currency ||
          cartQuery.data?.currency ||
          undefined,
        amount:
          cartSummaryQuery.data?.total ||
          cartQuery.data?.total ||
          undefined,
      }
    );
  }, [
    options?.gatewayParams,
    cartSummaryQuery.data?.currency_code,
    cartSummaryQuery.data?.currency,
    cartSummaryQuery.data?.total,
    cartQuery.data?.currency,
    cartQuery.data?.total,
  ]);

  const countriesQuery = useQuery({
    queryKey: ["i18n", "countries"],
    queryFn: fetchCountries,
    enabled,
  });

  const pickupLocationsQuery = useQuery({
    queryKey: ["contacts", "pickup"],
    queryFn: fetchPickupLocations,
    enabled,
  });

  const paymentGatewaysQuery = useQuery({
    queryKey: ["payments", "gateways", derivedGatewayParams],
    queryFn: () => fetchPaymentGateways(derivedGatewayParams),
    // The key holds the cart total. Keep the list while a new total reloads it.
    placeholderData: keepPreviousData,
    enabled: Boolean(
      enabled &&
        (derivedGatewayParams?.currency ||
          derivedGatewayParams?.country ||
          derivedGatewayParams?.amount)
    ),
  });

  const savedPaymentMethodsQuery = useQuery({
    queryKey: ["payments", "methods"],
    queryFn: fetchSavedPaymentMethods,
    enabled: enabled && (options?.enablePaymentMethods ?? true),
  });

  const updateShippingInfo = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      return apiFetch("/commerce/checkout/shipping_info/", {
        method: "POST",
        body: payload,
        allowGuest: true,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checkout", "session"] });
      queryClient.invalidateQueries({ queryKey: ["cart", "summary"] });
      queryClient.invalidateQueries({ queryKey: ["addresses"] });
    },
  });

  const selectShippingMethod = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      return apiFetch("/commerce/checkout/shipping_method/", {
        method: "POST",
        body: payload,
        allowGuest: true,
      });
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["cart", "summary"] });
      const previousSummary = queryClient.getQueryData<CartSummary>(["cart", "summary"]);
      return { previousSummary };
    },
    onSuccess: (response) => {
      const cartSummary = extractCartSummaryFromResponse(response);
      if (cartSummary) {
        queryClient.setQueryData<CartSummary>(["cart", "summary"], cartSummary);
      }
      queryClient.invalidateQueries({ queryKey: ["checkout", "session"] });
    },
    onError: (_err, _vars, context) => {
      if (context?.previousSummary) {
        queryClient.setQueryData<CartSummary>(["cart", "summary"], context.previousSummary);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["cart", "summary"] });
    },
  });

  const selectPaymentMethod = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      return apiFetch("/commerce/checkout/payment_method/", {
        method: "POST",
        body: payload,
        allowGuest: true,
      });
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["cart", "summary"] });
      const previousSummary = queryClient.getQueryData<CartSummary>(["cart", "summary"]);
      return { previousSummary };
    },
    onSuccess: (response, variables) => {
      const cartSummary = extractCartSummaryFromResponse(response);
      if (cartSummary) {
        queryClient.setQueryData<CartSummary>(["cart", "summary"], cartSummary);
      }
      const value = parseMoney(cartSummaryQuery.data?.total || cartQuery.data?.total);
      const paymentMethod = String(
        variables.payment_method || variables.payment_method_id || ""
      );
      const contents = (cartQuery.data?.items || []).map((item) => ({
        id:
          getMetaContentId(
            item.cart_item_type === "bundle" ? item.bundle_id : item.product_id
          ) || item.id,
        quantity: item.quantity,
        item_price: parseMoney(item.unit_price) ?? undefined,
      }));
      trackMetaPixel("AddPaymentInfo", {
        content_ids: contents.map((item) => item.id),
        content_type: "product",
        contents,
        currency:
          cartSummaryQuery.data?.currency_code ||
          cartSummaryQuery.data?.currency ||
          cartQuery.data?.currency ||
          "BDT",
        ...(value !== null ? { value } : {}),
        ...(paymentMethod ? { payment_type: paymentMethod } : {}),
      });
      queryClient.invalidateQueries({ queryKey: ["checkout", "session"] });
    },
    onError: (_err, _vars, context) => {
      if (context?.previousSummary) {
        queryClient.setQueryData<CartSummary>(["cart", "summary"], context.previousSummary);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["cart", "summary"] });
    },
  });

  const completeCheckout = useMutation({
    mutationFn: async (payload?: Record<string, unknown>) => {
      // Generate/persist an idempotency key per checkout session so that a
      // retry after a lost response cannot place a duplicate order. The key
      // is rotated only after a definitive success.
      const sessionId = (checkoutQuery.data?.id as string | undefined) ?? "";
      const storageKey = sessionId
        ? `checkout-idempotency-${sessionId}`
        : "checkout-idempotency";
      let idempotencyKey: string | null = null;
      if (typeof window !== "undefined") {
        idempotencyKey = window.sessionStorage.getItem(storageKey);
        if (!idempotencyKey) {
          idempotencyKey =
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `chk-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          window.sessionStorage.setItem(storageKey, idempotencyKey);
        }
      }
      return apiFetch("/commerce/checkout/complete/", {
        method: "POST",
        body: payload,
        allowGuest: true,
        headers: idempotencyKey
          ? { "Idempotency-Key": idempotencyKey }
          : undefined,
      });
    },
    onSuccess: () => {
      // Definitively placed — rotate the key for any future placement.
      if (typeof window !== "undefined") {
        const sessionId = (checkoutQuery.data?.id as string | undefined) ?? "";
        const storageKey = sessionId
          ? `checkout-idempotency-${sessionId}`
          : "checkout-idempotency";
        window.sessionStorage.removeItem(storageKey);
      }
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      queryClient.invalidateQueries({ queryKey: ["cart", "summary"] });
    },
  });

  const calculateShipping = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const response = await apiFetch<ShippingRateResponse>("/shipping/calculate/", {
        method: "POST",
        body: payload,
      });
      return response.data;
    },
  });

  const validateCart = useMutation({
    mutationFn: async () => {
      const response = await apiFetch<CheckoutValidation>("/commerce/cart/validate/", {
        method: "POST",
        allowGuest: true,
        suppressErrorStatus: [400],
      });
      return response.data;
    },
  });

  const updateGiftOptions = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const response = await apiFetch<GiftOptionsResponse>("/commerce/cart/gift/", {
        method: "POST",
        body: payload,
        allowGuest: true,
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cart", "summary"] });
      queryClient.invalidateQueries({ queryKey: ["checkout", "session"] });
    },
  });

  const applyCoupon = useMutation({
    mutationFn: async (code: string) => {
      return apiFetch("/promotions/coupons/apply/", {
        method: "POST",
        body: { code },
        allowGuest: true,
        suppressErrorStatus: [400],
      });
    },
    onSuccess: (response) => {
      const nextCart = extractCartFromResponse(response);
      if (nextCart) {
        queryClient.setQueryData<Cart>(["cart"], nextCart);
        queryClient.setQueryData<CartSummary>(["cart", "summary"], (previous) =>
          mergeSummaryWithCart(previous, nextCart)
        );
      }
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      queryClient.invalidateQueries({ queryKey: ["cart", "summary"] });
    },
  });

  const removeCoupon = useMutation({
    mutationFn: async () => {
      return apiFetch("/commerce/cart/remove_coupon/", {
        method: "POST",
        allowGuest: true,
      });
    },
    onSuccess: (response) => {
      const nextCart = extractCartFromResponse(response);
      if (nextCart) {
        queryClient.setQueryData<Cart>(["cart"], nextCart);
        queryClient.setQueryData<CartSummary>(["cart", "summary"], (previous) =>
          mergeSummaryWithCart(previous, nextCart)
        );
      }
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      queryClient.invalidateQueries({ queryKey: ["cart", "summary"] });
    },
  });

  return {
    checkoutQuery,
    cartQuery,
    cartSummaryQuery,
    countriesQuery,
    pickupLocationsQuery,
    paymentGatewaysQuery,
    savedPaymentMethodsQuery,
    updateShippingInfo,
    selectShippingMethod,
    selectPaymentMethod,
    completeCheckout,
    calculateShipping,
    validateCart,
    updateGiftOptions,
    applyCoupon,
    removeCoupon,
  };
}
