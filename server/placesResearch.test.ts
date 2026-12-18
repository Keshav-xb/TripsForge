import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";

describe("places.research provider resilience", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns an editable empty result instead of throwing when public geo providers return HTML", async () => {
    const fetchMock = vi.fn(async () => new Response("<html>temporarily blocked</html>", {
      status: 200,
      headers: { "content-type": "text/html" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const caller = appRouter.createCaller({ req: {} as any, res: {} as any });

    const result = await caller.places.research({
      lat: 35.6762,
      lng: 139.6503,
      radius: 12000,
    });

    expect(result.places).toEqual([]);
    expect(result.unavailable).toBe(true);
    expect(fetchMock).toHaveBeenCalled();
  });
});
