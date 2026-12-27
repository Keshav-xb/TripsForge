/**
 * Free, source-backed geographic services for TripsForge.
 *
 * Public endpoints are best-effort, not an SLA-backed production service.
 * This module uses a bounded per-process cache and per-provider request pacing.
 * Serverless instances do not share state, so this is best-effort protection,
 * not a global rate limiter or a substitute for a hosted cache.
 */
import {
  hasNonLatinScript,
  isExcludedPlaceKind,
  isJunkPlaceName,
  isValidPlacePhotoUrl,
  pickEnglishAddress,
  pickEnglishDescription,
  pickEnglishName,
  pickLocalAddress,
  pickLocalName,
  resolveEnglishWikipediaTitle,
} from "./englishPlace.js";

const USER_AGENT = "TripsForge/1.0 (+https://www.tripsforge.com; contact: contact@tripsforge.com)";

const timeoutMs = 8_000;
const cacheTtlMs = 5 * 60_000;
const maxCacheEntries = 300;
const responseCache = new Map<string, { expiresAt: number; value: unknown }>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const nextProviderRequestAt = new Map<string, number>();

async function waitForProviderSlot(host: string): Promise<void> {
  const intervalMs = host === "nominatim.openstreetmap.org" ? 1_100
    : host === "overpass-api.de" ? 1_000
    : 250;
  const now = Date.now();
  const scheduledAt = Math.max(now, nextProviderRequestAt.get(host) ?? now);
  nextProviderRequestAt.set(host, scheduledAt + intervalMs);
  const waitMs = scheduledAt - now;
  if (waitMs > 0) await new Promise(resolve => setTimeout(resolve, waitMs));
}

async function getJson<T>(url: URL): Promise<T> {
  const key = url.toString();
  const cached = responseCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value as T;
  if (cached) responseCache.delete(key);
  const pending = inFlightRequests.get(key);
  if (pending) return pending as Promise<T>;
  const request = (async (): Promise<T> => {
    await waitForProviderSlot(url.hostname);
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error("GEO_PROVIDER_HTTP_" + response.status);
    const body = await response.text();
    let value: T;
    try {
      value = JSON.parse(body) as T;
    } catch {
      throw new Error("GEO_PROVIDER_INVALID_JSON");
    }
    for (const [cacheKey, entry] of Array.from(responseCache.entries())) {
      if (entry.expiresAt <= Date.now()) responseCache.delete(cacheKey);
    }
    while (responseCache.size >= maxCacheEntries) {
      const oldestKey = responseCache.keys().next().value;
      if (oldestKey === undefined) break;
      responseCache.delete(oldestKey);
    }
    responseCache.set(key, { expiresAt: Date.now() + cacheTtlMs, value });
    return value;
  })();
  inFlightRequests.set(key, request);
  try { return await request; }
  finally { if (inFlightRequests.get(key) === request) inFlightRequests.delete(key); }
}

export type GeoPoint = { lat: number; lng: number };
function distanceKm(a: GeoPoint, b: GeoPoint) {
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const value = Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export async function searchPlaces(query: string) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count", "20");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const data = await getJson<{ results?: Array<{
    id: number; name: string; latitude: number; longitude: number;
    country?: string; admin1?: string; admin2?: string; feature_code?: string; population?: number;
  }> }>(url);
  const q = query.trim().toLowerCase();
  return (data.results ?? [])
    .map(item => {
      const secondary = [item.admin2, item.admin1, item.country].filter(Boolean).join(", ");
      const description = [item.name, secondary].filter(Boolean).join(", ");
      const lower = item.name.trim().toLowerCase();
      const fc = (item.feature_code ?? "").toLowerCase();
      let score = 0;
      if (lower === q) score += 1000;
      else if (lower.startsWith(q)) score += 450;
      else if (lower.includes(q)) score += 180;
      if (fc === "pplc") score += 300;
      else if (fc === "ppla") score += 220;
      else if (fc === "ppla2") score += 140;
      if (typeof item.population === "number" && item.population > 0) {
        score += Math.min(480, Math.log10(item.population + 1) * 75);
      }
      return {
        placeId: `geonames:${item.id}`,
        description,
        name: item.name,
        secondary,
        placeType: item.feature_code ?? "unknown",
        location: { lat: item.latitude, lng: item.longitude },
        _score: score,
      };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 8)
    .map(({ _score, ...rest }) => rest);
}

export async function resolvePlace(query: string) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "1");
  const results = await getJson<Array<{
    place_id: number; display_name: string; lat: string; lon: string;
    type?: string; address?: Record<string, string>;
  }>>(url);
  const first = results[0];
  if (!first) return null;
  const address = first.address ?? {};
  return {
    provider: "OpenStreetMap Nominatim",
    retrievedAt: new Date().toISOString(),
    placeId: String(first.place_id),
    formattedAddress: first.display_name,
    location: { lat: Number(first.lat), lng: Number(first.lon) },
    city: address.city ?? address.town ?? address.village ?? address.county ?? "",
    country: address.country ?? "",
    countryCode: address.country_code?.toUpperCase() ?? "",
    types: [first.type ?? "unknown"],
  };
}

export async function findNearbyPlaces(input: {
  lat: number; lng: number; radiusMeters?: number; limit?: number; category?: "attraction" | "culture" | "nature" | "food" | "family" | "heritage" | "adventure";
}) {
  const radius = Math.min(Math.max(input.radiusMeters ?? 5000, 500), 20_000);
  const around = "(around:" + radius + "," + input.lat + "," + input.lng + ")";
  const includeSport = input.category === "adventure";
  const query = "[out:json][timeout:18];("
    + "node" + around + "[name][tourism];way" + around + "[name][tourism];"
    + "node" + around + "[name][historic];way" + around + "[name][historic];"
    + "node" + around + "[name][heritage];way" + around + "[name][heritage];"
    + "node" + around + "[name][amenity~\"museum|restaurant|cafe|theatre|arts_centre|zoo|aquarium|food_court|playground\"];"
    + "way" + around + "[name][amenity~\"museum|restaurant|cafe|theatre|arts_centre|zoo|aquarium|food_court|playground\"];"
    + "node" + around + "[name][leisure~\"park|nature_reserve|garden|water_park|playground|miniature_golf\"];"
    + "way" + around + "[name][leisure~\"park|nature_reserve|garden|water_park|playground|miniature_golf\"];"
    + "node" + around + "[name][natural~\"beach|waterfall|cave|peak\"];"
    + (includeSport ? "node" + around + "[name][sport];" : "")
    + ");out center tags;";
  type OverpassResponse = { elements?: Array<{
    type: string; id: number; lat?: number; lon?: number;
    center?: { lat: number; lon: number }; tags?: Record<string, string>;
  }> };
  const endpoints = [
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
  ];
  let data: OverpassResponse | undefined;
  let lastError: unknown;
  for (const endpoint of endpoints) {
    const url = new URL(endpoint);
    url.searchParams.set("data", query);
    try { data = await getJson<OverpassResponse>(url); break; }
    catch (error) {
      lastError = error;
      const detail = error instanceof Error ? error.message : String(error);
    }
  }
  if (!data) throw lastError instanceof Error ? lastError : new Error("GEO_PROVIDER_UNAVAILABLE");
  return (data.elements ?? []).map(item => {
    const tags = item.tags ?? {};
    const tourism = tags.tourism ?? "";
    const amenity = tags.amenity ?? "";
    const leisure = tags.leisure ?? "";
    const kind = tourism || amenity || leisure ||
      (tags.historic && tags.historic !== "yes" ? tags.historic : "") ||
      tags.natural || tags.sport || "";
    const category = /hotel|hostel|guest_house|motel|apartment|camp_site|chalet|alpine_hut/.test(tourism) ? "lodging"
      : /nightclub|stripclub|brothel|casino|bar|pub/.test(amenity) ? "nightlife"
      : /restaurant|cafe|food_court/.test(amenity) ? "food"
      : /playground|theme_park|zoo|aquarium|miniature_golf/.test(leisure + " " + tourism + " " + amenity) ? "family"
      : /park|nature_reserve|garden|water_park/.test(leisure) || /beach|waterfall|cave|peak/.test(tags.natural ?? "") ? "nature"
      : Boolean(tags.historic || tags.heritage) ? "heritage"
      : /museum|gallery|artwork/.test(tourism) || /theatre|arts_centre/.test(amenity) ? "culture"
      : /zoo|aquarium|theme_park/.test(tourism) || /zoo|aquarium/.test(amenity) ? "family"
      : tags.sport ? "adventure" : "attraction";
    const commons = tags.wikimedia_commons?.replace(/^File:/, "");
    const commonsImage = commons && isValidPlacePhotoUrl(commons)
      ? "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(commons) + "?width=720"
      : "";
    const directImage = tags.image && isValidPlacePhotoUrl(tags.image) ? tags.image : "";
    const englishName = pickEnglishName(tags);
    const localName = pickLocalName(tags, englishName);
    const localAddress = pickLocalAddress(tags);
    const cuisine = (tags.cuisine ?? "")
      .split(";")
      .map(part => part.trim().replaceAll("_", " "))
      .filter(Boolean)
      .slice(0, 3)
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" · ");
    const englishStreet = [tags["addr:street:en"], tags["addr:street"]].find(
      (part): part is string => Boolean(part?.trim() && !hasNonLatinScript(part)),
    );
    const fullEnglishStreet = englishStreet
      ? [tags["addr:housenumber"], englishStreet]
          .filter((part): part is string => Boolean(part?.trim() && !hasNonLatinScript(part)))
          .join(" ")
      : "";
    const districtPart = [
      tags["addr:neighbourhood:en"],
      tags["addr:suburb:en"],
      tags["addr:quarter:en"],
      tags["addr:district:en"],
      tags["addr:neighbourhood"],
      tags["addr:suburb"],
      tags["addr:quarter"],
      tags["addr:district"],
    ].find((part): part is string => Boolean(part?.trim() && !hasNonLatinScript(part)));
    const cityPart = [
      [tags["addr:city:en"], tags["addr:town:en"], tags["addr:city"], tags["addr:town"]].find(
        (part): part is string => Boolean(part?.trim() && !hasNonLatinScript(part)),
      ),
      [tags["addr:country:en"], tags["addr:country"]].find(
        (part): part is string => Boolean(part?.trim() && !hasNonLatinScript(part)),
      ),
    ]
      .filter((part): part is string => Boolean(part?.trim()))
      .join(", ");
    const candidateAddress = [fullEnglishStreet, districtPart, cityPart].filter(Boolean).join(", ") || pickEnglishAddress(tags);
    const richAddress =
      candidateAddress && candidateAddress.trim().length >= 4 && !/^[\d\s\-/,.:#]+$/.test(candidateAddress.trim())
        ? candidateAddress.trim()
        : "";
    return {
      id: "osm:" + item.type + ":" + item.id,
      name: englishName,
      category,
      kind: kind || category,
      address: richAddress,
      localName: localName || undefined,
      localAddress: localAddress || undefined,
      cuisine: cuisine || undefined,
      phone: tags.phone ?? tags["contact:phone"] ?? undefined,
      priceTag: tags["price:range"] ?? tags.price ?? tags.charge ?? undefined,
      vegetarian: tags["diet:vegetarian"] === "yes" || tags["diet:vegetarian"] === "only" || undefined,
      vegan: tags["diet:vegan"] === "yes" || tags["diet:vegan"] === "only" || undefined,
      takeaway: tags.takeaway === "yes" || tags.takeaway === "only" || undefined,
      outdoorSeating: tags.outdoor_seating === "yes" || undefined,
      description: pickEnglishDescription(tags),
      image: directImage || commonsImage,
      website: tags.website ?? tags["contact:website"] ?? "",
      openingHours: tags.opening_hours ?? "",
      wikipedia: tags.wikipedia ?? "",
      wikidata: tags.wikidata ?? "",
      wikipediaUrl: "",
      location: {
        lat: item.lat ?? item.center?.lat ?? 0,
        lng: item.lon ?? item.center?.lon ?? 0,
      },
      source: "OpenStreetMap",
      sourceUrl: "https://www.openstreetmap.org/" + item.type + "/" + item.id,
    };
  }).filter(item =>
    item.name &&
    item.category !== "nightlife" &&
    !isJunkPlaceName(item.name) &&
    !isExcludedPlaceKind(item.kind, item.category) &&
    item.location.lat !== 0 &&
    item.location.lng !== 0,
  )
    // Some OSM relations have stale or malformed centroids. Never return out-of-area
    // records that can create absurd cross-country itinerary legs.
    .filter(item => distanceKm({ lat: input.lat, lng: input.lng }, item.location) <= radius / 1000 + 1)
    .filter(item => {
      if (!input.category) return true;
      const matches: Record<NonNullable<typeof input.category>, string[]> = {
        attraction: ["attraction", "culture", "heritage", "family", "nature"],
        culture: ["culture", "heritage"],
        nature: ["nature"],
        food: ["food"],
        family: ["family"],
        heritage: ["heritage"],
        adventure: ["adventure"],
      };
      return matches[input.category].includes(item.category);
    })
    .sort((a, b) => {
      const iconicKind = /^(castle|palace|museum|gallery|theme_park|zoo|aquarium|cathedral|temple|shrine|viewpoint|park|garden|waterfall|beach|marketplace|theatre|arts_centre)$/i;
      const score = (item: { name: string; wikipedia: string; wikidata: string; image: string; description: string; kind: string; openingHours: string; website: string }) =>
        (item.wikipedia ? 25 : 0) +
        (item.wikidata ? 20 : 0) +
        (item.image ? 16 : 0) +
        (!hasNonLatinScript(item.name) ? 14 : -15) +
        (item.description ? 8 : 0) +
        (iconicKind.test(item.kind) ? 8 : 0) +
        (/^(monument|memorial)$/i.test(item.kind) && !item.wikipedia && !item.wikidata && !item.image ? -12 : 0) +
        (item.openingHours ? 4 : 0) +
        (item.website ? 3 : 0);
      return score(b) - score(a);
    })
    .filter((item, _index, arr) => {
      const key = item.name.toLowerCase().replace(/[^a-z0-9\u3040-\u9fff]+/g, "").trim();
      return arr.findIndex(other => other.name.toLowerCase().replace(/[^a-z0-9\u3040-\u9fff]+/g, "").trim() === key) === _index;
    })
    .slice(0, input.limit ?? 40);
}

export async function getWikipediaPlaceMedia(wikipediaTag: string): Promise<{ url: string; pageUrl: string } | null> {
  const raw = wikipediaTag.trim();
  if (!raw) return null;
  const separator = raw.indexOf(":");
  const originalLang = separator > 0 ? raw.slice(0, separator) : "en";
  const originalTitle = separator > 0 ? raw.slice(separator + 1) : raw;
  if (!/^[a-z-]{2,12}$/i.test(originalLang) || !originalTitle) return null;

  const enTitle = originalLang.toLowerCase() === "en"
    ? originalTitle.replace(/ /g, "_")
    : (await resolveEnglishWikipediaTitle(raw))?.replace(/ /g, "_");
  const language = enTitle ? "en" : originalLang;
  const title = enTitle || originalTitle;

  const url = new URL(`https://${language}.wikipedia.org/w/api.php`);
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  url.searchParams.set("prop", "pageimages");
  url.searchParams.set("pithumbsize", "720");
  url.searchParams.set("titles", title);
  const data = await getJson<{ query?: { pages?: Record<string, { thumbnail?: { source?: string } }> } }>(url);
  const image = Object.values(data.query?.pages ?? {}).find(page => isValidPlacePhotoUrl(page.thumbnail?.source))?.thumbnail?.source;
  if (!image) return null;
  return {
    url: image,
    pageUrl: `https://${language}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
  };
}

export async function getRoadRoute(stops: GeoPoint[]) {
  if (stops.length < 2 || stops.length > 12) throw new Error("ROUTE_REQUIRES_2_TO_12_STOPS");
  const coordinates = stops.map(point => `${point.lng},${point.lat}`).join(";");
  const url = new URL(`https://router.project-osrm.org/route/v1/driving/${coordinates}`);
  url.searchParams.set("overview", "full");
  url.searchParams.set("geometries", "polyline");
  url.searchParams.set("steps", "false");
  const data = await getJson<{
    code: string;
    routes?: Array<{
      distance: number; duration: number; geometry: string;
      legs?: Array<{ distance: number; duration: number; summary?: string }>;
    }>;
    waypoints?: Array<{ name: string; location: [number, number] }>;
  }>(url);
  const route = data.routes?.[0];
  if (data.code !== "Ok" || !route) return null;
  return {
    provider: "OSRM public demo (OpenStreetMap data)",
    retrievedAt: new Date().toISOString(),
    mode: "driving" as const,
    distanceKm: Math.round(route.distance / 100) / 10,
    durationSeconds: Math.round(route.duration),
    legs: (route.legs ?? []).map(leg => ({
      distanceKm: Math.round(leg.distance / 100) / 10,
      durationMinutes: Math.max(1, Math.round(leg.duration / 60)),
      duration: Math.floor(leg.duration / 3600)
        ? Math.floor(leg.duration / 3600) + "h " + Math.round((leg.duration % 3600) / 60) + "m"
        : Math.max(1, Math.round(leg.duration / 60)) + "m",
    })),
    geometry: route.geometry,
    waypoints: data.waypoints ?? [],
    disclaimer: "Road-routing estimate. Not a live traffic ETA or public-transport schedule.",
  };
}
