"use client";

import { useWishlist } from "@/components/wishlist/useWishlist";
import { useToast } from "@/components/ui/ToastProvider";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { asArray } from "@/lib/array";
import type { WishlistItem } from "@/lib/types";

export function WishlistIconButton({
  productId,
  variantId,
  className,
  variant = "default",
  size = "md",
  color = "default",
}: {
  productId: string;
  variantId?: string | null;
  className?: string;
  variant?: "default" | "ghost";
  size?: "sm" | "md" | "lg";
  color?: "default" | "fixed-black";
}) {
  const { wishlistQuery, addItem, removeItem } = useWishlist();
  const { push } = useToast();

  const wishlistItems = asArray<WishlistItem>(wishlistQuery.data?.data);
  const existingItem = wishlistItems.find(
    (item) => item.product_id === productId && (item.variant?.id || null) === (variantId || null)
  );
  const isInWishlist = Boolean(existingItem);
  const isBusy = addItem.isPending || removeItem.isPending;

  const resolveMessage = (response: unknown, fallback: string) => {
    if (response && typeof response === "object" && "message" in response) {
      const message = String((response as { message?: string }).message || "").trim();
      if (message && message.toLowerCase() !== "ok") return message;
    }
    return fallback;
  };

  const handleClick = async () => {
    try {
      if (isInWishlist && existingItem) {
        const response = await removeItem.mutateAsync(existingItem.id);
        push(resolveMessage(response, "Removed from wishlist."), "success");
      } else {
        const response = await addItem.mutateAsync({ productId, variantId });
        push(resolveMessage(response, "Added to wishlist."), "success", {
          action: { label: "View", href: "/wishlist/" },
        });
      }
    } catch {
      push("Could not update wishlist.", "error");
    }
  };

  const sizeClasses = {
    sm: "h-9 w-9",
    md: "h-10 w-10",
    lg: "h-11 w-11",
  };

  const iconClasses = {
    sm: "h-4 w-4",
    md: "h-5 w-5",
    lg: "h-6 w-6",
  };

  const iconTone = isInWishlist
    ? "fill-error text-error"
    : cn(
        "fill-transparent group-hover/heart:fill-error group-hover/heart:text-error",
        color === "fixed-black" && variant === "ghost" ? "text-black/70" : "text-foreground/80"
      );

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "group/heart inline-flex items-center justify-center rounded-full text-foreground transition",
        sizeClasses[size],
        variant === "default"
          ? "bg-transparent"
          : "bg-transparent hover:text-primary",
        className
      )}
      aria-pressed={isInWishlist}
      aria-label={isInWishlist ? "Remove from wishlist" : "Add to wishlist"}
      disabled={isBusy}
    >
      {/* 44px touch area, smaller visible circle so it does not cover the photo. */}
      <span
        className={cn(
          "flex items-center justify-center rounded-full",
          variant === "default" &&
            "h-9 w-9 bg-background/80 shadow-sm backdrop-blur transition group-hover/heart:bg-background"
        )}
      >
        <Heart
          aria-hidden="true"
          className={cn(iconClasses[size], "transition", iconTone)}
          strokeWidth={1.8}
        />
      </span>
    </button>
  );
}
