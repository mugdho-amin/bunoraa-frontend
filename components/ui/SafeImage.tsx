"use client";

import * as React from "react";
import Image, { type ImageProps } from "next/image";
import { cn } from "@/lib/utils";

/** Quiet brand mark shown where a photo is missing or fails to load. */
export function ImagePlaceholder({ className, label }: { className?: string; label?: string }) {
  return (
    <div
      className={cn(
        "absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-muted to-primary/10 text-muted-foreground",
        className
      )}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="select-none text-xl font-semibold tracking-tight opacity-40">Bunoraa</span>
    </div>
  );
}

/**
 * next/image that swaps to a fallback instead of the browser's broken-image
 * icon. The effect covers images that failed before React hydrated.
 */
export function SafeImage({
  src,
  alt,
  fallback = <ImagePlaceholder />,
  ...props
}: Omit<ImageProps, "src"> & {
  src?: ImageProps["src"] | null;
  fallback?: React.ReactNode;
}) {
  const [failedSrc, setFailedSrc] = React.useState<ImageProps["src"] | null>(null);
  const ref = React.useRef<HTMLImageElement | null>(null);

  React.useEffect(() => {
    const image = ref.current;
    if (src && image?.complete && image.naturalWidth === 0) setFailedSrc(src);
  }, [src]);

  if (!src || failedSrc === src) return <>{fallback}</>;

  return <Image {...props} ref={ref} src={src} alt={alt} onError={() => setFailedSrc(src)} />;
}
