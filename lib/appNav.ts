/** Event that opens the shared bag drawer (rendered once by HeaderClient). */
export const OPEN_CART_EVENT = "bunoraa:cart-open";

export type AppTabKey = "home" | "shop" | "search" | "bag" | "account";

const TAB_LABELS: Record<AppTabKey, { en: string; bn: string }> = {
  home: { en: "Home", bn: "হোম" },
  shop: { en: "Shop", bn: "শপ" },
  search: { en: "Search", bn: "খুঁজুন" },
  bag: { en: "Bag", bn: "কার্ট" },
  account: { en: "Account", bn: "অ্যাকাউন্ট" },
};

export function getTabLabel(key: AppTabKey, language?: string | null): string {
  return String(language || "").toLowerCase().startsWith("bn")
    ? TAB_LABELS[key].bn
    : TAB_LABELS[key].en;
}

function withTrailingSlash(pathname: string | null | undefined): string {
  const value = (pathname || "/").split(/[?#]/)[0] || "/";
  return value.endsWith("/") ? value : `${value}/`;
}

/**
 * Which tab a page belongs to. Department, category and product URLs live at
 * the root (/women/, /kids/girls-frocks-outfits/...), so only the shop hubs are
 * matched by name; everything unknown leaves all tabs unselected rather than
 * highlighting the wrong one.
 */
export function getActiveTab(pathname: string | null | undefined): AppTabKey | null {
  const path = withTrailingSlash(pathname);
  if (path === "/") return "home";
  if (path.startsWith("/search/")) return "search";
  if (path.startsWith("/cart/")) return "bag";
  if (
    path.startsWith("/account/") ||
    path.startsWith("/orders/") ||
    path.startsWith("/wishlist/") ||
    path.startsWith("/notifications/")
  ) {
    return "account";
  }
  if (
    /^\/(categories|products|collections|bundles|preorders|women|men|kids|home-decor|jewelry|artisanship-hub|festive-collections)\//.test(
      path
    )
  ) {
    return "shop";
  }
  return null;
}

/** Checkout is a closed funnel: no tab bar, no way to wander off by accident. */
export function isTabBarHidden(pathname: string | null | undefined): boolean {
  return withTrailingSlash(pathname).startsWith("/checkout/");
}

/** Pages reached directly from the tab bar; they need no back button. */
export function isTabRoot(pathname: string | null | undefined): boolean {
  return ["/", "/categories/", "/search/", "/cart/", "/account/profile/", "/account/login/"].includes(
    withTrailingSlash(pathname)
  );
}

/**
 * Where "back" goes when there is no in-site history, e.g. a product opened
 * from a Facebook ad or from the installed app: one level up in the URL.
 */
export function getParentPath(pathname: string | null | undefined): string {
  const segments = withTrailingSlash(pathname).split("/").filter(Boolean);
  if (segments.length <= 1) return "/";
  if (segments[0] === "products") return "/products/";
  if (segments[0] === "account") return "/account/profile/";
  return `/${segments.slice(0, -1).join("/")}/`;
}
