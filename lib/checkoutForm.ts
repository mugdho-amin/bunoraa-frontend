import type { PaymentGateway, ShippingMethodOption } from "@/lib/types";

const BENGALI_ZERO = 0x09e6;

/** Turns Bengali digits into ASCII digits: "০১৭" becomes "017". */
export function toAsciiDigits(value: string) {
  return value.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - BENGALI_ZERO));
}

/**
 * Returns a Bangladeshi mobile number as 01XXXXXXXXX, or null if it is not one.
 * Accepts spaces, dashes, Bengali digits and the +880 / 880 / 00880 prefixes.
 */
export function normalizeBdPhone(value?: string | null): string | null {
  const compact = toAsciiDigits(value || "").replace(/[\s().-]/g, "");
  const local = compact.replace(/^(?:\+|00)?880(?=1)/, "0");
  return /^01[3-9]\d{8}$/.test(local) ? local : null;
}

/**
 * The form asks for one name, the API requires a non-empty first and last name.
 * Single-word names are common in Bangladesh, so those get "-" as a last name
 * instead of an error message.
 */
export function splitFullName(value: string): { first: string; last: string } {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return { first: (parts[0] || "").slice(0, 100), last: "-" };
  const last = parts.pop() as string;
  return { first: parts.join(" ").slice(0, 100), last: last.slice(0, 100) };
}

export function joinFullName(first?: string | null, last?: string | null) {
  return [first, last]
    .map((part) => (part || "").trim())
    .filter((part) => part && part !== "-")
    .join(" ");
}

/**
 * Payment methods this checkout can carry through to a real payment.
 *
 * bKash, Nagad, SSLCommerz and card are left out on purpose, even when they are
 * active in the admin. The storefront never sends the customer to the gateway
 * (`complete` returns payment_redirect_url: null), so those orders were shown as
 * confirmed without anyone paying. Add a code here only after a sandbox payment
 * has gone all the way from Place order to an order marked as paid.
 */
export const SUPPORTED_PAYMENT_CODES = ["cod", "bank_transfer"] as const;

export function getUsableGateways(gateways?: PaymentGateway[] | null): PaymentGateway[] {
  return SUPPORTED_PAYMENT_CODES.flatMap(
    (code) => (gateways || []).find((gateway) => gateway.code === code) || []
  );
}

export function getRateId(rate: ShippingMethodOption) {
  return rate.rate_id || "";
}

/**
 * Home delivery options, cheapest first.
 *
 * The rates API can also return a free "pickup" method inside a delivery zone.
 * It must never appear here: as the cheapest option it would be preselected, and
 * the shop would owe a free home delivery. Pickup has its own choice.
 */
export function getDeliveryRates(methods?: ShippingMethodOption[] | null) {
  return (methods || [])
    .filter((method) => method.code !== "pickup" && getRateId(method))
    .sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0));
}
