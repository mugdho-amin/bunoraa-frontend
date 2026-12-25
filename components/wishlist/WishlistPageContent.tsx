"use client";

import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useWishlist } from "@/components/wishlist/useWishlist";
import { useAuthContext } from "@/components/providers/AuthProvider";
import type { WishlistItem } from "@/lib/types";

export function WishlistPageContent() {
  const { wishlistQuery, removeItem, moveToCart } = useWishlist();
  const { hasToken } = useAuthContext();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-5xl px-[var(--page-gutter)] py-16">
        <div className="mb-8">
          <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">
            Wishlist
          </p>
          <h1 className="text-2xl font-semibold">Saved items</h1>
          {!hasToken ? (
            <p className="mt-2 text-sm text-muted-foreground">
              You are viewing a guest wishlist.{" "}
              <Link href="/account/login/" className="text-primary underline-offset-2 hover:underline">
                Sign in
              </Link>{" "}
              to sync items across devices.
            </p>
          ) : null}
        </div>

        {wishlistQuery.isLoading ? (
          !hasToken ? (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">Sign in to see your saved items.</div>
              <Link href="/products/" className="inline-flex items-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary/90">
                Browse products
              </Link>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">Loading wishlist...</div>
          )
        ) : wishlistQuery.isError ? (
          <div className="text-sm text-muted-foreground">
            Could not load wishlist.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {wishlistQuery.data?.data?.length ? (
              wishlistQuery.data.data.map((item: WishlistItem) => (
                <Card key={item.id} variant="bordered" className="flex gap-4">
                  <div className="relative h-24 w-24 overflow-hidden rounded-xl bg-muted flex-shrink-0">
                    {item.product_image ? (
                      <Image
                        src={item.product_image}
                        alt={item.product_name}
                        fill
                        quality={80}
                        className="object-cover"
                        sizes="96px"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col gap-2">
                    <Link href={`/products/${item.product_slug}/`}>
                      <h2 className="text-lg font-semibold">
                        {item.product_name}
                      </h2>
                    </Link>
                    <p className="text-sm text-muted-foreground">
                      {item.current_price || item.price_at_add}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="primary-gradient"
                        size="sm"
                        onClick={() => moveToCart.mutate(item.id)}
                      >
                        Move to bag
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeItem.mutate(item.id)}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                </Card>
              ))
            ) : (
              <Card variant="bordered">
                <p className="text-sm text-muted-foreground">
                  Your wishlist is empty.
                </p>
                <Link href="/products/" className="mt-3 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
                  Browse products
                </Link>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
