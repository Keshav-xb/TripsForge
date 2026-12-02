import type { ForgedTrip, PlanInputs } from "./tripData";

const STORAGE_KEY = "tripsforge:trip-draft:v2";
const LEGACY_STORAGE_KEY = "tripsforge:trip-draft:v1";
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

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPoint(value: unknown): boolean {
  return isRecord(value) && finiteNumber(value.lat) && finiteNumber(value.lng)
    && Math.abs(value.lat) <= 90 && Math.abs(value.lng) <= 180;
}

function isPlan(value: unknown): value is PlanInputs {
  if (!isRecord(value)) return false;
  return typeof value.destination === "string"
    && typeof value.startLocation === "string"
    && typeof value.startDate === "string"
    && typeof value.endDate === "string"
    && finiteNumber(value.adults) && value.adults >= 1
    && finiteNumber(value.children) && value.children >= 0
    && finiteNumber(value.budget) && value.budget >= 0
    && typeof value.currency === "string"
    && ["Budget", "Balanced", "Premium"].includes(String(value.budgetLevel))
    && ["Relaxed", "Balanced", "Packed"].includes(String(value.travelStyle))
    && Array.isArray(value.interests)
    && (value.destinationLocation === undefined || isPoint(value.destinationLocation))
    && (value.startLocationPoint === undefined || isPoint(value.startLocationPoint));
}

function isTrip(value: unknown): value is ForgedTrip {
  if (!isRecord(value) || !isRecord(value.destination) || !isRecord(value.budget)) return false;
  const destination = value.destination;
  const budget = value.budget;
  const budgetFields = ["transportation", "hotels", "food", "activities", "miscellaneous", "total"];
  const daysValid = Array.isArray(value.days) && value.days.every(day =>
    isRecord(day) && finiteNumber(day.day) && typeof day.title === "string"
    && typeof day.subtitle === "string" && Array.isArray(day.activities)
    && day.activities.every(activity => isRecord(activity)
      && typeof activity.id === "string" && typeof activity.title === "string"
      && typeof activity.description === "string" && typeof activity.time === "string"),
  );
  return typeof destination.name === "string"
    && isPoint(destination.location)
    && isPlan(value.plan)
    && daysValid
    && budgetFields.every(field => finiteNumber(budget[field]))
    && finiteNumber(value.totalDistance)
    && typeof value.travelTime === "string"
    && finiteNumber(value.score)
    && (value.transportLegs === undefined || Array.isArray(value.transportLegs));
}

function isLegacyAutoJaipurDraft(parsed: unknown): boolean {
  if (!isRecord(parsed) || !isRecord(parsed.plan) || !isRecord(parsed.trip)) return false;
  const plan = parsed.plan;
  const trip = parsed.trip;
  const destination = trip.destination;
  if (!isRecord(destination)) return false;
  return plan.destination === "Jaipur"
    && plan.startLocation === "Delhi"
    && plan.startDate === "2026-10-16"
    && plan.endDate === "2026-10-19"
    && plan.adults === 2
    && plan.children === 0
    && plan.budget === 20000
    && destination.name === "Jaipur"
    && Array.isArray(trip.days)
    && trip.days.length > 0;
}

/** Restore a locally saved draft. Malformed or inaccessible browser storage is ignored safely. */
export function readTripDraft(): Pick<TripDraft, "plan" | "trip"> | null {
  const storage = browserStorage();
  if (!storage) return null;
  try {
    // Discard v1 drafts: that version could auto-create a Jaipur starter trip.
    // Never migrate it into a user's new workspace.
    storage.removeItem(LEGACY_STORAGE_KEY);
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw || raw.length > MAX_STORAGE_CHARS) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isLegacyAutoJaipurDraft(parsed)) {
      // Remove the old prefilled demo itinerary from existing browser profiles.
      storage.removeItem(STORAGE_KEY);
      return null;
    }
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
    storage?.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // A blocked storage API should never prevent trip planning.
  }
}
