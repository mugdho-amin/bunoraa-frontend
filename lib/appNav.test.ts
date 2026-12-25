import { describe, expect, it } from "vitest";
import {
  getActiveTab,
  getParentPath,
  getTabLabel,
  isTabBarHidden,
  isTabRoot,
} from "@/lib/appNav";

describe("appNav", () => {
  it("maps pages to the right tab", () => {
    expect(getActiveTab("/")).toBe("home");
    expect(getActiveTab("/categories/")).toBe("shop");
    expect(getActiveTab("/kids/girls-frocks-outfits/")).toBe("shop");
    expect(getActiveTab("/search")).toBe("search");
    expect(getActiveTab("/cart/")).toBe("bag");
    expect(getActiveTab("/wishlist/")).toBe("account");
    expect(getActiveTab("/account/orders/")).toBe("account");
  });

  it("selects nothing for pages outside the tabs", () => {
    expect(getActiveTab("/faq/")).toBeNull();
    expect(getActiveTab("/womens-story/")).toBeNull();
  });

  it("hides the tab bar only in checkout", () => {
    expect(isTabBarHidden("/checkout/")).toBe(true);
    expect(isTabBarHidden("/checkout/success/")).toBe(true);
    expect(isTabBarHidden("/cart/")).toBe(false);
  });

  it("knows which pages need a back button", () => {
    expect(isTabRoot("/")).toBe(true);
    expect(isTabRoot("/cart")).toBe(true);
    expect(isTabRoot("/women/")).toBe(false);
  });

  it("falls back to the parent page when there is no history", () => {
    expect(getParentPath("/kids/girls-frocks-outfits/ivory-dress/")).toBe(
      "/kids/girls-frocks-outfits/"
    );
    expect(getParentPath("/products/ivory-dress/")).toBe("/products/");
    expect(getParentPath("/account/orders/123/")).toBe("/account/profile/");
    expect(getParentPath("/women/")).toBe("/");
  });

  it("labels tabs in Bangla when the site language is Bangla", () => {
    expect(getTabLabel("bag", "bn")).toBe("কার্ট");
    expect(getTabLabel("bag", "en")).toBe("Bag");
    expect(getTabLabel("bag", null)).toBe("Bag");
  });
});
