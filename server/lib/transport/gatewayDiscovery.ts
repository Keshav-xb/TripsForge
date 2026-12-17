export type GatewayMode = "flight" | "train" | "bus" | "ferry";

export type TransportGateway = {
  id: string;
  name: string;
  mode: GatewayMode;
  lat: number;
  lng: number;
  distanceKm: number;
  countryCode?: string;
  airportType?: "large_airport" | "medium_airport" | "small_airport";
  iataCode?: string;
  stationCode?: string;
  source: "OpenStreetMap" | "OurAirports" | "BuiltInAirportFallback";
};

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const PROVIDERS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.nchc.org.tw/api/interpreter",
];

function isValidCoordinates(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= -90 && lat <= 90
    && lng >= -180 && lng <= 180;
}

/** Returns a bounded search radius, or undefined for invalid input. */
export function normalizeGatewaySearchRadius(radiusKm?: number): number | undefined {
  const requested = radiusKm ?? 150;
  if (!Number.isFinite(requested) || requested < 0) return undefined;
  return Math.min(300, Math.max(25, Math.round(requested)));
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  if (!isValidCoordinates(a.lat, a.lng) || !isValidCoordinates(b.lat, b.lng)) return Number.NaN;
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  // Floating-point rounding can push the haversine value slightly outside [0, 1],
  // making sqrt(1 - value) NaN for antipodal or near-antipodal points.
  const rawValue = Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  const value = Math.min(1, Math.max(0, rawValue));
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function classify(tags: Record<string, string>): GatewayMode | undefined {
  if (tags.aeroway === "aerodrome") return "flight";
  if (tags.railway === "station" || tags.railway === "halt") return "train";
  if (tags.amenity === "bus_station" || tags.highway === "bus_stop") return "bus";
  if (tags.amenity === "ferry_terminal") return "ferry";
  return undefined;
}

export function normalizeGateways(
  elements: OverpassElement[],
  center: { lat: number; lng: number },
  radiusKm: number,
): TransportGateway[] {
  if (!isValidCoordinates(center.lat, center.lng) || !Number.isFinite(radiusKm) || radiusKm < 0) return [];
  const unique = new Map<string, TransportGateway>();
  for (const element of elements) {
    const point = element.center ?? (element.lat !== undefined && element.lon !== undefined
      ? { lat: element.lat, lon: element.lon } : undefined);
    if (!point || !isValidCoordinates(point.lat, point.lon)) continue;
    const tags = element.tags ?? {};
    const mode = classify(tags);
    if (!mode) continue;
    const distance = distanceKm(center, { lat: point.lat, lng: point.lon });
    if (distance > radiusKm) continue;
    const name = tags.name ?? tags["name:en"] ?? tags.official_name;
    if (!name || name.trim().length < 2) continue;
    const id = `${element.type}-${element.id}`;
    const gateway: TransportGateway = {
      id, name: name.trim(), mode, lat: point.lat, lng: point.lon,
      distanceKm: Math.round(distance * 10) / 10,
      ...(typeof tags["ISO3166-1:alpha2"] === "string"
        && /^[A-Z]{2}$/.test(tags["ISO3166-1:alpha2"].trim().toUpperCase())
        ? { countryCode: tags["ISO3166-1:alpha2"].trim().toUpperCase() } : {}),
      ...(tags.iata ? { iataCode: tags.iata.toUpperCase() } : {}),
      ...(tags.uic_ref ?? tags.ref ? { stationCode: tags.uic_ref ?? tags.ref } : {}),
      source: "OpenStreetMap",
    };
    unique.set(id, gateway);
  }
  return Array.from(unique.values()).sort((a, b) => a.distanceKm - b.distanceKm);
}

export type AirportRegistryEntry = { lat: number; lng: number; iataCode: string; name: string; countryCode?: string; airportType?: "large_airport" | "medium_airport" | "small_airport"; source?: "OurAirports" | "BuiltInAirportFallback" };

// Small infrastructure-only fallback for common Indian gateways. This is airport
// metadata (coordinates and codes), never a timetable or assertion that flights operate.
const BUILT_IN_AIRPORTS: AirportRegistryEntry[] = [
  { iataCode: "IXJ", name: "Jammu Airport", lat: 32.6891, lng: 74.8374, source: "BuiltInAirportFallback" },
  { iataCode: "SXR", name: "Sheikh ul Alam Airport, Srinagar", lat: 33.9871, lng: 74.7742, source: "BuiltInAirportFallback" },
  { iataCode: "ATQ", name: "Sri Guru Ram Dass Jee International Airport, Amritsar", lat: 31.7096, lng: 74.7973, source: "BuiltInAirportFallback" },
  { iataCode: "IXC", name: "Chandigarh Airport", lat: 30.6735, lng: 76.7885, source: "BuiltInAirportFallback" },
  { iataCode: "KUU", name: "Kullu-Manali Airport, Bhuntar", lat: 31.8767, lng: 77.1544, source: "BuiltInAirportFallback" },
  { iataCode: "DHM", name: "Kangra Airport, Gaggal", lat: 32.1651, lng: 76.2636, source: "BuiltInAirportFallback" },
  { iataCode: "DED", name: "Dehradun Airport", lat: 30.1897, lng: 78.1803, source: "BuiltInAirportFallback" },
  { iataCode: "DEL", name: "Indira Gandhi International Airport, Delhi", lat: 28.5562, lng: 77.1000, source: "BuiltInAirportFallback" },
];
let airportRegistryCache: { expiresAt: number; entries: AirportRegistryEntry[] } | undefined;

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let value = "", quoted = false;
  for (let index = 0; index < line.length; index++) {
    const char = line[index];
    if (quoted && char === '"' && line[index + 1] === '"') { value += '"'; index++; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { values.push(value); value = ""; }
    else value += char;
  }
  values.push(value);
  return values;
}

export function enrichGatewayWithAirportMetadata(
  gateway: TransportGateway,
  airport: Pick<AirportRegistryEntry, "iataCode" | "countryCode" | "airportType">,
): TransportGateway {
  return {
    ...gateway,
    iataCode: gateway.iataCode ?? airport.iataCode,
    ...(airport.countryCode ? { countryCode: airport.countryCode.trim().toUpperCase() } : {}),
    ...(airport.airportType ? { airportType: airport.airportType } : {}),
  };
}

async function getAirportRegistry(): Promise<AirportRegistryEntry[]> {
  if (airportRegistryCache && airportRegistryCache.expiresAt > Date.now()) return airportRegistryCache.entries;
  const response = await fetch("https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv", {
    signal: AbortSignal.timeout(7000),
    headers: { "User-Agent": "TripsForge/1.0 (airport registry lookup)" },
  });
  if (!response.ok) throw new Error(`AIRPORT_REGISTRY_HTTP_${response.status}`);
  const csv = await response.text();
  const lines = csv.split(/\r?\n/);
  const headers = parseCsvLine(lines.shift() ?? "");
  const column = (name: string) => headers.indexOf(name);
  const latIndex = column("latitude_deg"), lngIndex = column("longitude_deg");
  const iataIndex = column("iata_code"), nameIndex = column("name");
  const scheduledIndex = column("scheduled_service"), typeIndex = column("type"), countryIndex = column("iso_country");
  if ([latIndex, lngIndex, iataIndex, nameIndex, scheduledIndex, typeIndex].some(index => index < 0)) {
    throw new Error("AIRPORT_REGISTRY_SCHEMA_INVALID");
  }
  const entries = lines.flatMap(line => {
    if (!line) return [];
    const row = parseCsvLine(line);
    const iataCode = row[iataIndex]?.trim().toUpperCase();
    const lat = Number(row[latIndex]), lng = Number(row[lngIndex]);
    if (!/^[A-Z]{3}$/.test(iataCode) || row[scheduledIndex] !== "yes"
      || !["large_airport", "medium_airport", "small_airport"].includes(row[typeIndex])
      || !Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    return [{ lat, lng, iataCode, name: row[nameIndex] ?? "Airport", airportType: row[typeIndex] as "large_airport" | "medium_airport" | "small_airport", ...(row[countryIndex]?.trim() ? { countryCode: row[countryIndex].trim().toUpperCase() } : {}), source: "OurAirports" as const }];
  });
  airportRegistryCache = { entries, expiresAt: Date.now() + 24 * 60 * 60_000 };
  return entries;
}

export async function enrichAirportGatewayCodes(gateways: TransportGateway[]): Promise<TransportGateway[]> {
  const airports = gateways.filter(gateway => gateway.mode === "flight" && !gateway.iataCode);
  if (!airports.length) return gateways;
  try {
    const registry = await getAirportRegistry();
    return gateways.map(gateway => {
      if (gateway.mode !== "flight" || gateway.iataCode) return gateway;
      const match = registry
        .map(airport => ({ airport, distance: distanceKm(gateway, airport) }))
        .filter(item => item.distance <= 5)
        .sort((a, b) => a.distance - b.distance)[0];
      return match ? enrichGatewayWithAirportMetadata(gateway, match.airport) : gateway;
    });
  } catch {
    // Keep mapped gateways visible; registry failure must not fabricate airport codes.
    return gateways;
  }
}

async function queryPoint(point: { lat: number; lng: number }, radiusKm: number) {
  const radiusMeters = Math.round(radiusKm * 1000);
  const around = `(around:${radiusMeters},${point.lat},${point.lng})`;
  const query = `[out:json][timeout:5];(
    nwr${around}["aeroway"="aerodrome"];
    nwr${around}["railway"~"station|halt"];
    nwr${around}["amenity"~"bus_station|ferry_terminal"];
    nwr${around}["highway"="bus_stop"];
  );out center tags;`;
  // Try one public endpoint at a time. Fanning out to every Overpass instance
  // for both endpoints creates up to eight requests per journey search and can
  // overload community-run infrastructure. Fail over only when a provider fails.
  for (const provider of PROVIDERS) {
    try {
      const response = await fetch(provider, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "User-Agent": "TripsForge/1.0 (transport gateway discovery)" },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw new Error(`OVERPASS_HTTP_${response.status}`);
      const body = await response.json() as { elements?: OverpassElement[] };
      if (!Array.isArray(body.elements)) throw new Error("OVERPASS_INVALID_RESPONSE");
      return body.elements;
    } catch {
      // Try the next endpoint only after a timeout, HTTP error or invalid payload.
    }
  }
  // Gateway discovery is supplemental. Provider outages must not fail the
  // entire route research request or hide registry-backed airports.
  return [];
}

/** Discover scheduled-airport candidates near a route midpoint. Infrastructure only,
 * not proof of an airline service. Provider results are required to create a leg.
 */
export async function discoverScheduledFlightHubs(
  center: { lat: number; lng: number },
  excludedIataCodes: string[] = [],
  maxResults = 3,
): Promise<TransportGateway[]> {
  if (!isValidCoordinates(center.lat, center.lng)) return [];
  const limit = Math.min(3, Math.max(0, Math.floor(maxResults)));
  if (!limit) return [];
  const excluded = new Set(excludedIataCodes.map(code => code.trim().toUpperCase()).filter(Boolean));
  const registry = await getAirportRegistry().catch(() => []);
  const byCode = new Map<string, AirportRegistryEntry>();
  for (const airport of [...registry, ...BUILT_IN_AIRPORTS]) {
    if (!/^[A-Z]{3}$/.test(airport.iataCode) || excluded.has(airport.iataCode)) continue;
    const previous = byCode.get(airport.iataCode);
    if (!previous || airport.source === "OurAirports") byCode.set(airport.iataCode, airport);
  }
  return Array.from(byCode.values())
    .map(airport => {
      const distance = distanceKm(center, airport);
      const typeBias = airport.airportType === "large_airport" ? -100
        : airport.airportType === "medium_airport" ? -35 : 0;
      return { airport, distance, score: distance + typeBias };
    })
    .filter(item => Number.isFinite(item.distance) && item.distance <= 500)
    .sort((x, y) => x.score - y.score || x.distance - y.distance)
    .slice(0, limit)
    .map(({ airport, distance }) => ({
      id: `airport-${airport.iataCode}`, name: airport.name, mode: "flight" as const,
      lat: airport.lat, lng: airport.lng, distanceKm: Math.round(distance * 10) / 10,
      iataCode: airport.iataCode,
      ...(airport.countryCode ? { countryCode: airport.countryCode } : airport.source === "BuiltInAirportFallback" ? { countryCode: "IN" } : {}),
      source: airport.source ?? "OurAirports",
    }));
}

export async function discoverGateways(input: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  radiusKm?: number;
}) {
  const normalizedRadius = normalizeGatewaySearchRadius(input.radiusKm);
  const radiusKm = normalizedRadius ?? 0;
  const provider = "OpenStreetMap / Overpass + OurAirports";
  const retrievedAt = new Date().toISOString();
  const limitations = [
    "Mapped infrastructure is a gateway candidate, not proof of a scheduled service.",
    "OpenStreetMap coverage and tags vary by region; missing gateways do not prove that none exist.",
    "Scheduled airports are also discovered from the OurAirports registry; railway and bus gateways still depend on mapped OpenStreetMap data.",
    "A provider timetable or offer and a separately verified transfer are required before a complete journey can be recommended.",
  ];
  // Reject invalid input before issuing any external map or airport-registry requests.
  if (!isValidCoordinates(input.origin.lat, input.origin.lng)
    || !isValidCoordinates(input.destination.lat, input.destination.lng)
    || normalizedRadius === undefined) {
    return {
      provider, retrievedAt, radiusKm, origin: [], destination: [],
      limitations: [...limitations, "Gateway lookup was skipped because its coordinates or search radius were invalid."],
    };
  }
  // Start the scheduled-airport registry fetch alongside both map queries.
  // On a cold serverless instance the registry CSV can take several seconds;
  // awaiting it only after Overpass completes makes the entire gateway phase
  // serial and pushes otherwise valid searches past the route response budget.
  const airportRegistryPromise = getAirportRegistry().catch(() => []);
  const [originElements, destinationElements, liveRegistry] = await Promise.all([
    queryPoint(input.origin, radiusKm),
    queryPoint(input.destination, radiusKm),
    airportRegistryPromise,
  ]);
  // The registry is now cached before enrichment, so these calls do not fetch it again.
  const [originMapped, destinationMapped] = await Promise.all([
    enrichAirportGatewayCodes(normalizeGateways(originElements, input.origin, radiusKm)),
    enrichAirportGatewayCodes(normalizeGateways(destinationElements, input.destination, radiusKm)),
  ]);
  // Airports come from a separate scheduled-airport registry as well as OSM.
  // This keeps flight gateway discovery working when Overpass is degraded and
  // includes scheduled regional airports (for example, small airports).
  const registryByCode = new Map<string, AirportRegistryEntry>();
  for (const airport of [...liveRegistry, ...BUILT_IN_AIRPORTS]) {
    // Prefer live registry coordinates, while retaining fallback-only regional airports.
    if (!registryByCode.has(airport.iataCode) || airport.source === "OurAirports") registryByCode.set(airport.iataCode, airport);
  }
  const registry = Array.from(registryByCode.values());
  const registryGateways = (center: { lat: number; lng: number }): TransportGateway[] => registry
    .map(airport => ({ airport, distance: distanceKm(center, airport) }))
    .filter(item => item.distance <= radiusKm)
    .map(({ airport, distance }) => ({
      id: `airport-${airport.iataCode}`, name: airport.name, mode: "flight" as const,
      lat: airport.lat, lng: airport.lng, distanceKm: Math.round(distance * 10) / 10,
      iataCode: airport.iataCode, countryCode: airport.countryCode ?? (airport.source === "BuiltInAirportFallback" ? "IN" : undefined), ...(airport.airportType ? { airportType: airport.airportType } : {}), source: airport.source ?? "OurAirports",
    }));
  const merge = (mapped: TransportGateway[], registryItems: TransportGateway[]) => {
    const byId = new Map<string, TransportGateway>();
    for (const item of [...mapped, ...registryItems]) byId.set(item.iataCode ? `flight-${item.iataCode}` : item.id, item);
    return Array.from(byId.values()).sort((a, b) => a.distanceKm - b.distanceKm);
  };
  const originGateways = merge(originMapped, registryGateways(input.origin));
  const destinationGateways = merge(destinationMapped, registryGateways(input.destination));
  return {
    provider, retrievedAt, radiusKm,
    origin: originGateways,
    destination: destinationGateways,
    limitations,
  };
}


/** Resolve coordinates only from the scheduled-airport registry, never from city-name guesses. */
export async function resolveAirportCoordinates(iataCode: string): Promise<{ lat: number; lng: number } | undefined> {
  const code = iataCode.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) return undefined;
  // Keep the infrastructure-only fallback coordinates available if the live
  // registry is unavailable or omits a built-in regional airport.
  const registry = await getAirportRegistry().catch(() => []);
  const airport = registry.find(item => item.iataCode === code)
    ?? BUILT_IN_AIRPORTS.find(item => item.iataCode === code);
  return airport ? { lat: airport.lat, lng: airport.lng } : undefined;
}
