"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { LocaleSwitcher } from "@/components/locale/LocaleSwitcher";
import { ThemeSwitcher, useTheme } from "@/components/theme/ThemeProvider";
import { useUiMessages } from "@/components/i18n/useUiMessages";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useToast } from "@/components/ui/ToastProvider";

function formatTheme(theme: string): string {
  if (!theme) return "System";
  return `${theme.charAt(0).toUpperCase()}${theme.slice(1)}`;
}

function normalizeCode(value?: string | null, length = 2): string {
  if (!value) return "";
  const normalized = String(value).trim().toUpperCase();
  return new RegExp(`^[A-Z]{${length}}$`).test(normalized) ? normalized : "";
}

function normalizeText(value?: string | null): string {
  return String(value || "").trim();
}

export function FooterPreferencesDialog({ className }: { className?: string }) {
  const { theme } = useTheme();
  const { locale } = useLocale();
  const { t } = useUiMessages("footer");
  const { push } = useToast();
  const [isOpen, setIsOpen] = React.useState(false);

  const handlePreferenceToast = React.useCallback(
    (field: "theme" | "language" | "currency" | "country" | "timezone", label: string) => {
      const key = `${field}_changed` as const;
      setIsOpen(false);
      push(
        t(key, `${field.charAt(0).toUpperCase()}${field.slice(1)} changed to {value}.`, { value: label }),
        "success"
      );
    },
    [push, t]
  );

  const languageRaw = normalizeText(locale.language);
  const languageLabel = languageRaw || "";

  const normalizedCurrency = normalizeCode(locale.currency, 3);
  const currencyLabel = normalizedCurrency || normalizeText(locale.currency).toUpperCase();

  const countryLabel = normalizeText(locale.country).toUpperCase();

  const summaryParts = [
    formatTheme(theme),
    languageLabel,
    currencyLabel,
    countryLabel,
  ].filter(Boolean);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={cn(
          "group inline-flex w-full flex-col items-center justify-center rounded-full border border-border/70 bg-background/60 px-3 py-1.5 text-center shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/35 hover:bg-background/80 hover:shadow-md lg:w-auto lg:items-start lg:text-left",
          className
        )}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <span className="flex flex-wrap items-center justify-center text-xs font-semibold leading-tight text-foreground/85 transition-colors duration-200 group-hover:text-foreground lg:justify-start">
          {summaryParts.map((part, index) => (
            <React.Fragment key={`${part}-${index}`}>
              {index > 0 ? (
                <span
                  aria-hidden="true"
                  className="px-2 text-muted-foreground transition-all duration-200 group-hover:scale-110 group-hover:text-foreground/80"
                >
                  |
                </span>
              ) : null}
              <span className="transition-colors duration-200 group-hover:text-foreground">{part}</span>
            </React.Fragment>
          ))}
        </span>
      </button>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={t("display_preferences", "Display preferences")}
      >
        <div className="space-y-4">
          <ThemeSwitcher
            className="grid w-full grid-cols-[minmax(6.5rem,auto)_minmax(0,1fr)] items-center gap-3 text-sm font-medium text-foreground/80 sm:gap-4"
            selectClassName="w-full sm:w-52 sm:justify-self-end"
            onThemeChange={(_, label) => handlePreferenceToast("theme", label)}
          />
          <LocaleSwitcher
            includeCountry
            stacked
            stackedInlineOnMobile
            className="w-full"
            selectClassName="w-full sm:w-52 sm:justify-self-end"
            onPreferenceChange={(change) => handlePreferenceToast(change.field, change.label)}
          />
        </div>
      </Modal>
    </>
  );
}
