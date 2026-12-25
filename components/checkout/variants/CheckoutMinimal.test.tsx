import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch } from "@/lib/api";
import { CheckoutMinimal } from "./CheckoutMinimal";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  apiFetch: vi.fn(),
}));
vi.mock("@/components/i18n/useUiMessages", () => {
  const t = (key: string, fallback?: string, params?: Record<string, string | number>) =>
    Object.entries(params || {}).reduce(
      (text, [name, value]) => text.replace(`{${name}}`, String(value)),
      fallback || key
    );
  return { useUiMessages: () => ({ t, language: "en", isLoading: false }) };
});
vi.mock("@/components/auth/AuthGate", () => ({
  AuthGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/providers/AuthProvider", () => ({
  useAuthContext: () => ({ hasToken: false, profileQuery: { isPending: true, data: undefined } }),
}));

const cart = {
  id: "c1",
  currency: "BDT",
  item_count: 1,
  subtotal: "850.00",
  discount_amount: "0",
  total: "850.00",
  items: [
    { id: "i1", product_id: "p1", product_name: "Kurti", quantity: 1, unit_price: "850", total: "850", in_stock: true },
  ],
};
const summary = (total: string, selected: boolean) => ({
  subtotal: "850.00",
  discount_amount: "0",
  shipping_cost: "60.00",
  total,
  currency_code: "BDT",
  shipping_selected: selected,
  shipping_rate_id: "r1",
  shipping_method_code: "standard",
});

let submittedTotal: string;
let complete: () => Promise<unknown>;
let bagEmptied: boolean;
let calls: string[];

beforeEach(() => {
  submittedTotal = "910.00";
  bagEmptied = false;
  calls = [];
  complete = async () => ({ data: { order_id: "o1", order_number: "ORD-1" } });
  let priced = 0;
  vi.mocked(apiFetch).mockImplementation((async (path: string) => {
    calls.push(path);
    if (path === "/commerce/cart/") return { data: bagEmptied ? { ...cart, items: [], item_count: 0 } : cart };
    if (path === "/commerce/cart/summary/") return { data: summary("910.00", priced > 0) };
    if (path === "/commerce/checkout/") return { data: { id: "s1" } };
    if (path === "/payments/gateways/available/")
      return { data: ["bkash", "cod"].map((code) => ({ code, name: code })) };
    if (path === "/shipping/calculate/")
      return { data: { methods: [{ rate_id: "r1", code: "standard", name: "Standard", rate: 60 }] } };
    if (path === "/commerce/checkout/shipping_method/") {
      priced += 1;
      return { data: { cart_summary: summary(priced > 1 ? submittedTotal : "910.00", true) } };
    }
    if (path === "/commerce/cart/validate/") return { data: { is_valid: true, issues: [], warnings: [] } };
    if (path === "/commerce/checkout/complete/") return complete();
    return { data: [] };
  }) as typeof apiFetch);
});

async function fillAndSubmit() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CheckoutMinimal />
    </QueryClientProvider>
  );
  fireEvent.change(await screen.findByLabelText("Full name"), { target: { value: "Rahim" } });
  fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "01712345678" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@example.test" } });
  fireEvent.change(screen.getByLabelText("District"), { target: { value: "Dhaka" } });
  fireEvent.change(screen.getByLabelText("Full address"), { target: { value: "House 5, Mirpur" } });
  await screen.findByText(/· .*910/);
  fireEvent.click(screen.getAllByRole("button", { name: /Place order/ })[0]);
}

const completes = () => calls.filter((path) => path.endsWith("/complete/")).length;

describe("CheckoutMinimal", () => {
  it("places the order and never offers a gateway that cannot take payment", async () => {
    await fillAndSubmit();
    await waitFor(() => expect(completes()).toBe(1));
    expect(screen.queryByText("bkash")).not.toBeInTheDocument();
  });

  it("stops when the total differs from the one on screen", async () => {
    submittedTotal = "1760.00";
    await fillAndSubmit();
    expect(await screen.findByText(/Your total is now/)).toBeInTheDocument();
    expect(completes()).toBe(0);
  });

  it("warns against a second order when the confirmation is lost", async () => {
    complete = async () => {
      bagEmptied = true;
      throw new TypeError("Failed to fetch");
    };
    await fillAndSubmit();
    expect(await screen.findByText("Don't order again yet")).toBeInTheDocument();
  });

  it("shows the reason when the shop refuses the order", async () => {
    complete = async () => {
      throw new ApiError("Kurti is out of stock", 400);
    };
    await fillAndSubmit();
    expect(await screen.findByText("Kurti is out of stock")).toBeInTheDocument();
  });
});
