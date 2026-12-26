import { z } from "zod";
import { searchPlaces, resolvePlace, findNearbyPlaces, getRoadRoute, getWikipediaPlaceMedia } from "./lib/geo/openStreetMap.js";
import {
  batchFetchWikidataEnrichment,
  fetchEnglishPlaceDetails,
  fetchWikipediaGeosearchPlaces,
  fetchWikipediaTrendingPlaces,
  hasNonLatinScript,
  isExcludedPlaceKind,
  isJunkPlaceName,
  isValidPlacePhotoUrl,
} from "./lib/geo/englishPlace.js";
import { convertFlightPrice } from "./lib/transport/currencyConversion.js";
import { invokeLLM } from "./_core/llm.js";
import { resolveDestinationImage } from "./lib/destinationImages.js";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc.js";
import { TRPCError } from "@trpc/server";
import { assessWayfinderImpact } from "./lib/wayfinder/impactAnalysis.js";

function hasEnglishText(value: string | undefined) {
  if (!value?.trim()) return false;
  const compact = value.replaceAll(" ", "").replaceAll(String.fromCharCode(10), "").replaceAll(String.fromCharCode(13), "").replaceAll(String.fromCharCode(9), "");
  if (!compact) return false;
  return (value.match(/[A-Za-z]/g) ?? []).length / compact.length >= 0.45;
}

function hasUsefulDescription(value: string | undefined) {
  if (!hasEnglishText(value)) return false;
  const text = value!.trim();
  return text.length >= 45 && text.replaceAll(String.fromCharCode(10), " ").replaceAll(String.fromCharCode(13), " ").split(" ").filter(Boolean).length >= 7 &&
    !/^(park|museum|temple|church|monument|garden|attraction|landmark)[.!]?$/i.test(text);
}

function isVenueDescription(value: string | undefined) {
  if (!hasEnglishText(value)) return false;
  const opening = value!.slice(0, 450);
  const venueTerm = /museum|palace|fort|park|garden|temple|shrine|monument|memorial|statue|sculpture|gallery|theatre|theater|arch|tower|bridge|landmark|building|complex|cathedral|church|mosque|market|square|zoo|aquarium|waterfall|island|lake|river|station|cemetery|castle|citadel|library|historic site/i;
  const placeVerb = /(^|[^A-Za-z])(is|was|opened|stands|located|situated|built|founded)([^A-Za-z]|$)/i;
  return venueTerm.test(opening) && placeVerb.test(opening) && !/may refer to/i.test(opening);
}

const coordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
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
  wayfinder: router({
    listDisruptions: protectedProcedure
      .input(z.object({ tripId: z.string().uuid() }))
      .query(async ({ ctx, input }) => {
        const { data, error } = await ctx.supabase
          .from("trip_disruptions")
          .select("*, trip_disruption_impacts(*), trip_disruption_activity(*)")
          .eq("trip_id", input.tripId)
          .order("reported_at", { ascending: false });
        if (error) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Unable to access Wayfinder reports for this trip." });
        }
        return data ?? [];
      }),
    reportDisruption: protectedProcedure
      .input(z.object({
        tripId: z.string().uuid(),
        relatedItemId: z.string().uuid().nullable().optional(),
        relatedBookingId: z.string().uuid().nullable().optional(),
        category: z.enum(["delay", "cancellation", "missed_connection", "traveller_late", "service_change", "access_issue", "other"]),
        summary: z.string().trim().min(3).max(500),
        occurredAt: z.string().datetime({ offset: true }).nullable().optional(),
        details: z.object({
          revisedArrivalAt: z.string().datetime({ offset: true }).optional(),
          delayMinutes: z.number().int().min(1).max(10080).optional(),
        }).strict().default({}),
      }))
      .mutation(async ({ ctx, input }) => {
        const { data: rows, error: itemError } = await ctx.supabase
          .from("trip_items")
          .select("id, item_type, title, starts_at, ends_at")
          .eq("trip_id", input.tripId)
          .order("sort_order", { ascending: true });
        if (itemError) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Unable to read this trip's itinerary." });
        }

        const impacts = assessWayfinderImpact({
          category: input.category,
          relatedItemId: input.relatedItemId,
          relatedBookingId: input.relatedBookingId,
          occurredAt: input.occurredAt,
          summary: input.summary,
          details: input.details,
        }, (rows ?? []).map(item => ({
          id: item.id,
          itemType: item.item_type,
          title: item.title,
          startsAt: item.starts_at,
          endsAt: item.ends_at,
        })));

        const { data: disruptionId, error: reportError } = await ctx.supabase.rpc("report_trip_disruption", {
          p_trip_id: input.tripId,
          p_category: input.category,
          p_summary: input.summary,
          p_related_item_id: input.relatedItemId ?? null,
          p_related_booking_id: input.relatedBookingId ?? null,
          p_occurred_at: input.occurredAt ?? null,
          p_details: input.details,
          p_impacts: impacts,
        });
        if (reportError || !disruptionId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "The report could not be saved. Check your trip permissions and try again." });
        }

        const { data, error } = await ctx.supabase
          .from("trip_disruptions")
          .select("*, trip_disruption_impacts(*), trip_disruption_activity(*)")
          .eq("trip_id", input.tripId)
          .eq("id", disruptionId)
          .single();
        if (error || !data) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The report was saved, but its details could not be loaded." });
        }
        return data;
      }),
    updateDisruptionStatus: protectedProcedure
      .input(z.object({
        tripId: z.string().uuid(),
        disruptionId: z.string().uuid(),
        status: z.enum(["reported", "resolved", "dismissed"]),
      }))
      .mutation(async ({ ctx, input }) => {
        const { data, error } = await ctx.supabase.rpc("update_trip_disruption_status", {
          p_trip_id: input.tripId,
          p_disruption_id: input.disruptionId,
          p_status: input.status,
        });
        if (error) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Could not update this report right now. Check your trip permissions and try again." });
        }
        return { id: input.disruptionId, status: String(data ?? input.status) };
      }),
    updateItemSchedule: protectedProcedure
      .input(z.object({
        tripId: z.string().uuid(),
        itemId: z.string().uuid(),
        startsAt: z.string().datetime({ offset: true }).nullable(),
        endsAt: z.string().datetime({ offset: true }).nullable(),
      }).refine(
        value => !value.startsAt || !value.endsAt || new Date(value.endsAt).getTime() >= new Date(value.startsAt).getTime(),
        { message: "End time must be after start time." },
      ))
      .mutation(async ({ ctx, input }) => {
        const { data, error } = await ctx.supabase
          .from("trip_items")
          .update({ starts_at: input.startsAt, ends_at: input.endsAt })
          .eq("trip_id", input.tripId)
          .eq("id", input.itemId)
          .select("id, day_id, item_type, title, description, starts_at, ends_at, sort_order, verification_status, source_metadata")
          .single();
        if (error || !data) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Could not update this stop's schedule right now." });
        }

        let reassessedCount = 0;
        const [itemsResult, openDisruptionsResult] = await Promise.all([
          ctx.supabase
            .from("trip_items")
            .select("id, item_type, title, starts_at, ends_at")
            .eq("trip_id", input.tripId)
            .order("sort_order", { ascending: true }),
          ctx.supabase
            .from("trip_disruptions")
            .select("id, related_item_id, related_booking_id, category, occurred_at, summary, details, status")
            .eq("trip_id", input.tripId)
            .not("status", "in", "(resolved,dismissed)"),
        ]);

        if (!itemsResult.error && !openDisruptionsResult.error && (openDisruptionsResult.data?.length ?? 0) > 0) {
          const allItems = (itemsResult.data ?? []).map(item => ({
            id: item.id,
            itemType: item.item_type,
            title: item.title,
            startsAt: item.starts_at,
            endsAt: item.ends_at,
          }));
          for (const disruption of openDisruptionsResult.data ?? []) {
            const rawDetails = disruption.details && typeof disruption.details === "object"
              ? (disruption.details as { revisedArrivalAt?: string; delayMinutes?: number })
              : {};
            const impacts = assessWayfinderImpact({
              category: disruption.category,
              relatedItemId: disruption.related_item_id,
              relatedBookingId: disruption.related_booking_id,
              occurredAt: disruption.occurred_at,
              summary: disruption.summary,
              details: rawDetails,
            }, allItems);
            const { error: reassessError } = await ctx.supabase.rpc("reassess_trip_disruption_impacts", {
              p_trip_id: input.tripId,
              p_disruption_id: disruption.id,
              p_impacts: impacts,
            });
            if (reassessError) {
              // Gracefully continue if migration 014 has not been applied yet.
              if (reassessError.code === "42883" || reassessError.code === "PGRST202") break;
              continue;
            }
            reassessedCount += 1;
          }
        }

        return { item: data, reassessedCount };
      }),
  }),

  destination: router({
    image: publicProcedure
      .input(z.object({ name: z.string().trim().min(2).max(160) }))
      .query(async ({ input }) => ({
        destination: input.name,
        image: await resolveDestinationImage(input.name),
      })),
  }),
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
  places: router({
    research: publicProcedure
      .input(z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        radius: z.number().int().min(2000).max(20000).default(12000),
        destination: z.string().trim().max(160).optional(),
      }))
      .query(async ({ input }) => {
        const primaryRadius = Math.min(input.radius, 12000);
        const [osmResult, trendingWiki, geoWiki] = await Promise.all([
          (async () => {
            try {
              const items = await findNearbyPlaces({
                lat: input.lat, lng: input.lng, radiusMeters: primaryRadius, limit: 80,
              });
              return { items, unavailable: false };
            } catch {
              try {
                // Retry with a tighter radius so dense megacities (Osaka, Tokyo, London) respond fast.
                const items = await findNearbyPlaces({
                  lat: input.lat, lng: input.lng, radiusMeters: 5000, limit: 60,
                });
                return { items, unavailable: false };
              } catch {
                return { items: [] as Awaited<ReturnType<typeof findNearbyPlaces>>, unavailable: true };
              }
            }
          })(),
          input.destination?.trim()
            ? fetchWikipediaTrendingPlaces({
                city: input.destination,
                lat: input.lat,
                lng: input.lng,
                limit: 20,
              }).catch(() => [])
            : Promise.resolve([]),
          fetchWikipediaGeosearchPlaces({
            lat: input.lat,
            lng: input.lng,
            radiusMeters: Math.min(primaryRadius, 10000),
            limit: 30,
          }).catch(() => []),
        ]);

        const seenNames = new Set<string>();
        const combined = [...trendingWiki, ...geoWiki, ...osmResult.items]
          .filter(place => !isExcludedPlaceKind(place.kind, place.category) && !isJunkPlaceName(place.name))
          .filter(place => {
            const key = place.name.toLowerCase().replace(/[^a-z0-9\u3040-\u9fff]+/g, "").trim();
            if (!key || seenNames.has(key)) return false;
            seenNames.add(key);
            return true;
          })
          .map(place => ({
            ...place,
            description: hasUsefulDescription(place.description) ? place.description : "",
            image: isValidPlacePhotoUrl(place.image) ? place.image : "",
          }));

        let places: typeof combined = combined;
        const providerUnavailable = osmResult.unavailable && trendingWiki.length === 0 && geoWiki.length === 0;
        const priority = (place: typeof places[number]) => {
          const views = "popularityViews" in place && typeof place.popularityViews === "number" ? place.popularityViews : 0;
          return (views > 0 ? Math.min(35, Math.log10(views) * 9) : 0) +
            (place.id.startsWith("wiki:") && place.image ? 14 : 0) +
            (!hasNonLatinScript(place.name) ? 10 : -8) +
            (["heritage", "culture", "attraction", "nature", "family", "adventure"].includes(place.category) ? 8 : 0) +
            (place.wikipedia ? 5 : 0) + (place.description ? 6 : 0) +
            (place.image ? 6 : 0) + (place.openingHours ? 2 : 0) +
            (place.website ? 1 : 0);
        };
        places = places.sort((a, b) => priority(b) - priority(a)).slice(0, 80);

        // OSM's Wikidata IDs provide a precise entity link. Batch-fetch English
        // labels, descriptions, article titles and Commons images so non-Latin
        // names (e.g. Japanese, Korean, Chinese) become proper English titles.
        const wikidataEntities = await batchFetchWikidataEnrichment(
          places.map(place => place.wikidata ?? "").filter(Boolean),
        );
        if (wikidataEntities.size) {
          places = places.map(place => {
            const entity = place.wikidata ? wikidataEntities.get(place.wikidata) : undefined;
            if (!entity) return place;
            const englishName = hasNonLatinScript(place.name)
              ? entity.label || entity.enWikiTitle || place.name
              : place.name;
            return {
              ...place,
              name: englishName,
              wikipedia: place.wikipedia || (entity.enWikiTitle ? "en:" + entity.enWikiTitle.replaceAll(" ", "_") : ""),
              description: hasUsefulDescription(place.description)
                ? place.description
                : hasUsefulDescription(entity.description)
                  ? entity.description ?? ""
                  : "",
              image: place.image || entity.image || "",
              wikipediaUrl: place.wikipediaUrl || entity.wikipediaUrl || "",
            };
          });
        }

        let activeEnrichmentRequests = 0;
        const waitingEnrichmentRequests: Array<() => void> = [];
        const withEnrichmentSlot = async <T>(work: () => Promise<T>): Promise<T> => {
          if (activeEnrichmentRequests >= 5) {
            await new Promise<void>(resolve => waitingEnrichmentRequests.push(resolve));
          }
          activeEnrichmentRequests++;
          try { return await work(); }
          finally {
            activeEnrichmentRequests--;
            waitingEnrichmentRequests.shift()?.();
          }
        };
        const enriched = await Promise.all(places.map((place, index) => withEnrichmentSlot(async () => {
          if ((place.description && isVenueDescription(place.description)) || index >= 50 ||
            place.category === "lodging" || place.category === "food") return place;
          try {
            if (place.wikipedia && (
              !place.wikipedia.includes(":") ||
              place.wikipedia.slice(0, place.wikipedia.indexOf(":")).toLowerCase() === "en"
            )) {
              const language = "en";
              const title = place.wikipedia.includes(":")
                ? place.wikipedia.slice(place.wikipedia.indexOf(":") + 1)
                : place.wikipedia;
              if (!/^[a-z-]{2,12}$/i.test(language)) return place;
              const response = await fetch(
                "https://" + language + ".wikipedia.org/api/rest_v1/page/summary/" + title.split("_").map(encodeURIComponent).join("_"),
                {
                  signal: AbortSignal.timeout(4500),
                  headers: {
                    accept: "application/json",
                    "User-Agent": "TripsForge/1.0 (https://www.tripsforge.com; contact: contact@tripsforge.com)",
                  },
                },
              );
              if (response.ok) {
                const summary = await response.json() as {
                  extract?: string;
                  thumbnail?: { source?: string };
                  content_urls?: { desktop?: { page?: string } };
                  coordinates?: { lat?: number; lon?: number };
                };
                const coord = summary.coordinates;
                const rad = Math.PI / 180;
                const isFarAway =
                  coord &&
                  typeof coord.lat === "number" &&
                  typeof coord.lon === "number" &&
                  place.location.lat !== 0 &&
                  place.location.lng !== 0 &&
                  (() => {
                    const dLat = (coord.lat! - place.location.lat) * rad;
                    const dLon = (coord.lon! - place.location.lng) * rad;
                    const h =
                      Math.sin(dLat / 2) ** 2 +
                      Math.cos(place.location.lat * rad) *
                        Math.cos(coord.lat! * rad) *
                        Math.sin(dLon / 2) ** 2;
                    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) > 30;
                  })();
                if (!isFarAway && isVenueDescription(summary.extract)) {
                  return {
                    ...place,
                    description: summary.extract ?? "",
                    image: place.image || summary.thumbnail?.source || "",
                    wikipediaUrl: summary.content_urls?.desktop?.page || "",
                  };
                }
              }
            }

            // Keep Wikipedia fallback traffic bounded and avoid matching biographies to generic public artwork.
            if (index >= 50) return place;
            if (place.kind === "artwork" && !/statue|memorial|monument|sculpture/i.test(place.name)) return place;
            // Match the article title to the actual venue name. Never attach a nearby or merely related article.
            const normalizeTitle = (value: string) =>
              value.normalize("NFKC").toLocaleLowerCase().replace(/[-_,.()'’]+/g, " ").replace(/\s+/g, " ").trim();
            const expectedTitle = normalizeTitle(place.name);
            if (!expectedTitle) return place;
            const searchUrl = new URL("https://en.wikipedia.org/w/api.php");
            searchUrl.search = new URLSearchParams({
              action: "query", generator: "search",
              gsrsearch: [place.name, input.destination ?? ""].filter(Boolean).join(" ").trim(),
              gsrnamespace: "0", gsrlimit: "5",
              prop: "extracts|pageimages|info|coordinates", exintro: "1", explaintext: "1",
              piprop: "thumbnail", pithumbsize: "720", inprop: "url", format: "json",
            }).toString();
            const searchResponse = await fetch(searchUrl, {
              signal: AbortSignal.timeout(4500),
              headers: {
                accept: "application/json",
                "User-Agent": "TripsForge/1.0 (https://www.tripsforge.com; contact: contact@tripsforge.com)",
              },
            });
            if (!searchResponse.ok) return place;
            const searchData = await searchResponse.json() as {
              query?: { pages?: Record<string, {
                title?: string; extract?: string; thumbnail?: { source?: string }; fullurl?: string;
                coordinates?: Array<{ lat: number; lon: number }>;
              }> };
            };
            const coordDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
              const rad = Math.PI / 180;
              const dLat = (lat2 - lat1) * rad;
              const dLon = (lon2 - lon1) * rad;
              const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
              return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
            };
            const expectedTokens = expectedTitle.split(/\s+/).filter(Boolean);
            const page = Object.values(searchData.query?.pages ?? {}).find(candidate => {
              if (!candidate.title) return false;
              const candCoord = candidate.coordinates?.[0];
              // Reject wrong-city/wrong-country Wikipedia articles (e.g. Charlotte NC "Mint Museum" for Osaka).
              if (candCoord && place.location.lat !== 0 && place.location.lng !== 0) {
                if (coordDistanceKm(place.location.lat, place.location.lng, candCoord.lat, candCoord.lon) > 10) {
                  return false;
                }
              } else if (input.destination?.trim()) {
                const cityToken = input.destination.split(",")[0].trim().toLowerCase();
                const bodyLower = `${candidate.title} ${candidate.extract ?? ""}`.toLowerCase();
                if (cityToken.length >= 3 && !bodyLower.includes(cityToken)) return false;
              }
              const title = normalizeTitle(candidate.title);
              if (title === expectedTitle) return true;
              const genericWords = new Set(["of", "the", "in", "at", "and", "city", "museum", "park", "temple", "shrine", "gallery", "hall", "center", "centre", "garden", "palace", "castle", "tower", "bridge", "market", "square", "monument", "memorial", "historic", "national"]);
              const distinctiveExpected = expectedTokens.filter(t => !genericWords.has(t));
              const tokens = title.split(/\s+/).filter(Boolean);
              const distinctiveCand = tokens.filter(t => !genericWords.has(t));
              // Never match a sibling venue with different distinguishing words (e.g. "Osaka City Museum" vs "Osaka Museum of History").
              if (distinctiveExpected.length > 0 && distinctiveCand.length > 0) {
                const allMatch = distinctiveExpected.every(t => distinctiveCand.includes(t)) &&
                  distinctiveCand.every(t => distinctiveExpected.includes(t));
                if (allMatch) return true;
              }
              return false;
            });
            if (!page?.title || !isVenueDescription(page.extract)) return place;
            const placeDescriptionContext = /fort|museum|palace|park|garden|temple|shrine|memorial|monument|statue|sculpture|gallery|theatre|theater|historic site|landmark|bridge|tower|lake|waterfall|zoo|aquarium|market|square|complex/i;
            if (place.kind === "memorial" && !/memorial|monument|statue|sculpture/i.test(place.name)) return place;
            if (place.kind === "artwork" && !/statue|memorial|monument|sculpture/i.test(place.name)) return place;
            if (["artwork", "memorial"].includes(place.kind ?? "") && !placeDescriptionContext.test(page.extract ?? "")) return place;
            return {
              ...place,
              description: page.extract,
              image: place.image || page.thumbnail?.source || "",
              wikipediaUrl: page.fullurl || "",
            };
          } catch { return place; }
        })));
        const usedResearchPhotos = new Set<string>();
        const cleaned = enriched
          .filter(place => !isJunkPlaceName(place.name))
          .map(place => {
            const safeImage = isValidPlacePhotoUrl(place.image) ? place.image : "";
            if (!safeImage) return { ...place, image: "" };
            if (usedResearchPhotos.has(safeImage)) return { ...place, image: "" };
            usedResearchPhotos.add(safeImage);
            return { ...place, image: safeImage };
          });
        return {
          provider: "OpenStreetMap + Wikidata + Wikimedia",
          retrievedAt: new Date().toISOString(),
          places: cleaned,
          unavailable: providerUnavailable,
        };
      }),
    plan: publicProcedure
      .input(z.object({
        destination: z.string().trim().min(2).max(160),
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        dayCount: z.number().int().min(1).max(21),
        travelStyle: z.enum(["Relaxed", "Balanced", "Packed"]),
        interests: z.array(z.enum([
          "Nature", "Food", "History", "Adventure", "Shopping", "Nightlife",
          "Photography", "Culture", "Beaches", "Architecture", "Family",
        ])).max(11),
        places: z.array(z.object({
          id: z.string().trim().min(1).max(300),
          name: z.string().trim().min(2).max(180),
          category: z.enum(["attraction", "culture", "nature", "food", "family", "heritage", "adventure"]),
          kind: z.string().max(100).optional(),
          description: z.string().max(1200),
          openingHours: z.string().max(300).optional(),
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
        })).min(1).max(100),
      }))
      .mutation(async ({ input }) => {
        const fallback = { mode: "deterministic-fallback" as const, days: [] as Array<{ day: number; placeIds: string[] }> };
        try {
          const response = await invokeLLM({
            messages: [
              {
                role: "system",
                content: "You are the itinerary planning engine for TripsForge. Plan a coherent, geographically efficient multi-day visit using ONLY the supplied place IDs. Never invent attractions, descriptions, coordinates, opening hours, prices, or availability. Prioritize the traveller's stated interests and travel pace. Group nearby places on the same day, order each day to reduce backtracking, and avoid overloading relaxed days. Respect explicit opening-hour rules when they are clear; if a venue is marked closed on a date, do not assign it that day. Unknown hours are not proof of closure. Do not schedule hotels, fitness centres, or generic services. Food places are allowed only when Food is an interest. Return exactly the requested number of days, including empty days when needed. Each place ID may appear at most once. Do not create times; the application schedules visits and checks hours after your grouping. Return only the JSON schema.",
              },
              {
                role: "user",
                content: JSON.stringify({
                  destination: input.destination,
                  firstDate: input.startDate,
                  dayCount: input.dayCount,
                  travelStyle: input.travelStyle,
                  interests: input.interests,
                  places: input.places,
                }),
              },
            ],
            maxTokens: 4000,
            timeoutMs: 12000,
            response_format: {
              type: "json_schema",
              json_schema: {
                name: "grounded_multi_day_itinerary",
                strict: true,
                schema: {
                  type: "object",
                  properties: {
                    days: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          day: { type: "integer", minimum: 1, maximum: 21 },
                          placeIds: { type: "array", items: { type: "string" }, maxItems: 20 },
                        },
                        required: ["day", "placeIds"],
                        additionalProperties: false,
                      },
                      minItems: 1,
                      maxItems: 21,
                    },
                  },
                  required: ["days"],
                  additionalProperties: false,
                },
              },
            },
          });
          const content = response.choices[0]?.message?.content;
          const text = typeof content === "string"
            ? content
            : Array.isArray(content)
              ? content.filter(item => item.type === "text").map(item => item.text).join("")
              : "";
          const parsed = JSON.parse(text) as { days?: Array<{ day: number; placeIds: string[] }> };
          const allowed = new Set(input.places.map(place => place.id));
          const used = new Set<string>();
          const byDay = new Map<number, string[]>();
          for (const day of parsed.days ?? []) {
            if (!Number.isInteger(day.day) || day.day < 1 || day.day > input.dayCount) continue;
            const ids = byDay.get(day.day) ?? [];
            for (const id of day.placeIds ?? []) {
              if (!allowed.has(id) || used.has(id)) continue;
              used.add(id);
              ids.push(id);
            }
            byDay.set(day.day, ids);
          }
          const days = Array.from({ length: input.dayCount }, (_, index) => ({
            day: index + 1, placeIds: byDay.get(index + 1) ?? [],
          }));
          if (!days.some(day => day.placeIds.length)) return fallback;
          return { mode: "ai" as const, days };
        } catch {
          return fallback;
        }
      }),
    nearby: publicProcedure
      .input(z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        category: z.enum(["attraction", "culture", "nature", "food", "family", "heritage", "adventure"]),
        radius: z.number().int().min(500).max(20000).default(20000),
        destination: z.string().trim().max(160).optional(),
      }))
      .query(async ({ input }) => {
        const [discovered, trendingWiki, wikiPlaces] = await Promise.all([
          findNearbyPlaces({
            lat: input.lat,
            lng: input.lng,
            radiusMeters: Math.min(input.radius, 12000),
            limit: 80,
            category: input.category,
          }).catch(() => []),
          input.destination?.trim()
            ? fetchWikipediaTrendingPlaces({
                city: input.destination,
                lat: input.lat,
                lng: input.lng,
                limit: 20,
              }).catch(() => [])
            : Promise.resolve([]),
          fetchWikipediaGeosearchPlaces({
            lat: input.lat,
            lng: input.lng,
            radiusMeters: Math.min(input.radius, 10000),
            limit: 30,
          }).catch(() => []),
        ]);
        const categoryMatches: Record<typeof input.category, string[]> = {
          attraction: ["attraction", "culture", "heritage", "family", "nature"],
          culture: ["culture", "heritage"],
          nature: ["nature"],
          food: ["food"],
          family: ["family"],
          heritage: ["heritage"],
          adventure: ["adventure"],
        };
        const allowed = new Set(categoryMatches[input.category]);
        const combined = [...trendingWiki, ...wikiPlaces, ...discovered]
          .filter(place => allowed.has(place.category) && !isExcludedPlaceKind(place.kind, place.category) && !isJunkPlaceName(place.name))
          .map(place => ({
            ...place,
            image: isValidPlacePhotoUrl(place.image) ? place.image : "",
          }));

        // Deduplicate by normalized name so famous sights don't appear twice.
        const seenNames = new Set<string>();
        const unique = combined.filter(place => {
          const key = place.name.toLowerCase().replace(/[^a-z0-9\u3040-\u9fff]+/g, "").trim();
          if (!key || seenNames.has(key)) return false;
          seenNames.add(key);
          return true;
        }).slice(0, 60);

        // Batch-enrich with Wikidata English labels, descriptions, enwiki links,
        // and Wikimedia Commons images so non-English attractions display properly.
        const wikidataEntities = await batchFetchWikidataEnrichment(
          unique.map(place => place.wikidata ?? "").filter(Boolean),
        );
        const withWikidata = unique.map(place => {
          const entity = place.wikidata ? wikidataEntities.get(place.wikidata) : undefined;
          if (!entity) return place;
          const nextName = hasNonLatinScript(place.name)
            ? entity.label || entity.enWikiTitle || place.name
            : place.name;
          return {
            ...place,
            name: nextName,
            wikipedia: place.wikipedia || (entity.enWikiTitle ? "en:" + entity.enWikiTitle.replaceAll(" ", "_") : ""),
            description: place.description || entity.description || "",
            image: place.image || (isValidPlacePhotoUrl(entity.image) ? entity.image ?? "" : ""),
            wikipediaUrl: place.wikipediaUrl || entity.wikipediaUrl || "",
          };
        }).filter(place => !isJunkPlaceName(place.name));

        // Sort English-named, photographed, well-described landmarks to the top.
        const rankPlace = (place: typeof withWikidata[number]) =>
          (!hasNonLatinScript(place.name) ? 14 : -10) +
          (place.image ? 14 : 0) +
          (place.description ? 7 : 0) +
          (place.wikipedia ? 5 : 0) +
          (place.openingHours ? 2 : 0) +
          (place.website ? 1 : 0);
        const ranked = withWikidata.sort((a, b) => rankPlace(b) - rankPlace(a));

        // Fetch Wikipedia thumbnails for top ranked items that still lack a photo.
        const enriched = await Promise.all(ranked.map(async (place, index) => {
          if (index >= 24 || place.image || !place.wikipedia) return place;
          const media = await getWikipediaPlaceMedia(place.wikipedia).catch(() => null);
          return media && isValidPlacePhotoUrl(media.url) ? {
            ...place,
            image: media.url,
            wikipediaUrl: place.wikipediaUrl || media.pageUrl,
          } : place;
        }));

        // Never repeat the exact same image URL across cards in a single category response.
        const usedPhotos = new Set<string>();
        const places = enriched.map(place => {
          if (!place.image) return place;
          if (usedPhotos.has(place.image)) return { ...place, image: "" };
          usedPhotos.add(place.image);
          return place;
        });

        return {
          provider: "OpenStreetMap",
          retrievedAt: new Date().toISOString(),
          places,
        };
      }),
    details: publicProcedure
      .input(z.object({
        name: z.string().trim().min(1).max(200),
        wikipedia: z.string().trim().max(240).optional(),
        wikidata: z.string().trim().max(40).optional(),
        destination: z.string().trim().max(160).optional(),
      }))
      .query(async ({ input }) => fetchEnglishPlaceDetails(input)),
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
    tripPreview: publicProcedure
      .input(z.object({
        days: z.array(z.object({
          day: z.number().int().min(1).max(31),
          stops: z.array(coordinateSchema).min(2).max(12),
        })).min(1).max(14),
      }))
      .query(async ({ input }) => {
        const results = await Promise.all(input.days.map(async day => {
          try {
            const route = await getRoadRoute(day.stops);
            return route ? { day: day.day, distanceKm: route.distanceKm, durationSeconds: route.durationSeconds } : null;
          } catch {
            return null;
          }
        }));
        const routed = results.filter((item): item is NonNullable<typeof item> => item !== null);
        if (!routed.length) return { available: false as const, routedDays: 0, distanceKm: 0, durationSeconds: 0, duration: "Unavailable" };
        const distanceKm = Math.round(routed.reduce((sum, item) => sum + item.distanceKm, 0) * 10) / 10;
        const durationSeconds = routed.reduce((sum, item) => sum + item.durationSeconds, 0);
        const hours = Math.floor(durationSeconds / 3600);
        const minutes = Math.round((durationSeconds % 3600) / 60);
        return { available: true as const, provider: "OSRM public demo (OpenStreetMap data)", routedDays: routed.length, distanceKm, durationSeconds, duration: hours ? hours + "h " + minutes + "m" : minutes + "m" };
      }),
  }),
});

export type AppRouter = typeof appRouter;
