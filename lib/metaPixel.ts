export type MetaPixelEventParams = Record<string, unknown>;

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

/**
 * Sends a Meta pixel event. Pass `eventId` when the backend also sends the
 * event through the Conversions API, so Meta can deduplicate the two.
 */
export function trackMetaPixel(
  eventName: string,
  params?: MetaPixelEventParams,
  eventId?: string
) {
  if (typeof window === "undefined" || !window.fbq) return;

  if (eventId) window.fbq("track", eventName, params || {}, { eventID: eventId });
  else if (params) window.fbq("track", eventName, params);
  else window.fbq("track", eventName);
}

/**
 * Catalog item id for pixel `content_ids`: the product UUID, or the bundle
 * UUID for bundles. It must equal the `id` column of the Meta catalog feed
 * (backend: /api/v1/catalog/meta-feed.csv, apps.analytics.meta.meta_content_id).
 * Never use a SKU, variant id or cart/order line id here: they don't match.
 */
export function getMetaContentId(
  productId?: string | null,
  bundleId?: string | null
): string {
  return String(bundleId || productId || "").trim();
}

// Online payment methods: the order is a purchase only once it is paid.
// Mirrors PREPAID_PAYMENT_METHODS in the backend's apps/analytics/meta.py.
const PREPAID_PAYMENT_METHODS = new Set(["stripe", "paypal", "bkash", "nagad", "sslcommerz"]);

/**
 * Whether an order counts as a Meta Purchase yet: COD/bank transfer at once,
 * online gateways only after the payment succeeded (same rule as the backend).
 */
export function isMetaPurchaseReady(order: {
  status?: string | null;
  payment_method?: string | null;
  payment_status?: string | null;
}): boolean {
  if (order.status === "cancelled" || order.status === "refunded") return false;
  if (PREPAID_PAYMENT_METHODS.has((order.payment_method || "").toLowerCase())) {
    return order.payment_status === "succeeded";
  }
  return true;
}

/** Deduplication key shared with the backend's Conversions API Purchase event. */
export function getMetaPurchaseEventId(orderId: string): string {
  return `purchase-${orderId}`;
}

/**
 * Browser Lead for a contact form or newsletter signup. `eventId` is the
 * `meta.meta_event_id` the backend returned for the Conversions API Lead
 * (`lead-<record uuid>`), so Meta counts the lead once. Without it the pixel
 * still fires, undeduplicated.
 */
export function trackMetaLead(
  leadSource: "contact_form" | "newsletter",
  eventId?: string | null
) {
  trackMetaPixel("Lead", { content_name: leadSource }, eventId || undefined);
}

function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

/**
 * The pixel's browser identifiers, sent with checkout, contact and newsletter
 * submissions so the backend's Conversions API event can be matched to this browser.
 */
export function getMetaBrowserIds(): { meta_fbp?: string; meta_fbc?: string } {
  const fbp = readCookie("_fbp");
  const fbc = readCookie("_fbc");
  return {
    ...(fbp ? { meta_fbp: fbp } : {}),
    ...(fbc ? { meta_fbc: fbc } : {}),
  };
}
