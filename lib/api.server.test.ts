// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("apiFetch during server rendering", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_INTERNAL_API_BASE_URL", "https://api.example.test/api/v1");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends identical requests for identical calls so Next can cache them", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ data: [] }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);
    const { apiFetch } = await import("@/lib/api");

    await apiFetch("/cms/menu/", { next: { revalidate: 300 } });
    await apiFetch("/cms/menu/", { next: { revalidate: 300 } });

    // Next.js builds its data-cache key from every request header. Any
    // per-call value makes each request a cache miss.
    const [first, second] = fetchMock.mock.calls.map(([, init]) => init?.headers);
    expect(second).toEqual(first);
  });
});
