import { afterEach, describe, expect, it, vi } from "vitest";
import { clearTripDraft, readTripDraft, writeTripDraft } from "./tripDraftStorage";
import { buildTrip, defaultPlan } from "./tripData";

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
    const trip = buildTrip(defaultPlan);
    expect(writeTripDraft(defaultPlan, trip)).toBe(true);
    expect(readTripDraft()).toEqual({ plan: defaultPlan, trip });
  });

  it("ignores malformed or incompatible stored drafts", () => {
    const storage = memoryStorage();
    vi.stubGlobal("window", { localStorage: storage });
    storage.setItem("tripsforge:trip-draft:v1", "{broken");
    expect(readTripDraft()).toBeNull();
    storage.setItem("tripsforge:trip-draft:v1", JSON.stringify({ version: 2 }));
    expect(readTripDraft()).toBeNull();
  });

  it("clears the local draft", () => {
    const storage = memoryStorage();
    vi.stubGlobal("window", { localStorage: storage });
    writeTripDraft(defaultPlan, buildTrip(defaultPlan));
    clearTripDraft();
    expect(readTripDraft()).toBeNull();
  });
});
