import { describe, expect, it } from "vitest";
import { departureMatchesWindow, type DepartureWindow } from "./DepartureTimeWindow";

const morning: DepartureWindow = { allDay: false, start: "06:00", end: "12:00" };

describe("departureMatchesWindow", () => {
  it("returns all results when all day is selected", () => {
    expect(departureMatchesWindow(undefined, { ...morning, allDay: true })).toBe(true);
  });
  it("includes departures inside the selected range, including its endpoints", () => {
    expect(departureMatchesWindow("06:00", morning)).toBe(true);
    expect(departureMatchesWindow("11:59", morning)).toBe(true);
    expect(departureMatchesWindow("12:00", morning)).toBe(true);
  });
  it("excludes departures outside the selected range", () => {
    expect(departureMatchesWindow("05:59", morning)).toBe(false);
    expect(departureMatchesWindow("12:01", morning)).toBe(false);
  });
  it("reads local departure time from an ISO timestamp with an offset", () => {
    expect(departureMatchesWindow("2026-12-02T08:30:00+05:30", morning)).toBe(true);
  });
  it("supports a range that crosses midnight", () => {
    expect(departureMatchesWindow("23:30", { allDay: false, start: "22:00", end: "02:00" })).toBe(true);
    expect(departureMatchesWindow("01:30", { allDay: false, start: "22:00", end: "02:00" })).toBe(true);
    expect(departureMatchesWindow("12:00", { allDay: false, start: "22:00", end: "02:00" })).toBe(false);
  });
  it("excludes unknown departure times when a window is active", () => {
    expect(departureMatchesWindow(undefined, morning)).toBe(false);
  });
});
