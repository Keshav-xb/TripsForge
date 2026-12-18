import { afterEach, describe, expect, it, vi } from "vitest";
import { clearTripDraft, readTripDraft, writeTripDraft } from "./tripDraftStorage";
import { buildTrip, defaultPlan, getDestination } from "./tripData";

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

describe("local trip draft persistence", () => {
  it("restores a saved draft after provider remount", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    const plan = { ...defaultPlan, destination: "Goa", startLocation: "Mumbai", startDate: "2026-12-10", endDate: "2026-12-13", budget: 25000 };
    const trip = buildTrip(plan);
    expect(writeTripDraft(plan, trip)).toBe(true);
    expect(readTripDraft()).toEqual({ plan, trip });
  });

  it("removes the old automatic Jaipur draft from existing browser profiles", () => {
    const storage = memoryStorage();
    vi.stubGlobal("window", { localStorage: storage });
    const legacyPlan = { ...defaultPlan, destination: "Jaipur", startLocation: "Delhi", startDate: "2026-10-16", endDate: "2026-10-19", adults: 2, budget: 20000, interests: ["History", "Food", "Architecture"] };
    storage.setItem("tripsforge:trip-draft:v1", JSON.stringify({ version: 1, plan: legacyPlan, trip: buildTrip(legacyPlan) }));
    expect(readTripDraft()).toBeNull();
    expect(storage.getItem("tripsforge:trip-draft:v1")).toBeNull();
  });

  it("ignores malformed or incompatible stored drafts", () => {
    const storage = memoryStorage();
    vi.stubGlobal("window", { localStorage: storage });
    storage.setItem("tripsforge:trip-draft:v2", "{broken");
    expect(readTripDraft()).toBeNull();
    storage.setItem("tripsforge:trip-draft:v2", JSON.stringify({ version: 2 }));
    expect(readTripDraft()).toBeNull();
  });

  it("starts with no destination while retaining curated destination data", () => {
    expect(defaultPlan.destination).toBe("");
    expect(defaultPlan.startLocation).toBe("");
    const emptyTrip = buildTrip(defaultPlan);
    expect(emptyTrip.destination.name).toBe("");
    expect(emptyTrip.days).toHaveLength(0);
    expect(getDestination("Tokyo").name).toBe("Tokyo");
    expect(getDestination("Tokyo").activities.length).toBeGreaterThan(0);
  });

  it("clears the local draft", () => {
    const storage = memoryStorage();
    vi.stubGlobal("window", { localStorage: storage });
    const plan = { ...defaultPlan, destination: "Goa", startLocation: "Mumbai", startDate: "2026-12-10", endDate: "2026-12-13", budget: 25000 };
    writeTripDraft(plan, buildTrip(plan));
    clearTripDraft();
    expect(readTripDraft()).toBeNull();
  });
});
