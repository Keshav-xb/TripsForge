import { researchTrip, researchCityGuide } from "../lib/webIntelligence.js";
import { appRouter } from "../../server/routers.js";
import { createContext } from "../../server/_core/context.js";
import { resolveDestinationImage } from "../../server/lib/destinationImages.js";
import { nodeHTTPRequestHandler } from "@trpc/server/adapters/node-http";
import type { IncomingMessage, ServerResponse } from "node:http";
import { buildRouteResearch, type InfrastructureEvidence, type TransportResearchMode } from "../../server/lib/transport/routeResearch.js";
import { buildTravelIntelligence } from "../../server/lib/transport/travelIntelligence.js";
import { isTravelIntelligenceInput } from "../../server/lib/transport/travelIntelligenceValidation.js";
import { searchIgnavFlights } from "../../server/lib/transport/ignavFlights.js";
import { convertFlightPrice } from "../../server/lib/transport/currencyConversion.js";
import { searchIndianTrains } from "../../server/lib/transport/railAvailability.js";
import { searchPublicBuses } from "../../server/lib/publicBus.js";
import { discoverGateways } from "../../server/lib/transport/gatewayDiscovery.js";
import { searchGatewayJourneys, searchGatewayAreaAccess, isCrossCountryRoute, isPlausibleRoadDistance, supportsLocalTransitProviders } from "../../server/lib/transport/gatewayJourneys.js";
import { resolveAirportTimezone, localArrivalDateAtTimezone } from "../../server/lib/transport/airportTimezone.js";

type Point = { lat: number; lng: number };
type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: { osm_id?: number; osm_type?: string; name?: string; street?: string; city?: string; state?: string; country?: string; postcode?: string; type?: string };
};

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const nearbyPlacesCache = new Map<string, { expiresAt: number; value: unknown[] }>();
const nearbyPlacesInFlight = new Map<string, Promise<unknown[]>>();

async function nearbyPlaces(input: { lat: number; lng: number; category: string; radius?: number }) {
  const lat = Number(input.lat), lng = Number(input.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error("INVALID_SEARCH_COORDINATES");
  const categories: Record<string, string[]> = {
    hospital: ['["amenity"="hospital"]'],
    police: ['["amenity"="police"]'],
    pharmacy: ['["amenity"="pharmacy"]'],
    attraction: ['["tourism"~"attraction|museum|viewpoint|artwork|gallery|theme_park|zoo|aquarium"]'],
    culture: ['["tourism"~"museum|gallery|artwork"]', '["amenity"~"theatre|arts_centre|cinema"]', '["historic"]'],
    heritage: ['["historic"]', '["heritage"]'],
    nature: ['["leisure"~"park|nature_reserve|garden"]', '["natural"~"beach|waterfall|cave|peak"]'],
    adventure: ['["sport"]', '["leisure"~"sports_centre|water_park"]', '["tourism"~"viewpoint|theme_park"]'],
    food: ['["amenity"~"restaurant|cafe|food_court|ice_cream"]'],
    nightlife: ['["amenity"~"bar|pub|nightclub|music_venue"]'],
    shopping: ['["shop"~"mall|marketplace|department_store|craft"]'],
    family: ['["tourism"~"zoo|aquarium|theme_park"]', '["leisure"~"playground|water_park"]'],
    beach: ['["natural"="beach"]', '["leisure"="beach_resort"]'],
    wellness: ['["leisure"~"spa|fitness_centre"]', '["amenity"="public_bath"]'],
    photo: ['["tourism"~"viewpoint|attraction"]', '["natural"~"peak|waterfall"]'],
  };
  const filters = categories[input.category];
  if (!filters) throw new Error("INVALID_PLACE_CATEGORY");
  const radius = Math.min(20000, Math.max(500, Number(input.radius) || 20000));
  const clauses = filters.flatMap(filter => ["node", "way", "relation"].map(type => `${type}${filter}(around:${radius},${lat},${lng});`)).join("");
  const query = `[out:json][timeout:12];(${clauses});out center tags;`;
  const cacheKey = `${lat.toFixed(4)}:${lng.toFixed(4)}:${input.category}:${radius}`;
  const cached = nearbyPlacesCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const pending = nearbyPlacesInFlight.get(cacheKey);
  if (pending) return pending;
  const request = (async () => {
    let data: { elements?: OverpassElement[] } | undefined;
    let lastError: unknown;
    for (const endpoint of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded", "User-Agent": "TripsForge/1.0 (global experiences discovery)" },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error(`OVERPASS_HTTP_${response.status}`);
        data = await response.json() as { elements?: OverpassElement[] };
        break;
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes("OVERPASS_HTTP_400") || message.includes("OVERPASS_HTTP_401") || message.includes("OVERPASS_HTTP_403")) throw error;
      }
    }
    if (!data) throw lastError instanceof Error ? lastError : new Error("OVERPASS_UNAVAILABLE");
  const seen = new Set<string>();
  const places = (data.elements ?? []).flatMap(element => {
    const point = element.center ?? (element.lat !== undefined && element.lon !== undefined ? { lat: element.lat, lon: element.lon } : undefined);
    if (!point) return [];
    const tags = element.tags ?? {};
    const name = tags["name:en"] ?? tags["int_name"] ?? tags["name:en-GB"] ?? tags.official_name ?? tags.name;
    if (!name) return [];
    const kind = tags.tourism ?? tags.amenity ?? tags.leisure ?? tags.historic ?? tags.natural ?? tags.shop ?? tags.sport ?? input.category;
    const isExplicitLodging = /^(hotel|lodging|hostel|guest_house)$/i.test(input.category);
    if (!isExplicitLodging && /^(hotel|hostel|guest_house|motel|apartment|camp_site|chalet|alpine_hut|boundary_stone|telephone|school|kindergarten|university|college|office|post_box|bench|waste_basket|parking|toilets|recycling|information|fitness_centre|sports_centre|pitch)$/i.test(kind)) {
      return [];
    }
    const id = `${element.type}-${element.id}`;
    if (seen.has(id)) return [];
    seen.add(id);
    const hasNonLatin = (value?: string) => Boolean(value && /[\u0400-\u04ff\u0590-\u06ff\u0900-\u0dff\u0e00-\u0e7f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/.test(value));
    const address = [tags["addr:street:en"] ?? tags["addr:street"], tags["addr:city:en"] ?? tags["addr:town:en"] ?? tags["addr:city"] ?? tags["addr:town"], tags["addr:country:en"] ?? tags["addr:country"]]
      .filter((part): part is string => Boolean(part && !hasNonLatin(part)))
      .join(", ");
    const website = tags.website ?? tags["contact:website"] ?? "";
    const openingHours = tags.opening_hours ?? "";
    const phone = tags.phone ?? tags["contact:phone"] ?? "";
    const rawDesc = tags["description:en"] ?? tags.description ?? "";
    const description = hasNonLatin(rawDesc) ? "" : rawDesc.slice(0, 900);
    const commons = tags.wikimedia_commons?.replace(/^File:/, "");
    const commonsImage = commons && !/^Category:/i.test(commons)
      ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(commons)}?width=960`
      : "";
    const image = /^https?:\/\//i.test(tags.image ?? "") ? tags.image! : commonsImage;
    const wikipedia = tags.wikipedia ?? "";
    const wikidata = tags.wikidata ?? "";
    const wikipediaUrl = wikipedia ? `https://${wikipedia.includes(":") ? wikipedia.split(":")[0] : "en"}.wikipedia.org/wiki/${encodeURIComponent(wikipedia.split(":").slice(1).join(":") || wikipedia).replace(/%20/g, "_")}` : "";
    return [{
      id, name, category: input.category, kind, address,
      location: { lat: point.lat, lng: point.lon },
      website, openingHours, phone, description, image, wikipedia, wikidata, wikipediaUrl,
      source: "OpenStreetMap", sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
      priceStatus: "not_listed",
    }];
    }).slice(0, 80);
    nearbyPlacesCache.set(cacheKey, { value: places, expiresAt: Date.now() + 5 * 60_000 });
    if (nearbyPlacesCache.size > 150) {
      const oldest = nearbyPlacesCache.keys().next().value;
      if (oldest) nearbyPlacesCache.delete(oldest);
    }
    return places;
  })();
  nearbyPlacesInFlight.set(cacheKey, request);
  try { return await request; }
  finally { if (nearbyPlacesInFlight.get(cacheKey) === request) nearbyPlacesInFlight.delete(cacheKey); }
}
function requestData(req: IncomingMessage) {
  const params = new URL(req.url ?? "", "https://tripsforge.local").searchParams;
  const raw = params.get("input");
  if (raw && raw.length > 16000) throw new Error("REQUEST_INPUT_TOO_LARGE");
  let parsed: unknown = {};
  try { parsed = raw ? JSON.parse(raw) : {}; } catch { throw new Error("INVALID_REQUEST_JSON"); }
  const batched = params.get("batch") === "1";
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("INVALID_REQUEST_INPUT");
  const record = parsed as Record<string, unknown>;
  const payload = batched ? (record["0"] ?? record) : record;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("INVALID_REQUEST_INPUT");
  const envelope = payload as Record<string, unknown>;
  const input = envelope.json ?? envelope;
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("INVALID_REQUEST_INPUT");
  return { input: input as Record<string, unknown>, batched };
}
function send(req: IncomingMessage, res: ServerResponse, status: number, value: unknown) {
  const batched = new URL(req.url ?? "", "https://tripsforge.local").searchParams.get("batch") === "1";
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  // Keep route-specific cache policy; default to no-store only when none was set.
  const cacheControl = typeof res.getHeader === "function" ? res.getHeader("cache-control") : undefined;
  if (cacheControl === undefined) res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(batched ? [value] : value));
}
function trpcData(value: unknown) { return { result: { data: { json: value } } }; }
function label(p: PhotonFeature["properties"]) {
  return [p.name, p.street, p.city, p.state, p.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ");
}
const gatewayJourneyCache = new Map<string, { expiresAt: number; value: unknown }>();
const gatewayJourneyInFlight = new Map<string, Promise<unknown>>();
const GATEWAY_JOURNEY_CACHE_TTL_MS = 5 * 60_000;

// Ignav reuses fare data for up to 30 minutes. Cache identical searches and
// coalesce concurrent requests so a repeated user action does not spend credits.
const flightSearchCache = new Map<string, { expiresAt: number; value: unknown }>();
const flightSearchInFlight = new Map<string, Promise<unknown>>();
const FLIGHT_SEARCH_CACHE_TTL_MS = 30 * 60_000;

const photonSearchCache = new Map<string, { expiresAt: number; value: unknown }>();
const photonSearchInFlight = new Map<string, Promise<unknown>>();
async function photon(url: URL, timeoutMs = 10000) {
  const response = await fetch(url, { headers: { "User-Agent": "TripsForge/1.0 (travel planning MVP)" }, signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`OPEN_MAP_DATA_HTTP_${response.status}`);
  return response.json();
}
async function photonSearch(url: URL) {
  const key = url.toString();
  const cached = photonSearchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const existing = photonSearchInFlight.get(key);
  if (existing) return existing;
  const request = photon(url, 6000).then(value => {
    photonSearchCache.set(key, { value, expiresAt: Date.now() + 5 * 60_000 });
    if (photonSearchCache.size > 200) {
      const oldest = photonSearchCache.keys().next().value;
      if (oldest) photonSearchCache.delete(oldest);
    }
    return value;
  }).finally(() => photonSearchInFlight.delete(key));
  photonSearchInFlight.set(key, request);
  return request;
}

type OpenMeteoGeocodingResult = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  admin2?: string;
  feature_code?: string;
  population?: number;
};

const MAJOR_CITY_HUBS = new Set([
  "new york", "new york city", "london", "paris", "tokyo", "osaka", "kyoto", "delhi", "new delhi",
  "mumbai", "bengaluru", "bangalore", "chennai", "kolkata", "hyderabad", "jaipur", "goa", "udaipur",
  "dubai", "abu dhabi", "singapore", "bangkok", "bali", "denpasar", "sydney", "melbourne",
  "rome", "milan", "florence", "venice", "barcelona", "madrid", "lisbon", "amsterdam", "berlin",
  "zurich", "istanbul", "cape town", "cairo", "toronto", "vancouver", "los angeles", "san francisco",
  "chicago", "miami", "seattle", "boston", "washington", "hong kong", "seoul", "taipei", "shanghai",
  "beijing", "santiago", "buenos aires", "lima", "cusco", "rio de janeiro", "mexico city", "auckland",
  "queenstown", "doha", "kuala lumpur", "manila", "hanoi", "ho chi minh city", "phuket",
]);

function rankLocationCandidate(
  query: string,
  item: { name: string; description: string; placeType?: string; population?: number },
): number {
  const q = query.trim().toLowerCase();
  const name = item.name.trim().toLowerCase();
  const desc = item.description.trim().toLowerCase();
  const type = (item.placeType ?? "").toLowerCase();
  let score = 0;

  if (name === q) score += 1000;
  else if (name.startsWith(q)) score += 450;
  else if (desc.startsWith(q)) score += 300;
  else if (name.includes(q)) score += 180;
  else if (desc.includes(q)) score += 60;

  if (MAJOR_CITY_HUBS.has(name) || MAJOR_CITY_HUBS.has(q) && name.includes(q)) score += 360;
  if (type === "pplc" || type === "city" || type === "city-state") score += 260;
  else if (type === "ppla" || type === "ppla2" || type === "airport" || type === "aerodrome") score += 200;
  else if (type === "town" || type === "borough" || type === "municipality") score += 120;
  else if (type === "county" || type === "administrative" || type === "hamlet") score -= 120;

  if (typeof item.population === "number" && item.population > 0) {
    score += Math.min(480, Math.log10(item.population + 1) * 75);
  }
  if (!q.includes("county") && /\bcounty\b/i.test(item.name)) score -= 200;
  if (!q.includes("township") && /\btownship\b/i.test(item.name)) score -= 200;

  return score;
}

async function openMeteoLocationSearch(query: string) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count", "20");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const response = await fetch(url, {
    headers: { "User-Agent": "TripsForge/1.0 (travel planning MVP)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`OPEN_METEO_GEOCODING_HTTP_${response.status}`);
  const data = await response.json() as { results?: OpenMeteoGeocodingResult[] };
  return (data.results ?? [])
    .map(item => {
      const secondary = [item.admin2, item.admin1, item.country].filter(Boolean).join(", ");
      const description = [item.name, secondary].filter(Boolean).join(", ");
      return {
        placeId: `geonames:${item.id}`,
        placeType: item.feature_code ?? "unknown",
        description,
        location: { lat: item.latitude, lng: item.longitude },
        name: item.name,
        secondary,
        _score: rankLocationCandidate(query, {
          name: item.name,
          description,
          placeType: item.feature_code,
          population: item.population,
        }),
      };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 8)
    .map(({ _score, ...rest }) => rest);
}
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const path = new URL(req.url ?? "", "https://tripsforge.local").pathname.replace(/^\/api\/trpc\//, "");
  const requestId = globalThis.crypto?.randomUUID?.() ?? `route-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  res.setHeader("x-tripsforge-request-id", requestId);
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
          res.setHeader("cache-control", "no-store");
    return res.end();
  }
  const coreNearbyCategories = new Set([
    "attraction", "culture", "nature", "food", "family", "heritage", "adventure",
  ]);
  const extendedNearbyCategories = new Set([
    "hospital", "police", "pharmacy", "nightlife", "shopping", "beach", "wellness", "photo",
  ]);
  const appRouterPaths = new Set([
    "location.search",
    "location.resolve",
    "places.research",
    "places.plan",
    "places.nearby",
    "places.details",
    "simulator.interpret",
    "guardian.weather",
    "guardian.assist",
    "currency.convertRanges",
    "wayfinder.listDisruptions",
    "wayfinder.reportDisruption",
    "wayfinder.updateDisruptionStatus",
    "wayfinder.updateItemSchedule",
  ]);
  const appRouterMutations = new Set([
    "places.plan",
    "simulator.interpret",
    "guardian.assist",
    "wayfinder.reportDisruption",
    "wayfinder.updateDisruptionStatus",
    "wayfinder.updateItemSchedule",
  ]);
  if (appRouterPaths.has(path)) {
    if ((req.method !== "GET" && req.method !== "POST") || (req.method === "POST" && !appRouterMutations.has(path))) {
      return send(req, res, 405, { error: { json: { message: "METHOD_NOT_ALLOWED", code: "METHOD_NOT_SUPPORTED" } } });
    }
    let appInput: Record<string, unknown> = {};
    if (req.method === "GET") {
      try {
        appInput = requestData(req).input;
      } catch (error) {
        const message = error instanceof Error ? error.message : "INVALID_REQUEST_INPUT";
        const status = 400;
        const code = "BAD_REQUEST";
        return send(req, res, status, { error: { json: { message, code, data: { httpStatus: status, requestId } } } });
      }
    }
    const nearbyCategory = String(appInput.category ?? "");
    const useExtendedNearby = path === "places.nearby" && extendedNearbyCategories.has(nearbyCategory);
    if (path === "places.nearby" && !coreNearbyCategories.has(nearbyCategory) && !useExtendedNearby) {
      return send(req, res, 400, { error: { json: { message: "INVALID_PLACE_CATEGORY", code: "BAD_REQUEST", data: { httpStatus: 400, requestId } } } });
    }
    if (!useExtendedNearby) {
      await nodeHTTPRequestHandler({
        req,
        res,
        path,
        router: appRouter,
        createContext: ({ req: nodeReq, res: nodeRes }) =>
          createContext({ req: nodeReq, res: nodeRes } as never),
        maxBodySize: 1_000_000,
      });
      return;
    }
  }
  if (req.method !== "GET") {
    return send(req, res, 405, { error: { json: { message: "METHOD_NOT_ALLOWED", code: "METHOD_NOT_SUPPORTED" } } });
  }
  try {
    const { input } = requestData(req);
    if (path === "places.nearby") {
      const result = await nearbyPlaces({
        lat: Number(input.lat),
        lng: Number(input.lng),
        category: String(input.category ?? ""),
        radius: Number(input.radius ?? 20000),
      });
      res.setHeader("cache-control", "public, max-age=300, s-maxage=600");
      return send(req, res, 200, trpcData({
        provider: "OpenStreetMap",
        retrievedAt: new Date().toISOString(),
        places: result,
      }));
    }
    if (path === "destination.image") {
      const name = String(input.name ?? "").trim();
      if (name.length < 2 || name.length > 160) throw new Error("INVALID_DESTINATION_IMAGE_QUERY");
      const image = await resolveDestinationImage(name);
      res.setHeader("cache-control", "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800");
      return send(req, res, 200, trpcData({ destination: name, image }));
    }
    if (path === "hotels.search") {
      const apiKey = process.env.NUTIEE_API_KEY;
      if (!apiKey) throw new Error("HOTEL_PROVIDER_NOT_CONFIGURED");
      const cityName = String(input.cityName ?? "").trim();
      const countryCode = String(input.countryCode ?? "").trim().toUpperCase();
      const checkin = String(input.checkin ?? "");
      const checkout = String(input.checkout ?? "");
      const currency = String(input.currency ?? "INR").trim().toUpperCase();
      const guestNationality = String(input.guestNationality ?? "IN").trim().toUpperCase();
      const adults = Math.min(9, Math.max(1, Math.floor(Number(input.adults ?? 1))));
      const children = Math.min(6, Math.max(0, Math.floor(Number(input.children ?? 0))));
      const datePattern = /^\d{4}-\d{2}-\d{2}$/;
      const validDate = (value: string) => {
        if (!datePattern.test(value)) return false;
        const date = new Date(value + "T00:00:00Z");
        return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
      };
      if (cityName.length < 2 || cityName.length > 100 || !/^[A-Z]{2}$/.test(countryCode)) throw new Error("INVALID_HOTEL_DESTINATION");
      if (!validDate(checkin) || !validDate(checkout) || checkout <= checkin) throw new Error("INVALID_HOTEL_DATES");
      if (!/^[A-Z]{3}$/.test(currency) || !/^[A-Z]{2}$/.test(guestNationality)) throw new Error("INVALID_HOTEL_CURRENCY_OR_NATIONALITY");
      const childrenAges = Array.isArray(input.childrenAges) ? input.childrenAges.slice(0, children).map((age: unknown) => Math.min(17, Math.max(0, Math.floor(Number(age))))) : [];
      const occupancy = { adults, ...(children > 0 ? { children: childrenAges.length === children ? childrenAges : Array.from({ length: children }, () => 8) } : {}) };
      const response = await fetch("https://api.liteapi.travel/v3.0/hotels/rates", {
        method: "POST",
        headers: { "accept": "application/json", "content-type": "application/json", "X-API-Key": apiKey },
        body: JSON.stringify({ cityName, countryCode, checkin, checkout, currency, guestNationality, occupancies: [occupancy], limit: 30, maxRatesPerHotel: 1, timeout: 10, roomMapping: true, includeHotelData: true }),
        signal: AbortSignal.timeout(12000),
      });
      if (response.status === 204) return send(req, res, 200, trpcData({ status: "no_availability", hotels: [], provider: "TripsForge Live Rates" }));
      const payload = await response.json() as Record<string, unknown>;
      if (!response.ok) {
        const providerMessage = typeof payload.message === "string" ? payload.message : typeof payload.error === "string" ? payload.error : "";
        throw new Error(response.status === 401 || response.status === 403 ? "HOTEL_PROVIDER_AUTH_FAILED" : providerMessage ? "HOTEL_PROVIDER_SEARCH_FAILED" : `HOTEL_PROVIDER_HTTP_${response.status}`);
      }
      const rawHotels = Array.isArray(payload.data) ? payload.data : [];
      const hotelIds = rawHotels.slice(0, 30).map((item: any) => String(item?.hotelId ?? "")).filter(Boolean);
      const hotelMetadata = new Map<string, any>();
      for (const entry of [...(Array.isArray(payload.hotels) ? payload.hotels : []), ...(Array.isArray(payload.hotelData) ? payload.hotelData : [])]) {
        if (entry && typeof entry === "object") hotelMetadata.set(String(entry.id ?? entry.hotelId ?? ""), entry);
      }
      if (hotelIds.length) {
        try {
          const metadataResponse = await fetch(`https://api.liteapi.travel/v3.0/data/hotels?hotelIds=${encodeURIComponent(hotelIds.join(","))}&limit=30`, {
            headers: { "accept": "application/json", "X-API-Key": apiKey },
            signal: AbortSignal.timeout(8000),
          });
          if (metadataResponse.ok) {
            const metadataPayload = await metadataResponse.json() as Record<string, unknown>;
            const metadataRows = Array.isArray(metadataPayload.data) ? metadataPayload.data : [];
            for (const entry of metadataRows) if (entry && typeof entry === "object") hotelMetadata.set(String((entry as any).id ?? (entry as any).hotelId ?? ""), entry);
          }
        } catch { /* keep live rate results even if supplemental hotel photos time out */ }
      }
      const htmlEntityMap: Record<string, string> = {
        "&nbsp;": " ",
        "&amp;": "&",
        "&quot;": '"',
        "&#39;": "'",
      };
      const stripHtml = (raw: unknown) =>
        typeof raw === "string"
          ? raw
              .replace(/<\s*br\s*\/?\s*>/gi, "\n")
              .replace(/<\/\s*(p|div|li|h[1-6]|tr)\s*>/gi, "\n\n")
              .replace(/<[^>]+>/g, " ")
              .replace(/&(nbsp|amp|quot|#39);/gi, match => htmlEntityMap[match.toLowerCase()] ?? match)
              .replace(/[ \t]+/g, " ")
              .replace(/ *\n */g, "\n")
              .replace(/\n{3,}/g, "\n\n")
              .trim()
          : "";
      const hotels = rawHotels.slice(0, 30).flatMap((item: any) => {
        if (!item || typeof item !== "object") return [];
        const hotel = item.hotel ?? item.hotelData ?? item.hotelDetails ?? hotelMetadata.get(String(item.hotelId ?? "")) ?? {};
        const roomTypes = Array.isArray(item.roomTypes) ? item.roomTypes : [];
        const rates = roomTypes.flatMap((room: any) => Array.isArray(room.rates) ? room.rates : []).filter((rate: any) => rate && typeof rate === "object");
        const rate = rates[0];
        const amount = Number(item.offerRetailRate?.amount ?? rate?.retailRate?.total?.[0]?.amount ?? rate?.price ?? rate?.total ?? rate?.amount);
        const rateCurrency = String(item.offerRetailRate?.currency ?? rate?.retailRate?.total?.[0]?.currency ?? rate?.currency ?? currency).toUpperCase();
        const rawImages = Array.isArray(hotel.hotelImages)
          ? hotel.hotelImages
              .map((photo: any) => (typeof photo === "string" ? photo : String(photo?.url ?? photo?.urlHd ?? "")))
              .filter((url: string) => /^https?:\/\//i.test(url))
          : [];
        const primaryImage = String(hotel.main_photo ?? hotel.mainPhoto ?? hotel.thumbnail ?? hotel.hotelImages?.find?.((photo: any) => photo?.defaultImage)?.url ?? rawImages[0] ?? "");
        const images = Array.from(new Set([primaryImage, ...rawImages].filter((url: string) => /^https?:\/\//i.test(url)))).slice(0, 8);
        const rawFacilities = Array.isArray(hotel.hotelFacilities)
          ? hotel.hotelFacilities
          : Array.isArray(hotel.facilities)
            ? hotel.facilities
            : Array.isArray(hotel.amenities)
              ? hotel.amenities
              : [];
        const amenities = Array.from(
          new Set(
            rawFacilities
              .map((entry: any) => (typeof entry === "string" ? entry : String(entry?.name ?? "")))
              .map((label: string) => label.trim())
              .filter((label: string) => Boolean(label) && label.length <= 48),
          ),
        ).slice(0, 18);
        const lat = Number(hotel.latitude ?? hotel.lat ?? item.latitude);
        const lng = Number(hotel.longitude ?? hotel.lng ?? hotel.lon ?? item.longitude);
        const location = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0) ? { lat, lng } : undefined;
        const description = stripHtml(hotel.hotelDescription ?? hotel.description ?? item.description).slice(0, 1200);
        const importantInfo = stripHtml(hotel.hotelImportantInformation ?? hotel.importantInformation ?? "").slice(0, 500);
        const checkInTime = String(hotel.checkinCheckoutTimes?.checkin ?? hotel.checkinCheckoutTimes?.checkinStart ?? hotel.checkInTime ?? "").trim();
        const checkInUntil = String(hotel.checkinCheckoutTimes?.checkinEnd ?? "").trim();
        const checkOutTime = String(hotel.checkinCheckoutTimes?.checkout ?? hotel.checkOutTime ?? "").trim();
        const cancelTime = String(rate?.cancellationPolicies?.cancelPolicyInfos?.[0]?.cancelTime ?? "").trim();
        const rawReviewCount = Number(hotel.reviewCount ?? hotel.reviewsCount ?? 0);
        return [{
          hotelId: String(item.hotelId ?? hotel.hotelId ?? ""),
          name: String(hotel.name ?? hotel.hotelName ?? item.name ?? "Hotel"),
          address: String(hotel.address ?? hotel.hotelAddress ?? item.address ?? ""),
          city: String(hotel.city ?? cityName).trim(),
          country: String(hotel.country ?? countryCode).trim(),
          description: description || undefined,
          importantInfo: importantInfo || undefined,
          image: primaryImage,
          images,
          amenities,
          checkInTime: checkInTime || undefined,
          checkInUntil: checkInUntil || undefined,
          checkOutTime: checkOutTime || undefined,
          cancellationDeadline: cancelTime || undefined,
          phone: typeof hotel.phone === "string" && hotel.phone.trim() ? hotel.phone.trim() : undefined,
          propertyType: typeof hotel.hotelType === "string" ? hotel.hotelType.trim() : undefined,
          chain: typeof hotel.chain === "string" ? hotel.chain.trim() : undefined,
          location,
          rating: Number(hotel.stars ?? hotel.rating ?? hotel.starRating ?? 0) || null,
          reviewScore: Number(hotel.rating ?? hotel.reviewScore ?? 0) || null,
          reviewCount: Number.isFinite(rawReviewCount) && rawReviewCount > 0 ? Math.round(rawReviewCount) : null,
          price: Number.isFinite(amount) && amount > 0 ? amount : null,
          currency: rateCurrency,
          roomName: String(rate?.name ?? rate?.roomName ?? roomTypes[0]?.name ?? ""),
          boardType: String(rate?.boardType ?? ""),
          refundable: Boolean(rate?.cancellationPolicies?.refundableTag === "RFN" || rate?.refundable),
          rateId: typeof rate?.rateId === "string" ? rate.rateId : undefined,
          offerId: String(roomTypes[0]?.offerId ?? rate?.offerId ?? item.offerId ?? "") || undefined,
        }];
      });
      res.setHeader("cache-control", "private, max-age=60");
      return send(req, res, 200, trpcData({
        status: hotels.length ? "offers_found" : "no_availability",
        hotels,
        provider: "TripsForge Live Rates",
        bookingMode: /^sand/i.test(apiKey) ? "sandbox" : "live",
        retrievedAt: new Date().toISOString(),
        checkin,
        checkout,
        currency,
      }));
    }
    if (path === "hotels.prebook") {
      const apiKey = process.env.NUTIEE_API_KEY;
      if (!apiKey) throw new Error("HOTEL_PROVIDER_NOT_CONFIGURED");
      const offerId = String(input.offerId ?? "").trim();
      if (!offerId || offerId.length > 4096) throw new Error("INVALID_HOTEL_OFFER_ID");
      const response = await fetch("https://book.liteapi.travel/v3.0/rates/prebook", {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/json", "X-API-Key": apiKey },
        body: JSON.stringify({ offerId, usePaymentSdk: true }),
        signal: AbortSignal.timeout(15000),
      });
      const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
      if (!response.ok) {
        const msg = typeof (payload.error as any)?.message === "string"
          ? (payload.error as any).message
          : typeof payload.message === "string" ? payload.message : "";
        throw new Error(msg ? `HOTEL_PREBOOK_FAILED:${msg.slice(0, 140)}` : "HOTEL_PREBOOK_FAILED");
      }
      const data = (payload.data && typeof payload.data === "object" ? payload.data : payload) as Record<string, unknown>;
      const prebookId = String(data.prebookId ?? "").trim();
      const transactionId = String(data.transactionId ?? "").trim();
      if (!prebookId) throw new Error("HOTEL_PREBOOK_MISSING_ID");
      const price = Number(data.price ?? 0);
      return send(req, res, 200, trpcData({
        prebookId,
        transactionId: transactionId || undefined,
        secretKey: typeof data.secretKey === "string" ? data.secretKey : undefined,
        price: Number.isFinite(price) && price > 0 ? price : null,
        currency: String(data.currency ?? "USD").toUpperCase(),
        hotelId: String(data.hotelId ?? ""),
        checkin: String(data.checkin ?? ""),
        checkout: String(data.checkout ?? ""),
        priceDifferencePercent: Number(data.priceDifferencePercent ?? 0) || 0,
        cancellationChanged: Boolean(data.cancellationChanged),
        boardChanged: Boolean(data.boardChanged),
        environment: /^sand/i.test(apiKey) ? "sandbox" : "live",
      }));
    }
    if (path === "hotels.book") {
      const apiKey = process.env.NUTIEE_API_KEY;
      if (!apiKey) throw new Error("HOTEL_PROVIDER_NOT_CONFIGURED");
      const prebookId = String(input.prebookId ?? "").trim();
      const transactionId = String(input.transactionId ?? "").trim();
      const firstName = String(input.firstName ?? "").trim().slice(0, 80);
      const lastName = String(input.lastName ?? "").trim().slice(0, 80);
      const email = String(input.email ?? "").trim().slice(0, 120);
      const remarks = String(input.remarks ?? "").trim().slice(0, 300);
      if (!prebookId || !transactionId) throw new Error("INVALID_BOOKING_SESSION");
      if (!firstName || !lastName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("INVALID_GUEST_DETAILS");
      const response = await fetch("https://book.liteapi.travel/v3.0/rates/book", {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/json", "X-API-Key": apiKey },
        body: JSON.stringify({
          prebookId,
          holder: { firstName, lastName, email },
          payment: { method: "TRANSACTION_ID", transactionId },
          guests: [{ occupancyNumber: 1, firstName, lastName, email, ...(remarks ? { remarks } : {}) }],
        }),
        signal: AbortSignal.timeout(20000),
      });
      const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
      if (!response.ok) {
        const msg = typeof (payload.error as any)?.message === "string"
          ? (payload.error as any).message
          : typeof payload.message === "string" ? payload.message : "";
        throw new Error(msg ? `HOTEL_BOOK_FAILED:${msg.slice(0, 140)}` : "HOTEL_BOOK_FAILED");
      }
      const data = (payload.data && typeof payload.data === "object" ? payload.data : payload) as Record<string, unknown>;
      return send(req, res, 200, trpcData({
        bookingId: String(data.bookingId ?? ""),
        hotelConfirmationCode: String(data.hotelConfirmationCode ?? ""),
        status: String(data.status ?? "CONFIRMED"),
        checkin: String(data.checkin ?? ""),
        checkout: String(data.checkout ?? ""),
        hotelName: String((data.hotel as any)?.name ?? ""),
        price: Number(data.price ?? 0) || null,
        currency: String(data.currency ?? "").toUpperCase(),
        environment: /^sand/i.test(apiKey) ? "sandbox" : "live",
      }));
    }
    if (path === "hotels.details") {
      const apiKey = (process.env.NUITEE_API_KEY || process.env.NUTIEE_API_KEY)?.trim();
      const hotelId = String(input.hotelId ?? "").trim();
      if (!apiKey || !hotelId || hotelId.length > 120) {
        return send(req, res, 200, trpcData({ details: null }));
      }
      try {
        const response = await fetch(
          `https://api.liteapi.travel/v3.0/data/hotel?hotelId=${encodeURIComponent(hotelId)}&timeout=6`,
          {
            method: "GET",
            headers: { accept: "application/json", "X-API-Key": apiKey },
            signal: AbortSignal.timeout(10000),
          },
        );
        if (!response.ok) {
          return send(req, res, 200, trpcData({ details: null }));
        }
        const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
        const d = (
          payload.data && typeof payload.data === "object" ? payload.data : payload
        ) as Record<string, unknown>;

        const rawImages = Array.isArray(d.hotelImages) ? d.hotelImages : [];
        const images = rawImages
          .map((photo: unknown) => {
            if (typeof photo === "string") {
              return /^https?:\/\//i.test(photo) ? { url: photo, caption: null } : null;
            }
            if (!photo || typeof photo !== "object") return null;
            const p = photo as Record<string, unknown>;
            const url = String(p.urlHd ?? p.url ?? "").trim();
            if (!/^https?:\/\//i.test(url)) return null;
            const caption = String(p.caption ?? p.class ?? "").trim();
            return { url, caption: caption || null };
          })
          .filter((img): img is { url: string; caption: string | null } => img !== null)
          .filter((img, idx, arr) => arr.findIndex(x => x.url === img.url) === idx)
          .slice(0, 30);

        const rawFacilities = Array.isArray(d.hotelFacilities)
          ? d.hotelFacilities
          : Array.isArray(d.facilities)
            ? d.facilities
            : [];
        const amenities = Array.from(
          new Set(
            rawFacilities
              .map((entry: unknown) =>
                typeof entry === "string"
                  ? entry
                  : entry && typeof entry === "object"
                    ? String((entry as Record<string, unknown>).name ?? "")
                    : "",
              )
              .map((label: string) => label.trim())
              .filter(Boolean),
          ),
        );

        const checkObj = (
          d.checkinCheckoutTimes && typeof d.checkinCheckoutTimes === "object"
            ? d.checkinCheckoutTimes
            : {}
        ) as Record<string, unknown>;

        const policies: Array<{ key: string; label: string; value: string }> = [];
        const pushPolicy = (key: string, label: string, raw: unknown) => {
          if (raw === null || raw === undefined) return;
          if (typeof raw === "boolean") {
            policies.push({ key, label, value: raw ? "Available" : "Not permitted" });
            return;
          }
          if (Array.isArray(raw)) {
            const joined = raw.map(v => String(v ?? "").trim()).filter(Boolean).join(", ");
            if (joined) policies.push({ key, label, value: joined });
            return;
          }
          const str = String(raw).trim();
          if (str) policies.push({ key, label, value: str });
        };

        const checkIn = String(checkObj.checkin ?? checkObj.checkinStart ?? d.checkInTime ?? "").trim();
        const checkInEnd = String(checkObj.checkinEnd ?? "").trim();
        const checkOut = String(checkObj.checkout ?? d.checkOutTime ?? "").trim();
        if (checkIn) pushPolicy("checkin", "Check-in", checkInEnd ? `From ${checkIn} until ${checkInEnd}` : `From ${checkIn}`);
        if (checkOut) pushPolicy("checkout", "Check-out", `Until ${checkOut}`);
        if (typeof d.parking === "string" || typeof d.parking === "boolean") pushPolicy("parking", "Parking", d.parking);
        if (typeof d.petsAllowed === "boolean" || typeof d.pets === "string") pushPolicy("pets", "Pets", d.petsAllowed ?? d.pets);
        if (typeof d.childAllowed === "boolean" || typeof d.childrenPolicy === "string") {
          pushPolicy("children", "Children & extra beds", d.childrenPolicy ?? (d.childAllowed ? "Children are welcome" : "Adults only"));
        }
        if (typeof d.smokingAllowed === "boolean") {
          pushPolicy("smoking", "Smoking", d.smokingAllowed ? "Designated smoking areas" : "Non-smoking property");
        }
        if (Array.isArray(d.paymentMethods) || typeof d.paymentMethods === "string") {
          pushPolicy("payments", "Accepted payments", d.paymentMethods);
        }
        if (Array.isArray(d.policies)) {
          for (const p of d.policies) {
            if (!p || typeof p !== "object") continue;
            const po = p as Record<string, unknown>;
            const name = String(po.name ?? po.type ?? "").trim();
            const desc = String(po.description ?? po.value ?? "").trim();
            if (name && desc) pushPolicy(`p-${name.toLowerCase()}`, name, desc);
          }
        }

        const rawNearby = Array.isArray(d.nearbyPlaces)
          ? d.nearbyPlaces
          : Array.isArray(d.pointsOfInterest)
            ? d.pointsOfInterest
            : [];
        const nearbyPlaces = rawNearby
          .map((item: unknown) => {
            if (!item || typeof item !== "object") return null;
            const n = item as Record<string, unknown>;
            const name = String(n.name ?? "").trim();
            if (!name) return null;
            const distNum = Number(n.distance ?? n.distanceMeters ?? NaN);
            return {
              name,
              category: String(n.category ?? n.type ?? "").trim() || null,
              distanceText:
                typeof n.distanceText === "string" && n.distanceText.trim()
                  ? n.distanceText.trim()
                  : Number.isFinite(distNum) && distNum > 0
                    ? distNum < 100
                      ? `${distNum.toFixed(1)} km`
                      : `${Math.round(distNum)} m`
                    : null,
            };
          })
          .filter((x): x is { name: string; category: string | null; distanceText: string | null } => x !== null)
          .slice(0, 12);

        const rawSent = (
          d.sentiment_analysis && typeof d.sentiment_analysis === "object"
            ? d.sentiment_analysis
            : null
        ) as Record<string, unknown> | null;
        const sentimentCategories = Array.isArray(rawSent?.categories)
          ? (rawSent!.categories as Array<Record<string, unknown>>)
              .map(c => {
                const name = String(c?.name ?? "").trim();
                const rating = Number(c?.rating ?? c?.score ?? NaN);
                return name && Number.isFinite(rating) && rating > 0
                  ? { name, score: Number(rating.toFixed(1)) }
                  : null;
              })
              .filter((x): x is { name: string; score: number } => x !== null)
          : [];
        const sentimentPros = Array.isArray(rawSent?.pros)
          ? (rawSent!.pros as unknown[]).map(v => String(v ?? "").trim()).filter(Boolean).slice(0, 6)
          : [];
        const sentimentCons = Array.isArray(rawSent?.cons)
          ? (rawSent!.cons as unknown[]).map(v => String(v ?? "").trim()).filter(Boolean).slice(0, 6)
          : [];

        const lat = Number(d.latitude ?? d.lat);
        const lng = Number(d.longitude ?? d.lng ?? d.lon);
        const location =
          Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)
            ? { lat, lng }
            : undefined;

        res.setHeader("cache-control", "private, max-age=300");
        return send(
          req,
          res,
          200,
          trpcData({
            details: {
              hotelId: String(d.id ?? hotelId),
              name: typeof d.name === "string" && d.name.trim() ? d.name.trim() : undefined,
              descriptionHtml:
                typeof d.hotelDescription === "string" && d.hotelDescription.trim()
                  ? d.hotelDescription.trim()
                  : typeof d.markdownDescription === "string" && d.markdownDescription.trim()
                    ? d.markdownDescription.trim()
                    : undefined,
              importantInfoHtml:
                typeof d.hotelImportantInformation === "string" && d.hotelImportantInformation.trim()
                  ? d.hotelImportantInformation.trim()
                  : undefined,
              images,
              amenities,
              address: typeof d.address === "string" && d.address.trim() ? d.address.trim() : undefined,
              neighborhood:
                typeof d.district === "string" && d.district.trim()
                  ? d.district.trim()
                  : typeof d.neighborhood === "string" && d.neighborhood.trim()
                    ? d.neighborhood.trim()
                    : typeof d.area === "string" && d.area.trim()
                      ? d.area.trim()
                      : undefined,
              city: typeof d.city === "string" && d.city.trim() ? d.city.trim() : undefined,
              country: typeof d.country === "string" && d.country.trim() ? d.country.trim() : undefined,
              phone: typeof d.phone === "string" && d.phone.trim() ? d.phone.trim() : undefined,
              email: typeof d.email === "string" && d.email.trim() ? d.email.trim() : undefined,
              propertyType: typeof d.hotelType === "string" && d.hotelType.trim() ? d.hotelType.trim() : undefined,
              chain: typeof d.chain === "string" && d.chain.trim() ? d.chain.trim() : undefined,
              checkInTime: checkIn || undefined,
              checkInUntil: checkInEnd || undefined,
              checkOutTime: checkOut || undefined,
              location,
              stars: Number(d.stars ?? d.starRating ?? 0) || null,
              reviewScore: Number(d.rating ?? d.reviewScore ?? 0) || null,
              reviewCount: Number(d.reviewCount ?? d.reviewsCount ?? 0) || null,
              policies,
              nearbyPlaces,
              sentiment:
                sentimentCategories.length || sentimentPros.length || sentimentCons.length
                  ? {
                      categories: sentimentCategories,
                      pros: sentimentPros,
                      cons: sentimentCons,
                    }
                  : null,
            },
          }),
        );
      } catch {
        return send(req, res, 200, trpcData({ details: null }));
      }
    }
    if (path === "hotels.reviews") {
      const apiKey = (process.env.NUITEE_API_KEY || process.env.NUTIEE_API_KEY)?.trim();
      const hotelId = String(input.hotelId ?? "").trim();
      if (!apiKey || !hotelId || hotelId.length > 120) {
        return send(
          req,
          res,
          200,
          trpcData({ reviews: [], totalLoaded: 0, hasMore: false, nextOffset: null, sentiment: null }),
        );
      }
      const limit = Math.min(100, Math.max(1, Number(input.limit ?? 80) || 80));
      const offset = Math.max(0, Math.floor(Number(input.offset ?? 0) || 0));
      const wantSentiment = input.getSentiment !== false;
      try {
        const qs = new URLSearchParams({
          hotelId,
          limit: String(limit),
          timeout: "6",
        });
        if (offset > 0) qs.set("offset", String(offset));
        if (wantSentiment) qs.set("getSentiment", "true");
        const response = await fetch(
          `https://api.liteapi.travel/v3.0/data/reviews?${qs.toString()}`,
          {
            method: "GET",
            headers: { accept: "application/json", "X-API-Key": apiKey },
            signal: AbortSignal.timeout(10000),
          },
        );
        if (!response.ok) {
          return send(
            req,
            res,
            200,
            trpcData({ reviews: [], totalLoaded: 0, hasMore: false, nextOffset: null, sentiment: null }),
          );
        }
        const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
        const rawList = Array.isArray(payload.data) ? payload.data : [];

        // Keep exact real platform source when provided; return null when omitted or generic supplier name
        const normalizeSource = (raw: unknown): string | null => {
          const text = String(raw ?? "").trim();
          if (!text || /nuitee|liteapi/i.test(text)) return null;
          if (/tripadvisor/i.test(text)) return "TripAdvisor";
          if (/booking/i.test(text)) return "Booking.com";
          if (/google/i.test(text)) return "Google";
          if (/agoda/i.test(text)) return "Agoda";
          if (/expedia/i.test(text)) return "Expedia";
          if (/hotels\.com/i.test(text)) return "Hotels.com";
          return text;
        };
        const formatTravelerType = (raw: unknown): string | null => {
          const text = String(raw ?? "").trim().toLowerCase().replace(/_/g, " ");
          if (!text) return null;
          if (text.includes("family")) return "Family";
          if (text.includes("couple")) return "Couple";
          if (text.includes("solo")) return "Solo";
          if (text.includes("business")) return "Business";
          if (text.includes("friend") || text.includes("group")) return "Group";
          return text.charAt(0).toUpperCase() + text.slice(1);
        };
        const regionNames =
          typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function"
            ? new Intl.DisplayNames(["en"], { type: "region" })
            : null;
        const formatCountry = (raw: unknown): string | null => {
          const code = String(raw ?? "").trim().toUpperCase();
          if (!code) return null;
          if (/^[A-Z]{2}$/.test(code) && regionNames) {
            try {
              return regionNames.of(code) || code;
            } catch {
              return code;
            }
          }
          return String(raw).trim();
        };

        const reviews = rawList
          .map((item, idx) => {
            if (!item || typeof item !== "object") return null;
            const r = item as Record<string, unknown>;
            const pros = String(r.pros ?? "").trim();
            const rawCons = String(r.cons ?? "").trim();
            const cons =
              rawCons && pros && rawCons.toLowerCase() === pros.toLowerCase()
                ? ""
                : rawCons;
            const headline = String(r.headline ?? "").trim();
            const textFallback = String(r.text ?? "").trim();
            if (!headline && !pros && !cons && !textFallback) return null;
            const scoreRaw = Number(r.averageScore ?? r.rating ?? 0);
            const score = Number.isFinite(scoreRaw) && scoreRaw > 0 ? scoreRaw : null;
            const language = String(r.language ?? "").trim().toLowerCase() || null;
            return {
              id: String(r.reviewId ?? `rev-${offset + idx}`),
              authorName: String(r.name ?? "").trim() || "Guest",
              country: formatCountry(r.country),
              travelerType: formatTravelerType(r.type),
              date: String(r.date ?? "").trim() || null,
              headline: headline || null,
              pros: pros || null,
              cons: cons || null,
              body: !pros && !cons && textFallback ? textFallback : null,
              score,
              language,
              source: normalizeSource(r.source),
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null);

        const rawSent = (
          payload.sentimentAnalysis && typeof payload.sentimentAnalysis === "object"
            ? payload.sentimentAnalysis
            : payload.sentiment_analysis && typeof payload.sentiment_analysis === "object"
              ? payload.sentiment_analysis
              : null
        ) as Record<string, unknown> | null;
        const sentimentCategories = Array.isArray(rawSent?.categories)
          ? (rawSent!.categories as Array<Record<string, unknown>>)
              .map(c => {
                const name = String(c?.name ?? "").trim();
                const rating = Number(c?.rating ?? c?.score ?? NaN);
                return name && Number.isFinite(rating) && rating > 0
                  ? { name, score: Number(rating.toFixed(1)) }
                  : null;
              })
              .filter((x): x is { name: string; score: number } => x !== null)
          : [];
        const sentimentPros = Array.isArray(rawSent?.pros)
          ? (rawSent!.pros as unknown[]).map(v => String(v ?? "").trim()).filter(Boolean).slice(0, 6)
          : [];
        const sentimentCons = Array.isArray(rawSent?.cons)
          ? (rawSent!.cons as unknown[]).map(v => String(v ?? "").trim()).filter(Boolean).slice(0, 6)
          : [];

        const hasMore = rawList.length >= limit;
        res.setHeader("cache-control", "private, max-age=180");
        return send(
          req,
          res,
          200,
          trpcData({
            reviews,
            totalLoaded: reviews.length,
            hasMore,
            nextOffset: hasMore ? offset + rawList.length : null,
            sentiment:
              sentimentCategories.length || sentimentPros.length || sentimentCons.length
                ? {
                    categories: sentimentCategories,
                    pros: sentimentPros,
                    cons: sentimentCons,
                  }
                : null,
          }),
        );
      } catch {
        return send(
          req,
          res,
          200,
          trpcData({ reviews: [], totalLoaded: 0, hasMore: false, nextOffset: null, sentiment: null }),
        );
      }
    }
    if (path === "cityGuide.research") {
      const result = await researchCityGuide(input.city, input.placeType);
      return send(req, res, 200, trpcData(result));
    }
    if (path === "web.research") {
      const result = await researchTrip({ origin: input.origin, destination: input.destination, travelDate: input.travelDate });
      return send(req, res, 200, trpcData(result));
    }
    if (path === "location.search") {
      const url = new URL("https://photon.komoot.io/api/");
      url.searchParams.set("q", String(input.query ?? ""));
      url.searchParams.set("limit", "18");
      url.searchParams.set("lang", "en");
      const query = String(input.query ?? "").trim();
      if (query.length < 2 || query.length > 120) {
        return send(req, res, 200, trpcData({ provider: "OpenStreetMap / Photon", retrievedAt: new Date().toISOString(), results: [] }));
      }
      let results: Array<{ placeId: string; placeType?: string; description: string; location: Point; name: string; secondary: string }>;
      let provider = "OpenStreetMap / Photon";
      try {
        const data = await photonSearch(url) as { features?: PhotonFeature[] };
        results = (data.features ?? [])
          .map(feature => {
            const desc = label(feature.properties);
            const itemName = feature.properties.name ?? desc;
            return {
              placeId: feature.properties.osm_type && feature.properties.osm_id ? `${feature.properties.osm_type}:${feature.properties.osm_id}` : "",
              placeType: feature.properties.type ?? "unknown",
              description: desc,
              location: { lat: feature.geometry.coordinates[1], lng: feature.geometry.coordinates[0] },
              name: itemName,
              secondary: [feature.properties.city, feature.properties.state, feature.properties.country].filter(Boolean).join(", "),
              _score: rankLocationCandidate(query, {
                name: itemName,
                description: desc,
                placeType: feature.properties.type,
              }),
            };
          })
          .filter(item => item.description)
          .sort((a, b) => b._score - a._score)
          .slice(0, 8)
          .map(({ _score, ...rest }) => rest);
      } catch {
        results = await openMeteoLocationSearch(query);
        provider = "Open-Meteo Geocoding (fallback)";
      }
      return send(req, res, 200, trpcData({
        provider,
        retrievedAt: new Date().toISOString(),
        results,
      }));
    }
    if (path === "location.resolve") {
      let feature: PhotonFeature | undefined;
      const placeId = String(input.placeId ?? "");
      if (/^[NRW]:\d+$/.test(placeId)) {
        const [osm_type, osm_id] = placeId.split(":");
        const url = new URL("https://photon.komoot.io/api/");
        url.searchParams.set("osm_id", osm_id);
        url.searchParams.set("osm_type", osm_type);
        const data = await photon(url) as { features?: PhotonFeature[] };
        feature = data.features?.[0];
      }
      if (!feature && input.query) {
        const url = new URL("https://photon.komoot.io/api/");
        url.searchParams.set("q", String(input.query));
        url.searchParams.set("limit", "1");
        const data = await photon(url) as { features?: PhotonFeature[] };
        feature = data.features?.[0];
      }
      if (!feature) throw new Error("LOCATION_NOT_FOUND");
      const p = feature.properties;
      return send(req, res, 200, trpcData({
        provider: "OpenStreetMap / Photon",
        retrievedAt: new Date().toISOString(),
        placeId: p.osm_type && p.osm_id ? `${p.osm_type}:${p.osm_id}` : "",
        formattedAddress: label(p),
        location: { lat: feature.geometry.coordinates[1], lng: feature.geometry.coordinates[0] },
        city: p.city ?? "",
        country: p.country ?? "",
        countryCode: "",
        types: [p.type ?? "place"],
      }));
    }
    if (path === "trains.search") {
      const origin = String(input.origin ?? "").trim();
      const destination = String(input.destination ?? "").trim();
      const travelDate = String(input.travelDate ?? "");
      if (origin.length < 2 || origin.length > 180 || destination.length < 2 || destination.length > 180) throw new Error("INVALID_ROUTE_LABELS");
      const result = await searchIndianTrains({ origin, destination, travelDate });
      res.setHeader("cache-control", "no-store");
      return send(req, res, 200, trpcData(result));
    }
    if (path === "buses.search") {
      const origin = String(input.origin ?? "").trim();
      const destination = String(input.destination ?? "").trim();
      const travelDate = String(input.travelDate ?? "");
      if (origin.length < 2 || origin.length > 180 || destination.length < 2 || destination.length > 180) throw new Error("INVALID_ROUTE_LABELS");
      const result = await searchPublicBuses({ origin, destination, travelDate });
      res.setHeader("cache-control", "public, max-age=300, s-maxage=300");
      return send(req, res, 200, trpcData(result));
    }
    if (path === "flights.search") {
      const origin = String(input.origin ?? "").trim();
      const destination = String(input.destination ?? "").trim();
      const departureDate = String(input.departureDate ?? "");
      const adults = Math.min(9, Math.max(1, Math.floor(Number(input.adults ?? 1))));
      const displayCurrency = String(input.currency ?? "INR").toUpperCase();
      if (!/^[A-Z]{3}$/.test(displayCurrency)) throw new Error("INVALID_DISPLAY_CURRENCY");
      const cacheKey = JSON.stringify([origin.toLowerCase(), destination.toLowerCase(), departureDate, adults, displayCurrency]);
      const cached = flightSearchCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.setHeader("cache-control", "private, max-age=60, s-maxage=300");
        return send(req, res, 200, trpcData(cached.value));
      }
      if (cached) flightSearchCache.delete(cacheKey);
      const existing = flightSearchInFlight.get(cacheKey);
      const searchPromise = existing ?? (async () => {
        const result = await searchIgnavFlights({ origin, destination, departureDate, adults, currency: displayCurrency });
        if (result.status === "offers_found") {
          const offers = await Promise.all(result.offers.map(async offer => ({
            ...offer,
            priceDisplay: await convertFlightPrice(offer.amount, offer.currency, displayCurrency),
          })));
          const value = { ...result, offers, displayCurrency };
          flightSearchCache.set(cacheKey, { value, expiresAt: Date.now() + FLIGHT_SEARCH_CACHE_TTL_MS });
          if (flightSearchCache.size > 100) {
            const oldest = flightSearchCache.keys().next().value;
            if (oldest) flightSearchCache.delete(oldest);
          }
          return value;
        }
        const value = { ...result, displayCurrency };
        if (result.status === "no_offers") {
          flightSearchCache.set(cacheKey, { value, expiresAt: Date.now() + FLIGHT_SEARCH_CACHE_TTL_MS });
        }
        return value;
      })();
      if (!existing) {
        flightSearchInFlight.set(cacheKey, searchPromise);
        void searchPromise.finally(() => flightSearchInFlight.delete(cacheKey)).catch(() => undefined);
      }
      const result = await searchPromise;
      res.setHeader("cache-control", "private, max-age=60, s-maxage=300");
      return send(req, res, 200, trpcData(result));
    }
    if (path === "route.intelligence") {
      const research = input.research;
      if (!isTravelIntelligenceInput(research)) throw new Error("INVALID_RESEARCH_EVIDENCE");
      const report = buildTravelIntelligence(research);
      return send(req, res, 200, trpcData(report));
    }
    if (path === "route.gatewayAccess") {
      const originLabel = String(input.originLabel ?? "").trim();
      const destinationLabel = String(input.destinationLabel ?? "").trim();
      let travelDate = String(input.travelDate ?? "");
      const arrivalAt = String(input.arrivalAt ?? "").trim();
      const arrivalAirportCode = String(input.arrivalAirportCode ?? "").trim().toUpperCase();
      const countryCode = String(input.countryCode ?? "").trim().toUpperCase();
      if (originLabel.length < 2 || originLabel.length > 180 || destinationLabel.length < 2 || destinationLabel.length > 180) throw new Error("INVALID_GATEWAY_ACCESS_LABELS");
      if (countryCode && !/^[A-Z]{2}$/.test(countryCode)) throw new Error("INVALID_GATEWAY_ACCESS_COUNTRY");
      if (arrivalAt || arrivalAirportCode) {
        if (!arrivalAt || !/^[A-Z]{3}$/.test(arrivalAirportCode)) throw new Error("INVALID_ARRIVAL_AIRPORT_EVIDENCE");
        const timezone = await resolveAirportTimezone(arrivalAirportCode);
        const localDate = timezone ? localArrivalDateAtTimezone(arrivalAt, timezone) : undefined;
        if (!localDate) {
          res.setHeader("cache-control", "no-store");
          return send(req, res, 200, trpcData({
            coverage: "arrival_date_pending",
            gatewayName: destinationLabel,
            serviceDate: null,
            rail: null,
            bus: null,
            note: "The airport's local arrival date could not be verified. Onward timetable lookup was not run.",
          }));
        }
        travelDate = localDate;
      }
      const date = new Date(travelDate + "T00:00:00Z");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== travelDate) throw new Error("INVALID_TRAVEL_DATE");
      const result = await searchGatewayAreaAccess({
        cityLabel: originLabel,
        gatewayName: destinationLabel,
        travelDate,
        countryCode: countryCode === "IN" ? "IN" : undefined,
      });
      Object.assign(result, { serviceDate: travelDate });
      res.setHeader("cache-control", "no-store");
      return send(req, res, 200, trpcData(result));
    }
    if (path === "route.gatewayJourneys") {
      const origin = input.origin as Point | undefined;
      const destination = input.destination as Point | undefined;
      const validPoint = (point: Point | undefined) => !!point &&
        Number.isFinite(point.lat) && Number.isFinite(point.lng) &&
        Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
      if (!validPoint(origin) || !validPoint(destination)) throw new Error("INVALID_GATEWAY_COORDINATES");
      const originLabel = String(input.originLabel ?? "").trim();
      const destinationLabel = String(input.destinationLabel ?? "").trim();
      const travelDate = String(input.travelDate ?? "");
      const date = new Date(travelDate + "T00:00:00Z");
      if (originLabel.length < 2 || destinationLabel.length < 2) throw new Error("INVALID_ROUTE_LABELS");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== travelDate) throw new Error("INVALID_TRAVEL_DATE");
      const radiusKm = Math.min(300, Math.max(25, Number(input.radiusKm ?? 150)));
      const adults = Math.min(9, Math.max(1, Number(input.adults ?? 1)));
      const currency = String(input.currency ?? "INR").toUpperCase();
      const cacheKey = JSON.stringify([
        origin!.lat.toFixed(3), origin!.lng.toFixed(3),
        destination!.lat.toFixed(3), destination!.lng.toFixed(3),
        originLabel.toLowerCase(), destinationLabel.toLowerCase(),
        travelDate, adults, currency, radiusKm,
      ]);
      const cached = gatewayJourneyCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.setHeader("cache-control", "private, max-age=60");
        return send(req, res, 200, trpcData(cached.value));
      }
      if (cached) gatewayJourneyCache.delete(cacheKey);
      const existingResearch = gatewayJourneyInFlight.get(cacheKey);
      const researchPromise = existingResearch ?? (async () => {
        const gateways = await discoverGateways({ origin: origin!, destination: destination!, radiusKm });
        const result = await searchGatewayJourneys({
          origin: origin!, destination: destination!, originLabel, destinationLabel, travelDate,
          adults, currency,
          gateways: { origin: gateways.origin, destination: gateways.destination },
        });
        const value = { ...result, gatewayRadiusKm: gateways.radiusKm };
        gatewayJourneyCache.set(cacheKey, { value, expiresAt: Date.now() + GATEWAY_JOURNEY_CACHE_TTL_MS });
        if (gatewayJourneyCache.size > 100) {
          const oldest = gatewayJourneyCache.keys().next().value;
          if (oldest) gatewayJourneyCache.delete(oldest);
        }
        return value;
      })();
      if (!existingResearch) {
        gatewayJourneyInFlight.set(cacheKey, researchPromise);
        void researchPromise.finally(() => gatewayJourneyInFlight.delete(cacheKey)).catch(() => undefined);
      }
      // A slow map or timetable provider must not leave the planner loading indefinitely.
      let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
      const deadline = new Promise<null>(resolve => {
        deadlineTimer = setTimeout(() => resolve(null), 15_000);
      });
      const result = await Promise.race([researchPromise, deadline]);
      if (deadlineTimer) clearTimeout(deadlineTimer);
      res.setHeader("cache-control", "no-store");
      if (!result) {
        return send(req, res, 200, trpcData({
          researchStatus: "deadline_exceeded",
          retrievedAt: new Date().toISOString(),
          originLabel, destinationLabel,
          searchedGatewayPairs: 0,
          providerChecks: [],
          searchSummary: { checkedPairs: 0, flightChecks: 0, servicesFound: 0, providerUnavailable: 0, noServiceReturned: 0 },
          candidates: [],
          endpointAccess: null,
          legNetwork: {
            legCount: 0, connectionOptions: [],
            diagnostics: { invalid: 0, impossibleConnection: 0, unsupportedConnection: 0 },
            hubDiscovery: { candidateCount: 0, searchedPairs: 0, candidates: [] },
          },
          limitations: ["Gateway research exceeded its response budget before a complete result could be assembled. This response contains no confirmed itinerary and must not be interpreted as proof that transport service is unavailable. A completed in-flight result may be reused on a subsequent request."],
          gatewayRadiusKm: radiusKm,
        }));
      }
      return send(req, res, 200, trpcData(result));
    }
    if (path === "route.gateways") {
      const origin = input.origin as Point | undefined;
      const destination = input.destination as Point | undefined;
      const validPoint = (point: Point | undefined) => !!point &&
        Number.isFinite(point.lat) && Number.isFinite(point.lng) &&
        Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
      if (!validPoint(origin) || !validPoint(destination)) throw new Error("INVALID_GATEWAY_COORDINATES");
      const radiusKm = Number(input.radiusKm ?? 150);
      if (!Number.isFinite(radiusKm) || radiusKm < 25 || radiusKm > 300) throw new Error("INVALID_GATEWAY_RADIUS");
      const result = await discoverGateways({ origin: origin!, destination: destination!, radiusKm });
      res.setHeader("cache-control", "public, max-age=300, s-maxage=600");
      return send(req, res, 200, trpcData(result));
    }
    if (path === "route.research") {
      const origin = String(input.origin ?? "").trim();
      const destination = String(input.destination ?? "").trim();
      const travelDate = String(input.travelDate ?? "");
      const originPoint = input.originPoint as Point | undefined;
      const destinationPoint = input.destinationPoint as Point | undefined;
      const validPoint = (point: Point | undefined) => !!point && Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
      if (origin.length < 2 || origin.length > 180 || destination.length < 2 || destination.length > 180) throw new Error("INVALID_ROUTE_LABELS");
      if (!validPoint(originPoint) || !validPoint(destinationPoint)) throw new Error("INVALID_ROUTE_COORDINATES");
      const resolvedOriginPoint = originPoint!;
      const resolvedDestinationPoint = destinationPoint!;
      // Run routing alongside infrastructure lookups and cap each public-provider
      // request below Vercel's short serverless execution window.
      const roadPromise = (async (): Promise<Parameters<typeof buildRouteResearch>[0]["road"]> => {
        // OSRM is a road router, not a cross-border multimodal planner. Never
        // present a long continental approximation as a usable car itinerary.
        if (isCrossCountryRoute(origin, destination)) {
          return { status: "no_route_returned", provider: "OSRM / OpenStreetMap", reason: "A continuous road route is not suitable for this international journey. Use gateway access and flight/rail/ferry legs instead." };
        }
        try {
          const coordinates = `${resolvedOriginPoint.lng},${resolvedOriginPoint.lat};${resolvedDestinationPoint.lng},${resolvedDestinationPoint.lat}`;
          const url = new URL(`https://router.project-osrm.org/route/v1/driving/${coordinates}`);
          url.searchParams.set("overview", "false");
          url.searchParams.set("steps", "false");
          const response = await fetch(url, { signal: AbortSignal.timeout(4500) });
          if (!response.ok) throw new Error(`OSRM_HTTP_${response.status}`);
          const body = await response.text();
          let data: { code: string; routes?: Array<{ distance: number; duration: number }> };
          try { data = JSON.parse(body); } catch { throw new Error("OSRM_INVALID_RESPONSE"); }
          const route = data.routes?.[0];
          if (data.code !== "Ok" || !route || !Number.isFinite(route.distance) || !Number.isFinite(route.duration)) {
            return { status: "no_route_returned", provider: "OSRM / OpenStreetMap" };
          }
          const roadKm = route.distance / 1000;
          if (!isPlausibleRoadDistance(resolvedOriginPoint, resolvedDestinationPoint, roadKm)) {
            return { status: "no_route_returned", provider: "OSRM / OpenStreetMap", reason: "The road provider returned a geographically implausible route, so it was excluded." };
          }
          return { status: "route_found", distanceKm: Math.round(roadKm * 10) / 10, durationMinutes: Math.round(route.duration / 60), provider: "OSRM / OpenStreetMap" };
        } catch (error) {
          return { status: "unavailable", provider: "OSRM / OpenStreetMap", reason: error instanceof Error ? error.message : "ROAD_ROUTE_UNAVAILABLE" };
        }
      })();
      const parsedTravelDate = new Date(travelDate + "T00:00:00Z");
      if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(travelDate) || Number.isNaN(parsedTravelDate.getTime()) || parsedTravelDate.toISOString().slice(0, 10) !== travelDate) throw new Error("INVALID_TRAVEL_DATE");

      // Route research must not inherit the full latency of an optional rail provider.
      // The dedicated trains.search endpoint remains available for a deeper lookup.
      const railPromise = supportsLocalTransitProviders(origin, destination) ? (async () => {
        let timeout: ReturnType<typeof setTimeout> | undefined;
        try {
          return await Promise.race([
            searchIndianTrains({ origin, destination, travelDate }),
            new Promise<Awaited<ReturnType<typeof searchIndianTrains>>>(resolve => {
              timeout = setTimeout(() => resolve({
                status: "lookup_unavailable",
                provider: "RailCore",
                trains: [],
                message: "Train lookup exceeded the route-research time budget. Use the dedicated train search for a full lookup.",
              }), 4000);
            }),
          ]);
        } finally {
          if (timeout) clearTimeout(timeout);
        }
      })() : Promise.resolve({
        status: "provider_not_configured" as const,
        provider: "RailCore",
        trains: [],
        message: "This timetable integration currently covers India only. No rail availability conclusion is made for other countries or cross-border routes.",
      });

      const infrastructureQueries: Array<{ kind: TransportResearchMode; filter: string }> = [
        { kind: "flight", filter: '["aeroway"="aerodrome"]' },
        { kind: "train", filter: '["railway"~"station|halt"]' },
        { kind: "bus", filter: '["amenity"="bus_station"]' },
        { kind: "ferry", filter: '["amenity"="ferry_terminal"]' },
      ];
      // Keep the core route response fast. Broad gateway discovery runs through
      // route.gateways independently and must not hold up road/rail results.
      const infrastructure: InfrastructureEvidence[] = infrastructureQueries.map(({ kind }) => ({
        kind, originCount: 0, destinationCount: 0, originExamples: [], destinationExamples: [],
        checked: false, reason: "Gateway discovery is running as a separate network-wide lookup.",
      }));

      const road = await roadPromise;
      const [trainAvailability] = await Promise.all([railPromise]);
      const result = {
        ...buildRouteResearch({ origin, destination, travelDate, road, infrastructure, retrievedAt: new Date().toISOString() }),
        trainAvailability,
        busAvailability: {
          status: "provider_not_configured" as const,
          provider: "Public GTFS / approved bus partner",
          message: supportsLocalTransitProviders(origin, destination)
            ? "Bus timetable coverage is currently limited to configured Indian public GTFS feeds. Nearby bus stations are not proof of a scheduled service."
            : "The configured public-bus timetable adapters cover India only. No bus availability conclusion is made for other countries or cross-border routes.",
        },
      };
      res.setHeader("cache-control", "no-store");
      return send(req, res, 200, trpcData(result));
    }
    if (path === "route.preview") {
      const rawStops = Array.isArray(input.stops) ? input.stops as Array<{ id?: string; title: string; location?: Point; geocode?: boolean }> : [];
      if (rawStops.length < 2) throw new Error("ROUTE_REQUIRES_TWO_STOPS");
      if (rawStops.length > 20) throw new Error("ROUTE_TOO_MANY_STOPS");
      const mode = input.mode ?? "driving";
      if (mode !== "driving" && mode !== "walking" && mode !== "bicycling") throw new Error("INVALID_ROUTE_MODE");
      const destination = String(input.destination ?? "");
      const stops = await Promise.all(rawStops.map(async stop => {
        if (!stop.geocode && stop.location && Number.isFinite(stop.location.lat) && Number.isFinite(stop.location.lng)
          && Math.abs(stop.location.lat) <= 90 && Math.abs(stop.location.lng) <= 180) {
          return { ...stop, location: stop.location, geocoded: false };
        }
        const query = [stop.title, destination].filter(Boolean).join(", ");
        if (!query.trim()) return { ...stop, geocoded: false };
        try {
          const url = new URL("https://photon.komoot.io/api/");
          url.searchParams.set("q", query);
          url.searchParams.set("limit", "1");
          if (rawStops.find(item => item.title === destination)?.location) {
            const center = rawStops.find(item => item.title === destination)!.location!;
            url.searchParams.set("lat", String(center.lat));
            url.searchParams.set("lon", String(center.lng));
          }
          const data = await photon(url) as { features?: PhotonFeature[] };
          const feature = data.features?.[0];
          if (!feature) return { ...stop, geocoded: false };
          return {
            ...stop,
            location: { lat: feature.geometry.coordinates[1], lng: feature.geometry.coordinates[0] },
            geocoded: true,
            formattedAddress: label(feature.properties),
          };
        } catch {
          return { ...stop, geocoded: false };
        }
      }));
      const unresolvedStops = stops.filter(stop => !stop.location);
      if (unresolvedStops.length) {
        return send(req, res, 200, trpcData({
          available: false, provider: "OpenStreetMap / Photon",
          status: "UNRESOLVED_STOPS", unresolvedStops: unresolvedStops.map(stop => stop.title),
          resolvedStops: stops,
        }));
      }
      const routerBase = mode === "walking" ? "https://routing.openstreetmap.de/routed-foot" : mode === "bicycling" ? "https://routing.openstreetmap.de/routed-bike" : "https://router.project-osrm.org";
      const coords = stops.map(stop => `${stop.location!.lng},${stop.location!.lat}`).join(";");
      const url = new URL(`${routerBase}/route/v1/driving/${coords}`);
      url.searchParams.set("overview", "full");
      url.searchParams.set("geometries", "polyline");
      url.searchParams.set("steps", "false");
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(`OSRM_HTTP_${response.status}`);
      const result = await response.json() as { code: string; routes?: Array<{ distance: number; duration: number; geometry: string; legs?: Array<{ distance: number; duration: number }> }>; waypoints?: Array<{ waypoint_index: number }> };
      const route = result.routes?.[0];
      if (result.code !== "Ok" || !route) return send(req, res, 200, trpcData({ available: false, provider: "OpenStreetMap routing", status: result.code, resolvedStops: stops }));
      const formatDuration = (seconds: number) => {
        const totalMinutes = Math.round(seconds / 60);
        const hours = Math.floor(totalMinutes / 60);
        const remainingMinutes = totalMinutes % 60;
        return hours ? `${hours}h ${remainingMinutes}m` : `${totalMinutes}m`;
      };
      const hours = Math.floor(route.duration / 3600);
      const minutes = Math.round((route.duration % 3600) / 60);
      const legs = (route.legs ?? []).map(leg => ({
        distanceKm: Math.round(leg.distance / 100) / 10,
        durationMinutes: Math.round(leg.duration / 60),
        duration: formatDuration(leg.duration),
      }));
      return send(req, res, 200, trpcData({
        available: true, provider: "OSRM / OpenStreetMap", retrievedAt: new Date().toISOString(),
        mode, distanceKm: Math.round(route.distance / 100) / 10,
        duration: hours ? `${hours}h ${minutes}m` : `${minutes}m`,
        durationSeconds: route.duration, legs, warnings: [], summary: "Road-network route estimate",
        geometry: route.geometry, waypointOrder: (result.waypoints ?? []).map(point => point.waypoint_index), alternatives: [],
        resolvedStops: stops,
      }));
    }
    return send(req, res, 404, { error: { json: { message: "TRAVEL_PROCEDURE_NOT_FOUND" } } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "TRAVEL_REQUEST_FAILED";
    const clientInputErrors = new Set([
      "REQUEST_INPUT_TOO_LARGE",
      "CITY_GUIDE_REQUIRES_CITY",
      "CITY_GUIDE_CITY_REQUIRED",
      "WEB_RESEARCH_ROUTE_REQUIRED",
      "WEB_RESEARCH_QUERY_TOO_SHORT",
      "INVALID_REQUEST_JSON",
      "INVALID_REQUEST_INPUT",
      "INVALID_PLACE_CATEGORY",
      "INVALID_SEARCH_COORDINATES",
      "INVALID_DESTINATION_IMAGE_QUERY",
      "INVALID_HOTEL_DESTINATION",
      "INVALID_HOTEL_DATES",
      "INVALID_HOTEL_CURRENCY_OR_NATIONALITY",
      "INVALID_GATEWAY_ACCESS_LABELS",
      "INVALID_GATEWAY_ACCESS_COUNTRY",
      "INVALID_ARRIVAL_AIRPORT_EVIDENCE",
      "INVALID_ROUTE_LABELS",
      "INVALID_DISPLAY_CURRENCY",
      "INVALID_RESEARCH_EVIDENCE",
      "INVALID_GATEWAY_COORDINATES",
      "INVALID_TRAVEL_DATE",
      "INVALID_GATEWAY_RADIUS",
      "INVALID_ROUTE_COORDINATES",
      "INVALID_FLIGHT_LOCATIONS",
      "INVALID_FLIGHT_DATE",
      "FLIGHT_ORIGIN_EQUALS_DESTINATION",
      "ROUTE_TOO_MANY_STOPS",
      "INVALID_ROUTE_MODE",
      "ROUTE_REQUIRES_TWO_STOPS",
    ]);
    const isUnsupportedFlightLocation = message.startsWith("FLIGHT_LOCATION_UNSUPPORTED:");
    const status = message === "LOCATION_NOT_FOUND" ? 404
      : clientInputErrors.has(message) || isUnsupportedFlightLocation ? 400
        : 502;
    const code = status === 404 ? "NOT_FOUND" : status === 400 ? "BAD_REQUEST" : "BAD_GATEWAY";
    console.error("[TripsForge API failure]", { requestId, path, status, message });
    return send(req, res, status, { error: { json: { message, code, data: { httpStatus: status, requestId } } } });
  }
}
