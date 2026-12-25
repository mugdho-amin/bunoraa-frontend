"use client";

import * as React from "react";
import Link from "next/link";
import { CartItemImage } from "@/components/checkout/CartItemImage";
import type { MinimalCheckoutTranslate } from "@/components/checkout/minimalCheckoutMessages";
import { Button } from "@/components/ui/Button";
import { formatMoney, parseMoney } from "@/lib/checkout";
import type { Cart, CartSummary } from "@/lib/types";

type Props = {
  tr: MinimalCheckoutTranslate;
  cart: Cart;
  summary?: CartSummary;
  /** True once the server has priced the delivery option that is selected now. */
  deliveryPriced: boolean;
  deliveryPending: boolean;
  needsDistrict: boolean;
  onApplyCoupon: (code: string) => Promise<unknown>;
  onRemoveCoupon: () => Promise<unknown>;
  couponBusy: boolean;
};

export function CheckoutMinimalSummary({
  tr,
  cart,
  summary,
  deliveryPriced,
  deliveryPending,
  needsDistrict,
  onApplyCoupon,
  onRemoveCoupon,
  couponBusy,
}: Props) {
  const currency = summary?.currency_code || summary?.currency || cart.currency || "BDT";
  const money = (value: string | number | null | undefined) => formatMoney(value ?? 0, currency);
  const discount = parseMoney(summary?.discount_amount) ?? 0;
  const tax = parseMoney(summary?.tax_amount) ?? 0;
  const giftWrap = parseMoney(summary?.gift_wrap_cost) ?? 0;
  const delivery = parseMoney(summary?.shipping_cost) ?? 0;
  const total = parseMoney(summary?.total) ?? parseMoney(cart.total) ?? 0;

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {cart.items.map((item) => {
          const name = item.product_name || item.bundle_name || "";
          return (
            <li key={item.id} className="flex items-center gap-3">
              <CartItemImage
                src={item.product_image}
                alt=""
                containerClassName="h-14 w-14 shrink-0 rounded-lg"
                className="object-cover"
              />
              <div className="min-w-0 flex-1 text-sm">
                <p className="line-clamp-2 font-medium">{name}</p>
                <p className="text-muted-foreground">
                  {item.variant_name ? `${item.variant_name} · ` : ""}× {item.quantity}
                </p>
                {!item.in_stock ? (
                  <p className="font-medium text-error-600">{tr("sold_out")}</p>
                ) : null}
              </div>
              <p className="text-sm font-medium">{money(item.total)}</p>
            </li>
          );
        })}
      </ul>

      <Link href="/cart/" className="inline-block text-sm underline underline-offset-4">
        {tr("edit_bag")}
      </Link>

      <CouponField
        tr={tr}
        appliedCode={summary?.coupon_code || cart.coupon_code || ""}
        onApply={onApplyCoupon}
        onRemove={onRemoveCoupon}
        busy={couponBusy}
      />

      <dl className="space-y-2 border-t border-border pt-4 text-sm">
        <Row label={tr("subtotal")} value={money(summary?.subtotal ?? cart.subtotal)} />
        {discount > 0 ? <Row label={tr("discount")} value={`-${money(discount)}`} /> : null}
        {giftWrap > 0 ? <Row label={tr("gift_wrap")} value={money(giftWrap)} /> : null}
        {tax > 0 ? <Row label={tr("tax")} value={money(tax)} /> : null}
        <Row
          label={tr("delivery_fee")}
          value={
            deliveryPriced
              ? delivery > 0
                ? money(delivery)
                : tr("free")
              : deliveryPending
                ? tr("calculating")
                : needsDistrict
                  ? tr("not_selected")
                  : "—"
          }
        />
        <div className="flex justify-between gap-4 border-t border-border pt-3 text-base font-semibold">
          <dt>{deliveryPriced ? tr("total") : tr("total_before_delivery")}</dt>
          <dd>{money(deliveryPriced ? total : total - delivery)}</dd>
        </div>
      </dl>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function CouponField({
  tr,
  appliedCode,
  onApply,
  onRemove,
  busy,
}: {
  tr: MinimalCheckoutTranslate;
  appliedCode: string;
  onApply: (code: string) => Promise<unknown>;
  onRemove: () => Promise<unknown>;
  busy: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      setCode("");
      setOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : tr("generic_error"));
    }
  };

  if (appliedCode) {
    return (
      <div className="text-sm">
        <div className="flex items-center justify-between gap-3">
          <span>{tr("coupon_applied", { code: appliedCode })}</span>
          <button
            type="button"
            className="min-h-11 underline underline-offset-4"
            disabled={busy}
            onClick={() => run(onRemove)}
          >
            {tr("remove")}
          </button>
        </div>
        {error ? <p role="alert" className="text-error-600">{error}</p> : null}
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        className="block min-h-11 text-sm underline underline-offset-4"
        onClick={() => setOpen(true)}
      >
        {tr("add_coupon")}
      </button>
    );
  }

  return (
    <div>
      <div className="flex gap-2">
        <input
          autoFocus
          aria-label={tr("coupon_code")}
          placeholder={tr("coupon_code")}
          autoComplete="off"
          className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-card px-3 text-base sm:text-sm"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            // Enter applies the coupon. It must not place the order.
            event.preventDefault();
            if (code.trim() && !busy) void run(() => onApply(code.trim()));
          }}
        />
        <Button
          type="button"
          variant="secondary"
          loading={busy}
          disabled={!code.trim()}
          onClick={() => run(() => onApply(code.trim()))}
        >
          {tr("apply")}
        </Button>
      </div>
      {error ? <p role="alert" className="mt-2 text-sm text-error-600">{error}</p> : null}
    </div>
  );
}
