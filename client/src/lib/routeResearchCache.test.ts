import { afterEach, describe, expect, it } from "vitest";
import { clearRouteResearchCache, getRouteResearchCache, getStaleRouteResearchCache, setRouteResearchCache } from "./routeResearchCache";

afterEach(() => clearRouteResearchCache());

describe("route research cache", () => {
  it("returns cached research before its TTL and expires it afterward", () => {
    setRouteResearchCache("jammu-manali", { result: "cached" }, 1000, 500);
    expect(getRouteResearchCache("jammu-manali", 1499)).toEqual({ result: "cached" });
    expect(getRouteResearchCache("jammu-manali", 1500)).toBeUndefined();
  });

  it("keeps expired research available for stale-while-revalidate", () => {
    setRouteResearchCache("route", { result: "old snapshot" }, 1000, 500);
    expect(getRouteResearchCache("route", 1500)).toBeUndefined();
    expect(getStaleRouteResearchCache("route", 1500)).toEqual({ result: "old snapshot" });
    expect(getStaleRouteResearchCache("route", 500 + 1000 + 24 * 60 * 60_000)).toEqual({ result: "old snapshot" });
  });

  it("drops stale snapshots after the bounded retention window", () => {
    setRouteResearchCache("route", { result: "old snapshot" }, 1000, 500);
    expect(getStaleRouteResearchCache("route", 1501 + 24 * 60 * 60_000)).toBeUndefined();
  });

  it("updates an existing key rather than retaining an older snapshot", () => {
    setRouteResearchCache("route", { version: 1 }, 1000);
    setRouteResearchCache("route", { version: 2 }, 1001);
    expect(getRouteResearchCache("route", 1002)).toEqual({ version: 2 });
  });

  it("does not cache invalid or empty keys", () => {
    setRouteResearchCache(" ", { result: "ignored" }, 1000);
    setRouteResearchCache("route", { result: "ignored" }, 1000, 0);
    expect(getRouteResearchCache(" ", 1001)).toBeUndefined();
    expect(getRouteResearchCache("route", 1001)).toBeUndefined();
  });
});
