import { describe, expect, it } from "vitest";
import { isValidGtfsServiceDate } from "./gtfsServiceDate";

describe("isValidGtfsServiceDate", () => {
  it("accepts valid calendar dates including leap days", () => {
    expect(isValidGtfsServiceDate("2024-02-29")).toBe(true);
    expect(isValidGtfsServiceDate("2026-11-29")).toBe(true);
  });

  it("rejects dates that JavaScript would normalize into another month", () => {
    expect(isValidGtfsServiceDate("2026-02-31")).toBe(false);
    expect(isValidGtfsServiceDate("2026-04-31")).toBe(false);
  });

  it("rejects invalid leap days and malformed values", () => {
    expect(isValidGtfsServiceDate("2025-02-29")).toBe(false);
    expect(isValidGtfsServiceDate("2026-2-09")).toBe(false);
    expect(isValidGtfsServiceDate("not-a-date")).toBe(false);
  });
});
