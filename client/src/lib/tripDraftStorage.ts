import type { ForgedTrip, PlanInputs } from "./tripData";

const STORAGE_KEY = "tripsforge:trip-draft:v1";
const MAX_STORAGE_CHARS = 1_000_000;

type TripDraft = {
  version: 1;
  savedAt: string;
  plan: PlanInputs;
  trip: ForgedTrip;
};

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPlan(value: unknown): value is PlanInputs {
  if (!isRecord(value)) return false;
  return typeof value.destination === "string"
    && typeof value.startLocation === "string"
    && typeof value.startDate === "string"
    && typeof value.endDate === "string"
    && typeof value.adults === "number"
    && typeof value.children === "number"
    && typeof value.budget === "number"
    && typeof value.currency === "string"
    && Array.isArray(value.interests);
}

function isTrip(value: unknown): value is ForgedTrip {
  if (!isRecord(value) || !isRecord(value.destination) || !isRecord(value.budget)) return false;
  return typeof value.destination.name === "string"
    && isPlan(value.plan)
    && Array.isArray(value.days)
    && typeof value.budget.total === "number"
    && typeof value.score === "number";
}

/** Restore a locally saved draft. Malformed or inaccessible browser storage is ignored safely. */
export function readTripDraft(): Pick<TripDraft, "plan" | "trip"> | null {
  const storage = browserStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw || raw.length > MAX_STORAGE_CHARS) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !isPlan(parsed.plan) || !isTrip(parsed.trip)) return null;
    return { plan: parsed.plan, trip: parsed.trip };
  } catch {
    return null;
  }
}

/** Save only the current browser's draft. This is not cloud sync or a booking record. */
export function writeTripDraft(plan: PlanInputs, trip: ForgedTrip): boolean {
  const storage = browserStorage();
  if (!storage) return false;
  try {
    const serialized = JSON.stringify({ version: 1, savedAt: new Date().toISOString(), plan, trip } satisfies TripDraft);
    if (serialized.length > MAX_STORAGE_CHARS) return false;
    storage.setItem(STORAGE_KEY, serialized);
    return true;
  } catch {
    // Storage may be disabled, full, or blocked by browser privacy settings.
    return false;
  }
}

export function clearTripDraft(): void {
  const storage = browserStorage();
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // A blocked storage API should never prevent trip planning.
  }
}
