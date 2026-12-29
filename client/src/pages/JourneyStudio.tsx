import { useEffect, useMemo, useRef, useState } from "react";
import { setPageSEO } from "@/lib/seo";
import { useLocation } from "wouter";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock, FileCheck, Globe, Loader2, Minus, Plane, Plus, Smartphone, Sun, Users, Utensils, Wallet, X } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import SiteHeader from "@/components/SiteHeader";
import { HotelCarouselPreview, type SyncedHotelPricing } from "@/components/HotelCarouselPreview";
import { formatCleanPlaceLabel } from "@/lib/destinationFormat";
import SiteFooter from "@/components/SiteFooter";
import LocationSearch from "@/components/LocationSearch";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { calculateAllBudgetScenarios, type BudgetCategory, type BudgetCostItem, type BudgetQuantityRule } from "@/lib/tripBudget";
import { createEmptyTransportLeg, getTransportLegTotal, getTransportCostCoverage, getTransportResearchDate, validateTransportLegs, type TransportLeg, type TransportMode } from "@/lib/transportLegs";
import { useTrip } from "@/contexts/TripContext";
import { blankPlan, type Interest, type PlanInputs } from "@/lib/tripData";
import { createJourneyOptions } from "@/lib/journeyOptionBuilder";
import { getRouteResearchCache, getStaleRouteResearchCache, setRouteResearchCache } from "@/lib/routeResearchCache";
import type { JourneyPriority } from "../../../server/lib/transport/journeyGraph";
import { isIndiaRoute, isInternationalRoute } from "@/lib/routeCountry";
import { userFacingError } from "@/lib/userFacingError";
import { estimateDestinationBudget, estimateFlightBudget, getDestinationBudgetCurrency, greatCircleDistanceKm } from "@/lib/budgetEstimate";
import { getPreferredCurrency, setPreferredCurrency } from "@/lib/currency";
import { submitTripSquadWaitlist } from "@/lib/supabaseWaitlist";
import { computeFlightContext, getOutboundRealityInfo, type DietaryPreference } from "@/lib/travelContext";
import { CUSTOM_BUDGET_STORAGE_KEY, readSavedCustomBudget, type SavedCustomBudget } from "@/pages/CustomBudget";

const HERO_IMAGE_RULES: Array<[RegExp, string]> = [
  [/\b(new york|nyc|manhattan|brooklyn|united states|usa)\b/i, "/assets/hero-newyork.jpg"],
  [/\b(london|united kingdom|uk|england)\b/i, "/assets/dest-london.jpg"],
  [/\b(tokyo|osaka|japan)\b/i, "/assets/dest-tokyo.jpg"],
  [/\b(kyoto)\b/i, "/assets/dest-kyoto.jpg"],
  [/\b(paris|france)\b/i, "/assets/dest-paris.jpg"],
  [/\b(bali|denpasar|ubud|indonesia)\b/i, "/assets/dest-bali.jpg"],
  [/\b(dubai|abu dhabi|uae|united arab emirates)\b/i, "/assets/dest-dubai.jpg"],
  [/\b(patagonia|santiago|el calafate|chile|argentina)\b/i, "/assets/dest-patagonia.jpg"],
  [/\b(udaipur|jaipur|jodhpur|rajasthan)\b/i, "/assets/dest-udaipur.jpg"],
  [/\b(rishikesh|uttarakhand)\b/i, "/assets/dest-rishikesh.jpg"],
  [/\b(goa)\b/i, "/assets/goa-coast.jpg"],
  [/\b(kerala|kochi|alleppey|alappuzha|munnar)\b/i, "/assets/kerala.jpg"],
  [/\b(manali|shimla|himachal)\b/i, "/assets/manali.jpg"],
  [/\b(srinagar|kashmir|gulmarg|pahalgam)\b/i, "/assets/srinagar.jpg"],
];

function resolveDestinationHeroImage(destination: string): { src: string; alt: string } {
  const clean = destination.trim();
  if (!clean) return { src: "/assets/hero-explore.jpg", alt: "Scenic coastal destination view" };
  const match = HERO_IMAGE_RULES.find(([pattern]) => pattern.test(clean));
  if (match) return { src: match[1], alt: `${clean} editorial view` };
  return { src: "/assets/hero-explore.jpg", alt: `${clean} scenic view` };
}

function addDaysToIso(iso: string, days: number): string {
  const base = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(base.getTime())) return iso;
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

const interests: Interest[] = ["Nature", "Food", "History", "Adventure", "Shopping", "Nightlife", "Photography", "Culture", "Beaches", "Architecture", "Family"];
const budgetDefaults: Array<{ category: BudgetCategory; label: string; rule: BudgetQuantityRule }> = [
  { category: "transport", label: "Transport (entered prices only)", rule: "per_trip" },
  { category: "accommodation", label: "Accommodation", rule: "per_room_per_night" },
  { category: "food", label: "Food and dining", rule: "per_person_per_night" },
  { category: "activities", label: "Activities and experiences", rule: "per_person_per_night" },
  { category: "visa", label: "Visa and entry permits", rule: "per_person" },
  { category: "insurance", label: "Travel insurance", rule: "per_person" },
  { category: "connectivity", label: "SIM / eSIM and connectivity", rule: "per_person" },
  { category: "shopping", label: "Shopping and souvenirs", rule: "per_person" },
  { category: "tips", label: "Tips and service charges", rule: "per_trip" },
  { category: "miscellaneous", label: "Other expenses", rule: "per_trip" },
  { category: "contingency", label: "Emergency contingency", rule: "per_trip" },
];
const money = (amount: number, currency: string) => new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
const dateOffset = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};


function DateField({ label, value, min, onChange }: { label: string; value: string; min?: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(`${value}T12:00:00`) : undefined;
  const minimum = min ? new Date(`${min}T12:00:00`) : undefined;
  return (
    <div className="grid min-w-0 gap-2">
      <span className="text-xs font-semibold text-[#3f4a46]">{label}</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-12 w-full items-center gap-2.5 rounded-lg border border-[#18201e]/18 bg-[#faf9f6] px-3.5 text-left transition-colors hover:border-[#18201e]/40 focus:border-[#18201e] focus:bg-white focus-visible:outline-none"
          >
            <CalendarDays className="h-4 w-4 shrink-0 text-[#4b5552]" strokeWidth={1.5} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#18201e]">
              {selected
                ? selected.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })
                : "Choose date"}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="z-[1400] w-[min(21rem,calc(100vw-2rem))] rounded-xl border border-[#18201e]/16 bg-[#faf9f6] p-2 shadow-sm">
          <Calendar
            mode="single"
            selected={selected}
            onSelect={date => {
              if (date) {
                onChange(new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10));
                setOpen(false);
              }
            }}
            disabled={date => !!minimum && date < minimum}
            initialFocus
            className="mx-auto [--cell-size:2.35rem]"
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

export default function JourneyStudio() {
  useEffect(() => setPageSEO({ title: "Trip Planner | TripsForge", description: "Build a personalized TripsForge itinerary.", path: "/planner", indexable: false }), []);
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { forgeTrip, plan } = useTrip();
  const params = new URLSearchParams(window.location.search);
  // Prefill only when an explicit route or destination handoff supplies query params.
  // A regular "Plan a trip" visit starts with two empty location fields.
  const routeOrigin = params.get("origin")?.trim() ?? "";
  const routeDestination = (params.get("destination") ?? params.get("name"))?.trim() ?? "";
  const rawDestinationLat = params.get("destinationLat") ?? params.get("lat");
  const rawDestinationLng = params.get("destinationLng") ?? params.get("lng");
  const destinationLat = Number(rawDestinationLat);
  const destinationLng = Number(rawDestinationLng);
  const hasDestinationCoordinates = Boolean(routeDestination) && rawDestinationLat !== null && rawDestinationLng !== null &&
    Number.isFinite(destinationLat) && Number.isFinite(destinationLng) &&
    Math.abs(destinationLat) <= 90 && Math.abs(destinationLng) <= 180;
  const rawOriginLat = params.get("originLat");
  const rawOriginLng = params.get("originLng");
  const originLat = Number(rawOriginLat);
  const originLng = Number(rawOriginLng);
  const hasOriginCoordinates = Boolean(routeOrigin) && rawOriginLat !== null && rawOriginLng !== null &&
    Number.isFinite(originLat) && Number.isFinite(originLng) &&
    Math.abs(originLat) <= 90 && Math.abs(originLng) <= 180;
  const [draft, setDraft] = useState<PlanInputs>(() => ({
    ...blankPlan,
    ...plan,
    currency: params.get("currency") ?? getPreferredCurrency(),
    adults: Math.max(1, Number(params.get("adults") ?? 1)),
    children: 0,
    infants: 0,
    rooms: 1,
    budget: 0,
    destination: routeDestination,
    startLocation: routeOrigin,
    destinationLocation: hasDestinationCoordinates ? { lat: destinationLat, lng: destinationLng } : undefined,
    startLocationPoint: hasOriginCoordinates ? { lat: originLat, lng: originLng } : undefined,
    startDate: params.get("startDate") ?? dateOffset(30),
    endDate: params.get("endDate") ?? dateOffset(33),
  }));
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Auto-resolve coordinates when a suggested route pre-fills origin/destination text without lat/lng
  useEffect(() => {
    let active = true;
    const resolveCoords = async (query: string) => {
      try {
        const res = await fetch(
          `/api/trpc/location.resolve?input=${encodeURIComponent(JSON.stringify({ json: { query } }))}`,
        );
        if (!res.ok) return null;
        const payload = (await res.json()) as {
          result?: { data?: { json?: { lat?: number; lng?: number; label?: string } } };
        };
        const point = payload?.result?.data?.json;
        if (point && Number.isFinite(point.lat) && Number.isFinite(point.lng)) {
          return { lat: point.lat as number, lng: point.lng as number, label: point.label };
        }
      } catch {
        // Handled cleanly on submit fallback
      }
      return null;
    };

    if (routeOrigin && !hasOriginCoordinates) {
      void resolveCoords(routeOrigin).then(point => {
        if (!active || !point) return;
        setDraft(curr =>
          curr.startLocationPoint ? curr : { ...curr, startLocationPoint: { lat: point.lat, lng: point.lng } },
        );
      });
    }
    if (routeDestination && !hasDestinationCoordinates) {
      void resolveCoords(routeDestination).then(point => {
        if (!active || !point) return;
        setDraft(curr =>
          curr.destinationLocation ? curr : { ...curr, destinationLocation: { lat: point.lat, lng: point.lng } },
        );
      });
    }
    return () => {
      active = false;
    };
  }, [hasDestinationCoordinates, hasOriginCoordinates, routeDestination, routeOrigin]);
  const [travellerCountInput, setTravellerCountInput] = useState(String(Math.max(1, Number(params.get("adults") ?? 1))));
  const [budgetInput, setBudgetInput] = useState("");
  const [transportLegs, setTransportLegs] = useState<TransportLeg[]>([]);
  const transportTotal = getTransportLegTotal(transportLegs);
  const transportCostCoverage = getTransportCostCoverage(transportLegs);
  const transportQuery = new URLSearchParams({ origin: draft.startLocation, destination: draft.destination, travelDate: draft.startDate, ...(draft.startLocationPoint ? { originLat: String(draft.startLocationPoint.lat), originLng: String(draft.startLocationPoint.lng) } : {}), ...(draft.destinationLocation ? { destinationLat: String(draft.destinationLocation.lat), destinationLng: String(draft.destinationLocation.lng) } : {}) }).toString();
  const [routeResearch, setRouteResearch] = useState<{
    origin: string;
    destination: string;
    retrievedAt: string;
    provider: string;
    modes: Array<{ mode: TransportMode; status: string; evidence: string; serviceStatus: string; bookingStatus: string }>;
    limitations: string[];
    road: null | { status: string; distanceKm?: number; durationMinutes?: number; provider: string; reason?: string };
    trainAvailability: {
      status: "offers_found" | "no_service_found" | "provider_not_configured" | "lookup_unavailable";
      provider: string;
      retrievedAt?: string;
      trains: Array<{ trainNumber: string; trainName: string; departureTime?: string; arrivalTime?: string; durationMinutes?: number; classes: string[]; runningDays: string[] }>;
      disclaimer?: string;
      message?: string;
    };
    busAvailability: { status: string; provider: string; message: string };
  } | null>(null);
  const [researching, setResearching] = useState(false);
  const [showingStaleResearch, setShowingStaleResearch] = useState(false);
  const researchRunId = useRef(0);
  const [modeComparison, setModeComparison] = useState<Array<{ mode: string; status: string; headline: string; detail: string }>>([]);
  const [journeyPriority, setJourneyPriority] = useState<JourneyPriority>("balanced");
  const [journeyOptions, setJourneyOptions] = useState<ReturnType<typeof createJourneyOptions> | null>(null);
  const [journeySources, setJourneySources] = useState<{ flights?: any; buses?: any } | null>(null);
  const [gatewayDiscovery, setGatewayDiscovery] = useState<{ radiusKm: number; origin: Array<{ id: string; name: string; mode: string; distanceKm: number; iataCode?: string; stationCode?: string }>; destination: Array<{ id: string; name: string; mode: string; distanceKm: number; iataCode?: string; stationCode?: string }>; limitations: string[] } | null>(null);
  const [gatewayJourneyResearch, setGatewayJourneyResearch] = useState<any>(null);
  const [gatewayResearchState, setGatewayResearchState] = useState<"idle" | "searching" | "complete" | "unavailable">("idle");
  const [gatewayResearchError, setGatewayResearchError] = useState("");
  const [onwardAccessByOption, setOnwardAccessByOption] = useState<Record<string, any>>({});
  const [onwardAccessLoading, setOnwardAccessLoading] = useState<string | null>(null);
  const [researchError, setResearchError] = useState("");
  const researchRouteKey = [draft.startLocation, draft.destination, draft.startDate, draft.startLocationPoint?.lat, draft.startLocationPoint?.lng, draft.destinationLocation?.lat, draft.destinationLocation?.lng].join("|");
  const lastResearchRouteKey = useRef(researchRouteKey);
  useEffect(() => {
    if (lastResearchRouteKey.current === researchRouteKey) return;
    lastResearchRouteKey.current = researchRouteKey;
    researchRunId.current += 1;
    setResearching(false);
    setRouteResearch(null);
    setModeComparison([]);
    setJourneyOptions(null);
    setJourneySources(null);
    setGatewayDiscovery(null);
    setGatewayJourneyResearch(null);
    setGatewayResearchState("idle");
    setGatewayResearchError("");
    setIntelligenceReport(null);
    setResearchError("");
  }, [researchRouteKey]);
  type ResearchSnapshot = {
    routeResearch: NonNullable<typeof routeResearch>;
    modeComparison: typeof modeComparison;
    journeyOptions: typeof journeyOptions;
    journeySources: typeof journeySources;
    gatewayJourneyResearch: typeof gatewayJourneyResearch;
    gatewayDiscovery: typeof gatewayDiscovery;
    intelligenceReport: typeof intelligenceReport;
  };
  const [intelligenceReport, setIntelligenceReport] = useState<{
    engine: string; summary: string; confidence: string;
    findings: Array<{ mode: string; level: string; headline: string; details: string[] }>;
    missingEvidence: string[]; recommendedNextSteps: string[]; safetyRules: string[];
  } | null>(null);
  const runRouteResearch = async () => {
    if (!draft.startLocationPoint || !draft.destinationLocation) {
      setResearchError("Select both departure and destination from the location suggestions first.");
      return;
    }
    const activeRunId = ++researchRunId.current;
    // The selected trip departure date is canonical. Old segment dates must not shift provider searches into a different week.
    const researchDate = draft.startDate;
    const researchCacheKey = JSON.stringify({
      origin: draft.startLocation, destination: draft.destination,
      originPoint: draft.startLocationPoint, destinationPoint: draft.destinationLocation,
      travelDate: researchDate, adults: draft.adults, currency: draft.currency,
    });
    const freshCachedResearch = getRouteResearchCache<ResearchSnapshot>(researchCacheKey);
    const staleCachedResearch = freshCachedResearch ? undefined : getStaleRouteResearchCache<ResearchSnapshot>(researchCacheKey);
    const cachedResearch = freshCachedResearch ?? staleCachedResearch;
    setShowingStaleResearch(Boolean(staleCachedResearch));
    let gatewayLookupStarted = false;
    let gatewayCacheSnapshot: Pick<ResearchSnapshot, "gatewayJourneyResearch" | "gatewayDiscovery"> | undefined;
    setResearching(true);
    setResearchError("");
    setRouteResearch(cachedResearch?.routeResearch ?? null);
    setModeComparison(cachedResearch?.modeComparison ?? []);
    setJourneyOptions(cachedResearch?.journeyOptions ?? null);
    setJourneySources(cachedResearch?.journeySources ?? null);
    setGatewayDiscovery(cachedResearch?.gatewayDiscovery ?? null);
    setGatewayJourneyResearch(cachedResearch?.gatewayJourneyResearch ?? null);
    setGatewayResearchState(cachedResearch?.gatewayJourneyResearch ? "complete" : "searching");
    setGatewayResearchError("");
    setIntelligenceReport(cachedResearch?.intelligenceReport ?? null);
    try {
      const input = {
        origin: draft.startLocation,
        destination: draft.destination,
        originPoint: draft.startLocationPoint,
        destinationPoint: draft.destinationLocation,
        travelDate: researchDate,
      };
      const response = await fetch(`/api/trpc/route.research?input=${encodeURIComponent(JSON.stringify({ json: input }))}`);
      const responseText = await response.text();
      const contentType = response.headers.get("content-type") || "unknown content type";
      const requestId = response.headers.get("x-tripsforge-request-id") || "not supplied";
      let payload: { result?: { data?: { json?: typeof routeResearch } }; error?: { json?: { message?: string; data?: { requestId?: string } } } };
      try {
        payload = JSON.parse(responseText);
      } catch {
        const statusHint = `HTTP ${response.status} · ${contentType}`;
        const requestHint = requestId !== "not supplied" ? ` · Reference: ${requestId}` : "";
        if (response.status === 502 || response.status === 503 || response.status === 504) {
          throw new Error(`Route service unavailable (${statusHint}). Please retry shortly.${requestHint}`);
        }
        throw new Error(`Route API returned a non-JSON response (${statusHint}).${requestHint}`);
      }
      const result = payload.result?.data?.json;
      if (activeRunId !== researchRunId.current) return;
      if (!response.ok || !result) {
        const reference = payload.error?.json?.data?.requestId || requestId;
        const suffix = reference && reference !== "not supplied" ? ` · Reference: ${reference}` : "";
        throw new Error((payload.error?.json?.message || `Route research failed (HTTP ${response.status}).`) + suffix);
      }
      const safeResearch = {
        ...result,
        modes: Array.isArray(result.modes) ? result.modes : [],
        limitations: Array.isArray(result.limitations) ? result.limitations : [],
        trainAvailability: {
          ...result.trainAvailability,
          status: result.trainAvailability?.status ?? "lookup_unavailable",
          provider: result.trainAvailability?.provider ?? "unknown",
          message: result.trainAvailability?.message ?? "The train provider returned an incomplete response.",
          trains: Array.isArray(result.trainAvailability?.trains) ? result.trainAvailability.trains : [],
        },
      };
      setRouteResearch(safeResearch);
      setShowingStaleResearch(false);
      setGatewayDiscovery(null);
      // Gateway research is visible and reports failures instead of silently disappearing.
      setGatewayResearchState("searching");
      setGatewayResearchError("");
      gatewayLookupStarted = true;
      void fetch(`/api/trpc/route.gatewayJourneys?input=${encodeURIComponent(JSON.stringify({ json: {
        origin: draft.startLocationPoint, destination: draft.destinationLocation,
        originLabel: draft.startLocation, destinationLabel: draft.destination,
        travelDate: input.travelDate, adults: draft.adults, currency: draft.currency, radiusKm: 300
      } }))}`, { signal: AbortSignal.timeout(18_000) })
        .then(async response => {
          const raw = await response.text();
          let payload: any = null;
          try { payload = JSON.parse(raw); } catch { /* non-JSON response handled below */ }
          if (!response.ok || !payload?.result?.data?.json) {
            throw new Error(payload?.error?.json?.message || `Gateway research returned HTTP ${response.status}.`);
          }
          return payload.result.data.json;
        })
        .then(data => {
          if (activeRunId !== researchRunId.current) return;
          if (data.researchStatus === "deadline_exceeded") {
            setGatewayJourneyResearch(data);
            setGatewayDiscovery(null);
            setGatewayResearchState("unavailable");
            setGatewayResearchError(Array.isArray(data.limitations) && data.limitations[0]
              ? data.limitations[0]
              : "Gateway research timed out before a complete itinerary was assembled. This is not evidence that no service exists.");
            return;
          }
          const discovery = {
            radiusKm: Number.isFinite(data.gatewayRadiusKm) ? data.gatewayRadiusKm : 300,
            origin: Array.isArray(data.gateways?.origin) ? data.gateways.origin : [],
            destination: Array.isArray(data.gateways?.destination) ? data.gateways.destination : [],
            limitations: Array.isArray(data.gateways?.limitations) ? data.gateways.limitations : [],
          };
          gatewayCacheSnapshot = { gatewayJourneyResearch: data, gatewayDiscovery: discovery };
          setGatewayJourneyResearch(data);
          setGatewayDiscovery(discovery);
          setGatewayResearchState("complete");
          const existingCache = getRouteResearchCache<ResearchSnapshot>(researchCacheKey);
          if (existingCache) setRouteResearchCache(researchCacheKey, { ...existingCache, ...gatewayCacheSnapshot });
        })
        .catch(error => {
          if (activeRunId !== researchRunId.current) return;
          const timedOut = error instanceof Error && (error.name === "TimeoutError" || /timeout/i.test(error.message));
          setGatewayResearchError(userFacingError(error, timedOut
            ? "Gateway research is taking longer than expected. This does not mean transport is unavailable. Please try again shortly."
            : "Gateway research could not be completed. Please try again."));
          setGatewayResearchState("unavailable");
        });
      // Query independent mode providers together. A failure in one mode must not hide the others.
      const safeModeSearch = async (mode: string, path: string, payload: Record<string, unknown>): Promise<any> => {
        if (mode === "Buses" && !isIndiaRoute(draft.startLocation, draft.destination)) {
          return { mode, status: "not_configured", headline: "Regional bus timetable not connected", detail: "The configured public timetable adapters currently cover India only. This is not evidence that local buses are unavailable in your destination country." };
        }
        try {
          const response = await fetch(`/api/trpc/${path}?input=${encodeURIComponent(JSON.stringify({ json: payload }))}`);
          const raw = await response.text();
          const parsed = JSON.parse(raw) as { result?: { data?: { json?: Record<string, unknown> } }; error?: { json?: { message?: string } } };
          if (!response.ok || !parsed.result?.data?.json) {
            const message = parsed.error?.json?.message || `Provider returned HTTP ${response.status}.`;
            if (mode === "Flights" && /FLIGHT_LOCATION_UNSUPPORTED/i.test(message)) {
              return { mode, status: "gateway_search", headline: "Finding reachable airports", detail: "This place is not a directly searchable airport. TripsForge is checking nearby scheduled airports and the ground access needed to reach them." };
            }
            return { mode, status: "unavailable", headline: "Search unavailable", detail: message };
          }
          const data = parsed.result.data.json;
          const offers = Array.isArray(data.offers) ? data.offers : [];
          if (mode === "Flights") {
            const found = data.status === "offers_found" && offers.length > 0;
            const airportRoute = data.originCode && data.destinationCode ? `${data.originCode} → ${data.destinationCode}` : "";
            const direct = found && offers.some((offer: any) => Array.isArray(offer.segments) && offer.segments.length === 1);
            return {
              mode,
              status: found ? "available" : data.status === "provider_not_configured" ? "not_configured" : data.status === "no_offers" ? "no_direct_result" : "unavailable",
              headline: found ? `${offers.length} flight options available` : data.status === "provider_not_configured" ? "Flight search not configured" : data.status === "no_offers" ? "No itinerary returned for this airport pair" : "Flight lookup could not complete",
              detail: found ? `${airportRoute}${direct ? " · Nonstop option found" : " · Stops shown in itinerary"} · Supplier-returned results; confirm fare and availability before booking.` : data.status === "no_offers" ? "This result applies only to the selected city/airport pair. TripsForge is checking nearby gateways and timed connecting legs below. No service is inferred from airport proximity." : String(data.message ?? "The flight provider did not return a verifiable result. This is not proof that flights do not operate."),
              data
            };
          }
          const found = data.status === "offers_found" && offers.length > 0;
          const first = offers[0] as Record<string, unknown> | undefined;
          const sample = first ? ` First departure: ${String(first.departureTime ?? "time not supplied")} from ${String(first.fromStop ?? "origin stop")}.` : "";
          const providerStatus = String(data.status ?? "");
          const notConfigured = providerStatus === "provider_not_configured";
          const providerFailed = ["provider_error", "feed_not_available", "lookup_unavailable"].includes(providerStatus);
          return {
            mode,
            status: found ? "available" : notConfigured ? "not_configured" : providerFailed ? "unavailable" : "no_published_timetable",
            headline: found ? `${offers.length} public bus trips available` : notConfigured ? "Bus search not configured" : providerFailed ? "Bus provider unavailable" : "No matching public timetable",
            detail: found ? `Published public timetable results, not private coach inventory.${sample}` : String(data.message ?? (notConfigured ? "A bus timetable provider is not configured." : providerFailed ? "The bus provider could not complete this lookup. This does not prove buses do not operate." : "No matching published public timetable. This does not mean buses do not operate on this route.")),
            data
          };
        } catch {
          return { mode, status: "unavailable", headline: "Search unavailable", detail: "This provider could not be reached. Other transport results remain available." };
        }
      };
      const [flightMode, busMode] = await Promise.all([
        safeModeSearch("Flights", "flights.search", { origin: draft.startLocation, destination: draft.destination, departureDate: input.travelDate, adults: draft.adults, currency: draft.currency }),
        safeModeSearch("Buses", "buses.search", { origin: draft.startLocation, destination: draft.destination, travelDate: input.travelDate }),
      ]);
      if (activeRunId !== researchRunId.current) return;
      const computedJourneySources = { flights: flightMode.data, buses: busMode.data };
      const computedJourneyOptions = createJourneyOptions({ research: safeResearch, flights: flightMode.data, buses: busMode.data, priority: journeyPriority });
      setJourneySources(computedJourneySources);
      setJourneyOptions(computedJourneyOptions);
      const internationalRoute = isInternationalRoute(safeResearch.origin, safeResearch.destination);
      const roadMode = internationalRoute
        ? { mode: "Car", status: "unavailable", headline: "Local road access only", detail: "A car is not an end-to-end option for this international journey. Use road travel only to reach a suitable airport, rail station or ferry terminal; TripsForge checks those gateway access legs separately." }
        : safeResearch.road?.status === "route_found"
          ? { mode: "Car", status: "estimated", headline: `${safeResearch.road.distanceKm} km · ${Math.floor((safeResearch.road.durationMinutes ?? 0) / 60)}h ${(safeResearch.road.durationMinutes ?? 0) % 60}m`, detail: "Driving route estimate from OSRM. Time can change with traffic, weather, road conditions and stops." }
          : { mode: "Car", status: "unavailable", headline: "Road estimate unavailable", detail: "No reliable continuous driving route was returned for these selected points." };
      const trainFound = safeResearch.trainAvailability.status === "offers_found" && safeResearch.trainAvailability.trains.length > 0;
      const trainMode = trainFound
        ? { mode: "Trains", status: "available", headline: `${safeResearch.trainAvailability.trains.length} train services available`, detail: safeResearch.trainAvailability.disclaimer ?? "Published train timetable results. Verify running status and seat availability before travel." }
        : safeResearch.trainAvailability.status === "provider_not_configured"
          ? { mode: "Trains", status: "not_configured", headline: "Train search not configured", detail: safeResearch.trainAvailability.message ?? "The timetable provider credentials are not configured. No availability conclusion can be made." }
          : safeResearch.trainAvailability.status === "lookup_unavailable"
            ? { mode: "Trains", status: "unavailable", headline: "Train provider unavailable", detail: safeResearch.trainAvailability.message ?? "The timetable provider could not verify this route. This does not mean trains are unavailable." }
            : { mode: "Trains", status: "no_verified_options", headline: "No matching timetable returned", detail: safeResearch.trainAvailability.message ?? "No matching train timetable was returned for this route and date. This does not prove that no train service exists." };
      const computedModeComparison = [roadMode, busMode, flightMode, trainMode];
      setModeComparison(computedModeComparison);
      const toProviderEvidence = (modeResult: any, providerName: string) => {
        const rawStatus = String(modeResult.data?.status ?? "");
        const status = modeResult.status === "available" ? "offers_found"
          : modeResult.status === "not_configured" || rawStatus === "provider_not_configured" ? "provider_not_configured"
          : rawStatus === "no_offers" || rawStatus === "no_service_found" || modeResult.status === "no_published_timetable" ? "no_service_found"
          : "lookup_unavailable";
        const offers = Array.isArray(modeResult.data?.offers) ? modeResult.data.offers : [];
        return { status, provider: String(modeResult.data?.provider ?? providerName), count: offers.length, message: String(modeResult.detail ?? "") };
      };
      const providerEvidence = {
        flight: toProviderEvidence(flightMode, "Flight provider"),
        bus: toProviderEvidence(busMode, "Bus timetable provider"),
      };
      const intelligenceResponse = await fetch(`/api/trpc/route.intelligence?input=${encodeURIComponent(JSON.stringify({ json: { research: { ...safeResearch, providerEvidence } } }))}`);
      const intelligenceText = await intelligenceResponse.text();
      if (!intelligenceResponse.ok) throw new Error("The evidence summary could not be generated.");
      const intelligencePayload = JSON.parse(intelligenceText) as { result?: { data?: { json?: typeof intelligenceReport } } };
      const report = intelligencePayload.result?.data?.json;
      if (activeRunId === researchRunId.current && report) {
        setIntelligenceReport(report);
        setRouteResearchCache(researchCacheKey, {
          routeResearch: safeResearch,
          modeComparison: computedModeComparison,
          journeyOptions: computedJourneyOptions,
          journeySources: computedJourneySources,
          gatewayJourneyResearch: gatewayCacheSnapshot?.gatewayJourneyResearch ?? cachedResearch?.gatewayJourneyResearch ?? null,
          gatewayDiscovery: gatewayCacheSnapshot?.gatewayDiscovery ?? cachedResearch?.gatewayDiscovery ?? null,
          intelligenceReport: report,
        });
      }
    } catch (error) {
      if (activeRunId === researchRunId.current) {
        const message = userFacingError(error, "Route research could not be completed. Please try again.");
        setResearchError(message);
        // If the primary route request fails, gateway lookup was never started.
        // Clear the loading state instead of leaving the transport panel spinning forever.
        if (!gatewayLookupStarted) {
          setGatewayResearchState("unavailable");
          setGatewayResearchError("Gateway search could not start because route research failed. Correct the route or retry.");
        }
      }
    } finally {
      if (activeRunId === researchRunId.current) setResearching(false);
    }
  };
  const updateTransportLeg = (id: string, updates: Partial<TransportLeg>) => setTransportLegs(legs => legs.map(leg => leg.id === id ? { ...leg, ...updates } : leg));
  const addResearchModeToJourney = (mode: string) => {
    const normalizedMode = mode.toLowerCase();
    const transportMode: TransportMode = normalizedMode === "flights" ? "flight" : normalizedMode === "trains" ? "train" : normalizedMode === "buses" ? "bus" : normalizedMode === "car" ? "car" : "unverified";
    if (transportMode === "unverified") return;
    const travelDate = getTransportResearchDate(transportLegs, draft.startDate);
    setTransportLegs(legs => {
      const editable = legs.find(leg => leg.enabled && leg.mode === "unverified");
      if (editable) return legs.map(leg => leg.id === editable.id ? { ...leg, origin: draft.startLocation, destination: draft.destination, mode: transportMode, travelDate } : leg);
      return [...legs, { ...createEmptyTransportLeg(draft.startLocation, draft.destination), mode: transportMode, travelDate }];
    });
    document.getElementById("transport-plan")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const addGatewayOptionToJourney = (candidate: any, option: any) => {
    const originAccess = candidate?.access?.origin?.status === "route_found";
    const destinationAccess = candidate?.access?.destination?.status === "route_found";
    if (!originAccess || !destinationAccess || !Array.isArray(option?.legs) || option.legs.length === 0) return;
    const date = typeof option.departureAt === "string" && /^\d{4}-\d{2}-\d{2}/.test(option.departureAt)
      ? option.departureAt.slice(0,10) : getTransportResearchDate(transportLegs, draft.startDate);
    const newLegs: TransportLeg[] = [
      { ...createEmptyTransportLeg(draft.startLocation, String(candidate.originGateway?.name ?? "Origin gateway")), mode: "car", travelDate: date, unitCost: 0 },
      ...option.legs.map((leg: any) => {
        const mode: TransportMode = ["flight", "train", "bus", "car", "ferry"].includes(String(leg.mode)) ? leg.mode : "other";
        return { ...createEmptyTransportLeg(String(leg.fromLabel ?? candidate.originGateway?.name ?? ""), String(leg.toLabel ?? candidate.destinationGateway?.name ?? "")), mode, travelDate: date, unitCost: 0 };
      }),
      { ...createEmptyTransportLeg(String(candidate.destinationGateway?.name ?? "Destination gateway"), draft.destination), mode: "car", travelDate: date, unitCost: 0 },
    ];
    setTransportLegs(current => {
      const empty = current.findIndex(leg => leg.enabled && leg.mode === "unverified" && !leg.origin.trim() && !leg.destination.trim());
      return empty >= 0 ? [...current.slice(0, empty), ...newLegs, ...current.slice(empty + 1)] : [...current, ...newLegs];
    });
    document.getElementById("transport-plan")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const checkOnwardAccess = async (option: any) => {
    const optionId = String(option?.id ?? "");
    const finalLeg = Array.isArray(option?.legs) ? option.legs[option.legs.length - 1] : undefined;
    if (!optionId || !finalLeg?.toLabel) return;
    const arrivalAt = typeof option.arrivalAt === "string" ? option.arrivalAt
      : typeof finalLeg.arrivalAt === "string" ? finalLeg.arrivalAt : "";
    const arrivalAirportCode = String(finalLeg.toNode ?? "").split(":").at(-1)?.toUpperCase() ?? "";
    // The date must be calculated in the arrival airport's timezone on the server.
    // UTC date slicing can be wrong around midnight and across the international date line.
    if (!arrivalAt || !/^[A-Z]{3}$/.test(arrivalAirportCode)) {
      setOnwardAccessByOption(current => ({
        ...current,
        [optionId]: {
          coverage: "arrival_date_pending",
          note: "This flight has no reliable arrival timestamp or airport code. Onward timetable research is withheld rather than using the trip departure date.",
        },
      }));
      return;
    }
    setOnwardAccessLoading(optionId);
    setOnwardAccessByOption(current => ({ ...current, [optionId]: null }));
    try {
      const input = {
        originLabel: String(finalLeg.toLabel),
        destinationLabel: draft.destination,
        arrivalAt,
        arrivalAirportCode,
        countryCode: /\bIndia\b/i.test(draft.destination) ? "IN" : undefined,
      };
      const response = await fetch(`/api/trpc/route.gatewayAccess?input=${encodeURIComponent(JSON.stringify({ json: input }))}`, { signal: AbortSignal.timeout(8_000) });
      const raw = await response.text();
      const payload = JSON.parse(raw);
      if (!response.ok || !payload?.result?.data?.json) throw new Error(payload?.error?.json?.message || "Onward transport lookup failed.");
      setOnwardAccessByOption(current => ({ ...current, [optionId]: payload.result.data.json }));
    } catch (error) {
      setOnwardAccessByOption(current => ({ ...current, [optionId]: { coverage: "lookup_unavailable", note: userFacingError(error, "Onward transport details are temporarily unavailable. Please try again.") } }));
    } finally {
      setOnwardAccessLoading(current => current === optionId ? null : current);
    }
  };

  const addSelectedOnwardService = (option: any, service: any, mode: "train" | "bus") => {
    if (!Array.isArray(option?.legs) || option.legs.length === 0 || !service) return;
    const finalLeg = option.legs[option.legs.length - 1];
    const serviceDate = String(onwardAccessByOption[String(option.id ?? "")]?.serviceDate ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate)) return;
    const serviceLabel = mode === "train"
      ? `Train ${String(service.trainNumber ?? "").trim()} · ${String(service.trainName ?? "Rail service")}`
      : `Public bus ${String(service.route ?? "").trim()} · ${String(service.headsign ?? "Scheduled service")}`;
    const provider = String(mode === "train"
      ? onwardAccessByOption[String(option.id ?? "")]?.rail?.provider ?? "Rail timetable provider"
      : onwardAccessByOption[String(option.id ?? "")]?.bus?.provider ?? "Public timetable provider");
    const alreadyAdded = transportLegs.some(leg => leg.mode === mode
      && leg.providerService?.serviceDate === serviceDate
      && leg.providerService?.label === serviceLabel
      && leg.providerService?.provider === provider);
    if (alreadyAdded) return;

    // Provider timetable data does not prove airport-to-station/stop transfer.
    // Add an editable, explicitly unverified gap so the itinerary never hides it.
    // Onward rail/bus replaces the destination airport-to-final-destination road leg.
    addNetworkOptionToJourney(option, false);
    const stationOrStop = String(service.fromStop ?? service.fromStation ?? service.originStation ?? "Departure station / stop (confirm)");
    const transferLeg: TransportLeg = {
      ...createEmptyTransportLeg(String(finalLeg.toLabel ?? "Arrival airport"), stationOrStop),
      mode: "unverified",
      travelDate: serviceDate,
      unitCost: 0,
      providerService: {
        provider: "Traveller verification",
        label: "Required airport-to-station / stop transfer",
        serviceDate,
        transferStatus: "not_verified",
      },
    };
    const transitLeg: TransportLeg = {
      ...createEmptyTransportLeg(stationOrStop, String(service.toStop ?? service.toStation ?? service.destinationStation ?? draft.destination)),
      mode,
      travelDate: serviceDate,
      unitCost: 0,
      providerService: {
        provider,
        label: serviceLabel,
        ...(service.departureTime ? { departureTime: String(service.departureTime) } : {}),
        ...(service.arrivalTime ? { arrivalTime: String(service.arrivalTime) } : {}),
        serviceDate,
        transferStatus: "not_verified",
      },
    };
    setTransportLegs(current => [...current, transferLeg, transitLeg]);
    document.getElementById("transport-plan")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const addNetworkOptionToJourney = (option: any, includeDestinationAccess = true) => {
    if (!Array.isArray(option?.legs) || option.legs.length === 0) return;
    const endpointAccess = gatewayJourneyResearch?.endpointAccess;
    const originCode = String(option.legs[0]?.fromNode ?? "").split(":").at(-1);
    const destinationCode = String(option.legs[option.legs.length-1]?.toNode ?? "").split(":").at(-1);
    const originAccess = endpointAccess?.origin?.airports?.find((item:any)=>item.gateway?.iataCode===originCode && item.road?.status==="route_found") ?? null;
    const destinationAccess = endpointAccess?.destination?.airports?.find((item:any)=>item.gateway?.iataCode===destinationCode && item.road?.status==="route_found") ?? null;
    const accessLeg = (from: string, to: string, date: string) => ({
      ...createEmptyTransportLeg(from, to), mode: "car" as const, travelDate: date, unitCost: 0,
    });
    const flightLegs = option.legs.map((leg: any) => {
      const mode: TransportMode = ["flight", "train", "bus", "car", "ferry"].includes(String(leg.mode)) ? leg.mode : "other";
      const date = typeof leg.departureAt === "string" && /^\d{4}-\d{2}-\d{2}/.test(leg.departureAt) ? leg.departureAt.slice(0, 10) : draft.startDate;
      return { ...createEmptyTransportLeg(String(leg.fromLabel ?? "Departure gateway"), String(leg.toLabel ?? "Arrival gateway")), mode, travelDate: date, unitCost: 0 };
    });
    const startDate = flightLegs[0]?.travelDate ?? draft.startDate;
    const endDate = flightLegs[flightLegs.length - 1]?.travelDate ?? startDate;
    const newLegs: TransportLeg[] = [
      ...(originAccess ? [accessLeg(draft.startLocation, String(originAccess.gateway?.name ?? "Origin airport"), startDate)] : []),
      ...flightLegs,
      ...(includeDestinationAccess && destinationAccess ? [accessLeg(String(destinationAccess.gateway?.name ?? "Destination airport"), draft.destination, endDate)] : []),
    ];
    setTransportLegs(current => {
      const empty = current.findIndex(leg => leg.enabled && leg.mode === "unverified" && !leg.origin.trim() && !leg.destination.trim());
      return empty >= 0 ? [...current.slice(0, empty), ...newLegs, ...current.slice(empty + 1)] : [...current, ...newLegs];
    });
    document.getElementById("transport-plan")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const rooms = Math.max(1, Math.ceil(draft.adults / 2));
  const budgetImportRef = useRef<HTMLInputElement>(null);
  const [budgetImportMessage, setBudgetImportMessage] = useState("");
  const [budgetItems, setBudgetItems] = useState<BudgetCostItem[]>(() => budgetDefaults.map(item => ({
    id: item.category,
    label: item.label,
    category: item.category,
    enabled: true,
    unitCost: 0,
    quantityRule: item.rule,
    sourceType: "traveller_input",
    sourceLabel: "Traveller-entered estimate",
    currency: blankPlan.currency,
  })));
  const [activeScenario, setActiveScenario] = useState<"economy" | "expected" | "comfort">(plan.budgetTier ?? "expected");
  const [budgetFx, setBudgetFx] = useState<{ base: string; target: string; rate: number; updatedAt: string } | null>(null);
  const [budgetFxLoading, setBudgetFxLoading] = useState(false);
  const [inrToDisplayRate, setInrToDisplayRate] = useState<number>(1);
  const [destinationPreparing, setDestinationPreparing] = useState(false);
  const [savedCustomBudget, setSavedCustomBudget] = useState<SavedCustomBudget | null>(() => readSavedCustomBudget());
  const [showInlineCustomBudget, setShowInlineCustomBudget] = useState(false);
  const [customLimitDraft, setCustomLimitDraft] = useState<string>(() => readSavedCustomBudget()?.limit ?? "");
  const [customStayDraft, setCustomStayDraft] = useState<string>(() => readSavedCustomBudget()?.expenses.find(e => e.id === "stay")?.amount ?? "");
  const [customFlightDraft, setCustomFlightDraft] = useState<string>(() => readSavedCustomBudget()?.expenses.find(e => e.id === "flights")?.amount ?? "");
  const [customFoodDraft, setCustomFoodDraft] = useState<string>(() => readSavedCustomBudget()?.expenses.find(e => e.id === "food")?.amount ?? "");
  const [customSaveFeedback, setCustomSaveFeedback] = useState("");

  useEffect(() => {
    const sync = () => {
      const latest = readSavedCustomBudget();
      setSavedCustomBudget(latest);
      if (latest) {
        setCustomLimitDraft(latest.limit);
        setCustomStayDraft(latest.expenses.find(e => e.id === "stay")?.amount ?? "");
        setCustomFlightDraft(latest.expenses.find(e => e.id === "flights")?.amount ?? "");
        setCustomFoodDraft(latest.expenses.find(e => e.id === "food")?.amount ?? "");
      }
    };
    window.addEventListener("focus", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (draft.currency === "INR") {
      setInrToDisplayRate(1);
      return;
    }
    let active = true;
    const controller = new AbortController();
    fetch("https://open.er-api.com/v6/latest/INR", { headers: { accept: "application/json" }, signal: controller.signal })
      .then(r => (r.ok ? r.json() : null))
      .then((data: { result?: string; rates?: Record<string, number> } | null) => {
        const rate = data?.rates?.[draft.currency];
        if (active && data?.result === "success" && Number.isFinite(rate) && rate && rate > 0) {
          setInrToDisplayRate(rate);
        }
      })
      .catch(() => undefined);
    return () => { active = false; controller.abort(); };
  }, [draft.currency]);

  useEffect(() => {
    const base = getDestinationBudgetCurrency(draft.destination);
    const target = draft.currency;
    if (!base || !target) { setBudgetFx(null); setBudgetFxLoading(false); return; }
    if (base === target) { setBudgetFx({ base, target, rate: 1, updatedAt: "same currency" }); setBudgetFxLoading(false); return; }
    let active = true;
    setBudgetFx(null);
    setBudgetFxLoading(true);
    const controller = new AbortController();
    fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`, {
      headers: { accept: "application/json" }, signal: controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error("Exchange rate service unavailable");
      const data = await response.json() as { result?: string; rates?: Record<string, number>; time_last_update_utc?: string };
      const rate = data.rates?.[target];
      if (data.result !== "success" || !Number.isFinite(rate) || !rate || rate <= 0) throw new Error("Exchange rate unavailable");
      if (active) { setBudgetFx({ base, target, rate, updatedAt: data.time_last_update_utc ?? "" }); setBudgetFxLoading(false); }
    }).catch(() => { if (active) { setBudgetFx(null); setBudgetFxLoading(false); } });
    return () => { active = false; controller.abort(); };
  }, [draft.destination, draft.currency]);

  const tripNights = Math.max(0, Math.round((new Date(draft.endDate + "T12:00:00").getTime() - new Date(draft.startDate + "T12:00:00").getTime()) / 86400000));
  const modeledBudget = useMemo(() => estimateDestinationBudget({
    destination: draft.destination, currency: draft.currency, nights: tripNights,
    adults: draft.adults, children: draft.children, rooms,
    travelMonth: Number(draft.startDate.slice(5, 7)),
    exchangeRate: budgetFx?.base === getDestinationBudgetCurrency(draft.destination) && budgetFx?.target === draft.currency ? budgetFx.rate : undefined,
  }), [draft.destination, draft.currency, draft.startDate, tripNights, draft.adults, draft.children, rooms, budgetFx]);

  const effectiveBudgetItems = useMemo(() => {
    const manual = budgetItems.filter(item => !item.id.startsWith("model-"));
    const manuallyPriced = new Set(manual.filter(item => item.enabled && item.unitCost > 0).map(item => item.category));
    const modeledCategories = new Set(modeledBudget.items.map(item => item.category));
    const visibleManual = manual.filter(item => item.unitCost > 0 || (!manuallyPriced.has(item.category) && !modeledCategories.has(item.category)));
    return [...visibleManual, ...modeledBudget.items.filter(item => !manuallyPriced.has(item.category))]
      .map(item => item.id === "transport" ? { ...item, unitCost: transportTotal, enabled: transportTotal > 0 } : item);
  }, [budgetItems, modeledBudget.items, transportTotal]);

  const budgetScenarios = useMemo(() => calculateAllBudgetScenarios({
    startDate: draft.startDate, endDate: draft.endDate, adults: draft.adults,
    children: 0, infants: 0, rooms, currency: draft.currency, items: effectiveBudgetItems,
  }), [draft.startDate, draft.endDate, draft.adults, draft.children, draft.currency, rooms, effectiveBudgetItems]);

  const [syncedHotelPricing, setSyncedHotelPricing] = useState<SyncedHotelPricing | null>(null);
  const datesManuallyEdited = useRef(false);

  // Reset synced hotel rate immediately whenever destination or currency changes
  useEffect(() => {
    setSyncedHotelPricing(null);
  }, [draft.destination, draft.currency]);

  const routeDistanceKm = useMemo(() => {
    if (!draft.startLocationPoint || !draft.destinationLocation) return 0;
    return Math.round(greatCircleDistanceKm(draft.startLocationPoint, draft.destinationLocation));
  }, [draft.startLocationPoint, draft.destinationLocation]);

  const flightContext = useMemo(
    () =>
      computeFlightContext({
        originLabel: draft.startLocation,
        destinationLabel: draft.destination,
        originPoint: draft.startLocationPoint,
        destinationPoint: draft.destinationLocation,
        travelDate: draft.startDate,
      }),
    [draft.startLocation, draft.destination, draft.startLocationPoint, draft.destinationLocation, draft.startDate],
  );

  const outboundReality = useMemo(
    () => getOutboundRealityInfo(draft.startLocation, draft.destination),
    [draft.startLocation, draft.destination],
  );

  const [squadWaitlistOptIn, setSquadWaitlistOptIn] = useState(Boolean(plan.squadWaitlistOptIn));
  const [squadEmail, setSquadEmail] = useState(user?.email ?? "");
  const [squadStatus, setSquadStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [squadFeedback, setSquadFeedback] = useState("");

  useEffect(() => {
    if (user?.email && !squadEmail) setSquadEmail(user.email);
  }, [user?.email, squadEmail]);

  const handleSquadSubmit = async () => {
    setSquadStatus("saving");
    setSquadFeedback("");
    const result = await submitTripSquadWaitlist({
      origin: draft.startLocation,
      destination: draft.destination,
      startDate: draft.startDate,
      endDate: draft.endDate,
      travellers: draft.adults + draft.children,
      email: squadEmail.trim() || undefined,
      userId: user?.id ?? null,
    });
    if (result.ok) {
      setSquadStatus("saved");
      setSquadFeedback("Interest saved — we'll only reach out if this route opens.");
      patch({ squadWaitlistOptIn: true });
    } else {
      setSquadStatus("error");
      setSquadFeedback(result.message);
    }
  };

  const isLongHaulFlightOnly = useMemo(() => {
    if (!draft.startLocation.trim() || !draft.destination.trim()) return false;
    const intl = isInternationalRoute(draft.startLocation, draft.destination);
    return intl && routeDistanceKm > 2800;
  }, [draft.startLocation, draft.destination, routeDistanceKm]);

  // Smart default trip length based on route distance whenever dates haven't been manually edited
  useEffect(() => {
    if (datesManuallyEdited.current || !routeDistanceKm || !draft.startDate) return;
    if (params.get("endDate")) return;
    const recommendedNights =
      routeDistanceKm > 3000 ? 7 : routeDistanceKm > 900 ? 5 : 3;
    const nextEnd = addDaysToIso(draft.startDate, recommendedNights);
    setDraft(curr => (curr.endDate === nextEnd ? curr : { ...curr, endDate: nextEnd }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeDistanceKm, draft.startDate]);

  const heroImage = useMemo(() => resolveDestinationHeroImage(draft.destination), [draft.destination]);

  const currentBudget = budgetScenarios[activeScenario];
  const modeledStayTotal = useMemo(() => {
    const line = currentBudget.lines.find(l => l.id === "model-stay" || l.category === "accommodation");
    return line ? line.total : 0;
  }, [currentBudget]);
  const stayFromLoadedHotels =
    syncedHotelPricing &&
    syncedHotelPricing.tier === activeScenario &&
    syncedHotelPricing.medianNightlyPrice &&
    syncedHotelPricing.currency === draft.currency &&
    tripNights > 0
      ? syncedHotelPricing.medianNightlyPrice * tripNights * rooms
      : null;
  const stayLineTotal = stayFromLoadedHotels !== null ? stayFromLoadedHotels : modeledStayTotal;
  const stayPriceSource = stayFromLoadedHotels !== null ? "live_median" : "modeled";

  const foodLineTotalRaw = useMemo(() => {
    const line = currentBudget.lines.find(l => l.id === "model-food" || l.category === "food");
    return line ? line.total : 0;
  }, [currentBudget]);
  const dailyFoodPerPerson =
    tripNights > 0 && draft.adults > 0 ? Math.round(foodLineTotalRaw / (tripNights * draft.adults)) : 0;
  // Round daily rate once so total always matches dailyRate * nights * travellers exactly.
  const foodLineTotal =
    tripNights > 0 && draft.adults > 0 ? dailyFoodPerPerson * tripNights * draft.adults : Math.round(foodLineTotalRaw);

  const flightEstimate = useMemo(() => estimateFlightBudget({
    originPoint: draft.startLocationPoint,
    destinationPoint: draft.destinationLocation,
    adults: draft.adults,
    currency: draft.currency,
    inrToDisplayRate,
    scenario: activeScenario,
  }), [draft.startLocationPoint, draft.destinationLocation, draft.adults, draft.currency, inrToDisplayRate, activeScenario]);
  const flightLineTotal = transportTotal > 0 ? transportTotal : (flightEstimate?.total ?? 0);
  const roundedStay = Math.round(stayLineTotal);
  const roundedFlight = Math.round(flightLineTotal);
  const roundedFood = foodLineTotal;
  const coreEstimatedTotal = roundedStay + roundedFlight + roundedFood;
  const corePerPerson = draft.adults > 0 ? coreEstimatedTotal / draft.adults : 0;

  const localCurrencyEstimate = useMemo(() => {
    if (!outboundReality || coreEstimatedTotal <= 0) return null;
    const localCode = outboundReality.destinationCurrency;
    if (localCode === draft.currency) return null;
    if (budgetFx?.base === localCode && budgetFx.target === draft.currency && budgetFx.rate > 0) {
      return { amount: Math.round(coreEstimatedTotal / budgetFx.rate), currency: localCode };
    }
    return null;
  }, [outboundReality, coreEstimatedTotal, draft.currency, budgetFx]);

  const savedCustomTotal = useMemo(() => {
    if (!savedCustomBudget) return 0;
    const sum = savedCustomBudget.expenses.reduce((acc, item) => acc + Math.max(0, Number(item.amount) || 0), 0);
    const limitNum = Number(savedCustomBudget.limit) || 0;
    return sum > 0 ? sum : limitNum;
  }, [savedCustomBudget]);

  const saveInlineCustomBudget = () => {
    const payload: SavedCustomBudget = {
      currency: draft.currency,
      limit: customLimitDraft.trim(),
      expenses: [
        { id: "stay", name: "Stays", amount: customStayDraft.trim() },
        { id: "flights", name: "Flights", amount: customFlightDraft.trim() },
        { id: "food", name: "Food & dining", amount: customFoodDraft.trim() },
      ],
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(CUSTOM_BUDGET_STORAGE_KEY, JSON.stringify(payload));
      setSavedCustomBudget(payload);
      const sum = payload.expenses.reduce((acc, item) => acc + Math.max(0, Number(item.amount) || 0), 0);
      const target = sum > 0 ? sum : Number(payload.limit) || 0;
      patch({ budget: target });
      setBudgetInput(target > 0 ? String(target) : "");
      setCustomSaveFeedback("Custom budget saved to this trip.");
      setShowInlineCustomBudget(false);
    } catch {
      setCustomSaveFeedback("Could not save budget in this browser.");
    }
  };

  const clearSavedCustomBudget = () => {
    try { localStorage.removeItem(CUSTOM_BUDGET_STORAGE_KEY); } catch { /* ignore */ }
    setSavedCustomBudget(null);
    setCustomLimitDraft("");
    setCustomStayDraft("");
    setCustomFlightDraft("");
    setCustomFoodDraft("");
    setCustomSaveFeedback("");
    patch({ budget: 0 });
  };

  const triggerDestinationPrep = () => {
    setDestinationPreparing(true);
    window.setTimeout(() => setDestinationPreparing(false), 900);
  };

  const updateBudgetItem = (id: string, updates: Partial<BudgetCostItem>) =>
    setBudgetItems(items => items.map(item => item.id === id ? { ...item, ...updates } : item));
  const importBudgetFile = async (file?: File) => {
    if (!file) return;
    try {
      const raw = await file.text();
      let rows: Array<Record<string, unknown>>;
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(raw);
        rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.expenses) ? parsed.expenses : [];
      } else {
        const lines = raw.split(/\r?\n/).filter(line => line.trim());
        const split = (line: string) => line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(value => value.trim().replace(/^"|"$/g, "").replace(/""/g, '"'));
        const headers = (lines.shift() ?? "").replace(/^\uFEFF/, "").split(",").map(value => value.trim().toLowerCase());
        rows = lines.map(line => Object.fromEntries(split(line).map((value, index) => [headers[index], value])));
      }
      const allowed = new Set<BudgetCategory>(["transport", "accommodation", "food", "activities", "visa", "insurance", "connectivity", "shopping", "tips", "miscellaneous", "contingency"]);
      const imported = rows.flatMap((row, index) => {
        const label = String(row.label ?? row.name ?? row.expense ?? "").trim();
        const amount = Number(row.amount ?? row.cost ?? row.price);
        const rawCategory = String(row.category ?? "miscellaneous").toLowerCase() as BudgetCategory;
        const rowCurrency = String(row.currency ?? draft.currency).toUpperCase();
        if (!label || !Number.isFinite(amount) || amount < 0 || rowCurrency !== draft.currency) return [];
        const category = allowed.has(rawCategory) ? rawCategory : "miscellaneous";
        return [{
          id: `import-${Date.now()}-${index}`, label, category, enabled: true, unitCost: amount,
          quantityRule: "per_trip" as const, sourceType: "traveller_input" as const,
          sourceLabel: `Imported from ${file.name}`, currency: draft.currency,
        }];
      });
      if (!imported.length) throw new Error("No valid expenses found. Include a name and amount for each row.");
      setBudgetItems(current => [...current, ...imported]);
      setBudgetImportMessage(`${imported.length} expense${imported.length === 1 ? "" : "s"} imported from ${file.name}.`);
    } catch (cause) {
      setBudgetImportMessage(cause instanceof Error ? cause.message : "Could not read this expense file.");
    } finally {
      if (budgetImportRef.current) budgetImportRef.current.value = "";
    }
  };
  const patch = (values: Partial<PlanInputs>) => setDraft(current => ({ ...current, ...values }));
  const toggleInterest = (interest: Interest) => patch({ interests: draft.interests.includes(interest) ? draft.interests.filter(item => item !== interest) : [...draft.interests, interest] });
  const submit = async () => {
    if (!draft.destination.trim()) return setError("Choose a destination first.");
    if (!draft.startLocation.trim()) return setError("Choose your departure city from the location suggestions.");
    if (!draft.startDate || !draft.endDate || draft.endDate <= draft.startDate) return setError("Choose an end date after your start date.");
    if (draft.adults + draft.children < 1) return setError("Add at least one traveller.");
    const legErrors = validateTransportLegs(transportLegs);
    if (legErrors.length) return setError(legErrors[0]);

    setError("");
    let finalDraft = draft;
    if (!finalDraft.startLocationPoint || !finalDraft.destinationLocation) {
      setSubmitting(true);
      try {
        const resolvePoint = async (query: string) => {
          const res = await fetch(
            `/api/trpc/location.resolve?input=${encodeURIComponent(JSON.stringify({ json: { query } }))}`,
          );
          if (!res.ok) return undefined;
          const payload = (await res.json()) as {
            result?: { data?: { json?: { lat?: number; lng?: number } } };
          };
          const pt = payload?.result?.data?.json;
          return pt && Number.isFinite(pt.lat) && Number.isFinite(pt.lng)
            ? { lat: pt.lat as number, lng: pt.lng as number }
            : undefined;
        };
        const [resolvedOrigin, resolvedDest] = await Promise.all([
          finalDraft.startLocationPoint ? Promise.resolve(finalDraft.startLocationPoint) : resolvePoint(finalDraft.startLocation),
          finalDraft.destinationLocation ? Promise.resolve(finalDraft.destinationLocation) : resolvePoint(finalDraft.destination),
        ]);
        if (!resolvedOrigin) {
          setSubmitting(false);
          return setError("Could not pinpoint your departure city. Try picking it from the suggestions.");
        }
        finalDraft = {
          ...finalDraft,
          startLocationPoint: resolvedOrigin,
          destinationLocation: resolvedDest ?? finalDraft.destinationLocation,
        };
        setDraft(finalDraft);
      } catch {
        setSubmitting(false);
        return setError("Could not verify your departure city right now. Please select it from the suggestions.");
      }
      setSubmitting(false);
    }

    if (squadWaitlistOptIn && squadStatus !== "saved") {
      void submitTripSquadWaitlist({
        origin: finalDraft.startLocation,
        destination: finalDraft.destination,
        startDate: finalDraft.startDate,
        endDate: finalDraft.endDate,
        travellers: finalDraft.adults + finalDraft.children,
        email: squadEmail.trim() || undefined,
        userId: user?.id ?? null,
      });
    }

    const budgetLevel: PlanInputs["budgetLevel"] =
      activeScenario === "economy" ? "Budget" : activeScenario === "comfort" ? "Premium" : "Balanced";
    const syncedBudget =
      coreEstimatedTotal > 0
        ? {
            transportation: roundedFlight,
            hotels: roundedStay,
            food: roundedFood,
            activities: 0,
            miscellaneous: 0,
            total: roundedFlight + roundedStay + roundedFood,
            currency: finalDraft.currency,
            source: stayPriceSource === "live_median" ? ("planner_live" as const) : ("planner_modeled" as const),
          }
        : undefined;

    forgeTrip(
      {
        ...finalDraft,
        budgetLevel,
        budgetTier: activeScenario,
        budget: syncedBudget?.total ?? finalDraft.budget,
        syncedBudget,
        squadWaitlistOptIn,
      },
      transportLegs,
    );
    navigate("/itinerary");
  };
  const counter = (label: string, value: number, onChange: (value: number) => void, minimum: number) => (
    <div className="flex min-w-0 items-center justify-between gap-2 py-2">
      <span className="font-semibold">{label}</span>
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(Math.max(minimum, value - 1))} className="grid h-7 w-7 place-items-center rounded-full border border-[#17312b]/15"><Minus className="h-4 w-4" /></button>
        <span className="w-5 text-center font-bold tabular-nums">{value}</span>
        <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(value + 1)} className="grid h-7 w-7 place-items-center rounded-full bg-[#17312b] text-white"><Plus className="h-4 w-4" /></button>
      </div>
    </div>
  );
  type StudioStep = 1 | 2 | 3 | 4;
  const [activeStep, setActiveStep] = useState<StudioStep>(1);
  const [maxStepReached, setMaxStepReached] = useState<StudioStep>(1);
  const [skippedSteps, setSkippedSteps] = useState<{ transport: boolean; stays: boolean }>({
    transport: false,
    stays: false,
  });
  const [stepResolving, setStepResolving] = useState(false);

  const commitTravellerInput = (raw: string) => {
    const digits = raw.replace(/\D+/g, "").slice(0, 2);
    if (!digits) {
      setTravellerCountInput(String(draft.adults));
      return draft.adults;
    }
    const clamped = Math.min(30, Math.max(1, Number(digits)));
    setTravellerCountInput(String(clamped));
    patch({ adults: clamped, children: 0 });
    return clamped;
  };

  const goToStep = (next: StudioStep) => {
    setError("");
    setActiveStep(next);
    setMaxStepReached(curr => (next > curr ? next : curr));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const advanceFromRoute = async () => {
    const count = commitTravellerInput(travellerCountInput);
    if (!draft.startLocation.trim()) {
      setError("Choose or enter your departure city first.");
      return;
    }
    if (!draft.destination.trim()) {
      setError("Choose or enter your destination first.");
      return;
    }
    if (!draft.startDate || !draft.endDate || draft.endDate <= draft.startDate) {
      setError("Choose a return date after your departure date.");
      return;
    }
    if (count < 1) {
      setError("Enter at least 1 traveller.");
      return;
    }

    setError("");
    if (!draft.startLocationPoint || !draft.destinationLocation) {
      setStepResolving(true);
      try {
        const resolvePoint = async (query: string) => {
          const res = await fetch(
            `/api/trpc/location.resolve?input=${encodeURIComponent(JSON.stringify({ json: { query } }))}`,
          );
          if (!res.ok) return undefined;
          const payload = (await res.json()) as {
            result?: { data?: { json?: { lat?: number; lng?: number } } };
          };
          const pt = payload?.result?.data?.json;
          return pt && Number.isFinite(pt.lat) && Number.isFinite(pt.lng)
            ? { lat: pt.lat as number, lng: pt.lng as number }
            : undefined;
        };
        const [resolvedOrigin, resolvedDest] = await Promise.all([
          draft.startLocationPoint ? Promise.resolve(draft.startLocationPoint) : resolvePoint(draft.startLocation),
          draft.destinationLocation ? Promise.resolve(draft.destinationLocation) : resolvePoint(draft.destination),
        ]);
        patch({
          adults: count,
          children: 0,
          startLocationPoint: resolvedOrigin ?? draft.startLocationPoint,
          destinationLocation: resolvedDest ?? draft.destinationLocation,
        });
      } catch {
        // Allow step progression cleanly; coordinates retry on final submit
      } finally {
        setStepResolving(false);
      }
    }
    goToStep(2);
  };

  const shortLabel = (raw?: string) => {
    const cleaned = formatCleanPlaceLabel(raw ?? "");
    const parts = cleaned.split(",").map(p => p.trim()).filter(Boolean);
    if (parts.length <= 2) return cleaned;
    return `${parts[0]}, ${parts[parts.length - 1]}`;
  };

  const tripDateSummary = draft.startDate && draft.endDate
    ? `${new Date(draft.startDate + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${new Date(draft.endDate + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
    : "";

  const studioSteps: Array<{ id: StudioStep; label: string; optional?: boolean }> = [
    { id: 1, label: "Route" },
    { id: 2, label: "Transport", optional: true },
    { id: 3, label: "Stays", optional: true },
    { id: 4, label: "Itinerary" },
  ];

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#18201e]">
      <SiteHeader />

      {/* Compact editorial photograph hero */}
      <section className="relative isolate min-h-[210px] overflow-hidden bg-[#18201e] sm:min-h-[250px]">
        <img
          key={heroImage.src}
          src={heroImage.src}
          alt={heroImage.alt}
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center transition-opacity duration-300"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111715]/86 via-[#111715]/46 to-[#111715]/20"
        />
        <div className="mx-auto flex min-h-[210px] max-w-[960px] flex-col justify-end px-4 pb-8 pt-10 text-white sm:min-h-[250px] sm:px-8 sm:pb-10">
          <h1 className="max-w-2xl font-display text-[2.15rem] leading-[1.06] tracking-[-.035em] sm:text-5xl">
            {draft.destination ? `Planning ${shortLabel(draft.destination)}` : <>Plan the journey.<br /><em>One step at a time.</em></>}
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-6 text-white/85 sm:text-[15px]">
            Start with your route and dates. Add transport or stays only when you want them.
          </p>
        </div>
      </section>

      {/* Hairline progressive step rail */}
      <div className="border-b border-[#18201e]/12 bg-[#faf9f6]">
        <nav
          aria-label="Trip planning steps"
          className="mx-auto grid max-w-[960px] grid-cols-4 px-4 sm:px-8"
        >
          {studioSteps.map(step => {
            const isCurrent = activeStep === step.id;
            const isReached = step.id <= maxStepReached;
            const isSkipped =
              (step.id === 2 && skippedSteps.transport) ||
              (step.id === 3 && skippedSteps.stays);
            const isDone = step.id < activeStep && !isSkipped;
            return (
              <button
                key={step.id}
                type="button"
                disabled={!isReached}
                onClick={() => isReached && goToStep(step.id)}
                aria-current={isCurrent ? "step" : undefined}
                className={`group flex min-w-0 flex-col items-start border-b-2 py-3.5 pr-2 text-left transition-colors sm:flex-row sm:items-center sm:gap-2.5 sm:py-4 ${
                  isCurrent
                    ? "border-[#18201e] text-[#18201e]"
                    : isReached
                      ? "border-transparent text-[#4b5552] hover:text-[#18201e]"
                      : "cursor-not-allowed border-transparent text-[#98a19e]"
                }`}
              >
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums transition-colors ${
                    isCurrent
                      ? "bg-[#18201e] text-white"
                      : isDone
                        ? "bg-[#1d5438] text-white"
                        : "border border-current"
                  }`}
                >
                  {isDone ? <Check className="h-3 w-3" strokeWidth={2} /> : step.id}
                </span>
                <span className="mt-1 min-w-0 sm:mt-0">
                  <span className="block truncate text-xs font-semibold sm:text-sm">
                    {step.label}
                  </span>
                  {isSkipped && !isCurrent ? (
                    <span className="hidden text-[11px] font-medium text-[#6e7975] sm:block">
                      Skipped
                    </span>
                  ) : step.optional ? (
                    <span className="hidden text-[11px] font-medium text-[#6e7975] sm:block">
                      Optional
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <main className="mx-auto max-w-[960px] px-4 pb-24 pt-8 sm:px-8 sm:pt-10">
        {/* Compact route summary bar on Steps 2–4 */}
        {activeStep > 1 && (
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b border-[#18201e]/12 pb-4 text-sm">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-medium text-[#18201e]">
              <span className="font-semibold">
                {shortLabel(draft.startLocation)} → {shortLabel(draft.destination)}
              </span>
              {tripDateSummary && (
                <>
                  <span className="text-[#18201e]/25">·</span>
                  <span className="text-[#4b5552]">{tripDateSummary}</span>
                </>
              )}
              <span className="text-[#18201e]/25">·</span>
              <span className="text-[#4b5552]">
                {draft.adults} {draft.adults === 1 ? "traveller" : "travellers"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="text-xs font-semibold text-[#18201e] underline underline-offset-4 hover:text-[#4b5552]"
            >
              Edit route
            </button>
          </div>
        )}

        {/* STEP 1 — Route, dates & manual traveller count */}
        {activeStep === 1 && (
          <section id="trip-details" className="space-y-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl tracking-[-.025em] text-[#18201e]">
                  Where are you going?
                </h2>
                <p className="mt-1 text-sm text-[#4b5552]">
                  Pick your cities, travel dates, and group size to begin.
                </p>
              </div>
              <div role="status" aria-live="polite" className="pointer-events-none shrink-0 pt-1">
                {destinationPreparing && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#18201e]/14 bg-[#f3f1ec] px-3 py-1 text-xs font-medium text-[#18201e]">
                    <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.75} />
                    Updating…
                  </span>
                )}
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <LocationSearch
                  variant="field"
                  label="Departure city"
                  suggestionType="departure"
                  value={draft.startLocation}
                  placeholder="City or airport"
                  onChange={startLocation => {
                    setRouteResearch(null);
                    patch({ startLocation, startLocationPoint: undefined });
                    setTransportLegs(legs => legs.map((leg, index) => (index === 0 ? { ...leg, origin: startLocation } : leg)));
                  }}
                  onSelect={location => {
                    setRouteResearch(null);
                    patch({ startLocation: location.label, startLocationPoint: { lat: location.lat, lng: location.lng } });
                    setTransportLegs(legs => legs.map((leg, index) => (index === 0 ? { ...leg, origin: location.label } : leg)));
                    triggerDestinationPrep();
                  }}
                />
                <div className="mt-1 min-h-[16px]">
                  {draft.startLocationPoint && (
                    <p className="text-xs font-medium text-[#1d5438]">Location pinned</p>
                  )}
                </div>
              </div>

              <div>
                <LocationSearch
                  variant="field"
                  label="Destination"
                  value={draft.destination}
                  placeholder="Where to?"
                  onChange={value => {
                    setRouteResearch(null);
                    setSyncedHotelPricing(null);
                    patch({ destination: value, destinationLocation: undefined });
                    setTransportLegs(legs => legs.map((leg, index) => (index === legs.length - 1 ? { ...leg, destination: value } : leg)));
                  }}
                  onSelect={location => {
                    setRouteResearch(null);
                    setSyncedHotelPricing(null);
                    const destinationCurrency = getDestinationBudgetCurrency(location.label);
                    const hasEnteredCosts = budgetItems.some(item => item.unitCost > 0);
                    patch({
                      destination: location.label,
                      destinationLocation: { lat: location.lat, lng: location.lng },
                      ...(destinationCurrency && !hasEnteredCosts && !draft.currency ? { currency: destinationCurrency } : {}),
                    });
                    setTransportLegs(legs => legs.map((leg, index) => (index === legs.length - 1 ? { ...leg, destination: location.label } : leg)));
                    triggerDestinationPrep();
                  }}
                />
                <div className="mt-1 min-h-[16px]">
                  {draft.destinationLocation && (
                    <p className="text-xs font-medium text-[#1d5438]">Location pinned</p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-5 border-t border-[#18201e]/10 pt-6 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_196px]">
              <DateField
                label="Departure"
                value={draft.startDate}
                min={dateOffset(0)}
                onChange={value => {
                  datesManuallyEdited.current = true;
                  setRouteResearch(null);
                  patch({ startDate: value, ...(draft.endDate < value ? { endDate: value } : {}) });
                }}
              />
              <DateField
                label="Return"
                value={draft.endDate}
                min={draft.startDate || dateOffset(0)}
                onChange={value => {
                  datesManuallyEdited.current = true;
                  patch({ endDate: value });
                }}
              />

              {/* Editable travellers input — supports both manual typing and +/- buttons */}
              <div className="grid min-w-0 gap-2">
                <label htmlFor="travellers-count-input" className="text-xs font-semibold text-[#3f4a46]">
                  Travellers
                </label>
                <div className="flex h-12 items-center rounded-lg border border-[#18201e]/18 bg-[#faf9f6] px-1.5 transition-colors focus-within:border-[#18201e] focus-within:bg-white">
                  <button
                    type="button"
                    aria-label="Decrease travellers"
                    onClick={() => {
                      const next = Math.max(1, draft.adults - 1);
                      setTravellerCountInput(String(next));
                      patch({ adults: next, children: 0 });
                    }}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-[#18201e] transition-colors hover:bg-[#eae7df]"
                  >
                    <Minus className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <input
                    id="travellers-count-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={2}
                    value={travellerCountInput}
                    aria-label="Number of travellers"
                    onChange={e => {
                      const digits = e.target.value.replace(/\D+/g, "").slice(0, 2);
                      setTravellerCountInput(digits);
                      if (digits) {
                        const parsed = Math.min(30, Math.max(1, Number(digits)));
                        patch({ adults: parsed, children: 0 });
                      }
                    }}
                    onBlur={() => commitTravellerInput(travellerCountInput)}
                    onKeyDown={e => {
                      if (e.key === "Enter") {
                        commitTravellerInput(travellerCountInput);
                        void advanceFromRoute();
                      }
                    }}
                    className="min-w-0 flex-1 bg-transparent text-center text-sm font-semibold tabular-nums text-[#18201e] outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Increase travellers"
                    onClick={() => {
                      const next = Math.min(30, draft.adults + 1);
                      setTravellerCountInput(String(next));
                      patch({ adults: next, children: 0 });
                    }}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-[#18201e] transition-colors hover:bg-[#eae7df]"
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            </div>

            {error && (
              <p role="alert" className="border-l-2 border-[#8c2d17] bg-[#fdf1ed] px-4 py-3 text-sm font-medium text-[#7f2814]">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between gap-4 border-t border-[#18201e]/10 pt-6">
              <p className="text-xs font-medium text-[#5c6864]">
                {tripNights > 0
                  ? `${tripNights} ${tripNights === 1 ? "night" : "nights"} · ${rooms} ${rooms === 1 ? "room" : "rooms"} estimated`
                  : "Pick dates to calculate duration"}
              </p>
              <button
                type="button"
                disabled={stepResolving}
                onClick={() => void advanceFromRoute()}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#18201e] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2c3834] disabled:opacity-60"
              >
                {stepResolving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                    Finding cities…
                  </>
                ) : (
                  <>
                    Next: Transport
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </>
                )}
              </button>
            </div>
          </section>
        )}

        {/* STEP 2 — Transport (loads on demand, skippable) */}
        {activeStep === 2 && (
          <section id="transport-plan" className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl tracking-[-.025em] text-[#18201e]">
                  Getting there
                </h2>
                <p className="mt-1 text-sm text-[#4b5552]">
                  Compare live transport options, or skip this step if you already have tickets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const query = new URLSearchParams();
                  if (draft.startLocation) query.set("origin", draft.startLocation);
                  if (draft.destination) query.set("destination", draft.destination);
                  if (draft.startDate) {
                    query.set("travelDate", draft.startDate);
                    query.set("departureDate", draft.startDate);
                  }
                  query.set("adults", String(draft.adults));
                  if (draft.startLocationPoint) {
                    query.set("originLat", String(draft.startLocationPoint.lat));
                    query.set("originLng", String(draft.startLocationPoint.lng));
                  }
                  if (draft.destinationLocation) {
                    query.set("destinationLat", String(draft.destinationLocation.lat));
                    query.set("destinationLng", String(draft.destinationLocation.lng));
                  }
                  navigate("/transport?" + query.toString());
                }}
                className="text-sm font-semibold text-[#18201e] underline underline-offset-4 hover:text-[#4b5552]"
              >
                Compare all modes
              </button>
            </div>

            {isLongHaulFlightOnly ? (
              <div className="space-y-4">
                <a
                  href={"/flights?" + transportQuery}
                  className="group flex flex-col gap-4 border-y border-[#18201e]/14 bg-[#f3f1ec] px-5 py-6 transition-colors hover:bg-[#ece9e2] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-[#18201e]/12 bg-[#faf9f6] text-[#18201e]">
                      <Plane className="h-5 w-5" strokeWidth={1.5} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-display text-2xl leading-none tracking-[-.02em] text-[#18201e]">
                          Flights
                        </span>
                        <span className="inline-flex items-center rounded-md border border-[#18201e]/12 bg-[#faf9f6] px-2 py-0.5 text-xs font-medium text-[#4b5552]">
                          Fastest{flightContext ? ` · ${flightContext.flightTimeLabel} direct` : ""}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-[#4b5552]">
                        Compare schedules &amp; partner fares
                        {routeDistanceKm > 0 ? ` · ~${routeDistanceKm.toLocaleString()} km one-way` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#18201e] px-5 text-sm font-semibold text-white transition-colors group-hover:bg-[#2c3834]">
                    Compare fares
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
                  </span>
                </a>

                <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 text-xs text-[#697470]">
                  <div className="flex items-center gap-4">
                    <span className="font-medium line-through decoration-[#697470]/45">Trains</span>
                    <span className="font-medium line-through decoration-[#697470]/45">Road</span>
                    <span className="font-medium line-through decoration-[#697470]/45">Buses</span>
                  </div>
                  <span>Overland modes aren&apos;t available across continents.</span>
                </div>
              </div>
            ) : (
              <nav aria-label="Choose transport type" className="divide-y divide-[#18201e]/12 border-y border-[#18201e]/12">
                {[
                  { href: "/flights?" + transportQuery, label: "Flights", detail: "Schedules & partner fares" },
                  { href: "/transport/train?" + transportQuery, label: "Trains", detail: "Direct & connecting rail" },
                  { href: "/transport/car?" + transportQuery, label: "Road", detail: "Driving time & distance" },
                  { href: "/transport/bus?" + transportQuery, label: "Buses", detail: "Coach routes & timetables" },
                ].map(({ href, label, detail }) => (
                  <a
                    key={label}
                    href={href}
                    className="group flex items-center justify-between gap-4 py-4 transition-colors hover:bg-[#f3f1ec] sm:px-3"
                  >
                    <div>
                      <span className="block text-base font-semibold text-[#18201e]">{label}</span>
                      <span className="block text-xs text-[#4b5552]">{detail}</span>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#4b5552] transition-transform group-hover:translate-x-0.5 group-hover:text-[#18201e]" strokeWidth={1.5} />
                  </a>
                ))}
              </nav>
            )}

            {flightContext?.isLongHaul && (
              <div role="note" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="border-t-2 border-[#18201e]/18 bg-[#f3f1ec] px-4 py-3.5">
                  <div className="flex items-center gap-1.5 text-[#4b5552]">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">Flight time</span>
                  </div>
                  <p className="mt-1.5 font-display text-2xl leading-none tabular-nums text-[#18201e]">
                    {flightContext.flightTimeLabel}
                  </p>
                </div>

                {flightContext.timezoneShiftLabel && (
                  <div className="border-t-2 border-[#18201e]/18 bg-[#f3f1ec] px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-[#4b5552]">
                      <Globe className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">Time shift</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl leading-none tabular-nums text-[#18201e]">
                      {flightContext.originAbbr} → {flightContext.destinationAbbr}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#4b5552]">
                      {flightContext.offsetHours !== null
                        ? `${flightContext.offsetHours > 0 ? "+" : ""}${flightContext.offsetHours} hrs`
                        : flightContext.timezoneShiftLabel}
                    </p>
                  </div>
                )}

                <div className="col-span-2 border-t-2 border-[#18201e]/18 bg-[#f3f1ec] px-4 py-3.5 sm:col-span-1">
                  <div className="flex items-center gap-1.5 text-[#4b5552]">
                    <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">Day 1 pace</span>
                  </div>
                  <p className="mt-1.5 font-display text-2xl leading-none tabular-nums text-[#18201e]">
                    3:00 PM
                  </p>
                  <p className="mt-1 text-xs font-medium text-[#4b5552]">Light arrival start</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#18201e]/10 pt-6">
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#18201e]/18 px-4 text-sm font-semibold text-[#18201e] transition-colors hover:border-[#18201e]"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                Back
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSkippedSteps(s => ({ ...s, transport: true }));
                    goToStep(3);
                  }}
                  className="px-2 text-sm font-semibold text-[#4b5552] underline underline-offset-4 hover:text-[#18201e]"
                >
                  Skip for now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSkippedSteps(s => ({ ...s, transport: false }));
                    goToStep(3);
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#18201e] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2c3834]"
                >
                  Next: Stays
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* STEP 3 — Stays (lazy-mounted only when user reaches Step 3, skippable) */}
        {activeStep === 3 && (
          <section id="trip-stays" className="space-y-6">
            <HotelCarouselPreview
              destination={draft.destination}
              startDate={draft.startDate}
              endDate={draft.endDate}
              adults={draft.adults}
              childrenCount={draft.children}
              currency={draft.currency}
              tier={activeScenario}
              onTierChange={setActiveScenario}
              onPricingSync={setSyncedHotelPricing}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#18201e]/10 pt-6">
              <button
                type="button"
                onClick={() => goToStep(2)}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#18201e]/18 px-4 text-sm font-semibold text-[#18201e] transition-colors hover:border-[#18201e]"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                Back
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSkippedSteps(s => ({ ...s, stays: true }));
                    goToStep(4);
                  }}
                  className="px-2 text-sm font-semibold text-[#4b5552] underline underline-offset-4 hover:text-[#18201e]"
                >
                  Skip stays
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSkippedSteps(s => ({ ...s, stays: false }));
                    goToStep(4);
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#18201e] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2c3834]"
                >
                  Next: Review &amp; budget
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* STEP 4 — Budget, preferences & Continue to itinerary */}
        {activeStep === 4 && (
          <div className="space-y-10">
            <section id="trip-budget" className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl tracking-[-.025em] text-[#18201e]">
                    Trip budget &amp; details
                  </h2>
                  <p className="mt-1 text-sm text-[#4b5552]">
                    Estimate covering stays, flights, and food before you open your itinerary.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-28">
                    <TripsForgePicker
                      title="Currency"
                      ariaLabel="Budget currency"
                      value={draft.currency}
                      options={["INR", "USD", "EUR", "GBP"].map(code => ({ value: code, label: code }))}
                      onChange={async currency => {
                        const previousCurrency = draft.currency;
                        setPreferredCurrency(currency as "INR" | "USD" | "EUR" | "GBP");
                        if (currency === previousCurrency) return;
                        patch({ currency });
                        setBudgetItems(items => items.map(item => ({ ...item, currency })));
                      }}
                      className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-[#18201e]/16 bg-[#f3f1ec] px-3 text-sm font-semibold text-[#18201e]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowInlineCustomBudget(open => !open)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#18201e]/18 px-3.5 text-xs font-semibold text-[#18201e] transition-colors hover:border-[#18201e]"
                  >
                    {showInlineCustomBudget ? <X className="h-3.5 w-3.5" strokeWidth={1.75} /> : null}
                    {showInlineCustomBudget ? "Close custom" : savedCustomBudget ? "Edit custom budget" : "Set custom budget"}
                  </button>
                </div>
              </div>

              {showInlineCustomBudget && (
                <div className="border-y border-[#18201e]/14 bg-[#f3f1ec] py-5 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-xl text-[#18201e]">Custom budget ({draft.currency})</h3>
                    <button
                      type="button"
                      onClick={() => navigate("/custom-budget")}
                      className="text-xs font-semibold text-[#4b5552] underline underline-offset-4 hover:text-[#18201e]"
                    >
                      Open full CSV/JSON editor
                    </button>
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="grid gap-1.5 text-xs font-semibold text-[#3f4a46]">
                      Total limit
                      <input
                        type="number"
                        min="0"
                        inputMode="decimal"
                        value={customLimitDraft}
                        onChange={e => setCustomLimitDraft(e.target.value)}
                        placeholder="e.g. 120000"
                        className="h-11 rounded-lg border border-[#18201e]/18 bg-white px-3 text-sm font-semibold tabular-nums text-[#18201e] outline-none focus:border-[#18201e]"
                      />
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-[#3f4a46]">
                      Stays
                      <input
                        type="number"
                        min="0"
                        inputMode="decimal"
                        value={customStayDraft}
                        onChange={e => setCustomStayDraft(e.target.value)}
                        placeholder={roundedStay > 0 ? String(roundedStay) : "0"}
                        className="h-11 rounded-lg border border-[#18201e]/18 bg-white px-3 text-sm font-semibold tabular-nums text-[#18201e] outline-none focus:border-[#18201e]"
                      />
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-[#3f4a46]">
                      Flights
                      <input
                        type="number"
                        min="0"
                        inputMode="decimal"
                        value={customFlightDraft}
                        onChange={e => setCustomFlightDraft(e.target.value)}
                        placeholder={roundedFlight > 0 ? String(roundedFlight) : "0"}
                        className="h-11 rounded-lg border border-[#18201e]/18 bg-white px-3 text-sm font-semibold tabular-nums text-[#18201e] outline-none focus:border-[#18201e]"
                      />
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-[#3f4a46]">
                      Food &amp; dining
                      <input
                        type="number"
                        min="0"
                        inputMode="decimal"
                        value={customFoodDraft}
                        onChange={e => setCustomFoodDraft(e.target.value)}
                        placeholder={roundedFood > 0 ? String(roundedFood) : "0"}
                        className="h-11 rounded-lg border border-[#18201e]/18 bg-white px-3 text-sm font-semibold tabular-nums text-[#18201e] outline-none focus:border-[#18201e]"
                      />
                    </label>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={saveInlineCustomBudget}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#18201e] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2c3834]"
                    >
                      <Check className="h-4 w-4" strokeWidth={1.75} /> Save custom budget
                    </button>
                    {savedCustomBudget && (
                      <button
                        type="button"
                        onClick={clearSavedCustomBudget}
                        className="text-xs font-semibold text-[#8c2d17] underline underline-offset-4"
                      >
                        Remove saved budget
                      </button>
                    )}
                  </div>
                </div>
              )}

              {savedCustomBudget && savedCustomTotal > 0 && !showInlineCustomBudget && (
                <div className="flex flex-wrap items-center justify-between gap-4 border-l-2 border-[#1d5438] bg-[#f1f6f3] px-5 py-4">
                  <div>
                    <p className="text-xs font-semibold text-[#1d5438]">Saved custom budget</p>
                    <p className="mt-1 font-display text-3xl tabular-nums text-[#18201e]">
                      {money(savedCustomTotal, savedCustomBudget.currency)}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-[#4b5552]">
                      {savedCustomBudget.expenses
                        .filter(e => Number(e.amount) > 0)
                        .map(e => (
                          <span key={e.id}>
                            {e.name}: {money(Number(e.amount), savedCustomBudget.currency)}
                          </span>
                        ))}
                      {savedCustomBudget.limit && Number(savedCustomBudget.limit) > 0 && (
                        <span>Target limit: {money(Number(savedCustomBudget.limit), savedCustomBudget.currency)}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowInlineCustomBudget(true)}
                    className="text-xs font-semibold text-[#18201e] underline underline-offset-4"
                  >
                    Edit
                  </button>
                </div>
              )}

              {customSaveFeedback && (
                <p role="status" className="text-xs font-semibold text-[#1d5438]">
                  {customSaveFeedback}
                </p>
              )}

              <div className="grid gap-6 border-t border-[#18201e]/12 pt-6 md:grid-cols-[minmax(0,1fr)_minmax(290px,0.9fr)] md:items-start">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#4b5552]">
                        Estimated total
                      </p>
                      <p className="mt-1.5 font-display text-4xl leading-none tabular-nums text-[#18201e] sm:text-5xl">
                        {budgetFxLoading
                          ? "Calculating…"
                          : coreEstimatedTotal > 0
                            ? money(coreEstimatedTotal, draft.currency)
                            : "—"}
                      </p>
                      {coreEstimatedTotal > 0 && !budgetFxLoading && (
                        <p className="mt-2 text-sm text-[#4b5552]">
                          <span className="font-semibold tabular-nums text-[#18201e]">{money(corePerPerson, draft.currency)}</span> / person · {draft.adults} {draft.adults === 1 ? "traveller" : "travellers"} · {tripNights} {tripNights === 1 ? "night" : "nights"}
                        </p>
                      )}
                    </div>

                    <div className="inline-flex rounded-lg border border-[#18201e]/14 bg-[#f3f1ec] p-1" role="group" aria-label="Budget tier">
                      {([
                        ["economy", "Budget"],
                        ["expected", "Expected"],
                        ["comfort", "Comfort"],
                      ] as const).map(([scenario, label]) => (
                        <button
                          type="button"
                          key={scenario}
                          onClick={() => setActiveScenario(scenario)}
                          aria-pressed={activeScenario === scenario}
                          className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            activeScenario === scenario
                              ? "bg-[#18201e] text-white"
                              : "text-[#4b5552] hover:text-[#18201e]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(modeledBudget.profileFound || stayPriceSource === "live_median") && (
                    <p className="mt-3.5 text-xs font-medium text-[#5c6864]">
                      {stayPriceSource === "live_median" && syncedHotelPricing?.medianNightlyPrice
                        ? `Stays synced to ${activeScenario === "economy" ? "Budget" : activeScenario === "comfort" ? "Comfort" : "Expected"} hotel median (${money(syncedHotelPricing.medianNightlyPrice, draft.currency)}/night)`
                        : modeledBudget.profileLevel === "city"
                          ? "City-level seasonal estimate"
                          : "Country-level seasonal estimate"}
                      {flightEstimate ? ` · ~${flightEstimate.roundTripDistanceKm.toLocaleString()} km round-trip flight` : ""}
                    </p>
                  )}
                </div>

                <dl className="divide-y divide-[#18201e]/10 border-y border-[#18201e]/10">
                  <div className="flex items-baseline justify-between gap-3 py-3.5 text-sm">
                    <dt className="font-medium text-[#4b5552]">
                      Stays ({tripNights} {tripNights === 1 ? "night" : "nights"}, {rooms} {rooms === 1 ? "room" : "rooms"})
                    </dt>
                    <dd className="text-base font-bold tabular-nums text-[#18201e]">
                      {roundedStay > 0 ? money(roundedStay, draft.currency) : "—"}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 py-3.5 text-sm">
                    <dt className="font-medium text-[#4b5552]">
                      Flights {transportTotal > 0 ? "(selected)" : flightEstimate ? "(round-trip est.)" : ""}
                    </dt>
                    <dd className="text-base font-bold tabular-nums text-[#18201e]">
                      {roundedFlight > 0 ? money(roundedFlight, draft.currency) : "—"}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 py-3.5 text-sm">
                    <dt className="font-medium text-[#4b5552]">
                      Food ({draft.adults} {draft.adults === 1 ? "person" : "people"})
                      {dailyFoodPerPerson > 0 && (
                        <span className="block text-xs font-medium text-[#5c6864] tabular-nums">
                          {money(dailyFoodPerPerson, draft.currency)} / person / day × {tripNights}
                        </span>
                      )}
                    </dt>
                    <dd className="text-base font-bold tabular-nums text-[#18201e]">
                      {roundedFood > 0 ? money(roundedFood, draft.currency) : "—"}
                    </dd>
                  </div>
                </dl>
              </div>

              {outboundReality && (
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div className="border-t-2 border-[#18201e]/18 bg-[#f3f1ec] px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-[#4b5552]">
                      <Wallet className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">Dual currency</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl leading-none tabular-nums text-[#18201e]">
                      {localCurrencyEstimate
                        ? money(localCurrencyEstimate.amount, localCurrencyEstimate.currency)
                        : coreEstimatedTotal > 0
                          ? money(coreEstimatedTotal, draft.currency)
                          : "—"}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#4b5552]">
                      {outboundReality.destinationCurrency} total est.
                    </p>
                  </div>

                  <div className="border-t-2 border-[#18201e]/18 bg-[#f3f1ec] px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-[#4b5552]">
                      <FileCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">Visa</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl leading-none tabular-nums text-[#18201e]">
                      {outboundReality.visaStat}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#4b5552]">
                      {outboundReality.visaLabel}
                    </p>
                  </div>

                  <div className="border-t-2 border-[#18201e]/18 bg-[#f3f1ec] px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-[#4b5552]">
                      <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">Connectivity</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl leading-none text-[#18201e]">
                      {outboundReality.esimStat}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#4b5552]">
                      {outboundReality.esimLabel}
                    </p>
                  </div>

                  <div className="col-span-2 border-t-2 border-[#18201e]/18 bg-[#f3f1ec] px-4 py-3.5 sm:col-span-1">
                    <div className="flex items-center gap-1.5 text-[#4b5552]">
                      <Utensils className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">Dining</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Dietary preference">
                      {(["Vegetarian", "Non-vegetarian", "Local"] as DietaryPreference[]).map(option => {
                        const active = draft.dietaryPreference === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => patch({ dietaryPreference: active ? undefined : option })}
                            aria-pressed={active}
                            className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              active
                                ? "border-[#18201e] bg-[#18201e] text-white"
                                : "border-[#18201e]/18 bg-[#faf9f6] text-[#18201e] hover:border-[#18201e]"
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Interests */}
            <section id="trip-interests" className="border-t border-[#18201e]/12 pt-8">
              <h3 className="font-display text-2xl tracking-[-.02em] text-[#18201e]">
                Experiences you care about
              </h3>
              <p className="mt-1 text-sm text-[#4b5552]">
                Tailors your day-by-day recommendations once your itinerary opens.
              </p>
              <div className="mt-4 flex max-w-2xl flex-wrap gap-2">
                {interests.map(interest => {
                  const active = draft.interests.includes(interest);
                  return (
                    <button
                      type="button"
                      key={interest}
                      onClick={() => toggleInterest(interest)}
                      aria-pressed={active}
                      className={`rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors ${
                        active
                          ? "border-[#18201e] bg-[#18201e] text-white"
                          : "border-[#18201e]/16 bg-[#f3f1ec] text-[#18201e] hover:border-[#18201e]"
                      }`}
                    >
                      {interest}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Verified Trip Squads optional toggle */}
            <div className="border-y border-[#18201e]/12 py-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#4b5552]" strokeWidth={1.5} />
                  <div>
                    <p className="text-sm font-semibold text-[#18201e]">
                      Open to finding 2–4 verified travelers on this route?
                    </p>
                    <p className="mt-0.5 text-xs text-[#4b5552]">
                      Optional early-interest list for shared rides or stays. No matching launches until verified.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={squadWaitlistOptIn}
                  onClick={() => {
                    const next = !squadWaitlistOptIn;
                    setSquadWaitlistOptIn(next);
                    if (!next) {
                      setSquadStatus("idle");
                      setSquadFeedback("");
                    }
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                    squadWaitlistOptIn
                      ? "border-[#18201e] bg-[#18201e]"
                      : "border-[#18201e]/25 bg-[#f3f1ec]"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full transition-transform ${
                      squadWaitlistOptIn
                        ? "translate-x-6 bg-white"
                        : "translate-x-1 bg-[#4b5552]"
                    }`}
                  />
                </button>
              </div>

              {squadWaitlistOptIn && (
                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <input
                    type="email"
                    value={squadEmail}
                    onChange={e => setSquadEmail(e.target.value)}
                    placeholder="Optional email for early access"
                    aria-label="Optional email for Verified Trip Squads waitlist"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-[#18201e]/18 bg-[#faf9f6] px-3 text-sm text-[#18201e] outline-none placeholder:text-[#6e7975] focus:border-[#18201e] focus:bg-white"
                  />
                  <button
                    type="button"
                    disabled={squadStatus === "saving" || squadStatus === "saved"}
                    onClick={() => void handleSquadSubmit()}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#18201e] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#2c3834] disabled:opacity-60"
                  >
                    {squadStatus === "saved" ? (
                      <>
                        <Check className="h-3.5 w-3.5" strokeWidth={1.75} /> Saved
                      </>
                    ) : squadStatus === "saving" ? (
                      "Saving…"
                    ) : (
                      "Save interest"
                    )}
                  </button>
                </div>
              )}

              {squadFeedback && (
                <p
                  role="status"
                  className={`mt-2.5 text-xs font-medium ${
                    squadStatus === "error" ? "text-[#8c2d17]" : "text-[#1d5438]"
                  }`}
                >
                  {squadFeedback}
                </p>
              )}
            </div>

            {error && (
              <p role="alert" className="border-l-2 border-[#8c2d17] bg-[#fdf1ed] px-4 py-3 text-sm font-medium text-[#7f2814]">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => goToStep(3)}
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-[#18201e]/18 px-5 text-sm font-semibold text-[#18201e] transition-colors hover:border-[#18201e]"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                Back
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void submit()}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[#18201e] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2c3834] disabled:opacity-65 sm:flex-none sm:px-8 sm:text-base"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Opening itinerary…
                  </>
                ) : (
                  <>
                    Continue to itinerary <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
