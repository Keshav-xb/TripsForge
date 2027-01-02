import { supabase } from "@/lib/supabase";

export type PriceLabelKind = "exact" | "estimate" | "free" | "unknown";

export type ItineraryStopPrice = {
  amount: number | null;
  currency: string;
  label?: string;
  kind: PriceLabelKind;
  officialUrl?: string;
};

export type ReviewSignalTag = "Solo" | "Couple" | "Family" | "Value" | "Crowds" | "General";

export type StopReviewHighlight = {
  id: string;
  tag: ReviewSignalTag;
  sentiment: "pro" | "con" | "tip";
  text: string;
  source?: string;
  sourceUrl?: string;
};

export type StopTransitInfo = {
  mode: string;
  durationMinutes: number | null;
  distanceKm: number | null;
  estimatedCost: number | null;
  currency: string;
  note?: string;
};

export type StopBackupOption = {
  name: string;
  reason: string;
  category?: string;
  neighborhood?: string;
  price?: ItineraryStopPrice;
};

export type VerifiedStop = {
  id: string;
  order: number;
  name: string;
  category: string;
  neighborhood?: string;
  startTime: string;
  endTime: string;
  durationLabel: string;
  coords: { lat: number; lng: number };
  rating: number | null;
  reviewCount: number | null;
  photos: Array<{ url: string; caption?: string }>;
  price: ItineraryStopPrice;
  openingHours: {
    summary: string;
    closedDays?: string;
    warning?: string;
  } | null;
  facilities: string[];
  verdict: string;
  reviewHighlights: StopReviewHighlight[];
  transitFromPrev: StopTransitInfo | null;
  backupOption?: StopBackupOption | null;
  googleReviewsUrl?: string;
  tripAdvisorUrl?: string;
  redditSearchUrl?: string;
};

export type VerifiedItineraryDay = {
  dayNumber: number;
  title: string;
  pacingSummary: string;
  stayNeighborhood?: string;
  stayNeighborhoodNote?: string;
  stops: VerifiedStop[];
};

export type ItineraryCostBreakdown = {
  currency: string;
  staysMin: number | null;
  staysMax: number | null;
  activitiesMin: number | null;
  activitiesMax: number | null;
  foodMin: number | null;
  foodMax: number | null;
  transitMin: number | null;
  transitMax: number | null;
  totalMin: number | null;
  totalMax: number | null;
  staysLabel?: PriceLabelKind;
  activitiesLabel?: PriceLabelKind;
  foodLabel?: PriceLabelKind;
  transitLabel?: PriceLabelKind;
};

export type VerifiedItinerary = {
  id: string;
  city: string;
  citySlug: string;
  country: string;
  slug: string;
  title: string;
  shortTitle: string;
  summary: string;
  overview: string;
  durationDays: number;
  pace: string;
  budgetTier: "budget" | "mid" | "luxury";
  travelerTypes: string[];
  styles: string[];
  bestSeason: string | null;
  weatherSummary: string | null;
  heroImages: Array<{ url: string; caption?: string }>;
  costBreakdown: ItineraryCostBreakdown;
  days: VerifiedItineraryDay[];
  survivalTips: Array<{ title: string; detail: string }>;
  currency: string;
  avgRating: number | null;
  totalReviews: number | null;
  qualityScore: number | null;
  verifiedStopsCount: number;
  lastSyncedAt: string;
};

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function asHeroImages(value: unknown): Array<{ url: string; caption?: string }> {
  if (!Array.isArray(value)) return [];
  const out: Array<{ url: string; caption?: string }> = [];
  for (const item of value) {
    if (typeof item === "string" && item.trim()) {
      out.push({ url: item.trim() });
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      if (typeof obj.url === "string" && obj.url.trim()) {
        out.push({
          url: obj.url.trim(),
          caption: typeof obj.caption === "string" ? obj.caption.trim() : undefined,
        });
      }
    }
  }
  return out;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asPriceKind(value: unknown): PriceLabelKind {
  if (value === "exact" || value === "estimate" || value === "free" || value === "unknown") {
    return value;
  }
  return "unknown";
}

function parseCostBreakdown(raw: unknown, fallbackCurrency: string): ItineraryCostBreakdown {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const staysMin = asNumber(obj.staysMin ?? obj.stays_min);
  const staysMax = asNumber(obj.staysMax ?? obj.stays_max) ?? staysMin;
  const activitiesMin = asNumber(obj.activitiesMin ?? obj.activities_min);
  const activitiesMax = asNumber(obj.activitiesMax ?? obj.activities_max) ?? activitiesMin;
  const foodMin = asNumber(obj.foodMin ?? obj.food_min);
  const foodMax = asNumber(obj.foodMax ?? obj.food_max) ?? foodMin;
  const transitMin = asNumber(obj.transitMin ?? obj.transit_min);
  const transitMax = asNumber(obj.transitMax ?? obj.transit_max) ?? transitMin;

  const computedMin = [staysMin, activitiesMin, foodMin, transitMin].filter(
    (v): v is number => v !== null,
  );
  const computedMax = [staysMax, activitiesMax, foodMax, transitMax].filter(
    (v): v is number => v !== null,
  );

  return {
    currency: typeof obj.currency === "string" && obj.currency.trim() ? obj.currency : fallbackCurrency,
    staysMin,
    staysMax,
    activitiesMin,
    activitiesMax,
    foodMin,
    foodMax,
    transitMin,
    transitMax,
    totalMin:
      asNumber(obj.totalMin ?? obj.total_min) ??
      (computedMin.length > 0 ? computedMin.reduce((a, b) => a + b, 0) : null),
    totalMax:
      asNumber(obj.totalMax ?? obj.total_max) ??
      (computedMax.length > 0 ? computedMax.reduce((a, b) => a + b, 0) : null),
    staysLabel: asPriceKind(obj.staysLabel ?? (staysMin !== null ? "estimate" : "unknown")),
    activitiesLabel: asPriceKind(
      obj.activitiesLabel ?? (activitiesMin !== null ? "estimate" : "unknown"),
    ),
    foodLabel: asPriceKind(obj.foodLabel ?? (foodMin !== null ? "estimate" : "unknown")),
    transitLabel: asPriceKind(obj.transitLabel ?? (transitMin !== null ? "estimate" : "unknown")),
  };
}

function parseDays(raw: unknown): VerifiedItineraryDay[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === "object"))
    .map((d, idx) => {
      const stopsRaw = Array.isArray(d.stops) ? d.stops : [];
      const stops: VerifiedStop[] = stopsRaw
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
        .map((s, sIdx) => {
          const coordsObj =
            s.coords && typeof s.coords === "object" ? (s.coords as Record<string, unknown>) : {};
          const priceObj =
            s.price && typeof s.price === "object" ? (s.price as Record<string, unknown>) : {};
          const hoursObj =
            s.openingHours && typeof s.openingHours === "object"
              ? (s.openingHours as Record<string, unknown>)
              : null;
          const transitObj =
            s.transitFromPrev && typeof s.transitFromPrev === "object"
              ? (s.transitFromPrev as Record<string, unknown>)
              : null;
          const backupObj =
            s.backupOption && typeof s.backupOption === "object"
              ? (s.backupOption as Record<string, unknown>)
              : null;
          const highlightsRaw = Array.isArray(s.reviewHighlights) ? s.reviewHighlights : [];

          return {
            id: typeof s.id === "string" && s.id.trim() ? s.id : `d${idx + 1}-s${sIdx + 1}`,
            order: asNumber(s.order) ?? sIdx + 1,
            name: typeof s.name === "string" ? s.name.trim() : "Unnamed stop",
            category: typeof s.category === "string" ? s.category.trim() : "Place",
            neighborhood: typeof s.neighborhood === "string" ? s.neighborhood.trim() : undefined,
            startTime: typeof s.startTime === "string" ? s.startTime.trim() : "",
            endTime: typeof s.endTime === "string" ? s.endTime.trim() : "",
            durationLabel: typeof s.durationLabel === "string" ? s.durationLabel.trim() : "",
            coords: {
              lat: asNumber(coordsObj.lat) ?? 0,
              lng: asNumber(coordsObj.lng) ?? 0,
            },
            rating: asNumber(s.rating),
            reviewCount: asNumber(s.reviewCount),
            photos: asHeroImages(s.photos),
            price: {
              amount: asNumber(priceObj.amount),
              currency:
                typeof priceObj.currency === "string" && priceObj.currency.trim()
                  ? priceObj.currency
                  : "INR",
              label: typeof priceObj.label === "string" ? priceObj.label : undefined,
              kind: asPriceKind(priceObj.kind),
              officialUrl: typeof priceObj.officialUrl === "string" ? priceObj.officialUrl : undefined,
            },
            openingHours:
              hoursObj && typeof hoursObj.summary === "string"
                ? {
                    summary: hoursObj.summary,
                    closedDays:
                      typeof hoursObj.closedDays === "string" ? hoursObj.closedDays : undefined,
                    warning: typeof hoursObj.warning === "string" ? hoursObj.warning : undefined,
                  }
                : null,
            facilities: asStringArray(s.facilities),
            verdict: typeof s.verdict === "string" ? s.verdict.trim() : "",
            reviewHighlights: highlightsRaw
              .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
              .map((r, rIdx): StopReviewHighlight => {
                const tag: ReviewSignalTag =
                  r.tag === "Solo" ||
                  r.tag === "Couple" ||
                  r.tag === "Family" ||
                  r.tag === "Value" ||
                  r.tag === "Crowds"
                    ? r.tag
                    : "General";
                const sentiment: "pro" | "con" | "tip" =
                  r.sentiment === "pro" || r.sentiment === "con" || r.sentiment === "tip"
                    ? r.sentiment
                    : "tip";
                return {
                  id: typeof r.id === "string" ? r.id : `rh-${idx}-${sIdx}-${rIdx}`,
                  tag,
                  sentiment,
                  text: typeof r.text === "string" ? r.text.trim() : "",
                  source: typeof r.source === "string" ? r.source : undefined,
                  sourceUrl: typeof r.sourceUrl === "string" ? r.sourceUrl : undefined,
                };
              })
              .filter(r => r.text.length > 0),
            transitFromPrev:
              transitObj && typeof transitObj.mode === "string"
                ? {
                    mode: transitObj.mode,
                    durationMinutes: asNumber(transitObj.durationMinutes),
                    distanceKm: asNumber(transitObj.distanceKm),
                    estimatedCost: asNumber(transitObj.estimatedCost),
                    currency:
                      typeof transitObj.currency === "string" ? transitObj.currency : "INR",
                    note: typeof transitObj.note === "string" ? transitObj.note : undefined,
                  }
                : null,
            backupOption:
              backupObj && typeof backupObj.name === "string"
                ? {
                    name: backupObj.name,
                    reason: typeof backupObj.reason === "string" ? backupObj.reason : "",
                    category:
                      typeof backupObj.category === "string" ? backupObj.category : undefined,
                    neighborhood:
                      typeof backupObj.neighborhood === "string"
                        ? backupObj.neighborhood
                        : undefined,
                  }
                : null,
            googleReviewsUrl:
              typeof s.googleReviewsUrl === "string" ? s.googleReviewsUrl : undefined,
            tripAdvisorUrl: typeof s.tripAdvisorUrl === "string" ? s.tripAdvisorUrl : undefined,
            redditSearchUrl: typeof s.redditSearchUrl === "string" ? s.redditSearchUrl : undefined,
          };
        });

      return {
        dayNumber: asNumber(d.dayNumber) ?? idx + 1,
        title: typeof d.title === "string" ? d.title.trim() : `Day ${idx + 1}`,
        pacingSummary: typeof d.pacingSummary === "string" ? d.pacingSummary.trim() : "",
        stayNeighborhood:
          typeof d.stayNeighborhood === "string" ? d.stayNeighborhood.trim() : undefined,
        stayNeighborhoodNote:
          typeof d.stayNeighborhoodNote === "string" ? d.stayNeighborhoodNote.trim() : undefined,
        stops,
      };
    });
}

export function itineraryFromRow(row: Record<string, unknown>): VerifiedItinerary {
  const currency = typeof row.currency === "string" && row.currency.trim() ? row.currency : "INR";
  const days = parseDays(row.days);
  const totalStops = days.reduce((sum, d) => sum + d.stops.length, 0);
  const title = typeof row.title === "string" ? row.title.trim() : "City Itinerary";
  const budgetTier =
    row.budget_tier === "budget" || row.budget_tier === "mid" || row.budget_tier === "luxury"
      ? row.budget_tier
      : "mid";

  return {
    id: String(row.id ?? ""),
    city: typeof row.city === "string" ? row.city.trim() : "",
    citySlug: typeof row.city_slug === "string" ? row.city_slug.trim() : "",
    country: typeof row.country === "string" ? row.country.trim() : "",
    slug: typeof row.slug === "string" ? row.slug.trim() : "",
    title,
    shortTitle:
      typeof row.short_title === "string" && row.short_title.trim()
        ? row.short_title.trim()
        : title,
    summary: typeof row.summary === "string" ? row.summary.trim() : "",
    overview: typeof row.overview === "string" ? row.overview.trim() : "",
    durationDays: asNumber(row.duration_days) ?? Math.max(1, days.length),
    pace: typeof row.pace === "string" && row.pace.trim() ? row.pace.trim() : "Moderate",
    budgetTier,
    travelerTypes: asStringArray(row.traveler_types),
    styles: asStringArray(row.styles),
    bestSeason: typeof row.best_season === "string" ? row.best_season.trim() : null,
    weatherSummary: typeof row.weather_summary === "string" ? row.weather_summary.trim() : null,
    heroImages: asHeroImages(row.hero_images),
    costBreakdown: parseCostBreakdown(row.cost_breakdown, currency),
    days,
    survivalTips: Array.isArray(row.survival_tips)
      ? row.survival_tips
          .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === "object"))
          .map(t => ({
            title: typeof t.title === "string" ? t.title.trim() : "",
            detail: typeof t.detail === "string" ? t.detail.trim() : "",
          }))
          .filter(t => t.title || t.detail)
      : [],
    currency,
    avgRating: asNumber(row.avg_rating),
    totalReviews: asNumber(row.total_reviews),
    qualityScore: asNumber(row.quality_score),
    verifiedStopsCount: asNumber(row.verified_stops_count) ?? totalStops,
    lastSyncedAt:
      typeof row.last_synced_at === "string" && row.last_synced_at.trim()
        ? row.last_synced_at
        : new Date().toISOString(),
  };
}

export async function listVerifiedItineraries(): Promise<{
  itineraries: VerifiedItinerary[];
  source: "supabase" | "empty" | "error";
}> {
  const { data, error } = await supabase
    .from("verified_itineraries")
    .select("*")
    .eq("published", true)
    .order("quality_score", { ascending: false, nullsFirst: false })
    .order("last_synced_at", { ascending: false });

  if (error) return { itineraries: [], source: "error" };
  if (!data?.length) return { itineraries: [], source: "empty" };
  return {
    itineraries: data.map(row => itineraryFromRow(row as Record<string, unknown>)),
    source: "supabase",
  };
}

export async function getVerifiedItinerary(
  citySlug: string,
  slug: string,
): Promise<{
  itinerary: VerifiedItinerary | null;
  source: "supabase" | "empty" | "error";
}> {
  const { data, error } = await supabase
    .from("verified_itineraries")
    .select("*")
    .eq("city_slug", citySlug.toLowerCase())
    .eq("slug", slug.toLowerCase())
    .eq("published", true)
    .maybeSingle();

  if (error) return { itinerary: null, source: "error" };
  if (!data) return { itinerary: null, source: "empty" };
  return {
    itinerary: itineraryFromRow(data as Record<string, unknown>),
    source: "supabase",
  };
}

export async function submitItineraryRequest(input: {
  destination: string;
  email?: string;
  notes?: string;
}): Promise<{ ok: boolean }> {
  const { error } = await supabase.from("itinerary_requests").insert({
    destination: input.destination.trim(),
    email: input.email?.trim() || null,
    notes: input.notes?.trim() || null,
  });
  return { ok: !error };
}

export function formatVerifiedMonth(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Verified";
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function formatCostRange(
  min: number | null,
  max: number | null,
  currency: string,
): string {
  if (min === null && max === null) return "Check official site";
  const fmt = (n: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(n);
  if (min !== null && max !== null && min !== max) {
    return `${fmt(min)}–${fmt(max)}`;
  }
  return fmt(min ?? max ?? 0);
}

export function formatStopPriceText(price: ItineraryStopPrice): string {
  if (price.kind === "free" || price.amount === 0) return "Free entry";
  if (price.amount === null || price.kind === "unknown") return "Check official site";
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: price.currency || "INR",
    maximumFractionDigits: 0,
  }).format(price.amount);
  const suffix = price.label ? ` ${price.label}` : " entry";
  return price.kind === "estimate" ? `~${formatted}${suffix}` : `${formatted}${suffix}`;
}

export function formatCompactCount(count: number | null): string {
  if (count === null || count <= 0) return "";
  if (count >= 1000) return `${(count / 1000).toFixed(count >= 10000 ? 1 : 1)}k`;
  return String(count);
}
