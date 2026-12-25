"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Handbag, House, LayoutGrid, Search, UserRound } from "lucide-react";
import { useCart } from "@/components/cart/useCart";
import { useAuthContext } from "@/components/providers/AuthProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { getActiveTab, getTabLabel, isTabBarHidden, type AppTabKey } from "@/lib/appNav";
import { cn } from "@/lib/utils";

const TABS: Array<{ key: AppTabKey; href: string; icon: React.ElementType }> = [
  { key: "home", href: "/", icon: House },
  { key: "shop", href: "/categories/", icon: LayoutGrid },
  { key: "search", href: "/search/", icon: Search },
  { key: "bag", href: "/cart/", icon: Handbag },
  { key: "account", href: "/account/login/", icon: UserRound },
];

/**
 * App-style navigation for phones and tablets. CSS hides it on pages that
 * render their own sticky buy/checkout bar (see .app-tab-bar in globals.css).
 */
export function BottomTabBar() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const { hasToken } = useAuthContext();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  // Same query key as the header badge, so this adds no request.
  const { cartSummaryQuery } = useCart({ includeCart: false, includeSummary: mounted });
  const bagCount = cartSummaryQuery.data?.item_count ?? 0;
  const language = mounted ? locale.language : "en";
  const activeTab = getActiveTab(pathname);

  if (isTabBarHidden(pathname)) return null;

  return (
    <nav className="app-tab-bar" aria-label="Main tabs">
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map(({ key, href, icon: Icon }) => {
          const active = key === activeTab;
          const target = key === "account" && mounted && hasToken ? "/account/profile/" : href;
          const label = getTabLabel(key, language);
          return (
            <li key={key}>
              <Link
                href={target}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                aria-label={key === "bag" && bagCount > 0 ? `${label}, ${bagCount}` : undefined}
                className={cn(
                  "pressable flex h-[var(--tab-bar-height)] flex-col items-center justify-center gap-0.5 text-[11px] font-medium leading-none transition-colors",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    active && "bg-primary/10"
                  )}
                >
                  <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                  {key === "bag" && bagCount > 0 ? (
                    <span className="absolute -top-1 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-background">
                      {bagCount > 99 ? "99+" : bagCount}
                    </span>
                  ) : null}
                </span>
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
