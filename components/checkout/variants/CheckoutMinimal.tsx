"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useAddresses } from "@/components/account/useAddresses";
import { AuthGate } from "@/components/auth/AuthGate";
import { BankTransferDetails } from "@/components/checkout/BankTransferDetails";
import { CheckoutMinimalSummary } from "@/components/checkout/CheckoutMinimalSummary";
import { OrderProcessingModal } from "@/components/checkout/OrderProcessingModal";
import {
  useMinimalCheckoutMessages,
  type MinimalCheckoutKey,
  type MinimalCheckoutTranslate,
} from "@/components/checkout/minimalCheckoutMessages";
import { useCheckoutData } from "@/components/checkout/useCheckoutData";
import { useAuthContext } from "@/components/providers/AuthProvider";
import { useSiteSettings } from "@/components/providers/SiteSettingsProvider";
import { Button } from "@/components/ui/Button";
import { ApiError, apiFetch } from "@/lib/api";
import { BD_DISTRICTS, findBdDistrict } from "@/lib/bdDistricts";
import { formatMoney, parseMoney } from "@/lib/checkout";
import {
  getDeliveryRates,
  getRateId,
  getUsableGateways,
  joinFullName,
  normalizeBdPhone,
  splitFullName,
} from "@/lib/checkoutForm";
import type { Address, Cart, CartSummary, ShippingRateResponse, StoreLocation } from "@/lib/types";
import { cn } from "@/lib/utils";

type FormValues = {
  receive: "delivery" | "pickup";
  fullName: string;
  phone: string;
  email: string;
  district: string;
  address: string;
  saveAddress: boolean;
  note: string;
};

type Selection =
  | { key: string; type: "delivery"; rateId: string }
  | { key: string; type: "pickup"; locationId: string };

/** The connection dropped while placing the order: tell the customer what we know. */
type Unsure = "placed" | "unknown";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ADDRESS_MAX_LENGTH = 255;
const FALLBACK_PHONE = "+8801701922629";

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-border bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 aria-[invalid=true]:border-error-600";

function toShippingMethodBody(selection: Selection) {
  return selection.type === "pickup"
    ? { shipping_type: "pickup", pickup_location_id: selection.locationId }
    : { shipping_type: "delivery", shipping_rate_id: selection.rateId };
}

/** Whether the summary's price already covers this delivery choice. */
function isPricedFor(summary: CartSummary | undefined, selection: Selection | null) {
  if (!summary?.shipping_selected || !selection) return false;
  return selection.type === "pickup"
    ? summary.shipping_method_code === "pickup" &&
        summary.pickup_location_id === selection.locationId
    : summary.shipping_method_code !== "pickup" && summary.shipping_rate_id === selection.rateId;
}

async function saveShippingMethod(selection: Selection) {
  const response = await apiFetch<{ cart_summary?: CartSummary | null }>(
    "/commerce/checkout/shipping_method/",
    { method: "POST", body: toShippingMethodBody(selection), allowGuest: true }
  );
  const summary =
    response.data?.cart_summary ??
    (response as unknown as { cart_summary?: CartSummary | null }).cart_summary;
  return summary || null;
}

/** Drops used idempotency keys, so the next order is not refused as a repeat. */
function forgetIdempotencyKeys() {
  try {
    Object.keys(window.sessionStorage)
      .filter((key) => key.startsWith("checkout-idempotency"))
      .forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // Storage is blocked, so no key was kept either.
  }
}

/** True when the server may have created the order although we got no confirmation. */
function mayHavePlacedOrder(error: unknown) {
  if (!(error instanceof ApiError)) return true;
  if (error.status >= 500) return true;
  return /already been processed|already completed|no active cart|cart is empty/i.test(error.message);
}

export function CheckoutMinimal() {
  const { tr, isBangla } = useMinimalCheckoutMessages();
  const settings = useSiteSettings();
  const { hasToken } = useAuthContext();
  // Only an explicit "off" sends guests to the sign-in page. If the settings
  // have not loaded, keep the checkout open: the backend enforces the rule.
  const allowGuest = settings?.guest_checkout_enabled !== false;

  return (
    <AuthGate
      nextHref="/checkout/"
      allowGuest={allowGuest}
      title={tr("guest_disabled_title")}
      description={tr("guest_disabled_text")}
    >
      <CheckoutMinimalContent
        tr={tr}
        isBangla={isBangla}
        hasToken={Boolean(hasToken)}
        supportPhone={settings?.contact_phone || FALLBACK_PHONE}
      />
    </AuthGate>
  );
}

function CheckoutMinimalContent({
  tr,
  isBangla,
  hasToken,
  supportPhone,
}: {
  tr: MinimalCheckoutTranslate;
  isBangla: boolean;
  hasToken: boolean;
  supportPhone: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { profileQuery } = useAuthContext();
  const { addressesQuery } = useAddresses({ enabled: hasToken });
  const {
    checkoutQuery,
    cartQuery,
    cartSummaryQuery,
    pickupLocationsQuery,
    paymentGatewaysQuery,
    selectPaymentMethod,
    completeCheckout,
    validateCart,
    applyCoupon,
    removeCoupon,
  } = useCheckoutData({ enablePaymentMethods: false });

  const cart = cartQuery.data;
  const summary = cartSummaryQuery.data;
  const session = checkoutQuery.data;
  const savedAddresses = addressesQuery.data || [];
  const pickupLocations = pickupLocationsQuery.data || [];

  const form = useForm<FormValues>({
    defaultValues: {
      receive: "delivery",
      fullName: "",
      phone: "",
      email: "",
      district: "",
      address: "",
      saveAddress: false,
      note: "",
    },
  });
  const { errors } = form.formState;
  const receive = useWatch({ control: form.control, name: "receive" });
  const district = useWatch({ control: form.control, name: "district" });

  const [rateChoice, setRateChoice] = React.useState("");
  const [pickupChoice, setPickupChoice] = React.useState("");
  const [paymentChoice, setPaymentChoice] = React.useState("");
  const [noteOpen, setNoteOpen] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [phase, setPhase] = React.useState<"editing" | "placing" | "redirecting">("editing");
  const [unsure, setUnsure] = React.useState<Unsure | null>(null);
  const [quoteFailedFor, setQuoteFailedFor] = React.useState<string | null>(null);
  const placingRef = React.useRef(false);
  const noticeRef = React.useRef<HTMLDivElement | null>(null);

  // ---- Prefill once, and never over something the customer already typed ----
  const prefillReady =
    !checkoutQuery.isPending &&
    (!hasToken || (!profileQuery.isPending && !addressesQuery.isPending));
  const prefilledRef = React.useRef(false);
  React.useEffect(() => {
    if (!prefillReady || prefilledRef.current) return;
    prefilledRef.current = true;

    const profile = profileQuery.data;
    const saved = addressesQuery.data || [];
    const defaultAddress = saved.find((address) => address.is_default) || saved[0];
    const fill = (name: "fullName" | "phone" | "email" | "district" | "address", value?: string | null) => {
      if (value && !form.getValues(name)) form.setValue(name, value);
    };

    fill("fullName", joinFullName(session?.shipping_first_name, session?.shipping_last_name));
    fill("phone", session?.shipping_phone);
    fill("email", session?.email);
    // A session that ended on pickup holds the shop's address, not the customer's.
    if (session?.shipping_address_line_1 && session.shipping_method !== "pickup") {
      fill("district", findBdDistrict(session.shipping_city)?.name);
      fill("address", session.shipping_address_line_1);
    } else if (defaultAddress) {
      fill("fullName", defaultAddress.full_name);
      fill("phone", defaultAddress.phone);
      fill("district", findBdDistrict(defaultAddress.city)?.name);
      fill("address", joinAddressLines(defaultAddress));
    }
    fill("fullName", joinFullName(profile?.first_name, profile?.last_name));
    fill("phone", profile?.phone);
    fill("email", profile?.email);
  }, [prefillReady, session, profileQuery.data, addressesQuery.data, form]);

  // ---- Delivery options and price ----
  const division = findBdDistrict(district)?.division || "";
  const subtotal = summary?.subtotal || cart?.subtotal || "0";
  const productIds = (cart?.items || []).flatMap((item) =>
    item.cart_item_type === "bundle"
      ? (item.bundle_items || []).flatMap((line) => line.product_id || [])
      : item.product_id || []
  );
  const itemCount = cart?.item_count || 0;
  const ratesQuery = useQuery({
    queryKey: ["shipping", "rates", district, subtotal, itemCount, productIds.join(",")],
    queryFn: async () => {
      const response = await apiFetch<ShippingRateResponse>("/shipping/calculate/", {
        method: "POST",
        body: {
          country: "Bangladesh",
          state: division,
          city: district,
          subtotal,
          item_count: itemCount,
          product_ids: productIds,
        },
      });
      return getDeliveryRates(response.data?.methods);
    },
    enabled: receive === "delivery" && Boolean(district) && itemCount > 0,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const rates = district ? ratesQuery.data || [] : [];
  const activeRate = rates.find((rate) => getRateId(rate) === rateChoice) || rates[0];
  const activePickup =
    pickupLocations.find((location) => location.id === pickupChoice) || pickupLocations[0];

  let selection: Selection | null = null;
  if (receive === "pickup" && activePickup) {
    selection = { key: `pickup:${activePickup.id}`, type: "pickup", locationId: activePickup.id };
  } else if (receive === "delivery" && activeRate) {
    const rateId = getRateId(activeRate);
    selection = { key: `rate:${rateId}`, type: "delivery", rateId };
  }
  const selectionKey = selection?.key || "";
  const deliveryPriced = isPricedFor(summary, selection);

  // Let the server price the chosen option, so the total on screen is the total
  // that will be charged.
  const latestSelectionRef = React.useRef("");
  const selectionRef = React.useRef<Selection | null>(null);
  React.useEffect(() => {
    selectionRef.current = selection;
  });
  const canPrice = prefillReady && Boolean(summary) && phase === "editing";
  React.useEffect(() => {
    latestSelectionRef.current = selectionKey;
    const current = selectionRef.current;
    if (!canPrice || !current || deliveryPriced || quoteFailedFor === selectionKey) return;
    void saveShippingMethod(current)
      .then((next) => {
        if (latestSelectionRef.current !== current.key) return;
        if (!isPricedFor(next || undefined, current)) {
          setQuoteFailedFor(current.key);
          return;
        }
        queryClient.setQueryData(["cart", "summary"], next);
      })
      .catch(() => {
        // Not fatal: placing the order saves the option again and shows errors.
        if (latestSelectionRef.current === current.key) setQuoteFailedFor(current.key);
      });
  }, [canPrice, deliveryPriced, queryClient, quoteFailedFor, selectionKey]);

  // ---- Payment ----
  const gateways = getUsableGateways(paymentGatewaysQuery.data);
  const activeGateway = gateways.find((gateway) => gateway.code === paymentChoice) || gateways[0];

  // ---- Page furniture ----
  React.useEffect(() => {
    document.body.classList.add("has-mobile-sticky-cta");
    return () => document.body.classList.remove("has-mobile-sticky-cta");
  }, []);
  React.useEffect(() => {
    if (notice) noticeRef.current?.focus();
  }, [notice]);

  const currency = summary?.currency_code || summary?.currency || cart?.currency || "BDT";
  const totalValue = parseMoney(summary?.total);
  const totalLabel = deliveryPriced && totalValue !== null ? formatMoney(totalValue, currency) : null;
  const hasSoldOutItem = Boolean(cart?.items.some((item) => !item.in_stock));

  const applySavedAddress = (address: Address | undefined) => {
    if (!address) return;
    if (address.full_name) form.setValue("fullName", address.full_name);
    if (address.phone) form.setValue("phone", address.phone);
    form.setValue("district", findBdDistrict(address.city)?.name || "");
    form.setValue("address", joinAddressLines(address));
    form.setValue("saveAddress", false);
    form.clearErrors();
  };

  /** Finds out whether an order without confirmation exists: placing one empties the bag. */
  const reconcile = async () => {
    try {
      const response = await apiFetch<Cart>("/commerce/cart/", { allowGuest: true });
      if ((response.data?.items || []).length === 0) {
        forgetIdempotencyKeys();
        setUnsure("placed");
        return;
      }
      setUnsure(null);
      setNotice(tr("not_placed"));
    } catch {
      setUnsure("unknown");
    }
  };

  const describeError = (error: unknown) => {
    if (!(error instanceof ApiError)) return tr("not_placed");
    if (error.status === 429) return tr("too_many");
    if (error.status >= 500) return tr("generic_error");
    return error.message || tr("generic_error");
  };

  const placeOrder = async (values: FormValues) => {
    if (placingRef.current || !cart) return;
    setNotice(null);
    if (hasSoldOutItem) return setNotice(tr("sold_out_notice"));
    if (!selection) {
      const noRates = receive === "delivery" && ratesQuery.isSuccess;
      return setNotice(
        noRates
          ? `${tr("no_rates")} ${tr("no_rates_contact", { phone: supportPhone })}`
          : tr("choose_delivery")
      );
    }
    if (!activeGateway) return setNotice(tr("choose_payment"));

    placingRef.current = true;
    setPhase("placing");
    const shownTotal = deliveryPriced ? totalValue : null;
    let completing = false;

    try {
      const validation = await validateCart.mutateAsync();
      const blocker =
        validation?.issues?.[0] ||
        validation?.warnings?.find((warning) => warning.type === "limited_stock");
      if (blocker) {
        setNotice(blocker.message || tr("generic_error"));
        return;
      }

      const { first, last } = splitFullName(values.fullName);
      await apiFetch("/commerce/checkout/shipping_info/", {
        method: "POST",
        allowGuest: true,
        body: {
          email: values.email.trim(),
          shipping_first_name: first,
          shipping_last_name: last,
          shipping_phone: normalizeBdPhone(values.phone),
          ...(selection.type === "pickup"
            ? pickupAddressFields(activePickup as StoreLocation)
            : {
                shipping_address_line_1: values.address.trim().replace(/\s*\n+\s*/g, ", "),
                shipping_city: values.district,
                shipping_state: division,
              }),
          // Clear leftovers from an earlier visit; an old postal code would
          // override the district when the zone is matched.
          shipping_address_line_2: "",
          shipping_thana: "",
          shipping_postal_code: "",
          shipping_country: "Bangladesh",
          saved_shipping_address_id: null,
          save_address: hasToken && selection.type === "delivery" && values.saveAddress,
        },
      });

      const priced = await saveShippingMethod(selection);
      const newTotal = parseMoney(priced?.total);
      if (priced) queryClient.setQueryData(["cart", "summary"], priced);
      if (!isPricedFor(priced || undefined, selection) || newTotal === null) {
        setNotice(tr("generic_error"));
        return;
      }
      // Never charge a total the customer has not seen.
      if (shownTotal === null || Math.abs(newTotal - shownTotal) >= 0.01) {
        // The bag may have changed in another tab: show the items being paid for.
        void queryClient.invalidateQueries({ queryKey: ["cart"], exact: true });
        setNotice(tr("total_changed", { total: formatMoney(newTotal, currency) }));
        return;
      }

      await selectPaymentMethod.mutateAsync({
        payment_method: activeGateway.code,
        billing_same_as_shipping: true,
      });

      completing = true;
      const result = await completeCheckout.mutateAsync({
        terms_accepted: true,
        ...(values.note.trim() ? { order_notes: values.note.trim() } : {}),
      });
      const order = (result.data || {}) as {
        order_id?: string;
        order_number?: string;
        guest_access_token?: string | null;
      };
      if (!order.order_id && !order.order_number) {
        await reconcile();
        return;
      }

      setPhase("redirecting");
      const params = new URLSearchParams();
      if (order.order_id) params.set("order_id", order.order_id);
      if (order.order_number) params.set("order_number", order.order_number);
      if (order.guest_access_token) params.set("access_token", order.guest_access_token);
      router.replace(`/checkout/success?${params.toString()}`);
    } catch (error) {
      if (completing && mayHavePlacedOrder(error)) await reconcile();
      else setNotice(describeError(error));
    } finally {
      placingRef.current = false;
      setPhase((current) => (current === "redirecting" ? current : "editing"));
    }
  };

  const isPlacing = phase !== "editing";

  if (unsure) {
    return (
      <Shell>
        <div role="alert" className="mx-auto max-w-lg space-y-4 py-10 text-center">
          <h1 className="text-2xl font-semibold">{tr("unsure_title")}</h1>
          <p className="text-muted-foreground">
            {tr(unsure === "placed" ? "unsure_placed" : "unsure_unknown")}
          </p>
          <p className="text-muted-foreground">{tr("unsure_contact", { phone: supportPhone })}</p>
          <div className="flex justify-center gap-3">
            {unsure === "unknown" ? (
              <Button type="button" onClick={() => void reconcile()}>
                {tr("check_again")}
              </Button>
            ) : null}
            {hasToken ? (
              <Button asChild variant="secondary">
                <Link href="/orders/">{tr("my_orders")}</Link>
              </Button>
            ) : null}
          </div>
        </div>
      </Shell>
    );
  }

  // The bag empties as soon as the order exists, so this has to come first.
  if (phase !== "redirecting") {
    if (cartQuery.isPending) return <LoadingState />;
    if (cartQuery.isError) {
      return (
        <Message
          title={tr("load_failed")}
          action={<Button onClick={() => void cartQuery.refetch()}>{tr("try_again")}</Button>}
        />
      );
    }
    if (!cart?.items?.length && !isPlacing) {
      return (
        <Message
          title={tr("empty_title")}
          action={
            <Button asChild>
              <Link href="/products/">{tr("empty_action")}</Link>
            </Button>
          }
        />
      );
    }
  }

  const summaryContent = cart?.items?.length ? (
    <CheckoutMinimalSummary
      tr={tr}
      cart={cart}
      summary={summary}
      deliveryPriced={deliveryPriced}
      deliveryPending={Boolean(selection) && quoteFailedFor !== selectionKey}
      needsDistrict={receive === "delivery" && !district}
      onApplyCoupon={(code) => applyCoupon.mutateAsync(code)}
      onRemoveCoupon={() => removeCoupon.mutateAsync()}
      couponBusy={applyCoupon.isPending || removeCoupon.isPending}
    />
  ) : null;

  const errorProps = (name: keyof FormValues) => ({
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <Shell>
      <OrderProcessingModal isOpen={isPlacing} />
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold sm:text-3xl">{tr("title")}</h1>
        {!hasToken ? (
          <p className="text-sm text-muted-foreground">
            {tr("sign_in_prompt")}{" "}
            <Link
              href={`/account/login/?next=${encodeURIComponent("/checkout/")}`}
              className="font-medium text-foreground underline underline-offset-4"
            >
              {tr("sign_in")}
            </Link>
          </p>
        ) : null}
      </div>

      <details className="group mb-6 rounded-2xl border border-border bg-card lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-medium">
          {tr("summary")}
          <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden />
          <span className="ml-auto">
            {totalLabel || formatMoney(summary?.subtotal ?? cart?.subtotal ?? 0, currency)}
          </span>
        </summary>
        <div className="border-t border-border p-4">{summaryContent}</div>
      </details>

      <form
        noValidate
        onSubmit={form.handleSubmit(placeOrder)}
        className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]"
      >
        <div className="min-w-0 space-y-8">
          {notice ? (
            <div
              ref={noticeRef}
              role="alert"
              tabIndex={-1}
              className="scroll-mt-32 rounded-xl border border-error-600/40 bg-error-600/5 px-4 py-3 text-sm outline-none"
            >
              {notice}
            </div>
          ) : null}

          <section className="space-y-4">
            <h2 className="text-lg font-semibold">{tr("delivery_details")}</h2>

            {pickupLocations.length ? (
              <div role="radiogroup" aria-label={tr("how_to_receive")} className="grid grid-cols-2 gap-3">
                {(["delivery", "pickup"] as const).map((option) => (
                  <label key={option} className={choiceClass(receive === option, "justify-center text-center")}>
                    <input type="radio" value={option} className="sr-only" {...form.register("receive")} />
                    <span className="text-sm font-medium">
                      {tr(option === "delivery" ? "home_delivery" : "store_pickup")}
                    </span>
                  </label>
                ))}
              </div>
            ) : null}

            {receive === "delivery" && savedAddresses.length ? (
              <label className="block text-sm font-medium">
                {tr("saved_address")}
                <select
                  className={cn(fieldClass, "h-12 font-normal")}
                  defaultValue=""
                  onChange={(event) =>
                    applySavedAddress(savedAddresses.find((address) => address.id === event.target.value))
                  }
                >
                  <option value="">{tr("choose_saved_address")}</option>
                  {savedAddresses.map((address) => (
                    <option key={address.id} value={address.id}>
                      {[address.full_name, address.address_line_1, address.city].filter(Boolean).join(", ")}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <Field label={tr("full_name")} name="fullName" error={errors.fullName?.message}>
              <input
                className={cn(fieldClass, "h-12")}
                autoComplete="name"
                maxLength={150}
                {...form.register("fullName", {
                  validate: (value) => Boolean(value.trim()) || tr("err_name"),
                })}
                {...errorProps("fullName")}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={tr("mobile")}
                name="phone"
                hint={receive === "delivery" ? tr("mobile_hint") : undefined}
                error={errors.phone?.message}
              >
                <input
                  className={cn(fieldClass, "h-12")}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="01XXXXXXXXX"
                  {...form.register("phone", {
                    validate: (value) => Boolean(normalizeBdPhone(value)) || tr("err_mobile"),
                  })}
                  {...errorProps("phone")}
                />
              </Field>
              <Field label={tr("email")} name="email" hint={tr("email_hint")} error={errors.email?.message}>
                <input
                  className={cn(fieldClass, "h-12")}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  {...form.register("email", {
                    validate: (value) => EMAIL_PATTERN.test(value.trim()) || tr("err_email"),
                  })}
                  {...errorProps("email")}
                />
              </Field>
            </div>

            {receive === "delivery" ? (
              <>
                <Field label={tr("district")} name="district" error={errors.district?.message}>
                  <select
                    className={cn(fieldClass, "h-12")}
                    {...form.register("district", {
                      shouldUnregister: false,
                      validate: (value, values) =>
                        values.receive === "pickup" || Boolean(value) || tr("err_district"),
                    })}
                    {...errorProps("district")}
                  >
                    <option value="">{tr("select_district")}</option>
                    {BD_DISTRICTS.map((item) => (
                      <option key={item.name} value={item.name}>
                        {isBangla ? item.bn : item.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={tr("address")} name="address" error={errors.address?.message}>
                  <textarea
                    rows={2}
                    className={cn(fieldClass, "py-3")}
                    autoComplete="street-address"
                    placeholder={tr("address_placeholder")}
                    maxLength={ADDRESS_MAX_LENGTH - 15}
                    {...form.register("address", {
                      validate: (value, values) =>
                        values.receive === "pickup" ||
                        value.trim().length >= 5 ||
                        tr("err_address"),
                    })}
                    {...errorProps("address")}
                  />
                </Field>
                {hasToken ? (
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input type="checkbox" className="h-5 w-5 accent-primary" {...form.register("saveAddress")} />
                    {tr("save_address")}
                  </label>
                ) : null}
              </>
            ) : null}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">
              {tr(receive === "pickup" ? "store_pickup" : "delivery")}
            </h2>
            {receive === "pickup" ? (
              pickupLocations.map((location) => (
                <Choice
                  key={location.id}
                  name="pickup"
                  checked={activePickup?.id === location.id}
                  onSelect={() => setPickupChoice(location.id)}
                  title={location.name}
                  text={location.full_address || location.address || location.city}
                  price={
                    (parseMoney(location.pickup_fee) ?? 0) > 0
                      ? formatMoney(location.pickup_fee, currency)
                      : tr("free")
                  }
                />
              ))
            ) : !district ? (
              <Hint>{tr("pick_district_first")}</Hint>
            ) : ratesQuery.isPending ? (
              <Hint>{tr("finding_rates")}</Hint>
            ) : ratesQuery.isError ? (
              <Retry text={tr("rates_failed")} label={tr("try_again")} onRetry={() => void ratesQuery.refetch()} />
            ) : rates.length === 0 ? (
              <div className="rounded-xl bg-muted/50 px-4 py-3 text-sm">
                <p>{tr("no_rates")}</p>
                <a href={`tel:${supportPhone}`} className="font-medium underline underline-offset-4">
                  {tr("no_rates_contact", { phone: supportPhone })}
                </a>
              </div>
            ) : (
              rates.map((rate) => (
                <Choice
                  key={getRateId(rate)}
                  name="rate"
                  checked={rate === activeRate}
                  onSelect={() => setRateChoice(getRateId(rate))}
                  title={rate.name}
                  text={rate.delivery_estimate}
                  price={(rate.rate ?? 0) > 0 ? formatMoney(rate.rate, currency) : tr("free")}
                />
              ))
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">{tr("payment")}</h2>
            {paymentGatewaysQuery.isPending ? (
              <Hint>{tr("loading_payment")}</Hint>
            ) : paymentGatewaysQuery.isError && !gateways.length ? (
              <Retry
                text={tr("payment_failed")}
                label={tr("try_again")}
                onRetry={() => void paymentGatewaysQuery.refetch()}
              />
            ) : gateways.length === 0 ? (
              <Hint>{tr("no_payment")}</Hint>
            ) : (
              gateways.map((gateway) => {
                const isBank = gateway.code === "bank_transfer";
                const active = gateway === activeGateway;
                return (
                  <React.Fragment key={gateway.code}>
                    <Choice
                      name="payment"
                      checked={active}
                      onSelect={() => setPaymentChoice(gateway.code)}
                      title={tr((isBank ? "bank_transfer" : "cod") satisfies MinimalCheckoutKey)}
                      text={tr((isBank ? "bank_text" : "cod_text") satisfies MinimalCheckoutKey)}
                      price={gateway.fee_text || undefined}
                    />
                    {isBank && active ? <BankTransferDetails details={gateway.bank_details} /> : null}
                  </React.Fragment>
                );
              })
            )}
          </section>

          {noteOpen ? (
            <label className="block text-sm font-medium">
              {tr("note")}
              <textarea
                autoFocus
                rows={2}
                maxLength={500}
                className={cn(fieldClass, "py-3 font-normal")}
                {...form.register("note")}
              />
            </label>
          ) : (
            <button
              type="button"
              className="min-h-11 text-sm underline underline-offset-4"
              onClick={() => setNoteOpen(true)}
            >
              {tr("add_note")}
            </button>
          )}

          <p className="text-sm text-muted-foreground lg:hidden">
            <Agreement tr={tr} />
          </p>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-28 space-y-5 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-lg font-semibold">{tr("summary")}</h2>
            {summaryContent}
            <Button type="submit" size="lg" className="w-full" disabled={isPlacing}>
              {tr("place_order")}
            </Button>
            <p className="text-xs text-muted-foreground">
              <Agreement tr={tr} />
            </p>
          </div>
        </aside>

        <div className="mobile-sticky-cta">
          <Button type="submit" size="lg" className="w-full" disabled={isPlacing}>
            {tr("place_order")}
            {totalLabel ? <span>· {totalLabel}</span> : null}
          </Button>
        </div>
      </form>
    </Shell>
  );
}

function joinAddressLines(address: Address) {
  return [address.address_line_1, address.address_line_2]
    .map((line) => (line || "").trim())
    .filter(Boolean)
    .join(", ")
    .slice(0, ADDRESS_MAX_LENGTH - 15);
}

/** The API needs an address for pickup orders too, so send the shop's own. */
function pickupAddressFields(location: StoreLocation) {
  const line = location.address_line1 || location.address || location.full_address || location.name;
  return {
    shipping_address_line_1: line.slice(0, ADDRESS_MAX_LENGTH),
    shipping_city: (location.city || location.name).slice(0, 100),
    shipping_state: (location.state || "").slice(0, 100),
  };
}

function choiceClass(checked: boolean, extra?: string) {
  return cn(
    "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors",
    "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40",
    checked ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/50",
    extra
  );
}

function Choice({
  name,
  checked,
  onSelect,
  title,
  text,
  price,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  title: string;
  text?: string | null;
  price?: string;
}) {
  return (
    <label className={choiceClass(checked)}>
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="h-5 w-5 shrink-0 accent-primary"
      />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-medium">{title}</span>
        {text ? <span className="block text-muted-foreground">{text}</span> : null}
      </span>
      {price ? <span className="shrink-0 text-sm font-medium">{price}</span> : null}
    </label>
  );
}

function Field({
  label,
  name,
  hint,
  error,
  children,
}: {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium">
        {label}
        <span className="block font-normal">{children}</span>
      </label>
      {error ? (
        <p id={`${name}-error`} className="mt-1.5 text-sm text-error-600">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground">{children}</p>;
}

function Retry({ text, label, onRetry }: { text: string; label: string; onRetry: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-2 text-sm">
      <span>{text}</span>
      <button type="button" className="min-h-11 font-medium underline underline-offset-4" onClick={onRetry}>
        {label}
      </button>
    </div>
  );
}

function Agreement({ tr }: { tr: MinimalCheckoutTranslate }) {
  return (
    <>
      {tr("agree_before")}{" "}
      <Link href="/pages/terms/" target="_blank" className="underline underline-offset-4">
        {tr("terms")}
      </Link>{" "}
      {tr("and")}{" "}
      <Link href="/pages/returns/" target="_blank" className="underline underline-offset-4">
        {tr("returns")}
      </Link>
      .
    </>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[70dvh] bg-background text-foreground">
      <div className="mx-auto w-full max-w-5xl px-[var(--page-gutter)] pb-32 pt-8 lg:pb-16 lg:pt-12">
        {children}
      </div>
    </div>
  );
}

function Message({ title, action }: { title: string; action: React.ReactNode }) {
  return (
    <Shell>
      <div className="space-y-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {action}
      </div>
    </Shell>
  );
}

function LoadingState() {
  return (
    <Shell>
      <div className="space-y-4" aria-busy="true">
        <div className="h-8 w-40 animate-pulse rounded bg-muted" />
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="h-12 max-w-xl animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </Shell>
  );
}
