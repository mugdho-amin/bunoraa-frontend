"use client";

import * as React from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { getCompareItems, removeCompareItem, clearCompareItems } from "@/lib/compare";

export function CompareTray() {
  const [items, setItems] = React.useState(getCompareItems());

  React.useEffect(() => {
    const handler = () => setItems(getCompareItems());
    handler();
    window.addEventListener("compare-updated", handler);
    return () => window.removeEventListener("compare-updated", handler);
  }, []);

  if (!items.length) return null;

  return (
    <div
      className="compare-tray fixed bottom-4 left-3 right-[4.75rem] z-40 flex animate-fade-in items-center gap-1 rounded-2xl border border-border bg-card p-2 pl-4 lg:gap-3 text-foreground shadow-premium lg:left-1/2 lg:right-auto lg:max-w-[min(56rem,calc(100vw-20rem))] lg:-translate-x-1/2"
      role="region"
      aria-label="Compare products"
    >
      <p className="min-w-0 flex-1 truncate text-sm font-medium lg:hidden">
        {items.length === 1 ? "1 item" : `${items.length} items`}
      </p>
      <ul className="hidden min-w-0 flex-1 gap-2 overflow-x-auto scrollbar-hide lg:flex">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex shrink-0 items-center gap-1 rounded-full bg-muted py-1 pl-3 pr-1 text-sm"
          >
            <span className="max-w-[10rem] truncate">{item.name}</span>
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-background hover:text-foreground"
              onClick={() => removeCompareItem(item.id)}
              aria-label={`Remove ${item.name} from compare`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" className="rounded-full px-3" onClick={() => clearCompareItems()}>
        Clear
      </Button>
      <Button asChild size="sm" className="rounded-full">
        <Link href="/compare/">Compare</Link>
      </Button>
    </div>
  );
}
