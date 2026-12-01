import { resolveAirportCode, searchSerpApiFlights } from "./serpApiFlights.js";
import { searchIndianTrains } from "./railAvailability.js";
import { searchPublicBuses } from "../publicBus.js";
import { discoverScheduledFlightHubs, distanceKm, resolveAirportCoordinates, type TransportGateway } from "./gatewayDiscovery.js";
import { normalizePublicBusResult, normalizeRailSearchResult, normalizeSerpApiFlightResult } from "./providerAdapters.js";
import { isLegFresh, validateNormalizedLeg, type ProviderResult, type NormalizedServiceLeg } from "./providerContract.js";
import { buildNormalizedJourneyGraph } from "./normalizedJourneyGraph.js";
import { buildJourneyOptions, type JourneyCandidateLeg } from "./journeyGraph.js";
import type { JourneyOption } from "./journeyGraph.js";

type Point = { lat: number; lng: number };

function countryFromRouteLabel(label: string): string | undefined {
  const parts = label.split(",").map(part => part.trim()).filter(Boolean);
  if (parts.length < 2) return undefined;
  const raw = parts[parts.length - 1].toLowerCase().replace(/\./g, "");
  const twoPartSuffix = parts.slice(-2).join(", ").toLowerCase().replace(/\./g, "");
  const aliases: Record<string, string> = {
    "usa": "united states", "us": "united states", "united states of america": "united states",
    "uk": "united kingdom", "gb": "united kingdom", "great britain": "united kingdom", "england": "united kingdom",
    "uae": "united arab emirates", "ae": "united arab emirates", "turkiye": "turkey", "türkiye": "turkey",
    "in": "india", "ind": "india",
    "republic of korea": "south korea", "korea, republic of": "south korea",
  };
  const suffixAlias = aliases[twoPartSuffix] ?? aliases[raw] ?? raw;
  return ISO_COUNTRY_NAME_BY_CODE[suffixAlias.toUpperCase()] ?? suffixAlias;
}

const COUNTRY_CODE_BY_NAME: Record<string, string> = {
  "india":"IN","japan":"JP","united states":"US","united kingdom":"GB","canada":"CA","australia":"AU",
  "new zealand":"NZ","singapore":"SG","malaysia":"MY","thailand":"TH","indonesia":"ID","vietnam":"VN",
  "south korea":"KR","north korea":"KP","china":"CN","taiwan":"TW","hong kong":"HK","nepal":"NP",
  "bhutan":"BT","bangladesh":"BD","pakistan":"PK","sri lanka":"LK","united arab emirates":"AE",
  "qatar":"QA","saudi arabia":"SA","turkey":"TR","france":"FR","germany":"DE","italy":"IT",
  "spain":"ES","netherlands":"NL","switzerland":"CH","austria":"AT","greece":"GR","portugal":"PT",
  "ireland":"IE","sweden":"SE","norway":"NO","denmark":"DK","finland":"FI","iceland":"IS",
  "poland":"PL","czechia":"CZ","brazil":"BR","mexico":"MX","argentina":"AR","south africa":"ZA",
  "egypt":"EG","morocco":"MA","kenya":"KE","nigeria":"NG","ethiopia":"ET","russia":"RU",
  "ukraine":"UA","israel":"IL","jordan":"JO","oman":"OM","kuwait":"KW","bahrain":"BH",
};

const ISO_COUNTRY_NAME_BY_CODE: Record<string, string> = Object.fromEntries(
  Object.entries(COUNTRY_CODE_BY_NAME).map(([name, code]) => [code, name]),
);

function inferEndpointCountryCode(label: string, gateways: TransportGateway[]): string | undefined {
  const normalizedCountry = countryFromRouteLabel(label);
  const mapped = normalizedCountry ? COUNTRY_CODE_BY_NAME[normalizedCountry] : undefined;
  if (mapped) return mapped;
  // If the country name is not in the compact alias map, infer from the closest
  // airport in the endpoint's own discovery radius, never from the other endpoint.
  return gateways.filter(item => item.mode === "flight" && item.countryCode)
    .sort((a, b) => a.distanceKm - b.distanceKm)[0]?.countryCode;
}

/** The configured rail and public-bus adapters currently provide Indian local transit data only. */
export function supportsLocalTransitProviders(originLabel: string, destinationLabel: string): boolean {
  return countryFromRouteLabel(originLabel) === "india"
    && countryFromRouteLabel(destinationLabel) === "india";
}

export function isCrossCountryRoute(originLabel: string, destinationLabel: string): boolean {
  const originCountry = countryFromRouteLabel(originLabel);
  const destinationCountry = countryFromRouteLabel(destinationLabel);
  return Boolean(originCountry && destinationCountry && originCountry !== destinationCountry);
}

/** Add a coded endpoint airport only when its actual airport coordinates are known. */
export function createCityAirportGatewayFallback(
  gateways: TransportGateway[],
  label: string,
  point: Point,
  iataCode: string,
  airportCoordinates?: Point,
): TransportGateway[] {
  if (gateways.some(item => item.mode === "flight" && item.iataCode)) return gateways;
  if (!airportCoordinates || !Number.isFinite(airportCoordinates.lat) || !Number.isFinite(airportCoordinates.lng)) return gateways;
  const distance = distanceKm(point, airportCoordinates);
  if (!Number.isFinite(distance)) return gateways;
  return [...gateways, {
    id: `fallback-city-airport-${iataCode}`, name: `${label} airport`, mode: "flight",
    lat: airportCoordinates.lat, lng: airportCoordinates.lng, distanceKm: Math.round(distance * 10) / 10, iataCode,
    source: "BuiltInAirportFallback",
  }];
}

export async function ensureCityAirportGateway(gateways: TransportGateway[], label: string, point: Point): Promise<TransportGateway[]> {
  if (gateways.some(item => item.mode === "flight" && item.iataCode)) return gateways;
  let iataCode: string;
  try { iataCode = resolveAirportCode(label); } catch { return gateways; }
  const airportCoordinates = await resolveAirportCoordinates(iataCode);
  return createCityAirportGatewayFallback(gateways, label, point, iataCode, airportCoordinates);
}

export function filterGatewaysToCountry(items: TransportGateway[], countryCode?: string): TransportGateway[] {
  // When the selected endpoint country is known, unknown-country and cross-border
  // gateways are unsafe candidates. Do not silently substitute them.
  return countryCode ? items.filter(item => item.countryCode === countryCode) : items;
}

/** True only when a provider's first flight segment departs on the selected local date. */
export function nextFlightSearchDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error("INVALID_FLIGHT_DATE");
  }
  parsed.setUTCDate(parsed.getUTCDate() + 1);
  return parsed.toISOString().slice(0, 10);
}

export function isFlightDepartureOnDate(departure: string | undefined, travelDate: string): boolean {
  return Boolean(departure && (departure.startsWith(`${travelDate} `) || departure.startsWith(`${travelDate}T`)));
}
export type GatewaySearchResult = {
  mode: "flight" | "train" | "bus";
  displayCandidate: boolean;
  searchedDate: string;
  originGateway: TransportGateway;
  destinationGateway: TransportGateway;
  serviceProvider: string;
  status: "offers_found" | "no_service_found" | "provider_unavailable";
  serviceCount: number;
  services: Array<Record<string, unknown>>;
  serviceOptions: JourneyOption[];
  serviceGraphDiagnostics?: { invalid: number; impossibleConnection: number; unsupportedConnection: number };
  normalizedProviderResult?: ProviderResult<NormalizedServiceLeg>;
  access: {
    origin: { status: "route_found" | "unavailable"; distanceKm?: number; durationMinutes?: number };
    destination: { status: "route_found" | "unavailable"; distanceKm?: number; durationMinutes?: number };
  };
  connectionAssessment: "access_routes_found_timing_unverified" | "access_route_incomplete" | "service_not_found";
  caveat: string;
};

export function buildGatewayServiceGraph(result?: ProviderResult<NormalizedServiceLeg>, now = Date.now()) {
  if (!result || result.status !== "results" || result.items.length === 0) {
    return { serviceOptions: [] as JourneyOption[], serviceGraphDiagnostics: { invalid: 0, impossibleConnection: 0, unsupportedConnection: 0 } };
  }

  // Each live flight offer has its own fare and itinerary identity. Build a graph
  // per source reference so segments from separate offers can never be stitched
  // into a synthetic journey, while preserving every distinct provider option.
  const offerGroups = new Map<string, NormalizedServiceLeg[]>();
  for (const item of result.items) {
    const key = item.sourceReference?.trim() || item.id;
    const group = offerGroups.get(key) ?? [];
    group.push(item);
    offerGroups.set(key, group);
  }

  const serviceOptions: JourneyOption[] = [];
  const serviceGraphDiagnostics = { invalid: 0, impossibleConnection: 0, unsupportedConnection: 0 };
  for (const items of Array.from(offerGroups.values())) {
    const originNode = items[0]?.fromNodeId;
    const destinationNode = items[items.length - 1]?.toNodeId;
    if (!originNode || !destinationNode || originNode === destinationNode) {
      serviceGraphDiagnostics.invalid += items.length;
      continue;
    }
    const built = buildNormalizedJourneyGraph({
      providerResults: [{ ...result, status: "results", items }],
      originNode,
      destinationNode,
      maxLegs: 4,
      maxOptions: 20,
      now,
    });
    serviceOptions.push(...built.graph.options);
    serviceGraphDiagnostics.invalid += built.graph.discarded.invalid;
    serviceGraphDiagnostics.impossibleConnection += built.graph.discarded.impossibleConnection;
    serviceGraphDiagnostics.unsupportedConnection += built.graph.discarded.unsupportedConnection;
  }
  return { serviceOptions: serviceOptions.slice(0, 20), serviceGraphDiagnostics };
}


export type ProviderLegNetwork = {
  legs: JourneyCandidateLeg[];
  options: JourneyOption[];
  diagnostics: { invalid: number; impossibleConnection: number; unsupportedConnection: number };
};

/**
 * Build a connection network from independently returned, normalized provider
 * legs. Nodes are provider-stable IDs; names and geographic proximity are never
 * used to join legs. Connection options require actual timestamps and transfer
 * buffers. Each leg's fare is kept only when its own provider supplied it.
 */
export function buildProviderLegNetwork(input: {
  providerResults: ProviderResult<NormalizedServiceLeg>[];
  originNodes: string[];
  destinationNodes: string[];
  maxLegs?: number;
  maxOptions?: number;
}): ProviderLegNetwork {
  const legs: JourneyCandidateLeg[] = [];
  for (const result of input.providerResults) {
    if (result.status !== "results") continue;
    for (const item of result.items) {
      if (item.evidence === "static_network" || !isLegFresh(item) || !validateNormalizedLeg(item).valid) continue;
      const evidence = item.evidence === "live_offer" ? "provider_offer"
        : item.evidence === "published_schedule" ? "provider_schedule" : "route_estimate";
      legs.push({
        id: item.id, fromNode: item.fromNodeId, toNode: item.toNodeId, mode: item.mode,
        fromLabel: item.fromLabel, toLabel: item.toLabel,
        ...(item.departureAt ? { departureAt: item.departureAt } : {}),
        ...(item.arrivalAt ? { arrivalAt: item.arrivalAt } : {}),
        ...(item.durationMinutes !== undefined ? { durationMinutes: item.durationMinutes } : {}),
        ...(item.price !== undefined ? { price: item.price, currency: item.currency } : {}),
        provider: item.provider, evidence,
        ...(item.bookingUrl ? { bookingUrl: item.bookingUrl } : {}),
      });
    }
  }
  const options: JourneyOption[] = [];
  const diagnostics = { invalid: 0, impossibleConnection: 0, unsupportedConnection: 0 };
  const uniqueOptions = new Map<string, JourneyOption>();
  for (const originNode of Array.from(new Set(input.originNodes))) {
    for (const destinationNode of Array.from(new Set(input.destinationNodes))) {
      if (originNode === destinationNode) continue;
      const built = buildJourneyOptions({
        legs, originNode, destinationNode, maxLegs: input.maxLegs ?? 3,
        maxOptions: input.maxOptions ?? 30,
      });
      diagnostics.invalid += built.discarded.invalid;
      diagnostics.impossibleConnection += built.discarded.impossibleConnection;
      diagnostics.unsupportedConnection += built.discarded.unsupportedConnection;
      for (const option of built.options) uniqueOptions.set(option.id, option);
    }
  }
  options.push(...Array.from(uniqueOptions.values()));
  options.sort((a, b) => b.priorityScore - a.priorityScore || a.transferCount - b.transferCount);
  return { legs, options: options.slice(0, input.maxOptions ?? 30), diagnostics };
}

async function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("PROVIDER_TIMEOUT")), milliseconds);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function pendingOnwardTransit(gatewayName?: string) {
  return {
    coverage: "arrival_date_pending" as const,
    gatewayName,
    rail: null,
    bus: null,
    note: "Onward rail and bus timetables must be researched after selecting a flight itinerary, using its actual local arrival date and airport. The departure date is not a valid substitute.",
  };
}

export async function searchGatewayAreaAccess(input: {
  cityLabel: string;
  gatewayName: string;
  travelDate: string;
  countryCode?: string;
}) {
  if (input.countryCode !== "IN") {
    return {
      coverage: "not_supported" as const,
      gatewayName: input.gatewayName,
      rail: null,
      bus: null,
      note: "The configured rail and public-bus timetable adapters currently cover India only. This is not evidence that local services do not operate.",
    };
  }
  const [rail, bus] = await Promise.all([
    withTimeout(searchIndianTrains({ origin: input.cityLabel, destination: input.gatewayName, travelDate: input.travelDate }), 5500)
      .catch(() => ({ status: "lookup_unavailable" as const, provider: "RailCore", trains: [], message: "Rail timetable lookup timed out." })),
    withTimeout(searchPublicBuses({ origin: input.cityLabel, destination: input.gatewayName, travelDate: input.travelDate }), 5500)
      .catch(() => ({ status: "feed_not_available" as const, provider: "Public GTFS", offers: [], message: "Public-bus timetable lookup timed out." })),
  ]);
  return {
    coverage: "india_provider" as const,
    gatewayName: input.gatewayName,
    rail: {
      status: rail.status,
      provider: rail.provider,
      ...(rail.status === "offers_found" ? {
        fromStationCode: rail.originStationCode,
        toStationCode: rail.destinationStationCode,
        trains: rail.trains.slice(0, 3),
      } : { trains: [], message: "message" in rail ? rail.message : "No matching rail service was returned." }),
    },
    bus: {
      status: bus.status,
      provider: bus.provider,
      offers: bus.status === "offers_found" ? bus.offers.slice(0, 3) : [],
      ...("message" in bus ? { message: bus.message } : {}),
    },
    note: "These are provider-returned services to the gateway area. A station or bus stop to airport transfer must be checked separately; no door-to-airport connection is assumed.",
  };
}

export function isPlausibleRoadDistance(from: Point, to: Point, roadDistanceKm: number): boolean {
  const straightDistanceKm = distanceKm(from, to);
  return Number.isFinite(straightDistanceKm) && Number.isFinite(roadDistanceKm)
    && roadDistanceKm >= straightDistanceKm * 0.85
    && roadDistanceKm <= Math.max(straightDistanceKm * 3.5, straightDistanceKm + 250);
}

export function isPlausibleLocalRoadAccess(from: Point, to: Point, roadDistanceKm: number): boolean {
  return distanceKm(from, to) <= 650 && isPlausibleRoadDistance(from, to, roadDistanceKm);
}

async function roadAccess(from: Point, to: Point) {
  // This function is only for local first/last-mile access to an endpoint gateway.
  // A transfer airport in another country must never be treated as a road-access point.
  const straightDistanceKm = distanceKm(from, to);
  if (!Number.isFinite(straightDistanceKm) || straightDistanceKm > 650) {
    return { status: "unavailable" as const };
  }
  try {
    const url = new URL(`https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}`);
    url.searchParams.set("overview", "false");
    url.searchParams.set("steps", "false");
    const response = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!response.ok) throw new Error("OSRM_HTTP_ERROR");
    const body = await response.json() as { code?: string; routes?: Array<{ distance: number; duration: number }> };
    const route = body.routes?.[0];
    if (body.code !== "Ok" || !route || !Number.isFinite(route.distance) || !Number.isFinite(route.duration)) {
      return { status: "unavailable" as const };
    }
    const roadDistanceKm = route.distance / 1000;
    if (!isPlausibleLocalRoadAccess(from, to, roadDistanceKm)) return { status: "unavailable" as const };
    return { status: "route_found" as const, distanceKm: Math.round(roadDistanceKm * 10) / 10, durationMinutes: Math.round(route.duration / 60) };
  } catch {
    return { status: "unavailable" as const };
  }
}

/** Geographic midpoint on the great-circle path, including routes crossing the dateline. */
export function greatCircleMidpoint(a: Point, b: Point): Point {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const degrees = (value: number) => value * 180 / Math.PI;
  const lat1 = radians(a.lat), lon1 = radians(a.lng);
  const lat2 = radians(b.lat), lon2 = radians(b.lng);
  const bx = Math.cos(lat2) * Math.cos(lon2 - lon1);
  const by = Math.cos(lat2) * Math.sin(lon2 - lon1);
  const latitude = Math.atan2(
    Math.sin(lat1) + Math.sin(lat2),
    Math.sqrt((Math.cos(lat1) + bx) ** 2 + by ** 2),
  );
  const longitude = lon1 + Math.atan2(by, Math.cos(lat1) + bx);
  return { lat: degrees(latitude), lng: ((degrees(longitude) + 540) % 360) - 180 };
}

/** At most two transfer-leg searches: nearest coded endpoints through one selected route hub. */
export function buildFlightHubPairs(
  originGateways: TransportGateway[],
  destinationGateways: TransportGateway[],
  hubs: TransportGateway[],
): Array<{ from: TransportGateway; to: TransportGateway }> {
  const origin = selectGateways(originGateways, "flight").find(item => item.iataCode);
  const destination = selectGateways(destinationGateways, "flight").find(item => item.iataCode);
  if (!origin || !destination) return [];
  const excluded = new Set([origin.iataCode, destination.iataCode]);
  const majorHubCodes = new Set(["DEL", "BOM", "BLR", "HYD", "CCU", "DXB", "DOH", "AUH", "SIN", "HKG", "ICN", "IST", "FRA", "LHR", "BKK", "KUL", "TPE", "NRT", "YVR", "ORD", "JFK", "LAX"]);
  const longHaul = distanceKm(origin, destination) >= 1500;
  const directDistanceKm = distanceKm(origin, destination);
  // A hub must not create a wildly indirect route just because it is a major
  // airport. Keep candidates within a bounded geographic detour of the direct
  // endpoint distance; provider schedules still decide whether either leg runs.
  const maxDetourRatio = 2.2;
  const uniqueCandidates = Array.from(new Map(
    hubs.filter(item => {
      if (item.mode !== "flight" || !item.iataCode || excluded.has(item.iataCode)) return false;
      const firstLegKm = distanceKm(origin, item);
      const secondLegKm = distanceKm(item, destination);
      const detourRatio = (firstLegKm + secondLegKm) / directDistanceKm;
      return Number.isFinite(directDistanceKm) && directDistanceKm > 0
        && firstLegKm > 100 && secondLegKm > 100
        && Number.isFinite(detourRatio) && detourRatio <= maxDetourRatio;
    }).map(item => [item.iataCode!, item] as const),
  ).values());
  const selected = uniqueCandidates
    .sort((a, b) => {
      const aMajor = longHaul && majorHubCodes.has(a.iataCode ?? "") ? 1 : 0;
      const bMajor = longHaul && majorHubCodes.has(b.iataCode ?? "") ? 1 : 0;
      if (aMajor !== bMajor) return bMajor - aMajor;
      const aDetour = distanceKm(origin, a) + distanceKm(a, destination);
      const bDetour = distanceKm(origin, b) + distanceKm(b, destination);
      return aDetour - bDetour || a.distanceKm - b.distanceKm;
    }) .slice(0, 2);
  const pairs: Array<{ from: TransportGateway; to: TransportGateway }> = [];
  const seen = new Set<string>();
  const add = (from: TransportGateway, to: TransportGateway) => {
    if (!from.iataCode || !to.iataCode || from.iataCode === to.iataCode) return;
    const key = `${from.iataCode}:${to.iataCode}`;
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push({ from, to });
  };
  for (const hub of selected) add(origin, hub);
  for (const hub of selected) add(hub, destination);
  return pairs;
}

export function selectGateways(items: TransportGateway[], mode: TransportGateway["mode"]) {
  return items.filter(item => item.mode === mode)
    .sort((a, b) => {
      const airportBias = (item: TransportGateway) => mode === "flight"
        ? item.airportType === "large_airport" ? -100
          : item.airportType === "medium_airport" ? -35 : 0
        : 0;
      return a.distanceKm + airportBias(a) - b.distanceKm - airportBias(b)
        || a.distanceKm - b.distanceKm;
    })
    .slice(0, 4);
}

/** Keep only gateway searches that returned actual provider service evidence.
 * Failed and empty provider attempts remain in server diagnostics, never in
 * traveller-facing itinerary candidates.
 */
export function filterActionableGatewayResults<T extends { status: string; services: unknown[]; serviceOptions: unknown[]; displayCandidate?: boolean }>(results: T[]): T[] {
  // Hub-to-hub legs are network evidence, not standalone traveller itineraries.
  return results.filter(result => result.displayCandidate !== false && result.status === "offers_found" && result.services.length > 0);
}

export function groupGatewayCandidates(results: GatewaySearchResult[]): GatewaySearchResult[] {
  const groups = new Map<string, GatewaySearchResult>();
  const serviceKey = (service: Record<string, unknown>) => {
    const segments = Array.isArray(service.segments) ? service.segments as Array<Record<string, unknown>> : [];
    if (segments.length) return segments.map(segment => [
      segment.from, segment.to, segment.departure, segment.arrival, segment.flightNumber,
    ].join("|")).join("::") + "|" + String(service.amount ?? "") + "|" + String(service.currency ?? "");
    return [service.trainNumber, service.trainName, service.route, service.departureTime, service.arrivalTime].map(value => String(value ?? "")).join("|");
  };
  for (const result of results) {
    const key = `${result.mode}:${result.originGateway.id}:${result.destinationGateway.id}`;
    const current = groups.get(key);
    if (!current) {
      groups.set(key, { ...result, services: [...result.services], serviceOptions: [...result.serviceOptions] });
      continue;
    }
    const services = new Map(current.services.map(service => [serviceKey(service), service]));
    for (const service of result.services) services.set(serviceKey(service), service);
    const options = new Map(current.serviceOptions.map(option => [option.id, option]));
    for (const option of result.serviceOptions) options.set(option.id, option);
    current.services = Array.from(services.values());
    current.serviceOptions = Array.from(options.values());
    current.serviceCount = current.services.length;
    current.searchedDate = current.searchedDate <= result.searchedDate ? current.searchedDate : result.searchedDate;
  }
  return Array.from(groups.values());
}

const ROUTE_TRANSFER_HUBS: Array<{ iataCode: string; name: string; lat: number; lng: number }> = [
  { iataCode: "DEL", name: "Delhi", lat: 28.5562, lng: 77.1000 },
  { iataCode: "BOM", name: "Mumbai", lat: 19.0896, lng: 72.8656 },
  { iataCode: "DXB", name: "Dubai", lat: 25.2532, lng: 55.3657 },
  { iataCode: "DOH", name: "Doha", lat: 25.2731, lng: 51.6081 },
  { iataCode: "AUH", name: "Abu Dhabi", lat: 24.4330, lng: 54.6511 },
  { iataCode: "SIN", name: "Singapore", lat: 1.3644, lng: 103.9915 },
  { iataCode: "HKG", name: "Hong Kong", lat: 22.3080, lng: 113.9185 },
  { iataCode: "ICN", name: "Seoul Incheon", lat: 37.4602, lng: 126.4407 },
  { iataCode: "IST", name: "Istanbul", lat: 41.2753, lng: 28.7519 },
  { iataCode: "FRA", name: "Frankfurt", lat: 50.0379, lng: 8.5622 },
  { iataCode: "LHR", name: "London Heathrow", lat: 51.4700, lng: -0.4543 },
  { iataCode: "BKK", name: "Bangkok", lat: 13.6900, lng: 100.7501 },
  { iataCode: "KUL", name: "Kuala Lumpur", lat: 2.7456, lng: 101.7072 },
  { iataCode: "TPE", name: "Taipei", lat: 25.0797, lng: 121.2342 },
  { iataCode: "NRT", name: "Tokyo Narita", lat: 35.7720, lng: 140.3929 },
  { iataCode: "ORD", name: "Chicago O'Hare", lat: 41.9742, lng: -87.9073 },
  { iataCode: "JFK", name: "New York JFK", lat: 40.6413, lng: -73.7781 },
  { iataCode: "LAX", name: "Los Angeles", lat: 33.9416, lng: -118.4085 },
];
const ROUTE_HUB_COUNTRY_CODES: Record<string, string> = {
  DEL: "IN", BOM: "IN", DXB: "AE", DOH: "QA", AUH: "AE", SIN: "SG",
  HKG: "HK", ICN: "KR", IST: "TR", FRA: "DE", LHR: "GB", BKK: "TH",
  KUL: "MY", TPE: "TW", NRT: "JP", ORD: "US", JFK: "US", LAX: "US",
};

export function filterTransferHubsToCountry<T extends { countryCode?: string }>(
  hubs: T[],
  countryCode?: string,
): T[] {
  return countryCode ? hubs.filter(hub => hub.countryCode === countryCode) : hubs;
}

/** Restrict transfer hubs only when both endpoints resolve to the same country. */
export function areSameKnownCountries(originCountryCode?: string, destinationCountryCode?: string): boolean {
  return Boolean(originCountryCode && destinationCountryCode && originCountryCode === destinationCountryCode);
}

function routeTransferGateway(hub: typeof ROUTE_TRANSFER_HUBS[number], origin: Point, destination: Point): TransportGateway {
  return {
    id: `route-hub-${hub.iataCode}`, name: hub.name, mode: "flight", iataCode: hub.iataCode,
    lat: hub.lat, lng: hub.lng,
    distanceKm: Math.round(distanceKm(greatCircleMidpoint(origin, destination), hub) * 10) / 10,
    countryCode: ROUTE_HUB_COUNTRY_CODES[hub.iataCode],
    source: "BuiltInAirportFallback",
  };
}
export async function searchGatewayJourneys(input: {
  origin: Point;
  destination: Point;
  originLabel: string;
  destinationLabel: string;
  travelDate: string;
  adults?: number;
  currency?: string;
  gateways: { origin: TransportGateway[]; destination: TransportGateway[] };
}) {
  const results: GatewaySearchResult[] = [];
  const tasks: Promise<void>[] = [];
  const roadAccessCache = new Map<string, ReturnType<typeof roadAccess>>();
  const cachedRoadAccess = (from: Point, to: Point) => {
    const key = `${from.lat.toFixed(4)},${from.lng.toFixed(4)}:${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;
    let pending = roadAccessCache.get(key);
    if (!pending) {
      pending = roadAccess(from, to);
      roadAccessCache.set(key, pending);
    }
    return pending;
  };
  const searchedPairKeys = new Set<string>();
  const endpointOriginIds = new Set<string>();
  const endpointDestinationIds = new Set<string>();
  const addPair = (mode: "flight" | "train" | "bus", from: TransportGateway, to: TransportGateway, searchDate = input.travelDate) => {
    const displayCandidate = endpointOriginIds.has(from.id) && endpointDestinationIds.has(to.id);
    const pairKey = `${mode}:${from.id}:${to.id}:${searchDate}`;
    if (searchedPairKeys.has(pairKey)) return;
    searchedPairKeys.add(pairKey);
    tasks.push((async () => {
      let provider = mode === "flight" ? "SerpApi" : mode === "train" ? "RailCore" : "Public GTFS";
      let status: GatewaySearchResult["status"] = "provider_unavailable";
      let services: Array<Record<string, unknown>> = [];
      let normalizedProviderResult: ProviderResult<NormalizedServiceLeg> | undefined;
      try {
        if (mode === "flight") {
          if (!from.iataCode || !to.iataCode || from.iataCode === to.iataCode) {
            status = "provider_unavailable";
            normalizedProviderResult = {
              provider: "SerpApi", retrievedAt: new Date().toISOString(), evidence: "live_offer",
              status: "unsupported", reason: "Both gateway endpoints must have verified IATA codes before a flight provider query can be made.",
            };
          } else {
            const result = await withTimeout(searchSerpApiFlights({
              origin: from.iataCode, destination: to.iataCode, departureDate: searchDate,
              adults: input.adults ?? 1, currency: input.currency ?? "INR", allowConnections: false, deepSearch: false,
            }), 7000);
            // Providers can return stale/cached offers for a different departure day.
            // Enforce the selected local departure date before exposing or graphing them.
            const dateScopedOffers = result.status === "offers_found"
              ? result.offers.filter(offer => isFlightDepartureOnDate(offer.segments[0]?.departure, searchDate))
              : [];
            const dateScopedResult = result.status === "offers_found"
              ? { ...result, offers: dateScopedOffers }
              : result;
            normalizedProviderResult = await normalizeSerpApiFlightResult(dateScopedResult);
            status = result.status === "offers_found"
              ? dateScopedOffers.length ? "offers_found" : "no_service_found"
              : result.status === "no_offers" ? "no_service_found" : "provider_unavailable";
            if (dateScopedOffers.length) services = dateScopedOffers.slice(0, 5).map(offer => ({
              id: offer.id, amount: offer.amount, currency: offer.currency, carrier: offer.owner,
              totalDurationMinutes: offer.totalDurationMinutes, segments: offer.segments,
            }));
          }
        } else if (mode === "train") {
          const result = await withTimeout(searchIndianTrains({ origin: from.name, destination: to.name, travelDate: input.travelDate }), 8000);
          normalizedProviderResult = normalizeRailSearchResult(result, { origin: from.name, destination: to.name });
          status = result.status === "offers_found" ? "offers_found"
            : result.status === "no_service_found" ? "no_service_found" : "provider_unavailable";
          if (result.status === "offers_found") services = result.trains.slice(0, 5).map(train => ({
            trainNumber: train.trainNumber, trainName: train.trainName,
            departureTime: train.departureTime, arrivalTime: train.arrivalTime,
            durationMinutes: train.durationMinutes, classes: train.classes,
          }));
        } else {
          const result = await withTimeout(searchPublicBuses({ origin: from.name, destination: to.name, travelDate: input.travelDate }), 8000);
          provider = result.provider;
          normalizedProviderResult = normalizePublicBusResult(result);
          status = result.status === "offers_found" ? "offers_found"
            : result.status === "no_service_found" ? "no_service_found" : "provider_unavailable";
          if (result.status === "offers_found") services = result.offers.slice(0, 5).map(offer => ({
            route: offer.route, headsign: offer.headsign, departureTime: offer.departureTime,
            arrivalTime: offer.arrivalTime, fromStop: offer.fromStop, toStop: offer.toStop,
          }));
        }
      } catch (error) {
        status = "provider_unavailable";
        const evidence = mode === "flight" ? "live_offer" as const : "published_schedule" as const;
        const retrievedAt = new Date().toISOString();
        const errorCode = error instanceof Error ? error.message : "UNKNOWN_PROVIDER_ERROR";
        normalizedProviderResult = errorCode === "PROVIDER_TIMEOUT"
          ? { provider, retrievedAt, evidence, status: "timeout", retryable: true }
          : { provider, retrievedAt, evidence, status: "provider_error", retryable: true, errorCode };
      }
      if (status !== "offers_found") {
        results.push({
          mode, displayCandidate, searchedDate: searchDate, originGateway: from, destinationGateway: to, serviceProvider: provider,
          status, serviceCount: 0, services: [], serviceOptions: [], normalizedProviderResult,
          access: { origin: { status: "unavailable" }, destination: { status: "unavailable" } },
          connectionAssessment: "service_not_found",
          caveat: status === "no_service_found"
            ? "No matching service was returned for this gateway pair. This does not prove that no service exists."
            : "The service provider could not complete this gateway search.",
        });
        return;
      }
      const accessRoutes = displayCandidate ? await Promise.all([
        cachedRoadAccess(input.origin, { lat: from.lat, lng: from.lng }),
        cachedRoadAccess({ lat: to.lat, lng: to.lng }, input.destination),
      ]) : null;
      const originAccess = accessRoutes?.[0] ?? { status: "unavailable" as const };
      const destinationAccess = accessRoutes?.[1] ?? { status: "unavailable" as const };
      const accessComplete = originAccess.status === "route_found" && destinationAccess.status === "route_found";
      const serviceGraph = buildGatewayServiceGraph(normalizedProviderResult);
      results.push({
        mode, displayCandidate, searchedDate: searchDate, originGateway: from, destinationGateway: to, serviceProvider: provider,
        status, serviceCount: services.length, services, ...serviceGraph, normalizedProviderResult,
        access: { origin: originAccess, destination: destinationAccess },
        connectionAssessment: accessComplete ? "access_routes_found_timing_unverified" : "access_route_incomplete",
        caveat: accessComplete
          ? "Provider service and both road access routes were found. Exact terminal transfer timing, local traffic, check-in cutoffs and schedule compatibility are not yet verified; treat this as a candidate itinerary, not a guaranteed connection."
          : "A provider service was found, but one or both road access routes could not be verified. This is not yet a complete journey.",
      });
    })());
  };

  // Keep gateway suggestions inside the traveler-selected country when known.
  // A border-adjacent airport must not be selected solely because it is nearby.
  const originCountry = inferEndpointCountryCode(input.originLabel, input.gateways.origin);
  const destinationCountry = inferEndpointCountryCode(input.destinationLabel, input.gateways.destination);
  const [originGateways, destinationGateways] = await Promise.all([
    ensureCityAirportGateway(filterGatewaysToCountry(input.gateways.origin, originCountry), input.originLabel, input.origin),
    ensureCityAirportGateway(filterGatewaysToCountry(input.gateways.destination, destinationCountry), input.destinationLabel, input.destination),
  ]);
  for (const item of originGateways) endpointOriginIds.add(item.id);
  for (const item of destinationGateways) endpointDestinationIds.add(item.id);

  const crossCountryRoute = isCrossCountryRoute(input.originLabel, input.destinationLabel);
  const originAirportsForAccess = selectGateways(originGateways, "flight").slice(0, 3).sort((a, b) => a.distanceKm - b.distanceKm);
  const destinationAirportsForAccess = selectGateways(destinationGateways, "flight").slice(0, 3).sort((a, b) => a.distanceKm - b.distanceKm);
  const originAirportAccessPromise = Promise.all(originAirportsForAccess.map(async gateway => ({ gateway, road: await cachedRoadAccess(input.origin, gateway) })));
  const destinationAirportAccessPromise = Promise.all(destinationAirportsForAccess.map(async gateway => ({ gateway, road: await cachedRoadAccess(gateway, input.destination) })));
  const nearestOriginAirportForAccess = originAirportsForAccess[0];
  const nearestDestinationAirportForAccess = destinationAirportsForAccess[0];
  const routeOriginAirportForAccess = selectGateways(originGateways, "flight")[0];
  const routeDestinationAirportForAccess = selectGateways(destinationGateways, "flight")[0];
  const originTransitPromise = routeOriginAirportForAccess
    ? searchGatewayAreaAccess({
        cityLabel: input.originLabel, gatewayName: routeOriginAirportForAccess.name,
        travelDate: input.travelDate, countryCode: originCountry,
      })
    : Promise.resolve(null);
  // Onward timetable dates depend on the selected flight's local arrival date,
  // which can differ from the requested departure date. Until an option-specific
  // arrival is selected, never search or display onward schedules for departure day.
  const destinationTransitPromise = Promise.resolve(
    pendingOnwardTransit(routeDestinationAirportForAccess?.name),
  );

  for (const mode of ["flight", "train", "bus"] as const) {
    // These adapters currently return India-only rail and public-bus data.
    // Disable them outside India, including domestic routes in other countries,
    // rather than showing irrelevant or fabricated local transit options.
    if ((mode === "train" || mode === "bus") && !supportsLocalTransitProviders(input.originLabel, input.destinationLabel)) continue;
    if (crossCountryRoute && (mode === "train" || mode === "bus")) continue;
    const origins = selectGateways(originGateways, mode);
    const destinations = selectGateways(destinationGateways, mode);
    const pairs = origins.flatMap(from => destinations
      .filter(to => from.id !== to.id)
      .map(to => ({ from, to, distance: from.distanceKm + to.distanceKm })))
      .sort((a, b) => a.distance - b.distance)
      // Direct flights are fetched once by flights.search. This network stage
      // only searches the two legs through its single selected transfer hub.
      .slice(0, mode === "flight" ? 0 : 3);
    for (const pair of pairs) addPair(mode, pair.from, pair.to);
  }
  const flightOrigin = selectGateways(originGateways, "flight").find(item => item.iataCode);
  const flightDestination = selectGateways(destinationGateways, "flight").find(item => item.iataCode);
  const discoveredHubCandidates = flightOrigin && flightDestination
    ? await discoverScheduledFlightHubs(
        greatCircleMidpoint(input.origin, input.destination),
        [...originGateways, ...destinationGateways].map(item => item.iataCode ?? "").filter(Boolean),
        2,
      )
    : [];
  // For a domestic route, do not send searches through a neighboring country.
  // The endpoint airport country codes come from the scheduled-airport registry.
  // Country identity can come from the user's resolved endpoint labels even
  // when the airport registry omits country metadata. Prefer those resolved
  // endpoint codes, which already fall back to the nearest discovered gateway.
  const sameKnownCountry = areSameKnownCountries(originCountry, destinationCountry);
  const transferHubCountryCode = sameKnownCountry ? originCountry : undefined;
  const hubCandidates = sameKnownCountry
    ? discoveredHubCandidates.filter(item => item.countryCode === transferHubCountryCode)
    : discoveredHubCandidates;
  const routeDistanceKm = distanceKm(input.origin, input.destination);
  const fallbackHubs = routeDistanceKm >= 1500
    ? filterTransferHubsToCountry(
        ROUTE_TRANSFER_HUBS.map(hub => routeTransferGateway(hub, input.origin, input.destination)),
        transferHubCountryCode,
      )
    : [];
  const allHubCandidates = [...fallbackHubs, ...hubCandidates];
  const hubPairs = buildFlightHubPairs(originGateways, destinationGateways, allHubCandidates);
  // One transfer hub produces a coherent two-leg candidate. Searching two hubs
  // plus next-day duplicates multiplied SerpAPI usage and often hit the route
  // deadline before the response could be assembled.
  const firstHubPair = hubPairs[0];
  if (firstHubPair) {
    const hubCode = firstHubPair.to.iataCode;
    const onwardPair = hubPairs.find(pair => pair.from.iataCode === hubCode
      && pair.to.iataCode === flightDestination?.iataCode);
    addPair("flight", firstHubPair.from, firstHubPair.to, input.travelDate);
    if (onwardPair) addPair("flight", onwardPair.from, onwardPair.to, input.travelDate);
  }

  await Promise.all(tasks);
  const [originTransit, destinationTransit, originAirportAccess, destinationAirportAccess] = await Promise.all([
    originTransitPromise, destinationTransitPromise, originAirportAccessPromise, destinationAirportAccessPromise,
  ]);
  const nearestOriginAirport = originAirportAccess[0];
  const nearestDestinationAirport = destinationAirportAccess[0];
  const endpointAccess = {
    origin: nearestOriginAirport ? {
      gateway: { id: nearestOriginAirport.gateway.id, name: nearestOriginAirport.gateway.name, iataCode: nearestOriginAirport.gateway.iataCode, distanceKm: nearestOriginAirport.gateway.distanceKm },
      road: nearestOriginAirport.road,
      transit: originTransit,
      airports: originAirportAccess.map(item => ({ gateway: { id: item.gateway.id, name: item.gateway.name, iataCode: item.gateway.iataCode, distanceKm: item.gateway.distanceKm }, road: item.road })),
    } : null,
    destination: nearestDestinationAirport ? {
      gateway: { id: nearestDestinationAirport.gateway.id, name: nearestDestinationAirport.gateway.name, iataCode: nearestDestinationAirport.gateway.iataCode, distanceKm: nearestDestinationAirport.gateway.distanceKm },
      road: nearestDestinationAirport.road,
      transit: destinationTransit,
      airports: destinationAirportAccess.map(item => ({ gateway: { id: item.gateway.id, name: item.gateway.name, iataCode: item.gateway.iataCode, distanceKm: item.gateway.distanceKm }, road: item.road })),
    } : null,
  };
  results.sort((a, b) => {
    const rank = (item: GatewaySearchResult) => item.connectionAssessment === "access_routes_found_timing_unverified" ? 0 : item.connectionAssessment === "access_route_incomplete" ? 1 : 2;
    return rank(a) - rank(b) || a.originGateway.distanceKm + a.destinationGateway.distanceKm - b.originGateway.distanceKm - b.destinationGateway.distanceKm;
  });
  const networkProviderResults = results.flatMap(item => item.normalizedProviderResult ? [item.normalizedProviderResult] : []);
  const network = buildProviderLegNetwork({
    providerResults: networkProviderResults,
    originNodes: originGateways.filter(item => item.mode === "flight" && item.iataCode).map(item => `airport:iata:${item.iataCode}`),
    destinationNodes: destinationGateways.filter(item => item.mode === "flight" && item.iataCode).map(item => `airport:iata:${item.iataCode}`),
    maxLegs: 3,
    maxOptions: 30,
  });
  return {
    retrievedAt: new Date().toISOString(),
    originLabel: input.originLabel,
    destinationLabel: input.destinationLabel,
    searchedGatewayPairs: tasks.length,
    providerChecks: results.map(item => ({
      mode: item.mode,
      searchedDate: item.searchedDate,
      from: item.originGateway.iataCode ?? item.originGateway.name,
      to: item.destinationGateway.iataCode ?? item.destinationGateway.name,
      provider: item.serviceProvider,
      status: item.status,
      providerOutcome: item.normalizedProviderResult?.status ?? "not_returned",
    })),
    searchSummary: {
      checkedPairs: results.length,
      flightChecks: results.filter(item => item.mode === "flight").length,
      servicesFound: results.filter(item => item.status === "offers_found" && item.services.length > 0).length,
      providerUnavailable: results.filter(item => item.status === "provider_unavailable").length,
      noServiceReturned: results.filter(item => item.status === "no_service_found").length,
    },
    candidates: groupGatewayCandidates(filterActionableGatewayResults(results)),
    endpointAccess,
    legNetwork: {
      legCount: network.legs.length,
      connectionOptions: network.options,
      diagnostics: network.diagnostics,
      hubDiscovery: { candidateCount: hubCandidates.length, searchedPairs: hubPairs.length, candidates: hubCandidates.map(item => ({ name: item.name, iataCode: item.iataCode, distanceFromMidpointKm: item.distanceKm })) },
      scope: "Provider-backed flight legs from endpoint and route-midpoint airport searches. Midpoint airports are candidates, not proof of service; connections require exact airport identifiers and schedule validation.",
    },
    limitations: [
      "Up to four endpoint gateways are considered per mode. The primary flight search handles direct offers once. Gateway research adds one selected transfer hub and at most two provider-backed transfer-leg searches.",
      "Mapped infrastructure is not proof of a scheduled service; only provider-returned services are listed.",
      "Road access estimates do not verify departure-time compatibility, terminal transfers, traffic, check-in cutoffs or road conditions.",
      "A candidate is not a guaranteed end-to-end connection. Exact schedule and transfer validation is a required next step.",
      "No fares are inferred for road transfers or missing provider prices.",
    ],
  };
}
