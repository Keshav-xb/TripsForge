import type { RouteResearchResult, TransportResearchMode } from "./routeResearch";

type ProviderStatus = "offers_found" | "no_service_found" | "provider_not_configured" | "lookup_unavailable";
type TrainEvidence = {
  status: ProviderStatus;
  provider: string;
  trains: Array<{ trainNumber: string; trainName: string; departureTime?: string; arrivalTime?: string; durationMinutes?: number }>;
  disclaimer?: string;
  message?: string;
};
type ModeEvidence = { status: ProviderStatus; provider: string; count?: number; message?: string };
export type TravelIntelligenceInput = RouteResearchResult & {
  trainAvailability?: TrainEvidence;
  providerEvidence?: Partial<Record<"flight" | "bus", ModeEvidence>>;
};

const modes: TransportResearchMode[] = ["flight", "train", "bus", "car", "ferry"];
const modeStatuses = [
  "road_route_found", "road_route_not_returned", "road_lookup_unavailable",
  "infrastructure_at_both_ends", "infrastructure_partial", "no_infrastructure_found", "not_checked",
];
const providerStatuses: ProviderStatus[] = ["offers_found", "no_service_found", "provider_not_configured", "lookup_unavailable"];

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function boundedText(value: unknown, min: number, max: number): value is string {
  return typeof value === "string" && value.trim().length >= min && value.length <= max;
}
function count(value: unknown, max = 10000): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max;
}
function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function validRoad(value: unknown): boolean {
  if (value === null) return true;
  if (!record(value) || !boundedText(value.provider, 1, 120)) return false;
  if (value.status === "route_found") return count(value.distanceKm) && count(value.durationMinutes);
  if (value.status === "no_route_returned") return true;
  return value.status === "unavailable" && boundedText(value.reason, 1, 500);
}
function validInfrastructure(value: unknown): boolean {
  return record(value) && modes.includes(value.kind as TransportResearchMode)
    && count(value.originCount, 1000) && count(value.destinationCount, 1000)
    && Array.isArray(value.originExamples) && value.originExamples.length <= 5
    && value.originExamples.every(item => boundedText(item, 1, 120))
    && Array.isArray(value.destinationExamples) && value.destinationExamples.length <= 5
    && value.destinationExamples.every(item => boundedText(item, 1, 120))
    && typeof value.checked === "boolean"
    && (value.reason === undefined || boundedText(value.reason, 1, 500))
    && (value.provider === undefined || boundedText(value.provider, 1, 120));
}
function validMode(value: unknown): boolean {
  return record(value) && modes.includes(value.mode as TransportResearchMode)
    && modeStatuses.includes(String(value.status))
    && boundedText(value.evidence, 1, 1000)
    && value.serviceStatus === "unverified" && value.bookingStatus === "not_connected";
}
function validProviderEvidence(value: unknown): boolean {
  if (!record(value)) return false;
  return (["flight", "bus"] as const).every(mode => {
    const item = value[mode];
    return item === undefined || (record(item) && providerStatuses.includes(item.status as ProviderStatus)
      && boundedText(item.provider, 1, 120)
      && (item.count === undefined || count(item.count, 1000))
      && (item.message === undefined || boundedText(item.message, 1, 1000)));
  });
}
function validTrainEvidence(value: unknown): boolean {
  if (!record(value) || !providerStatuses.includes(value.status as ProviderStatus)
    || !boundedText(value.provider, 1, 120) || !Array.isArray(value.trains) || value.trains.length > 100) return false;
  return value.trains.every(train => record(train)
    && boundedText(train.trainNumber, 1, 30) && boundedText(train.trainName, 1, 160)
    && (train.departureTime === undefined || boundedText(train.departureTime, 1, 30))
    && (train.arrivalTime === undefined || boundedText(train.arrivalTime, 1, 30))
    && (train.durationMinutes === undefined || count(train.durationMinutes, 100000))
  ) && (value.disclaimer === undefined || boundedText(value.disclaimer, 1, 1000))
    && (value.message === undefined || boundedText(value.message, 1, 1000));
}

/** Bounds and validates client-supplied evidence before it reaches the report builder. */
export function isTravelIntelligenceInput(value: unknown): value is TravelIntelligenceInput {
  if (!record(value)
    || !boundedText(value.provider, 1, 120)
    || !boundedText(value.retrievedAt, 1, 60) || Number.isNaN(Date.parse(value.retrievedAt))
    || !boundedText(value.origin, 2, 180) || !boundedText(value.destination, 2, 180)
    || !validDate(value.travelDate) || !validRoad(value.road)
    || !Array.isArray(value.infrastructure) || value.infrastructure.length > 5
    || !value.infrastructure.every(validInfrastructure)
    || !Array.isArray(value.modes) || value.modes.length > 5
    || !value.modes.every(validMode)
    || !Array.isArray(value.limitations) || value.limitations.length > 12
    || !value.limitations.every(item => boundedText(item, 1, 500))) return false;
  return (value.trainAvailability === undefined || validTrainEvidence(value.trainAvailability))
    && (value.providerEvidence === undefined || validProviderEvidence(value.providerEvidence));
}
