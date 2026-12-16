import { z } from "zod";
import { makeRequest, type DirectionsResult } from "./_core/map";
import { ENV } from "./_core/env";
import { convertFlightPrice } from "./lib/transport/currencyConversion";
import { invokeLLM } from "./_core/llm";
import { publicProcedure, router } from "./_core/trpc";

const coordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
const routeStopSchema = z.object({
  title: z.string().trim().min(2).max(180),
  location: coordinateSchema.optional(),
  placeId: z.string().trim().max(300).optional(),
});
const travelModeSchema = z.enum(["driving", "walking", "bicycling"]);
const simulatorInterpretationSchema = z.object({
  budgetDelta: z.number().int().min(-1000000).max(1000000),
  dayDelta: z.number().int().min(-5).max(5),
  destination: z.string().nullable(),
  transportation: z.enum(["flight", "train", "bus", "car"]).nullable(),
  travelStyle: z
    .enum([
      "Backpacking",
      "Budget",
      "Relaxed",
      "Balanced",
      "Packed",
      "Comfortable",
      "Luxury",
    ])
    .nullable(),
  rationale: z.string().max(240),
});
const guardianAssistantSchema = z.object({
  urgency: z.enum(["routine", "important", "urgent"]),
  answer: z.string().min(1).max(1200),
  actions: z.array(z.string().min(1).max(180)).max(5),
  disclaimer: z.string().max(240),
});

async function createStaticRouteImage(
  route: DirectionsResult["routes"][number],
  stops: Array<z.infer<typeof routeStopSchema>>
) {
  if (!ENV.googleMapsApiKey) return null;
  const url = new URL("https://maps.googleapis.com/maps/api/staticmap");
  url.searchParams.set("key", ENV.googleMapsApiKey);
  url.searchParams.set("size", "640x400");
  url.searchParams.set("scale", "1");
  url.searchParams.set("maptype", "roadmap");
  if (route.overview_polyline?.points) {
    url.searchParams.set(
      "path",
      `color:0xe6651b|weight:5|enc:${route.overview_polyline.points}`
    );
  }
  stops.forEach((stop, index) => {
    url.searchParams.append(
      "markers",
      `color:0x123a35|label:${index + 1}|${stop.location ? `${stop.location.lat},${stop.location.lng}` : stop.title}`
    );
  });
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) return null;
  return `data:${response.headers.get("content-type") || "image/png"};base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`;
}

export const appRouter = router({
  location: router({
    search: publicProcedure
      .input(
        z.object({
          query: z.string().trim().min(2).max(160),
          location: coordinateSchema.optional(),
          radius: z.number().int().min(100).max(50000).optional(),
        })
      )
      .query(async ({ input }) => {
        const query = input.query.trim();
        const url = new URL("https://photon.komoot.io/api/");
        url.searchParams.set("q", query);
        url.searchParams.set("limit", "8");
        url.searchParams.set("lang", "en");
        if (input.location) {
          url.searchParams.set("lat", String(input.location.lat));
          url.searchParams.set("lon", String(input.location.lng));
        }
        type PhotonResult = {
          features?: Array<{
            properties: { osm_type?: string; osm_id?: number; type?: string; name?: string; city?: string; state?: string; country?: string; county?: string };
            geometry: { coordinates: [number, number] };
          }>;
        };
        const toResults = (features: NonNullable<PhotonResult["features"]>) => features.map(feature => {
          const properties = feature.properties;
          const secondary = [properties.city, properties.county, properties.state, properties.country].filter(Boolean).join(", ");
          const name = properties.name ?? secondary ?? query;
          return {
            placeId: properties.osm_type && properties.osm_id ? `${properties.osm_type}:${properties.osm_id}` : "",
            placeType: properties.type ?? "unknown",
            description: [name, secondary].filter(Boolean).join(", "),
            name,
            secondary,
            location: { lat: feature.geometry.coordinates[1], lng: feature.geometry.coordinates[0] },
          };
        }).filter(item => item.description && Number.isFinite(item.location.lat) && Number.isFinite(item.location.lng));
        let results: ReturnType<typeof toResults> = [];
        let provider = "OpenStreetMap / Photon";
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout(7000), headers: { "User-Agent": "TripsForge/1.0 (location search)" } });
          if (!response.ok) throw new Error(`PHOTON_HTTP_${response.status}`);
          const data = await response.json() as PhotonResult;
          results = toResults((data.features ?? []).slice(0, 8));
        } catch {
          const fallback = new URL("https://geocoding-api.open-meteo.com/v1/search");
          fallback.searchParams.set("name", query);
          fallback.searchParams.set("count", "8");
          fallback.searchParams.set("language", "en");
          fallback.searchParams.set("format", "json");
          const response = await fetch(fallback, { signal: AbortSignal.timeout(7000) });
          if (!response.ok) throw new Error("LOCATION_SEARCH_UNAVAILABLE");
          const data = await response.json() as { results?: Array<{ id: number; name: string; latitude: number; longitude: number; country?: string; admin1?: string; admin2?: string; feature_code?: string }> };
          provider = "Open-Meteo Geocoding (fallback)";
          results = (data.results ?? []).map(item => {
            const secondary = [item.admin2, item.admin1, item.country].filter(Boolean).join(", ");
            return { placeId: `geonames:${item.id}`, placeType: item.feature_code ?? "unknown", description: [item.name, secondary].filter(Boolean).join(", "), name: item.name, secondary, location: { lat: item.latitude, lng: item.longitude } };
          });
        }
        return { provider, retrievedAt: new Date().toISOString(), results };
      }),
    resolve: publicProcedure
      .input(
        z.object({
          query: z.string().trim().min(2).max(300),
          placeId: z.string().trim().max(300).optional(),
        })
      )
      .query(async ({ input }) => {
        const query = input.query.trim();
        const placeId = input.placeId ?? "";
        const url = new URL("https://photon.komoot.io/api/");
        if (/^[NRW]:\d+$/.test(placeId)) {
          const [osmType, osmId] = placeId.split(":");
          url.searchParams.set("osm_id", osmId);
          url.searchParams.set("osm_type", osmType);
        } else {
          url.searchParams.set("q", query);
        }
        url.searchParams.set("limit", "1");
        const response = await fetch(url, { signal: AbortSignal.timeout(7000), headers: { "User-Agent": "TripsForge/1.0 (location resolve)" } });
        if (!response.ok) throw new Error("LOCATION_RESOLVE_UNAVAILABLE");
        const data = await response.json() as { features?: Array<{ properties: { name?: string; city?: string; state?: string; country?: string; type?: string; osm_type?: string; osm_id?: number }; geometry: { coordinates: [number, number] } }> };
        const feature = data.features?.[0];
        if (!feature) throw new Error("LOCATION_NOT_FOUND");
        const properties = feature.properties;
        const secondary = [properties.city, properties.state, properties.country].filter(Boolean).join(", ");
        return {
          provider: "OpenStreetMap / Photon",
          retrievedAt: new Date().toISOString(),
          placeId: properties.osm_type && properties.osm_id ? `${properties.osm_type}:${properties.osm_id}` : placeId,
          formattedAddress: [properties.name, secondary].filter(Boolean).join(", "),
          location: { lat: feature.geometry.coordinates[1], lng: feature.geometry.coordinates[0] },
          city: properties.city ?? properties.name ?? "",
          country: properties.country ?? "",
          countryCode: "",
          types: properties.type ? [properties.type] : [],
        };
      }),
  }),
  places: router({
    nearby: publicProcedure
      .input(z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        category: z.enum(["attraction", "culture", "nature", "food", "family", "heritage", "adventure"]),
        radius: z.number().int().min(500).max(15000).default(5000),
      }))
      .query(async ({ input }) => {
        const filters: Record<typeof input.category, string[]> = {
          attraction: ['["tourism"~"attraction|museum|viewpoint|artwork|gallery|theme_park|zoo|aquarium"]'],
          culture: ['["tourism"~"museum|gallery|artwork"]', '["amenity"~"theatre|arts_centre"]', '["historic"]'],
          nature: ['["leisure"~"park|nature_reserve|garden"]', '["natural"~"beach|waterfall|cave|peak"]'],
          food: ['["amenity"~"restaurant|cafe|food_court"]'],
          family: ['["tourism"~"zoo|aquarium|theme_park"]', '["leisure"~"playground|water_park"]'],
          heritage: ['["historic"]', '["heritage"]'],
          adventure: ['["sport"]', '["leisure"~"sports_centre|water_park"]', '["tourism"~"viewpoint|theme_park"]'],
        };
        const clauses = filters[input.category].flatMap(filter =>
          ["node", "way", "relation"].map(type => `${type}${filter}(around:${input.radius},${input.lat},${input.lng});`)
        ).join("");
        const query = `[out:json][timeout:18];(${clauses});out center tags;`;
        const response = await fetch("https://overpass-api.de/api/interpreter", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded", "User-Agent": "TripsForge/1.0 (attraction discovery)" },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) throw new Error("ATTRACTION_PROVIDER_UNAVAILABLE");
        const data = await response.json() as { elements?: Array<{ type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }> };
        const seen = new Set<string>();
        const places = (data.elements ?? []).flatMap(element => {
          const point = element.center ?? (element.lat !== undefined && element.lon !== undefined ? { lat: element.lat, lon: element.lon } : undefined);
          const tags = element.tags ?? {};
          const name = tags.name ?? tags["name:en"] ?? tags.official_name;
          if (!point || !name) return [];
          const id = `${element.type}-${element.id}`;
          if (seen.has(id)) return [];
          seen.add(id);
          const wiki = tags.wikipedia?.startsWith("en:") ? tags.wikipedia.slice(3) : "";
          const commons = tags.wikimedia_commons?.replace(/^File:/, "");
          const image = tags.image || (commons ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(commons)}` : "");
          return [{
            id, name, category: input.category, kind: tags.tourism ?? tags.amenity ?? tags.leisure ?? tags.historic ?? tags.natural ?? input.category,
            address: [tags["addr:street"], tags["addr:city"] ?? tags["addr:town"], tags["addr:country"]].filter(Boolean).join(", "),
            description: tags["description:en"] ?? tags.description ?? "",
            location: { lat: point.lat, lng: point.lon }, image, website: tags.website ?? tags["contact:website"] ?? "",
            openingHours: tags.opening_hours ?? "", phone: tags.phone ?? tags["contact:phone"] ?? "",
            wikipedia: wiki, source: "OpenStreetMap", sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
            priceStatus: "not_listed",
          }];
        }).slice(0, 60);
        const enriched = await Promise.all(places.map(async place => {
          if (place.description || !place.wikipedia) return place;
          try {
            const title = place.wikipedia.split("_").map(encodeURIComponent).join("_");
            const wikiResponse = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`, { signal: AbortSignal.timeout(3500), headers: { accept: "application/json" } });
            if (!wikiResponse.ok) return place;
            const summary = await wikiResponse.json() as { extract?: string; thumbnail?: { source?: string }; content_urls?: { desktop?: { page?: string } } };
            return {
              ...place,
              description: summary.extract ?? "",
              image: place.image || summary.thumbnail?.source || "",
              wikipediaUrl: summary.content_urls?.desktop?.page || "",
            };
          } catch { return place; }
        }));
        return { provider: "OpenStreetMap", retrievedAt: new Date().toISOString(), places: enriched };
      }),
  }),
  simulator: router({
    interpret: publicProcedure
      .input(
        z.object({
          instruction: z.string().trim().min(3).max(500),
          currentDestination: z.string().trim().min(2).max(120),
          currentStyle: z.string().trim().min(2).max(40),
        })
      )
      .mutation(async ({ input }) => {
        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content:
                "You interpret travel what-if instructions. Return only requested changes. Never invent live prices or availability. Use 0/null when a field is not requested. Keep rationale short.",
            },
            {
              role: "user",
              content: `Current destination: ${input.currentDestination}\nCurrent style: ${input.currentStyle}\nInstruction: ${input.instruction}`,
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "trip_simulation_controls",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  budgetDelta: { type: "integer" },
                  dayDelta: { type: "integer" },
                  destination: { type: ["string", "null"] },
                  transportation: {
                    type: ["string", "null"],
                    enum: ["flight", "train", "bus", "car", null],
                  },
                  travelStyle: {
                    type: ["string", "null"],
                    enum: [
                      "Backpacking",
                      "Budget",
                      "Relaxed",
                      "Balanced",
                      "Packed",
                      "Comfortable",
                      "Luxury",
                      null,
                    ],
                  },
                  rationale: { type: "string" },
                },
                required: [
                  "budgetDelta",
                  "dayDelta",
                  "destination",
                  "transportation",
                  "travelStyle",
                  "rationale",
                ],
                additionalProperties: false,
              },
            },
          },
          max_tokens: 300,
        });
        return simulatorInterpretationSchema.parse(
          JSON.parse(
            typeof response.choices[0]?.message.content === "string"
              ? response.choices[0].message.content
              : "{}"
          )
        );
      }),
  }),
  guardian: router({
    weather: publicProcedure
      .input(
        z.object({
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        })
      )
      .query(async ({ input }) => {
        const url = new URL("https://api.open-meteo.com/v1/forecast");
        url.searchParams.set("latitude", String(input.lat));
        url.searchParams.set("longitude", String(input.lng));
        url.searchParams.set(
          "daily",
          "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max"
        );
        url.searchParams.set("timezone", "auto");
        url.searchParams.set("forecast_days", "16");
        const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) throw new Error("WEATHER_UNAVAILABLE");
        const data = (await response.json()) as {
          daily?: {
            time?: string[];
            weather_code?: number[];
            temperature_2m_max?: number[];
            temperature_2m_min?: number[];
            precipitation_probability_max?: number[];
            wind_speed_10m_max?: number[];
          };
        };
        const dates = data.daily?.time ?? [];
        const daily = dates
          .map((date, index) => ({
            date,
            code: data.daily?.weather_code?.[index] ?? null,
            max: data.daily?.temperature_2m_max?.[index] ?? null,
            min: data.daily?.temperature_2m_min?.[index] ?? null,
            precipitationProbability:
              data.daily?.precipitation_probability_max?.[index] ?? null,
            wind: data.daily?.wind_speed_10m_max?.[index] ?? null,
          }))
          .filter(
            day => day.date >= input.startDate && day.date <= input.endDate
          );
        return {
          source: "Open-Meteo forecast",
          fetchedAt: new Date().toISOString(),
          forecastAvailable: daily.length > 0,
          daily,
        };
      }),
    assist: publicProcedure
      .input(
        z.object({
          question: z.string().trim().min(3).max(800),
          destination: z.string().trim().min(2).max(120),
          weatherSummary: z.string().max(800).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content:
                "You are a cautious travel safety assistant. For immediate danger, tell the traveller to contact local emergency services first. Do not claim you contacted anyone. Do not invent local numbers, live conditions, facilities, or laws. Use the supplied destination and weather only as context. Return concise practical advice.",
            },
            {
              role: "user",
              content: `Destination: ${input.destination}\nWeather context: ${input.weatherSummary ?? "unavailable"}\nQuestion: ${input.question}`,
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "travel_guardian_answer",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  urgency: {
                    type: "string",
                    enum: ["routine", "important", "urgent"],
                  },
                  answer: { type: "string" },
                  actions: { type: "array", items: { type: "string" } },
                  disclaimer: { type: "string" },
                },
                required: ["urgency", "answer", "actions", "disclaimer"],
                additionalProperties: false,
              },
            },
          },
          max_tokens: 500,
        });
        return guardianAssistantSchema.parse(
          JSON.parse(
            typeof response.choices[0]?.message.content === "string"
              ? response.choices[0].message.content
              : "{}"
          )
        );
      }),
  }),
  currency: router({
    convertRanges: publicProcedure
      .input(z.object({
        displayCurrency: z.string().regex(/^[A-Z]{3}$/),
        ranges: z.array(z.object({
          id: z.string().min(1).max(180),
          min: z.number().finite().nonnegative(),
          max: z.number().finite().nonnegative(),
          sourceCurrency: z.string().regex(/^[A-Z]{3}$/),
        })).max(100),
      }))
      .query(async ({ input }) => Promise.all(input.ranges.map(async range => {
        const [min, max] = await Promise.all([
          convertFlightPrice(String(range.min), range.sourceCurrency, input.displayCurrency),
          convertFlightPrice(String(range.max), range.sourceCurrency, input.displayCurrency),
        ]);
        const converted = min.displayAmount !== undefined && max.displayAmount !== undefined &&
          min.displayCurrency === input.displayCurrency && max.displayCurrency === input.displayCurrency;
        return {
          id: range.id,
          min: converted ? Number(min.displayAmount) : range.min,
          max: converted ? Number(max.displayAmount) : range.max,
          currency: converted ? input.displayCurrency : range.sourceCurrency,
          sourceCurrency: range.sourceCurrency,
          conversionStatus: converted ? (min.conversionStatus === "same_currency" ? "same_currency" : "converted") : "rate_unavailable",
          rateUpdatedAt: min.rateUpdatedAt ?? max.rateUpdatedAt ?? null,
        };
      })),
      ),
  }),
  route: router({
    preview: publicProcedure
      .input(
        z.object({
          destination: z.string().trim().min(2).max(160),
          stops: z.array(routeStopSchema).min(2).max(12),
          mode: travelModeSchema.default("driving"),
          alternatives: z.boolean().default(true),
        })
      )
      .query(async ({ input }) => {
        try {
          const address = (stop: z.infer<typeof routeStopSchema>) =>
            stop.location
              ? `${stop.location.lat},${stop.location.lng}`
              : stop.title;
          const result = await makeRequest<DirectionsResult>(
            "/maps/api/directions/json",
            {
              origin: address(input.stops[0]),
              destination: address(input.stops[input.stops.length - 1]),
              waypoints: input.stops.slice(1, -1).map(address).join("|"),
              mode: input.mode,
              alternatives: input.alternatives,
              units: "metric",
            }
          );
          const route = result.routes[0];
          if (!route)
            return {
              available: false as const,
              provider: "Google Maps Directions",
              status: result.status,
            };
          const metres = route.legs.reduce(
            (sum, leg) => sum + leg.distance.value,
            0
          );
          const seconds = route.legs.reduce(
            (sum, leg) => sum + leg.duration.value,
            0
          );
          const hours = Math.floor(seconds / 3600);
          const minutes = Math.round((seconds % 3600) / 60);
          return {
            available: true as const,
            provider: "Google Maps Directions",
            retrievedAt: new Date().toISOString(),
            mode: input.mode,
            distanceKm: Math.round((metres / 1000) * 10) / 10,
            duration: hours ? `${hours}h ${minutes}m` : `${minutes}m`,
            durationSeconds: seconds,
            warnings: route.warnings,
            summary: route.summary,
            geometry: route.overview_polyline?.points ?? null,
            waypointOrder: route.waypoint_order ?? [],
            alternatives: result.routes.slice(1).map(alternative => ({
              distanceKm:
                Math.round(
                  (alternative.legs.reduce(
                    (sum, leg) => sum + leg.distance.value,
                    0
                  ) /
                    1000) *
                    10
                ) / 10,
              durationSeconds: alternative.legs.reduce(
                (sum, leg) => sum + leg.duration.value,
                0
              ),
              geometry: alternative.overview_polyline?.points ?? null,
              summary: alternative.summary,
            })),
            mapImage: await createStaticRouteImage(route, input.stops),
          };
        } catch (error) {
          return {
            available: false as const,
            provider: "Google Maps Directions",
            error: error instanceof Error ? error.message : "ROUTE_UNAVAILABLE",
          };
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
