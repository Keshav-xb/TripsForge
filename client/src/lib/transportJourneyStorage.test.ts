import { afterEach, describe, expect, it, vi } from "vitest";
import { journeyRouteKey, readTransportJourneys, writeTransportJourneys, type TransportJourney } from "./transportJourneyStorage";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    clear() { values.clear(); },
    getItem(key) { return values.get(key) ?? null; },
    key(index) { return [...values.keys()][index] ?? null; },
    removeItem(key) { values.delete(key); },
    setItem(key, value) { values.set(key, String(value)); },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("transport journey workspace storage", () => {
  it("keeps a transport route separate from an unrelated itinerary route", () => {
    expect(journeyRouteKey("Jammu", "Tokyo", "2026-12-04")).not.toBe(journeyRouteKey("Jammu", "Jaipur", "2026-10-16"));
    expect(journeyRouteKey(" Jammu ", "TOKYO", "2026-12-04")).toBe(journeyRouteKey("jammu", "Tokyo", "2026-12-04"));
  });

  it("persists transport workspaces independently from the trip draft", () => {
    const localStorage = memoryStorage();
    vi.stubGlobal("window", { localStorage });
    const journey: TransportJourney = {
      id: "transport-j1",
      origin: "Jammu",
      destination: "Tokyo",
      travelDate: "2026-12-04",
      transportLegs: [],
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };
    expect(writeTransportJourneys([journey])).toBe(true);
    expect(readTransportJourneys()).toEqual([journey]);
    expect(localStorage.getItem("tripsforge:trip-draft:v1")).toBeNull();
  });

  it("ignores malformed workspace storage", () => {
    const localStorage = memoryStorage();
    vi.stubGlobal("window", { localStorage });
    localStorage.setItem("tripsforge:transport-journeys:v1", "{broken");
    expect(readTransportJourneys()).toEqual([]);
  });
});
