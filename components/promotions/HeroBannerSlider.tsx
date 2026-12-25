"use client";

import * as React from "react";
import Link from "next/link";
import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/lib/utils";

export type HeroBanner = {
  id: string;
  title: string;
  subtitle?: string | null;
  image: string;
  image_mobile?: string | null;
  link_url?: string | null;
  link_text?: string | null;
  style_height?: string | null;
  style_width?: string | null;
  style_max_width?: string | null;
  style_border_radius?: string | null;
  style_border_width?: string | null;
  style_border_color?: string | null;
  style_background_color?: string | null;
  overlay_color?: string | null;
  overlay_opacity?: string | number | null;
  text_color?: string | null;
  content_vertical_position?: "top" | "center" | "bottom" | null;
  content_horizontal_alignment?: "left" | "center" | "right" | null;
  button_alignment?: "left" | "center" | "right" | null;
  title_font_size?: string | null;
  subtitle_font_size?: string | null;
  button_font_size?: string | null;
  button_padding?: string | null;
  button_min_height?: string | null;
};

const toCssValue = (value?: string | null) =>
  value && value.trim() ? value.trim() : undefined;

const clampOpacity = (value: number) => Math.min(1, Math.max(0, value));

const hexToRgba = (hex: string, opacity: number) => {
  const clean = hex.replace("#", "").trim();
  if (clean.length !== 3 && clean.length !== 6) return hex;
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return hex;
  return `rgba(${r}, ${g}, ${b}, ${clampOpacity(opacity)})`;
};

export function HeroBannerSlider({
  banners,
  className,
  intervalMs = 6000,
  autoAdvance = false,
}: {
  banners: HeroBanner[];
  className?: string;
  intervalMs?: number;
  autoAdvance?: boolean;
}) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [loadedSlides, setLoadedSlides] = React.useState<Set<number>>(
    () => new Set([0])
  );
  // Stops for good once the shopper takes control (swipe or dot).
  const [userTookOver, setUserTookOver] = React.useState(false);
  const [isPaused, setIsPaused] = React.useState(false);
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const total = banners.length;

  const goTo = (index: number) => {
    setUserTookOver(true);
    setActiveIndex((index + total) % total);
  };

  React.useEffect(() => {
    if (!autoAdvance || userTookOver || isPaused || total <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [autoAdvance, intervalMs, isPaused, total, userTookOver]);

  React.useEffect(() => {
    if (activeIndex >= total) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  React.useEffect(() => {
    setLoadedSlides((prev) => {
      if (prev.has(activeIndex)) return prev;
      const next = new Set(prev);
      next.add(activeIndex);
      return next;
    });
  }, [activeIndex]);

  if (!total) return null;

  const primary = banners[0];
  // The height set in the admin applies from tablets up. On phones it would
  // fill the whole first screen, so products start below a shorter banner.
  const containerStyle = {
    "--hero-height": toCssValue(primary.style_height) || "clamp(20rem, 42vw, 42.5rem)",
    width: toCssValue(primary.style_width),
    maxWidth: toCssValue(primary.style_max_width),
  } as React.CSSProperties;

  return (
    <div
      className={cn(
        "relative h-[clamp(13.5rem,62vw,24rem)] w-full md:h-[min(var(--hero-height),72vh)] md:min-h-80",
        className
      )}
      style={containerStyle}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={(event) => {
        const touch = event.touches[0];
        touchStartRef.current = { x: touch.clientX, y: touch.clientY };
      }}
      onTouchEnd={(event) => {
        const start = touchStartRef.current;
        touchStartRef.current = null;
        if (!start || total <= 1) return;
        const dx = event.changedTouches[0].clientX - start.x;
        const dy = event.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        goTo(activeIndex + (dx < 0 ? 1 : -1));
      }}
    >
      <div className="relative h-full overflow-hidden bg-[#3a1a10]">
        {banners.map((banner, index) => {
          const isActive = index === activeIndex;
          const hasLoadedImage = loadedSlides.has(index) || index === 0;
          const mobileSrc =
            banner.image_mobile && banner.image_mobile !== banner.image
              ? banner.image_mobile
              : null;
          const borderWidth = toCssValue(banner.style_border_width);
          const borderColor = banner.style_border_color || undefined;
          const resolvedBorderWidth = borderWidth || (borderColor ? "1px" : undefined);
          const contentVerticalPosition = banner.content_vertical_position || "bottom";
          const contentHorizontalAlignment = banner.content_horizontal_alignment || "left";
          const buttonAlignment = banner.button_alignment || contentHorizontalAlignment;
          const verticalPositionClass =
            contentVerticalPosition === "top"
              ? "justify-start"
              : contentVerticalPosition === "center"
                ? "justify-center"
                : "justify-end";
          const horizontalAlignmentClass =
            contentHorizontalAlignment === "center"
              ? "items-center text-center"
              : contentHorizontalAlignment === "right"
                ? "items-end text-right"
                : "items-start text-left";
          const buttonAlignmentClass =
            buttonAlignment === "center"
              ? "self-center"
              : buttonAlignment === "right"
                ? "self-end"
                : "self-start";
          const overlayOpacityValue =
            banner.overlay_opacity === null || banner.overlay_opacity === undefined
              ? 0.6
              : Number(banner.overlay_opacity);
          const resolvedOverlayOpacity = Number.isNaN(overlayOpacityValue)
            ? 0.6
            : overlayOpacityValue;
          const overlayColor = banner.overlay_color
            ? hexToRgba(banner.overlay_color, resolvedOverlayOpacity)
            : undefined;

          const slideStyle: React.CSSProperties = {
            height: "100%",
            borderWidth: resolvedBorderWidth,
            borderColor,
            borderStyle: resolvedBorderWidth || borderColor ? "solid" : undefined,
            backgroundColor: banner.style_background_color || undefined,
          };

          const textStyle: React.CSSProperties = {
            color: banner.text_color || undefined,
          };
          const titleStyle: React.CSSProperties = {
            fontSize: toCssValue(banner.title_font_size),
          };
          const subtitleStyle: React.CSSProperties = {
            fontSize: toCssValue(banner.subtitle_font_size),
          };
          const buttonStyle: React.CSSProperties = {
            fontSize: toCssValue(banner.button_font_size),
            padding: toCssValue(banner.button_padding),
            minHeight: toCssValue(banner.button_min_height),
          };

          const overlayStyle: React.CSSProperties = overlayColor
            ? { backgroundColor: overlayColor }
            : {};

          const content = (
            <div
              className={cn(
                "relative h-full w-full overflow-hidden",
                isActive ? "opacity-100" : "opacity-0"
              )}
              style={slideStyle}
            >
              {hasLoadedImage ? (
                <>
                  <SafeImage
                    fallback={null}
                    src={banner.image}
                    alt={banner.title}
                    fill
                    sizes="100vw"
                    quality={index === 0 ? 80 : 64}
                    priority={index === 0 && !mobileSrc}
                    loading={index === 0 && !mobileSrc ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? (mobileSrc ? "low" : "high") : "low"}
                    className={cn(
                      "object-cover",
                      mobileSrc ? "hidden sm:block" : "block"
                    )}
                  />
                  {mobileSrc && (
                    <SafeImage
                      fallback={null}
                      src={mobileSrc}
                      alt={banner.title}
                      fill
                      sizes="100vw"
                      quality={index === 0 ? 80 : 64}
                      priority={index === 0}
                      loading={index === 0 ? "eager" : "lazy"}
                      fetchPriority={index === 0 ? "high" : "low"}
                      className="object-cover block sm:hidden"
                    />
                  )}
                </>
              ) : (
                <div className="h-full w-full bg-muted" />
              )}
              <div
                className={cn(
                  "absolute inset-0 flex flex-col px-5 pb-11 pt-5 text-white transition-opacity sm:px-8 sm:pb-14 lg:px-12 lg:pb-16",
                  verticalPositionClass,
                  horizontalAlignmentClass,
                  overlayColor
                    ? ""
                    : "bg-gradient-to-t from-black/70 via-black/25 to-transparent"
                )}
                style={{ ...overlayStyle, ...textStyle }}
              >
                <h2
                  className="max-w-[18ch] text-2xl font-semibold leading-tight tracking-tight text-balance sm:text-3xl lg:text-5xl"
                  style={titleStyle}
                >
                  {banner.title}
                </h2>
                {banner.subtitle ? (
                  <p
                    className="mt-1.5 max-w-[34ch] text-sm text-pretty opacity-95 sm:max-w-md lg:text-lg"
                    style={subtitleStyle}
                  >
                    {banner.subtitle}
                  </p>
                ) : null}
                {banner.link_text ? (
                  <span
                    className={cn(
                      "mt-3 inline-flex min-h-11 w-fit max-w-full items-center rounded-full bg-white px-5 text-sm font-semibold text-neutral-900 shadow-soft transition hover:bg-white/90 lg:mt-5 lg:px-6",
                      buttonAlignmentClass
                    )}
                    style={buttonStyle}
                  >
                    {banner.link_text}
                  </span>
                ) : null}
              </div>
            </div>
          );

          const normalizeLinkUrl = (value?: string | null) => {
            if (!value) return undefined;
            const trimmed = value.trim();
            if (!trimmed) return undefined;

            // If it's a relative path, use it directly (will use current frontend origin)
            if (trimmed.startsWith("/")) {
              return trimmed;
            }

            // If it's an absolute URL, validate and use it
            if (/^https?:\/\//i.test(trimmed)) {
              try {
                const parsed = new URL(trimmed);
                const currentHost = typeof window !== "undefined" ? window.location.hostname : "";
                const backendHost = (() => {
                  try {
                    const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
                    if (apiUrl) {
                      return new URL(apiUrl).hostname;
                    }
                  } catch {
                    // ignore invalid env URL
                  }
                  return "";
                })();

                const isInternalUrl =
                  parsed.hostname === currentHost ||
                  (backendHost && parsed.hostname === backendHost) ||
                  /bunoraa/i.test(parsed.hostname);

                if (isInternalUrl) {
                  // Return just the pathname for internal URLs so they use frontend origin
                  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
                }

                // External URL, return as-is
                return trimmed;
              } catch {
                // Invalid URL, return as-is
                return trimmed;
              }
            }

            // Non-relative, non-absolute string - prepend /
            return `/${trimmed}`;
          };

          const normalizedLinkUrl = normalizeLinkUrl(banner.link_url);

          return (
            <div
              key={banner.id}
              className={cn(
                "absolute inset-0 transition-opacity duration-700",
                isActive ? "opacity-100" : "opacity-0 pointer-events-none"
              )}
            >
              {normalizedLinkUrl ? (
                <Link
                  href={normalizedLinkUrl}
                  prefetch={false}
                  tabIndex={isActive ? undefined : -1}
                  aria-hidden={isActive ? undefined : true}
                  className="block h-full w-full"
                >
                  {content}
                </Link>
              ) : (
                content
              )}
            </div>
          );
        })}
      </div>

      {total > 1 ? (
        <div
          className="absolute inset-x-0 bottom-1 z-10 flex items-center justify-center sm:bottom-3"
          role="group"
          aria-label="Choose banner"
        >
          {banners.map((banner, index) => (
            <button
              key={banner.id}
              type="button"
              aria-current={index === activeIndex ? "true" : undefined}
              className="group/dot flex h-11 w-6 min-w-6 items-center justify-center"
              style={{ minWidth: "1.5rem" }}
              onClick={() => goTo(index)}
              aria-label={`Show banner ${index + 1} of ${total}`}
            >
              <span
                className={cn(
                  "block h-2 rounded-full shadow-sm transition-all duration-300",
                  index === activeIndex
                    ? "w-5 bg-white"
                    : "w-2 bg-white/50 group-hover/dot:bg-white/80"
                )}
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
