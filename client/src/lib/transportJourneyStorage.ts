import type { TransportLeg } from "./transportLegs";

export type TransportJourney = {
  id: string;
  origin: string;
  destination: string;
  travelDate: string;
  transportLegs: TransportLeg[];
  createdAt: string;
  updatedAt: string;
};

const STORAGE_KEY = "tripsforge:transport-journeys:v1";
const MAX_STORAGE_CHARS = 1_000_000;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validJourney(value: unknown): value is TransportJourney {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && typeof value.origin === "string"
    && typeof value.destination === "string"
    && typeof value.travelDate === "string"
    && Array.isArray(value.transportLegs)
    && typeof value.createdAt === "string"
    && typeof value.updatedAt === "string";
}

export function readTransportJourneys(): TransportJourney[] {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw || raw.length > MAX_STORAGE_CHARS) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(validJourney).slice(-50) : [];
  } catch {
    return [];
  }
}

export function writeTransportJourneys(journeys: TransportJourney[]): boolean {
  try {
    const target = storage();
    if (!target) return false;
    const serialized = JSON.stringify(journeys.slice(-50));
    if (serialized.length > MAX_STORAGE_CHARS) return false;
    target.setItem(STORAGE_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

export function journeyRouteKey(origin: string, destination: string, travelDate: string): string {
  return [origin, destination, travelDate].map(value => value.trim().toLocaleLowerCase().replace(/\\s+/g, " ")).join("|");
}
