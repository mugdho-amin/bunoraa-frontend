import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMetaBrowserIds,
  getMetaContentId,
  getMetaPurchaseEventId,
  isMetaPurchaseReady,
  trackMetaLead,
  trackMetaPixel,
} from "@/lib/metaPixel";

describe("meta pixel helpers", () => {
  afterEach(() => {
    delete window.fbq;
    document.cookie = "_fbp=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
  });

  it("uses the product UUID, or the bundle UUID for bundles, as the catalog id", () => {
    expect(getMetaContentId("32fd8ebc-0379-4df8-877c-cf7543854336")).toBe(
      "32fd8ebc-0379-4df8-877c-cf7543854336"
    );
    expect(getMetaContentId("product-uuid", "bundle-uuid")).toBe("bundle-uuid");
    expect(getMetaContentId(null, null)).toBe("");
  });

  it("matches the backend Purchase event id", () => {
    expect(getMetaPurchaseEventId("abc")).toBe("purchase-abc");
  });

  it("passes eventID to fbq for deduplication", () => {
    const fbq = vi.fn();
    window.fbq = fbq;
    trackMetaPixel("Purchase", { value: 10 }, "purchase-abc");
    expect(fbq).toHaveBeenCalledWith("track", "Purchase", { value: 10 }, { eventID: "purchase-abc" });

    trackMetaPixel("ViewContent", { content_ids: ["x"] });
    expect(fbq).toHaveBeenLastCalledWith("track", "ViewContent", { content_ids: ["x"] });
  });

  it("counts COD at once and online gateways only once paid", () => {
    expect(isMetaPurchaseReady({ payment_method: "cod", payment_status: "pending" })).toBe(true);
    expect(isMetaPurchaseReady({ payment_method: "bkash", payment_status: "pending" })).toBe(false);
    expect(isMetaPurchaseReady({ payment_method: "sslcommerz", payment_status: "succeeded" })).toBe(true);
    expect(isMetaPurchaseReady({ payment_method: "cod", status: "cancelled" })).toBe(false);
  });

  it("sends Lead with the backend's event id, and still fires without one", () => {
    const fbq = vi.fn();
    window.fbq = fbq;
    trackMetaLead("newsletter", "lead-abc");
    expect(fbq).toHaveBeenCalledWith("track", "Lead", { content_name: "newsletter" }, { eventID: "lead-abc" });

    trackMetaLead("contact_form", undefined);
    expect(fbq).toHaveBeenLastCalledWith("track", "Lead", { content_name: "contact_form" });
  });

  it("reads the _fbp cookie for the Conversions API", () => {
    document.cookie = "_fbp=fb.1.123.456";
    expect(getMetaBrowserIds()).toEqual({ meta_fbp: "fb.1.123.456" });
  });
});
