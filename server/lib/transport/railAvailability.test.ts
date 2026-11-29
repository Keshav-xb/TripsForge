import { describe, expect, it } from "vitest";
import { railRouteStationCodesMatch, trainRunsOnDate } from "./railAvailability";

describe("RailCore train operating days", () => {
  it("keeps a train when its operating day matches the selected date", () => {
    expect(trainRunsOnDate(["Monday", "Wednesday", "Friday"], "2026-11-30")).toBe(true);
  });

  it("rejects a train when its known operating days exclude the date", () => {
    expect(trainRunsOnDate(["Tuesday", "Thursday"], "2026-11-30")).toBe(false);
  });

  it("supports common three-letter weekday values and daily schedules", () => {
    expect(trainRunsOnDate(["MON", "WED", "FRI"], "2026-11-30")).toBe(true);
    expect(trainRunsOnDate(["Daily"], "2026-11-30")).toBe(true);
  });

  it("does not guess when operating-day metadata is absent or unknown", () => {
    expect(trainRunsOnDate([], "2026-11-30")).toBeUndefined();
    expect(trainRunsOnDate(undefined, "2026-11-30")).toBeUndefined();
    expect(trainRunsOnDate(["weekday service"], "2026-11-30")).toBeUndefined();
  });

  it("returns unknown for an invalid date", () => {
    expect(trainRunsOnDate(["Monday"], "2026-02-30")).toBeUndefined();
  });
});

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
