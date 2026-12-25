"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, Handbag, Search } from "lucide-react";
import { useCart } from "@/components/cart/useCart";
import { getParentPath, isTabRoot } from "@/lib/appNav";

const iconClass =
  "pressable relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

/**
 * In-page back button. The installed (home screen) version has no browser
 * chrome, so without this iPhone users get stuck on product pages.
 */
export function MobileBackButton() {
  const router = useRouter();
  const pathname = usePathname();
  const visitedRef = React.useRef(0);

  React.useEffect(() => {
    visitedRef.current += 1;
  }, [pathname]);

  if (isTabRoot(pathname)) return null;

  return (
    <button
      type="button"
      className={iconClass}
      aria-label="Go back"
      onClick={() => {
        // First page of this visit: history.back() would leave the shop.
        const navigationApi = (window as Window & { navigation?: { canGoBack?: boolean } }).navigation;
        const canGoBack = navigationApi?.canGoBack ?? visitedRef.current > 1;
        if (canGoBack) router.back();
        else router.push(getParentPath(pathname));
      }}
    >
      <ChevronLeft className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

export function MobileHeaderActions() {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const { cartSummaryQuery } = useCart({ includeCart: false, includeSummary: mounted });
  const count = cartSummaryQuery.data?.item_count ?? 0;

  return (
    <div className="flex items-center">
      <Link href="/search/" prefetch={false} className={iconClass} aria-label="Search">
        <Search className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden="true" />
      </Link>
      <Link
        href="/cart/"
        prefetch={false}
        className={iconClass}
        aria-label={count > 0 ? `Bag, ${count} items` : "Bag"}
      >
        <Handbag className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden="true" />
        {count > 0 ? (
          <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-background">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </Link>
    </div>
  );
}
