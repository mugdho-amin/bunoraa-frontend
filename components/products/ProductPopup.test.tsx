import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ProductPopup } from "@/components/products/ProductPopup";
import { apiFetch } from "@/lib/api";

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiFetch: vi.fn(),
}));
vi.mock("@/components/cart/AddToCartButton", () => ({
  AddToCartButton: ({ label }: { label?: string }) => <button>{label ?? "Add to bag"}</button>,
}));

it("offers a retry when the product fails to load, and closes when the bag opens", async () => {
  const onClose = vi.fn();
  vi.mocked(apiFetch)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({
      data: { id: "1", slug: "dress", name: "Ivory dress", price: "990", currency: "BDT", is_in_stock: true },
    } as never);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProductPopup slug="dress" isOpen onClose={onClose} />
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByText("Try again"));
  expect(await screen.findByText("Add to bag")).toBeInTheDocument();
  act(() => { window.dispatchEvent(new CustomEvent("bunoraa:cart-added")); });
  expect(onClose).toHaveBeenCalledTimes(1);
});
