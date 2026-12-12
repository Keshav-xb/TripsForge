import { researchTrip, researchCityGuide } from "../lib/webIntelligence.js";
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

const nearbyPlaceCache = new Map<string, { expiresAt: number; value: unknown[] }>();
const placeDetailsCache = new Map<string, { expiresAt: number; value: unknown }>();
async function nearbyPlaces(input: { lat: number; lng: number; category: string; radius?: number }) {
  const lat = Number(input.lat), lng = Number(input.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error("INVALID_SEARCH_COORDINATES");
  const categories: Record<string, string[]> = {
    hospital: ['["amenity"="hospital"]'], police: ['["amenity"="police"]'], pharmacy: ['["amenity"="pharmacy"]'],
    attraction: ['["tourism"~"attraction|museum|viewpoint|artwork|gallery|theme_park|zoo|aquarium"]'],
    culture: ['["tourism"~"museum|gallery|artwork"]', '["amenity"~"theatre|arts_centre|cinema"]'],
    heritage: ['["historic"]', '["heritage"]'],
    nature: ['["leisure"~"park|nature_reserve|garden"]', '["natural"~"beach|waterfall|cave|peak"]'],
    adventure: ['["sport"]', '["leisure"~"sports_centre|water_park"]', '["tourism"~"viewpoint|theme_park"]'],
    food: ['["amenity"~"restaurant|cafe|food_court|ice_cream"]'], nightlife: ['["amenity"~"bar|pub|nightclub|music_venue"]'],
    shopping: ['["shop"~"mall|marketplace|department_store|craft"]'],
    family: ['["tourism"~"zoo|aquarium|theme_park"]', '["leisure"~"playground|water_park"]'],
    beach: ['["natural"="beach"]', '["leisure"="beach_resort"]'],
    wellness: ['["leisure"~"spa|fitness_centre"]', '["amenity"="public_bath"]'],
    photo: ['["tourism"~"viewpoint|attraction"]', '["natural"~"peak|waterfall"]'],
  };
  const allFilters = ['["tourism"~"attraction|museum|viewpoint|artwork|gallery|theme_park|zoo|aquarium"]', '["historic"]', '["leisure"~"park|nature_reserve|garden"]', '["natural"~"beach|waterfall|cave|peak"]', '["amenity"~"restaurant|cafe|theatre|arts_centre"]', '["shop"~"mall|marketplace|craft"]'];
  const filters = input.category === "all" ? allFilters : categories[input.category];
  if (!filters) throw new Error("INVALID_PLACE_CATEGORY");
  const radius = Math.min(15000, Math.max(500, Number(input.radius) || 10000));
  const cacheKey = [lat.toFixed(3), lng.toFixed(3), input.category, radius].join(":");
  const cached = nearbyPlaceCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const clauses = filters.flatMap(filter => ["node", "way"].map(type => `${type}${filter}(around:${radius},${lat},${lng});`)).join("");
  const query = `[out:json][timeout:20];(${clauses});out center tags 60;`;
  const regionalEndpoint = lng >= 25 && lng < 180 && lat >= -15 && lat <= 82
    ? "https://ovp.dresel.systems/api-as/interpreter"
    : lng >= -25 && lng < 60 && lat > 30 && lat <= 82 ? "https://ovp.dresel.systems/api/interpreter"
    : lng >= -25 && lng < 60 && lat >= -40 && lat <= 37 ? "https://ovp.dresel.systems/api-af/interpreter"
    : lng < -30 && lat >= -60 && lat <= 85 ? "https://ovp.dresel.systems/api-na/interpreter"
    : lng < -30 && lat < -15 ? "https://ovp.dresel.systems/api-sa/interpreter"
    : lng >= 110 && lat < -5 ? "https://ovp.dresel.systems/api-oc/interpreter" : undefined;
  const endpoints = Array.from(new Set([regionalEndpoint, "https://overpass.private.coffee/api/interpreter", "https://maps.vk.com/osm/tools/overpass/api/interpreter", "https://overpass-api.de/api/interpreter"].filter((value): value is string => Boolean(value))));
  const discoverFromWikipedia = async () => {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("generator", "geosearch");
    url.searchParams.set("ggscoord", `${lat}|${lng}`);
    // MediaWiki GeoData caps geosearch radius at 10,000 metres. Keep this fallback within the documented limit even when the primary OSM search covers a wider area.
    url.searchParams.set("ggsradius", String(Math.min(Math.max(radius, 5000), 10000)));
    url.searchParams.set("ggslimit", "50");
    url.searchParams.set("prop", "coordinates|pageimages|extracts|info");
    url.searchParams.set("exintro", "1");
    url.searchParams.set("explaintext", "1");
    url.searchParams.set("inprop", "url");
    url.searchParams.set("pithumbsize", "1400");
    url.searchParams.set("format", "json");
    const response = await fetch(url, { headers: { "User-Agent": "TripsForge/1.0 (https://www.tripsforge.com; contact: support@tripsforge.com)" }, signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error("WIKIPEDIA_GEOSEARCH_HTTP_" + response.status);
    const payload = await response.json() as { query?: { pages?: Record<string, { pageid: number; title: string; coordinates?: Array<{ lat: number; lon: number }>; thumbnail?: { source: string }; extract?: string; fullurl?: string }> }; error?: { code?: string; info?: string } };
    if (payload.error) throw new Error("WIKIPEDIA_GEOSEARCH_" + (payload.error.code ?? "ERROR") + ": " + (payload.error.info ?? "request rejected"));
    const rows = Object.values(payload.query?.pages ?? {});
    const categoryTerms: Record<string, RegExp> = {
      attraction: /\b(attraction|landmark|monument|tower|palace|cathedral|basilica|museum|viewpoint|park|zoo|aquarium)\b/i,
      culture: /\b(museum|gallery|art|theatre|theater|opera|concert|cultural|cinema|library)\b/i,
      heritage: /\b(historic|history|heritage|medieval|ancient|monument|memorial|palace|castle|fort|cathedral)\b/i,
      nature: /\b(park|garden|forest|nature|reserve|lake|river|waterfall|mountain|beach|island|botanical)\b/i,
      adventure: /\b(climbing|hiking|ski|sport|stadium|adventure|trail|cycling|water.?sport)\b/i,
      food: /\b(market|food|restaurant|cuisine|bakery|wine|brewery|culinary)\b/i,
      nightlife: /\b(nightclub|music|jazz|bar|pub|concert|cabaret|venue)\b/i,
      shopping: /\b(market|shopping|department store|boutique|mall|bazaar)\b/i,
      family: /\b(zoo|aquarium|theme park|amusement|playground|science museum|children)\b/i,
      beach: /\b(beach|seaside|coast|waterfront|island)\b/i,
      wellness: /\b(spa|thermal bath|hot spring|wellness|sauna|bathhouse)\b/i,
      photo: /\b(viewpoint|panorama|lookout|observation|scenic|tower|belvedere)\b/i,
      all: /.+/i,
    };
    const matcher = categoryTerms[input.category];
    return rows.flatMap(item => {
      const coordinate = item.coordinates?.[0];
      if (!coordinate || !Number.isFinite(coordinate.lat) || !Number.isFinite(coordinate.lon)) return [];
      const description = String(item.extract ?? "").replace(/\s+/g, " ").trim();
      if (!matcher?.test(item.title + " " + description)) return [];
      const deltaLat = (coordinate.lat - lat) * 111;
      const deltaLng = (coordinate.lon - lng) * 111 * Math.cos(lat * Math.PI / 180);
      const distanceKm = Math.sqrt(deltaLat * deltaLat + deltaLng * deltaLng);
      if (distanceKm > radius / 1000 * 1.15) return [];
      return [{ id: "wiki-" + item.pageid, name: item.title, category: input.category, kind: input.category, address: "", location: { lat: coordinate.lat, lng: coordinate.lon }, website: item.fullurl ?? "https://en.wikipedia.org/?curid=" + item.pageid, sourceUrl: item.fullurl ?? "https://en.wikipedia.org/?curid=" + item.pageid, imageUrl: item.thumbnail?.source ?? "", description: description.slice(0, 700), openingHours: "", phone: "", source: "Wikipedia", priceStatus: "not_listed", distanceFromDestinationKm: Math.round(distanceKm * 10) / 10 }];
    });
  };
  const providerAttempts = endpoints.map(async endpoint => {
    const host = new URL(endpoint).host;
    const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "User-Agent": "TripsForge/1.0 (https://www.tripsforge.com; global experiences discovery)" }, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(host + ": HTTP " + response.status);
    const body = await response.text();
    if (!body.trimStart().startsWith("{")) throw new Error(host + ": non-JSON response");
    const payload = JSON.parse(body) as { elements?: OverpassElement[] };
    if (!Array.isArray(payload.elements)) throw new Error(host + ": invalid response");
    return payload;
  });
  // Start the independent editorial fallback at the same time as map discovery.
  // Sequential fallback could exceed the serverless execution window: Overpass can
  // consume 6s, then Wikipedia another 7s, turning a recoverable provider issue into 502.
  const [mapResult, editorialResult] = await Promise.allSettled([
    Promise.any(providerAttempts),
    discoverFromWikipedia(),
  ]);
  const data: { elements?: OverpassElement[] } = mapResult.status === "fulfilled" ? mapResult.value : { elements: [] };
  const providerFailure = mapResult.status === "rejected"
    ? (mapResult.reason instanceof AggregateError
      ? mapResult.reason.errors.map((item: unknown) => item instanceof Error ? item.message : "provider failed").join("; ")
      : "all map providers failed")
    : "";
  const seen = new Set<string>();
  const osmPlaces = (data.elements ?? []).flatMap(element => {
    const point = element.center ?? (element.lat !== undefined && element.lon !== undefined ? { lat: element.lat, lon: element.lon } : undefined);
    if (!point) return [];
    const tags = element.tags ?? {};
    const name = tags["name:en"] ?? tags["official_name:en"] ?? tags.int_name ?? tags.official_name ?? tags.name;
    if (!name) return [];
    const id = `${element.type}-${element.id}`;
    if (seen.has(id)) return [];
    seen.add(id);
    const address = [tags["addr:street"], tags["addr:city"] ?? tags["addr:town"], tags["addr:country"]].filter(Boolean).join(", ");
    const commons = String(tags.wikimedia_commons ?? "");
    const imageUrl = tags.image ?? (commons.startsWith("File:") ? "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(commons.slice(5)) : "");
    return [{ id, name, category: input.category, kind: tags.tourism ?? tags.amenity ?? tags.leisure ?? tags.historic ?? tags.natural ?? tags.shop ?? tags.sport ?? input.category, address, location: { lat: point.lat, lng: point.lon }, website: tags.website ?? tags["contact:website"] ?? "", openingHours: tags.opening_hours ?? "", phone: tags.phone ?? tags["contact:phone"] ?? "", imageUrl, source: "OpenStreetMap", priceStatus: "not_listed" }];
  }).slice(0, 60);
  // Always supplement map data with editorial geosearch. A successful but sparse
  // Overpass response must not suppress independent discovery sources.
  const editorialPlaces: any[] = editorialResult.status === "fulfilled" ? editorialResult.value : [];
  const normalizedName = (value: unknown) => String(value ?? "").normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const merged = [...osmPlaces, ...editorialPlaces].filter(place => {
    const name = normalizedName((place as any).name);
    if (!name || seen.has("name:" + name)) return false;
    seen.add("name:" + name);
    return true;
  });
  // A temporary map-provider outage is a degraded discovery result, not an API
  // gateway failure. Return any independently researched Wikipedia places; when
  // neither source has results, let the UI show a truthful empty state and retry.
  const places = merged.slice(0, 60);
  nearbyPlaceCache.set(cacheKey, { value: places, expiresAt: Date.now() + (places.length ? 20 : 1) * 60_000 });
  if (nearbyPlaceCache.size > 300) nearbyPlaceCache.delete(nearbyPlaceCache.keys().next().value!);
  return places;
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
};

async function openMeteoLocationSearch(query: string) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count", "8");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const response = await fetch(url, {
    headers: { "User-Agent": "TripsForge/1.0 (travel planning MVP)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`OPEN_METEO_GEOCODING_HTTP_${response.status}`);
  const data = await response.json() as { results?: OpenMeteoGeocodingResult[] };
  return (data.results ?? []).map(item => {
    const secondary = [item.admin2, item.admin1, item.country].filter(Boolean).join(", ");
    const description = [item.name, secondary].filter(Boolean).join(", ");
    return {
      placeId: `geonames:${item.id}`,
      description,
      location: { lat: item.latitude, lng: item.longitude },
      name: item.name,
      secondary,
    };
  });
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
  if (req.method !== "GET") {
    return send(req, res, 405, { error: { json: { message: "METHOD_NOT_ALLOWED", code: "METHOD_NOT_SUPPORTED" } } });
  }
  try {
    const { input } = requestData(req);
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
      if (response.status === 204) return send(req, res, 200, trpcData({ status: "no_availability", hotels: [], provider: "Nuitée Connect" }));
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
      const hotels = rawHotels.slice(0, 30).flatMap((item: any) => {
        if (!item || typeof item !== "object") return [];
        const hotel = item.hotel ?? item.hotelData ?? item.hotelDetails ?? hotelMetadata.get(String(item.hotelId ?? "")) ?? {};
        const roomTypes = Array.isArray(item.roomTypes) ? item.roomTypes : [];
        const rates = roomTypes.flatMap((room: any) => Array.isArray(room.rates) ? room.rates : []).filter((rate: any) => rate && typeof rate === "object");
        const rate = rates[0];
        const amount = Number(item.offerRetailRate?.amount ?? rate?.retailRate?.total?.[0]?.amount ?? rate?.price ?? rate?.total ?? rate?.amount);
        const rateCurrency = String(item.offerRetailRate?.currency ?? rate?.retailRate?.total?.[0]?.currency ?? rate?.currency ?? currency).toUpperCase();
        return [{
          hotelId: String(item.hotelId ?? hotel.hotelId ?? ""),
          name: String(hotel.name ?? hotel.hotelName ?? item.name ?? "Hotel"),
          address: String(hotel.address ?? hotel.hotelAddress ?? item.address ?? ""),
          image: String(hotel.main_photo ?? hotel.mainPhoto ?? hotel.thumbnail ?? hotel.hotelImages?.find?.((photo: any) => photo?.defaultImage)?.url ?? hotel.hotelImages?.[0]?.url ?? ""),
          rating: Number(hotel.stars ?? hotel.rating ?? hotel.starRating ?? 0) || null,
          reviewScore: Number(hotel.rating ?? hotel.reviewScore ?? 0) || null,
          price: Number.isFinite(amount) && amount > 0 ? amount : null,
          currency: rateCurrency,
          roomName: String(rate?.name ?? rate?.roomName ?? roomTypes[0]?.name ?? ""),
          boardType: String(rate?.boardType ?? ""),
          refundable: Boolean(rate?.cancellationPolicies?.refundableTag === "RFN" || rate?.refundable),
          rateId: typeof rate?.rateId === "string" ? rate.rateId : undefined,
          supplier: String(rate?.supplier ?? "Nuitée"),
        }];
      });
      res.setHeader("cache-control", "private, max-age=60");
      return send(req, res, 200, trpcData({ status: hotels.length ? "offers_found" : "no_availability", hotels, provider: "Nuitée Connect", retrievedAt: new Date().toISOString(), checkin, checkout, currency }));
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
      url.searchParams.set("limit", "8");
      url.searchParams.set("lang", "en");
      const query = String(input.query ?? "").trim();
      if (query.length < 2 || query.length > 120) {
        return send(req, res, 200, trpcData({ provider: "OpenStreetMap / Photon", retrievedAt: new Date().toISOString(), results: [] }));
      }
      let results: Array<{ placeId: string; description: string; location: Point; name: string; secondary: string }>;
      let provider = "OpenStreetMap / Photon";
      try {
        const data = await photonSearch(url) as { features?: PhotonFeature[] };
        results = (data.features ?? []).map(feature => ({
          placeId: feature.properties.osm_type && feature.properties.osm_id ? `${feature.properties.osm_type}:${feature.properties.osm_id}` : "",
          placeType: feature.properties.type ?? "unknown",
          description: label(feature.properties),
          location: { lat: feature.geometry.coordinates[1], lng: feature.geometry.coordinates[0] },
          name: feature.properties.name ?? label(feature.properties),
          secondary: [feature.properties.city, feature.properties.state, feature.properties.country].filter(Boolean).join(", "),
        })).filter(item => item.description);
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
    if (path === "places.details") {
      const title = String(input.title ?? "").trim();
      const lat = Number(input.lat), lng = Number(input.lng);
      if (title.length < 2 || title.length > 180 || !Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error("INVALID_PLACE_DETAILS_INPUT");
      const cacheKey = title.toLowerCase() + ":" + lat.toFixed(3) + ":" + lng.toFixed(3);
      const cached = placeDetailsCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) return send(req, res, 200, trpcData(cached.value));
      const url = new URL("https://en.wikipedia.org/w/api.php");
      url.searchParams.set("action", "query"); url.searchParams.set("generator", "geosearch");
      url.searchParams.set("ggscoord", lat + "|" + lng); url.searchParams.set("ggsradius", "1000"); url.searchParams.set("ggslimit", "30");
      url.searchParams.set("prop", "coordinates|pageimages|extracts|info"); url.searchParams.set("exintro", "1");
      url.searchParams.set("explaintext", "1"); url.searchParams.set("inprop", "url"); url.searchParams.set("pithumbsize", "1600"); url.searchParams.set("format", "json");
      const response = await fetch(url, { headers: { "User-Agent": "TripsForge/1.0 (https://www.tripsforge.com; place guide)" }, signal: AbortSignal.timeout(7000) });
      if (!response.ok) throw new Error("PLACE_GUIDE_RESEARCH_HTTP_" + response.status);
      const payload = await response.json() as { query?: { pages?: Record<string, { pageid: number; title: string; coordinates?: Array<{ lat: number; lon: number }>; thumbnail?: { source: string }; extract?: string; fullurl?: string }> } };
      const normalize = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
      const wanted = normalize(title);
      const candidates = Object.values(payload.query?.pages ?? {}).map(page => ({ page, score: normalize(page.title) === wanted ? 4 : normalize(page.title).includes(wanted) || wanted.includes(normalize(page.title)) ? 2 : 0 })).filter(item => item.score > 0 && String(item.page.extract ?? "").length > 100).sort((a,b) => b.score-a.score);
      const match = candidates[0]?.page;
      const value = match ? { title: match.title, description: String(match.extract ?? "").replace(/\s+/g, " ").trim().slice(0, 1800), sourceUrl: match.fullurl ?? "https://en.wikipedia.org/?curid=" + match.pageid, images: match.thumbnail?.source ? [{ url: match.thumbnail.source, caption: match.title, sourceUrl: match.fullurl ?? "" }] : [], researchedAt: new Date().toISOString(), researchStatus: "article_match" } : { title, description: "", sourceUrl: "", images: [], researchedAt: new Date().toISOString(), researchStatus: "no_reliable_article_match" };
      placeDetailsCache.set(cacheKey, { expiresAt: Date.now() + 21600000, value });
      return send(req, res, 200, trpcData(value));
    }
    if (path === "places.nearby") {
      const places = await nearbyPlaces(input as { lat: number; lng: number; category: string; radius?: number });
      return send(req, res, 200, trpcData({ provider: "OpenStreetMap / Overpass", retrievedAt: new Date().toISOString(), places }));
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
      if (!response.ok) {
        const providerMessage = (await response.text()).slice(0, 240);
        console.warn("[TripsForge route provider]", { status: response.status, message: providerMessage });
        return send(req, res, 200, trpcData({ available: false, provider: "OpenStreetMap routing", status: "ROUTE_PROVIDER_UNAVAILABLE", message: "The public routing service rejected this route request. Your places are still available; try a shorter route or another travel mode.", resolvedStops: stops }));
      }
      const result = await response.json() as { code: string; routes?: Array<{ distance: number; duration: number; geometry: string; legs?: Array<{ distance: number; duration: number; summary?: string }> }>; waypoints?: Array<{ waypoint_index: number }> };
      const route = result.routes?.[0];
      if (result.code !== "Ok" || !route) return send(req, res, 200, trpcData({ available: false, provider: "OpenStreetMap routing", status: result.code, resolvedStops: stops }));
      const hours = Math.floor(route.duration / 3600);
      const minutes = Math.round((route.duration % 3600) / 60);
      return send(req, res, 200, trpcData({
        available: true, provider: "OSRM / OpenStreetMap", retrievedAt: new Date().toISOString(),
        mode, distanceKm: Math.round(route.distance / 100) / 10,
        duration: hours ? `${hours}h ${minutes}m` : `${minutes}m`,
        durationSeconds: route.duration, warnings: [], summary: "Road-network route estimate",
        geometry: route.geometry,
        legs: (route.legs ?? []).map((leg, index) => ({ fromStopId: stops[index]?.id ?? null, toStopId: stops[index + 1]?.id ?? null, distanceKm: Math.round(leg.distance / 100) / 10, durationSeconds: leg.duration, duration: Math.floor(leg.duration / 3600) ? String(Math.floor(leg.duration / 3600)) + "h " + String(Math.round((leg.duration % 3600) / 60)) + "m" : String(Math.round(leg.duration / 60)) + "m", summary: leg.summary ?? null })),
        waypointOrder: (result.waypoints ?? []).map(point => point.waypoint_index), alternatives: [],
        resolvedStops: stops,
      }));
    }
    return send(req, res, 404, { error: { json: { message: "TRAVEL_PROCEDURE_NOT_FOUND" } } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "TRAVEL_REQUEST_FAILED";
    const clientInputErrors = new Set([
      "REQUEST_INPUT_TOO_LARGE",
      "CITY_GUIDE_REQUIRES_CITY",
      "INVALID_REQUEST_JSON",
      "INVALID_REQUEST_INPUT",
      "INVALID_PLACE_CATEGORY",
      "INVALID_SEARCH_COORDINATES",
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
