import { z } from "zod";
import { searchPlaces, resolvePlace, findNearbyPlaces, getRoadRoute } from "./lib/geo/openStreetMap";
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

export const appRouter = router({
  location: router({
    search: publicProcedure
      .input(z.object({ query: z.string().trim().min(2).max(160) }))
      .query(async ({ input }) => ({
        provider: "Open-Meteo Geocoding (GeoNames data)",
        retrievedAt: new Date().toISOString(),
        results: await searchPlaces(input.query),
      })),
    resolve: publicProcedure
      .input(z.object({ query: z.string().trim().min(2).max(300), placeId: z.string().trim().max(300).optional() }))
      .query(async ({ input }) => {
        const result = await resolvePlace(input.query);
        if (!result) throw new Error("LOCATION_RESOLVE_NO_RESULTS");
        return result;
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
        const response = await fetch(url);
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
  places: router({
    nearby: publicProcedure
      .input(z.object({
        lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
        radiusMeters: z.number().int().min(500).max(20000).optional(),
        limit: z.number().int().min(1).max(60).optional(),
      }))
      .query(async ({ input }) => ({
        provider: "OpenStreetMap Overpass API", retrievedAt: new Date().toISOString(),
        attribution: "© OpenStreetMap contributors", results: await findNearbyPlaces(input),
      })),
  }),
  route: router({
    preview: publicProcedure
      .input(z.object({
        destination: z.string().trim().min(2).max(160),
        stops: z.array(z.object({
          title: z.string().trim().min(2).max(180), location: coordinateSchema,
          placeId: z.string().trim().max(300).optional(),
        })).min(2).max(12),
        mode: z.enum(["driving", "walking", "bicycling"]).default("driving"), alternatives: z.boolean().default(false),
      }))
      .query(async ({ input }) => {
        try {
          if (input.mode !== "driving") return { available: false as const, provider: "OSRM public demo", error: "MODE_NOT_SUPPORTED_BY_THIS_ROUTER" };
          const route = await getRoadRoute(input.stops.map(stop => stop.location));
          if (!route) return { available: false as const, provider: "OSRM", status: "NO_ROUTE" };
          const hours = Math.floor(route.durationSeconds / 3600);
          const minutes = Math.round((route.durationSeconds % 3600) / 60);
          return { available: true as const, ...route, duration: hours ? `${hours}h ${minutes}m` : `${minutes}m` };
        } catch (error) {
          return { available: false as const, provider: "OSRM public demo",
            error: error instanceof Error ? error.message : "ROUTE_UNAVAILABLE" };
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
