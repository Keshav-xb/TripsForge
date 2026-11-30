import { buildJourneyOptions, type JourneyCandidateLeg, type JourneyPriority } from "../../../server/lib/transport/journeyGraph";

type Research = {
  origin: string;
  destination: string;
  travelDate?: string;
  retrievedAt?: string;
  road?: { status: string; durationMinutes?: number; provider: string } | null;
  trainAvailability?: { status: string; provider: string; retrievedAt?: string; trains?: Array<{ trainNumber: string; trainName: string; departureTime?: string; arrivalTime?: string; durationMinutes?: number }> };
};
type SearchData = {
  status?: string;
  provider?: string;
  checkedAt?: string;
  originCode?: string;
  destinationCode?: string;
  offers?: Array<Record<string, unknown>>;
};

const FLIGHT_SNAPSHOT_TTL_MS = 5 * 60 * 1000;
const ROAD_ESTIMATE_TTL_MS = 24 * 60 * 60 * 1000;
const SCHEDULE_SNAPSHOT_TTL_MS = 24 * 60 * 60 * 1000;

function isFreshSnapshot(value: string | undefined, now: number, ttlMs: number): boolean {
  if (!value || !/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && timestamp <= now && now - timestamp <= ttlMs;
}

const node = (value: string) => `city:${value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
const countryFromLabel = (value: string) => value.split(",").map(part => part.trim()).filter(Boolean).at(-1)?.toLowerCase() ?? "";
const ISLAND_COUNTRIES_WITHOUT_ROAD_CONTINUITY = new Set([
  "japan", "united kingdom", "uk", "great britain", "ireland", "australia", "new zealand",
  "sri lanka", "indonesia", "philippines", "singapore", "iceland", "malta", "cyprus",
  "taiwan", "madagascar", "cuba", "jamaica", "haiti", "dominican republic", "fiji",
]);
export function isRoadEstimateGeographicallyCompatible(origin: string, destination: string): boolean {
  const originCountry = countryFromLabel(origin);
  const destinationCountry = countryFromLabel(destination);
  if (!originCountry || !destinationCountry || originCountry === destinationCountry) return true;
  // OSRM's global road graph can return a long route through disconnected
  // networks or an implicit sea crossing. Without a separately verified ferry
  // leg, don't present such a route as a drivable end-to-end journey.
  return !ISLAND_COUNTRIES_WITHOUT_ROAD_CONTINUITY.has(originCountry)
    && !ISLAND_COUNTRIES_WITHOUT_ROAD_CONTINUITY.has(destinationCountry);
}
function stopMatchesCity(stop: unknown, city: string): boolean {
  if (typeof stop !== "string" || !stop.trim() || !city.trim()) return false;
  const normalize = (value: string) => value.normalize("NFKD").toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  // Location pickers often provide "City, State, Country". Match the city,
  // not the entire administrative address, against the GTFS stop name.
  const cityLabel = city.split(",")[0].trim();
  const stopName = normalize(stop);
  const cityName = normalize(cityLabel);
  if (!cityName) return false;
  const aliases: Record<string, string[]> = {
    "delhi": ["new delhi"],
    "new delhi": ["delhi"],
    "mumbai": ["bombay"],
    "bombay": ["mumbai"],
    "kolkata": ["calcutta"],
    "calcutta": ["kolkata"],
    "chennai": ["madras"],
    "madras": ["chennai"],
    "bengaluru": ["bangalore"],
    "bangalore": ["bengaluru"],
  };
  const candidates = [cityName, ...(aliases[cityName] ?? [])];
  return candidates.some(candidate => (" " + stopName + " ").includes(" " + candidate + " "));
}
// RailCore timetable clock values are local to Indian rail services (IST, UTC+05:30).
// Only strict clock values and a validated date are converted; unknown formats stay unknown.
function railTimeToTimestamp(value: string | undefined, travelDate: string | undefined): string | undefined {
  if (!value || !travelDate || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) return undefined;
  const date = new Date(`${travelDate}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== travelDate) return undefined;
  const match = /^(?:([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?)$/.exec(value.trim());
  if (!match) return undefined;
  return `${travelDate}T${match[1]}:${match[2]}:${match[3] ?? "00"}+05:30`;
}

function railArrivalTimestamp(arrivalTime: string | undefined, departureTime: string | undefined, travelDate: string | undefined): string | undefined {
  const arrival = railTimeToTimestamp(arrivalTime, travelDate);
  const departure = railTimeToTimestamp(departureTime, travelDate);
  if (!arrival || !departure || Date.parse(arrival) > Date.parse(departure)) return arrival;
  // Rail services may arrive after midnight; the provider supplies the departure date.
  return new Date(Date.parse(arrival) + 24 * 60 * 60 * 1000).toISOString();
}

export function createJourneyOptions(input: {
  research: Research;
  flights?: SearchData;
  buses?: SearchData;
  priority?: JourneyPriority;
  now?: number;
}) {
  const { research, flights, buses } = input;
  const now = input.now ?? Date.now();
  const originNode = node(research.origin);
  const destinationNode = node(research.destination);
  const legs: JourneyCandidateLeg[] = [];

  if (research.road?.status === "route_found" && isRoadEstimateGeographicallyCompatible(research.origin, research.destination) && Number.isFinite(research.road.durationMinutes)
    && isFreshSnapshot(research.retrievedAt, now, ROAD_ESTIMATE_TTL_MS)) {
    legs.push({
      id: "road-osrm-estimate",
      fromNode: originNode, toNode: destinationNode, mode: "car",
      fromLabel: research.origin, toLabel: research.destination,
      durationMinutes: research.road.durationMinutes,
      provider: research.road.provider, evidence: "route_estimate",
    });
  }

  if (research.trainAvailability?.status === "offers_found"
    && isFreshSnapshot(research.trainAvailability.retrievedAt ?? research.retrievedAt, now, SCHEDULE_SNAPSHOT_TTL_MS)) {
    for (const train of research.trainAvailability.trains ?? []) {
      legs.push({
        id: `train-${train.trainNumber}`,
        fromNode: originNode, toNode: destinationNode, mode: "train",
        fromLabel: research.origin, toLabel: research.destination,
        ...(railTimeToTimestamp(train.departureTime, research.travelDate) ? { departureAt: railTimeToTimestamp(train.departureTime, research.travelDate) } : {}),
        ...(railArrivalTimestamp(train.arrivalTime, train.departureTime, research.travelDate) ? { arrivalAt: railArrivalTimestamp(train.arrivalTime, train.departureTime, research.travelDate) } : {}),
        ...(Number.isFinite(train.durationMinutes) ? { durationMinutes: train.durationMinutes } : {}),
        provider: research.trainAvailability.provider, evidence: "provider_schedule",
      });
    }
  }

  if (buses?.status === "offers_found"
    && isFreshSnapshot(buses.checkedAt ?? research.retrievedAt, now, SCHEDULE_SNAPSHOT_TTL_MS)) {
    (buses.offers ?? []).forEach((offer, index) => {
      // A provider's stop names are not proof that the requested city pair is
      // served. Keep the offer out unless both endpoints identify the query cities.
      if (!stopMatchesCity(offer.fromStop, research.origin)
        || !stopMatchesCity(offer.toStop, research.destination)) return;
      legs.push({
        id: `bus-${String(offer.feedId ?? "feed")}-${String(offer.route ?? "route")}-${String(offer.departureTime ?? index)}`,
        fromNode: originNode, toNode: destinationNode, mode: "bus",
        fromLabel: String(offer.fromStop ?? research.origin),
        toLabel: String(offer.toStop ?? research.destination),
        provider: String(buses.provider ?? "Public GTFS"), evidence: "provider_schedule",
      });
    });
  }

  if (flights?.status === "offers_found" && isFreshSnapshot(flights.checkedAt, now, FLIGHT_SNAPSHOT_TTL_MS)) {
    (flights.offers ?? []).forEach((offer, index) => {
      // This builder represents only endpoint-to-endpoint direct options.
      // Multi-segment flight itineraries are handled by the normalized gateway
      // graph, which preserves each airport, timestamp and connection.
      if (Array.isArray(offer.segments) && offer.segments.length > 1) return;
      const rawAmount = offer.amount;
      const amountText = typeof rawAmount === "string" ? rawAmount.trim() : rawAmount;
      const amount = rawAmount !== null && rawAmount !== undefined && amountText !== ""
        ? Number(amountText)
        : Number.NaN;
      const duration = Number(offer.totalDurationMinutes);
      legs.push({
        id: String(offer.id ?? `flight-${index}`),
        fromNode: originNode,
        toNode: destinationNode,
        mode: "flight", fromLabel: research.origin, toLabel: research.destination,
        ...(Number.isFinite(duration) && duration > 0 ? { durationMinutes: duration } : {}),
        ...(Number.isFinite(amount) && amount >= 0 ? { price: amount, currency: String(offer.currency ?? "") } : {}),
        provider: String(flights.provider ?? "Flight provider"), evidence: "provider_offer",
      });
    });
  }

  // Only the requested endpoints are shared across these providers. Transfer
  // nodes and timezone-aware timestamps are not yet exposed consistently, so
  // the engine intentionally returns verified direct options only for now.
  return buildJourneyOptions({
    legs, originNode, destinationNode,
    priority: input.priority ?? "balanced",
    maxLegs: 1, maxOptions: 30,
  });
}
