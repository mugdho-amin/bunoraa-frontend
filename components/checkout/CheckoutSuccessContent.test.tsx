import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/api";
import { CheckoutSuccessPageContent } from "./CheckoutSuccessContent";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("order_id=o1&order_number=ORD-1&access_token=x"),
}));
vi.mock("@/lib/metaPixel", () => ({ getMetaContentId: () => "p1", trackMetaPixel: vi.fn() }));
vi.mock("@/components/i18n/useUiMessages", () => {
  const t = (key: string, fallback?: string) => fallback || key;
  return { useUiMessages: () => ({ t }) };
});
vi.mock("@/components/auth/AuthGate", () => ({
  AuthGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/providers/AuthProvider", () => ({ useAuthContext: () => ({ hasToken: false }) }));
vi.mock("@/components/providers/SiteSettingsProvider", () => ({ useSiteSettings: () => null }));
vi.mock("@/components/ui/ToastProvider", () => ({ useToast: () => ({ push: vi.fn() }) }));

it.each([
  ["pending", "Order received", "We'll contact you to confirm your order before we send it."],
  ["confirmed", "Order confirmed", "We're processing your order now."],
])("tells the customer where a %s order stands", async (status, title, next) => {
  vi.mocked(apiFetch).mockResolvedValue({
    data: { id: "o1", order_number: "ORD-1", status, payment_method: "cod", total: "950.00", items: [] },
  } as never);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CheckoutSuccessPageContent />
    </QueryClientProvider>
  );
  expect(await screen.findByText(next)).toBeTruthy();
  expect(screen.getByText(title)).toBeTruthy();
});
