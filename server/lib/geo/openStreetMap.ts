/**
 * Free, source-backed geographic services for TripsForge.
 *
 * Public endpoints are best-effort, not an SLA-backed production service.
 * Keep this module server-side, cache successful results, throttle requests,
 * and make the provider URLs configurable so we can migrate without a client release.
 */
const USER_AGENT = "TripsForge/1.0 (+https://www.tripsforge.com; contact: contact@tripsforge.com)";
const timeoutMs = 12_000;

async function getJson<T>(url: URL): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`GEO_PROVIDER_HTTP_${response.status}`);
  return (await response.json()) as T;
}

export type GeoPoint = { lat: number; lng: number };

export async function searchPlaces(query: string) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count", "8");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const data = await getJson<{ results?: Array<{
    id: number; name: string; latitude: number; longitude: number;
    country?: string; admin1?: string; admin2?: string; feature_code?: string;
  }> }>(url);
  return (data.results ?? []).map(item => {
    const secondary = [item.admin2, item.admin1, item.country].filter(Boolean).join(", ");
    return {
      placeId: `geonames:${item.id}`,
      description: [item.name, secondary].filter(Boolean).join(", "),
      name: item.name,
      secondary,
      placeType: item.feature_code ?? "unknown",
      location: { lat: item.latitude, lng: item.longitude },
    };
  });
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
  lat: number; lng: number; radiusMeters?: number; limit?: number;
}) {
  const radius = Math.min(Math.max(input.radiusMeters ?? 5000, 500), 20_000);
  const query = `[out:json][timeout:20];(node(around:${radius},${input.lat},${input.lng})[name][tourism];way(around:${radius},${input.lat},${input.lng})[name][tourism];relation(around:${radius},${input.lat},${input.lng})[name][tourism];node(around:${radius},${input.lat},${input.lng})[name][historic];way(around:${radius},${input.lat},${input.lng})[name][historic];node(around:${radius},${input.lat},${input.lng})[name][amenity~"museum|restaurant|cafe|theatre"];);out center tags;`;
  const url = new URL("https://overpass-api.de/api/interpreter");
  url.searchParams.set("data", query);
  const data = await getJson<{ elements?: Array<{
    type: string; id: number; lat?: number; lon?: number;
    center?: { lat: number; lon: number }; tags?: Record<string, string>;
  }> }>(url);
  return (data.elements ?? []).map(item => ({
    id: `osm:${item.type}:${item.id}`,
    name: item.tags?.name ?? "",
    category: item.tags?.tourism ?? item.tags?.historic ?? item.tags?.amenity ?? "place",
    location: {
      lat: item.lat ?? item.center?.lat ?? 0,
      lng: item.lon ?? item.center?.lon ?? 0,
    },
    source: "OpenStreetMap",
    sourceUrl: `https://www.openstreetmap.org/${item.type}/${item.id}`,
  })).filter(item => item.name && item.location.lat !== 0 && item.location.lng !== 0)
    .slice(0, input.limit ?? 40);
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
    routes?: Array<{ distance: number; duration: number; geometry: string }>;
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
    geometry: route.geometry,
    waypoints: data.waypoints ?? [],
    disclaimer: "Road-routing estimate. Not a live traffic ETA or public-transport schedule.",
  };
}
