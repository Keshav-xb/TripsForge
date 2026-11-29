import { describe, expect, it } from "vitest";
import { railRouteStationCodesMatch } from "./railAvailability";

describe("RailCore route endpoint identity", () => {
  it("accepts the exact provider-returned station pair", () => {
    expect(railRouteStationCodesMatch("JAT", "NDLS", "JAT", "NDLS")).toBe(true);
  });

  it("normalizes station-code casing without changing station identity", () => {
    expect(railRouteStationCodesMatch("jat", "ndls", "JAT", "ndls")).toBe(true);
  });

  it("rejects a provider response that substitutes a different station", () => {
    expect(railRouteStationCodesMatch("JAT", "NDLS", "JAT", "NZM")).toBe(false);
    expect(railRouteStationCodesMatch("JAT", "NDLS", "UHP", "NDLS")).toBe(false);
  });

  it("rejects missing or malformed station codes instead of guessing", () => {
    expect(railRouteStationCodesMatch("JAT", "NDLS", "JAT", undefined)).toBe(false);
    expect(railRouteStationCodesMatch("JAT", "NDLS", "JAT-1", "NDLS")).toBe(false);
    expect(railRouteStationCodesMatch("", "NDLS", "JAT", "NDLS")).toBe(false);
  });
});
