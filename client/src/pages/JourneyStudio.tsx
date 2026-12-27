import { useEffect, useMemo, useRef, useState } from "react";
import { setPageSEO } from "@/lib/seo";
import { useLocation } from "wouter";
import { ArrowRight, CalendarDays, Check, Clock, Globe, Loader2, Minus, Plus, ArrowUpRight, Users, X } from "lucide-react";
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


function DateField({ label, value, min, onChange }: { label:string; value:string; min?:string; onChange:(value:string)=>void }) {
 const [open,setOpen]=useState(false);
 const selected=value?new Date(`${value}T12:00:00`):undefined;
 const minimum=min?new Date(`${min}T12:00:00`):undefined;
 return <div className="grid min-w-0 gap-2"><span className="text-xs font-medium text-[#52645b]">{label}</span><Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><button type="button" className="flex min-h-[48px] w-full items-center gap-2 border-b border-[#202b28]/20 bg-transparent py-2 text-left transition hover:border-[#202b28] focus-visible:outline-none"><span className="grid h-7 w-7 shrink-0 place-items-center text-[#52645b]"><CalendarDays className="h-5 w-5" strokeWidth={1.5}/></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-[#202b28]">{selected?selected.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"}):"Choose date"}</span></span><ArrowUpRight className="h-4 w-4 text-[#9aaba4]" strokeWidth={1.5}/></button></PopoverTrigger><PopoverContent align="start" className="z-[1400] w-[min(21rem,calc(100vw-2rem))] rounded-xl border border-[#202b28]/16 bg-[#faf9f6] p-2 shadow-sm"><Calendar mode="single" selected={selected} onSelect={date=>{if(date){onChange(new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10));setOpen(false);}}} disabled={date=>!!minimum&&date<minimum} initialFocus className="mx-auto [--cell-size:2.35rem]"/></PopoverContent></Popover></div>;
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

  const foodLineTotal = useMemo(() => {
    const line = currentBudget.lines.find(l => l.id === "model-food" || l.category === "food");
    return line ? line.total : 0;
  }, [currentBudget]);
  const dailyFoodPerPerson =
    tripNights > 0 && draft.adults > 0 ? Math.round(foodLineTotal / (tripNights * draft.adults)) : 0;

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
  const roundedFood = Math.round(foodLineTotal);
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
  const shortLabel = (raw?: string) => {
    const cleaned = formatCleanPlaceLabel(raw ?? "");
    const parts = cleaned.split(",").map(p => p.trim()).filter(Boolean);
    if (parts.length <= 2) return cleaned;
    return `${parts[0]}, ${parts[parts.length - 1]}`;
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17312b]">
      <SiteHeader />

      {/* Full-bleed editorial photograph hero */}
      <section className="relative isolate min-h-[300px] overflow-hidden bg-[#17312b] sm:min-h-[380px]">
        <img
          key={heroImage.src}
          src={heroImage.src}
          alt={heroImage.alt}
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center transition-opacity duration-300"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111917]/84 via-[#111917]/42 to-[#111917]/18"
        />
        <div className="mx-auto flex min-h-[300px] max-w-[1120px] flex-col justify-end px-5 pb-12 pt-12 text-white sm:min-h-[380px] sm:px-8 sm:pb-14 lg:px-10">
          <h1 className="max-w-2xl font-display text-[2.5rem] leading-[1.03] tracking-[-.04em] sm:text-5xl lg:text-6xl">
            {draft.destination ? `Planning ${shortLabel(draft.destination)}` : <>Plan the journey.<br /><em>Not the paperwork.</em></>}
          </h1>
          <p className="mt-3 max-w-lg text-[15px] leading-7 text-white/85 sm:text-base">
            Set your route, browse stays, compare transport, and keep stays, flights, and food within one realistic budget.
          </p>
          <nav
            aria-label="Trip planning sections"
            className="mt-6 flex items-center gap-6 overflow-x-auto pb-1 text-sm font-semibold text-white/85 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {[
              ["#trip-details", "Route"],
              ["#transport-plan", "Transport"],
              ["#trip-stays", "Stays"],
              ["#trip-budget", "Budget"],
              ["#trip-interests", "Interests"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="shrink-0 border-b border-transparent pb-1 transition hover:border-white hover:text-white"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <main className="mx-auto max-w-[1120px] px-5 pb-24 pt-10 sm:px-8 sm:pt-14 lg:px-10">
        <div className="divide-y divide-[#17312b]/14">
          {/* Route, dates & travellers — open on canvas */}
          <section id="trip-details" className="scroll-mt-24 pb-12">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
              Your route
            </h2>

            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <div>
                <LocationSearch
                  label="Departure city"
                  suggestionType="departure"
                  value={draft.startLocation}
                  placeholder="Search departure city"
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
                <div className="mt-1.5 min-h-[18px]">
                  {draft.startLocationPoint && (
                    <p className="text-xs font-medium text-[#245940]">Departure selected</p>
                  )}
                </div>
              </div>

              <div>
                <LocationSearch
                  label="Destination"
                  value={draft.destination}
                  placeholder="Search destination city"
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
                <div className="mt-1.5 min-h-[18px]">
                  {draft.destinationLocation && (
                    <p className="text-xs font-medium text-[#245940]">Destination selected</p>
                  )}
                </div>
              </div>
            </div>

            {/* Reserved fixed-height status slot prevents layout shift when selecting a city */}
            <div className="mt-2 flex min-h-[44px] items-center" role="status" aria-live="polite">
              {destinationPreparing ? (
                <div className="flex w-full items-center gap-3 border-l-2 border-[#17312b] bg-[#f2efe8] px-4 py-2.5 text-sm text-[#17312b]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#17312b]" />
                  <span>Updating route estimate, nearby stays, and local budget…</span>
                </div>
              ) : null}
            </div>

            <div className="mt-3 grid gap-6 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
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
              <div className="flex items-center justify-between gap-6 border-b border-[#17312b]/20 py-2.5 lg:min-w-[200px]">
                <span className="text-sm font-semibold text-[#17312b]">
                  {draft.adults} {draft.adults === 1 ? "traveller" : "travellers"}
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    aria-label="Decrease travellers"
                    onClick={() => {
                      const next = Math.max(1, draft.adults - 1);
                      setTravellerCountInput(String(next));
                      patch({ adults: next, children: 0 });
                    }}
                    className="grid h-8 w-8 place-items-center rounded-full border border-[#17312b]/20 text-[#17312b] transition hover:border-[#17312b]"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-5 text-center text-sm font-bold tabular-nums">{draft.adults}</span>
                  <button
                    type="button"
                    aria-label="Increase travellers"
                    onClick={() => {
                      const next = Math.min(30, draft.adults + 1);
                      setTravellerCountInput(String(next));
                      patch({ adults: next, children: 0 });
                    }}
                    className="grid h-8 w-8 place-items-center rounded-full bg-[#17312b] text-white transition hover:bg-[#23483f]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Getting there — route-aware transport mode filtering */}
          <section id="transport-plan" className="scroll-mt-24 py-12">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
                  Getting there
                </h2>
                <p className="mt-1.5 text-sm text-[#52645b]">
                  {draft.startLocation.trim() && draft.destination.trim() ? (
                    <>
                      {shortLabel(draft.startLocation)} → {shortLabel(draft.destination)}
                      {draft.startDate
                        ? ` · ${new Date(draft.startDate + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
                        : ""}
                    </>
                  ) : (
                    "Select both your departure city and destination above to compare transport."
                  )}
                </p>
              </div>

              <button
                type="button"
                disabled={!draft.startLocation.trim() || !draft.destination.trim()}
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
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Compare all <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {isLongHaulFlightOnly ? (
              <div className="mt-6 grid gap-4 border-t border-[#17312b]/12 pt-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                <a
                  href={"/flights?" + transportQuery}
                  className="group border border-[#17312b] bg-[#17312b] px-5 py-4 text-[#faf9f6] transition hover:bg-[#23483f]"
                >
                  <span className="flex items-center justify-between text-base font-semibold">
                    Flights (primary)
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                  </span>
                  <span className="mt-1 block text-xs text-white/80">
                    Compare live schedules &amp; partner fares · ~{routeDistanceKm.toLocaleString()} km one-way
                  </span>
                </a>
                <div className="flex items-center border-l-2 border-[#17312b]/30 bg-[#f4f1ea] px-5 py-4 text-sm leading-6 text-[#314a44]">
                  Flights + local transit recommended for this distance. Overland trains, road driving, and buses are not available between these continents.
                </div>
              </div>
            ) : (
              <nav aria-label="Choose transport type" className="mt-6 grid grid-cols-2 gap-x-8 gap-y-0 border-t border-[#17312b]/12 sm:grid-cols-4">
                {[
                  { href: "/flights?" + transportQuery, label: "Flights", detail: "Compare schedules & partner fares" },
                  { href: "/transport/train?" + transportQuery, label: "Trains", detail: "Direct & connecting rail" },
                  { href: "/transport/car?" + transportQuery, label: "Road", detail: "Driving time & distance" },
                  { href: "/transport/bus?" + transportQuery, label: "Buses", detail: "Published coach routes" },
                ].map(({ href, label, detail }) => (
                  <a
                    key={label}
                    href={href}
                    className="group border-b border-[#17312b]/12 py-4 transition hover:border-[#17312b]"
                  >
                    <span className="flex items-center justify-between text-base font-semibold text-[#17312b]">
                      {label}
                      <ArrowRight className="h-4 w-4 text-[#66766e] transition group-hover:translate-x-1 group-hover:text-[#17312b]" />
                    </span>
                    <span className="mt-1 block text-xs text-[#52645b]">{detail}</span>
                  </a>
                ))}
              </nav>
            )}
            {flightContext?.isLongHaul && (
              <div
                role="note"
                className="mt-5 flex flex-col gap-3 rounded-lg border border-[#202b28]/14 bg-[#f3f1ec] px-5 py-4 text-sm text-[#202b28] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <Clock className="h-4 w-4 text-[#52645b]" strokeWidth={1.5} />
                    {flightContext.flightTimeLabel} flight
                  </span>
                  {flightContext.timezoneShiftLabel && (
                    <span className="inline-flex items-center gap-2 text-[#40534b]">
                      <Globe className="h-4 w-4 text-[#52645b]" strokeWidth={1.5} />
                      {flightContext.timezoneShiftLabel}
                    </span>
                  )}
                </div>
                <p className="max-w-md text-xs leading-5 text-[#52645b] sm:text-right">
                  {flightContext.arrivalAdvice}
                </p>
              </div>
            )}
          </section>

          {/* Stays — unified slider synced directly with Budget / Expected / Comfort tier */}
          <section id="trip-stays" className="scroll-mt-24 py-12">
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
          </section>

          {/* Budget — Stays + Flights + Food ONLY + Inline Custom Budget */}
          <section id="trip-budget" className="scroll-mt-24 py-12">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
                  Trip budget
                </h2>
                <p className="mt-1.5 text-sm text-[#52645b]">
                  Realistic estimate covering stays, flights, and food only.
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
                    className="flex h-10 w-full items-center justify-between gap-2 border-b border-[#17312b]/25 bg-transparent px-1 text-sm font-semibold text-[#17312b]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowInlineCustomBudget(open => !open)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#17312b]/22 px-4 text-xs font-semibold text-[#17312b] transition hover:border-[#17312b]"
                >
                  {showInlineCustomBudget ? <X className="h-3.5 w-3.5" /> : null}
                  {showInlineCustomBudget ? "Close custom budget" : savedCustomBudget ? "Edit custom budget" : "Set custom budget"}
                </button>
              </div>
            </div>

            {/* Inline custom budget editor right inside the Budget section */}
            {showInlineCustomBudget && (
              <div className="mt-6 border-y border-[#17312b]/18 bg-[#f4f1ea] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display text-xl text-[#17312b]">Custom budget ({draft.currency})</h3>
                  <button
                    type="button"
                    onClick={() => navigate("/custom-budget")}
                    className="text-xs font-semibold text-[#52645b] underline underline-offset-4 hover:text-[#17312b]"
                  >
                    Open full CSV/JSON editor
                  </button>
                </div>

                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="grid gap-1.5 text-xs font-semibold text-[#52645b]">
                    Total limit
                    <input
                      type="number"
                      min="0"
                      inputMode="decimal"
                      value={customLimitDraft}
                      onChange={e => setCustomLimitDraft(e.target.value)}
                      placeholder="e.g. 120000"
                      className="h-11 border-b border-[#17312b]/25 bg-transparent px-1 text-base font-semibold tabular-nums text-[#17312b] outline-none focus:border-[#17312b]"
                    />
                  </label>
                  <label className="grid gap-1.5 text-xs font-semibold text-[#52645b]">
                    Stays
                    <input
                      type="number"
                      min="0"
                      inputMode="decimal"
                      value={customStayDraft}
                      onChange={e => setCustomStayDraft(e.target.value)}
                      placeholder={stayLineTotal > 0 ? String(Math.round(stayLineTotal)) : "0"}
                      className="h-11 border-b border-[#17312b]/25 bg-transparent px-1 text-base font-semibold tabular-nums text-[#17312b] outline-none focus:border-[#17312b]"
                    />
                  </label>
                  <label className="grid gap-1.5 text-xs font-semibold text-[#52645b]">
                    Flights
                    <input
                      type="number"
                      min="0"
                      inputMode="decimal"
                      value={customFlightDraft}
                      onChange={e => setCustomFlightDraft(e.target.value)}
                      placeholder={flightLineTotal > 0 ? String(Math.round(flightLineTotal)) : "0"}
                      className="h-11 border-b border-[#17312b]/25 bg-transparent px-1 text-base font-semibold tabular-nums text-[#17312b] outline-none focus:border-[#17312b]"
                    />
                  </label>
                  <label className="grid gap-1.5 text-xs font-semibold text-[#52645b]">
                    Food &amp; dining
                    <input
                      type="number"
                      min="0"
                      inputMode="decimal"
                      value={customFoodDraft}
                      onChange={e => setCustomFoodDraft(e.target.value)}
                      placeholder={foodLineTotal > 0 ? String(Math.round(foodLineTotal)) : "0"}
                      className="h-11 border-b border-[#17312b]/25 bg-transparent px-1 text-base font-semibold tabular-nums text-[#17312b] outline-none focus:border-[#17312b]"
                    />
                  </label>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={saveInlineCustomBudget}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f]"
                  >
                    <Check className="h-4 w-4" /> Save custom budget
                  </button>
                  {savedCustomBudget && (
                    <button
                      type="button"
                      onClick={clearSavedCustomBudget}
                      className="text-xs font-semibold text-[#7f2814] underline underline-offset-4"
                    >
                      Remove saved budget
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Saved custom budget summary banner */}
            {savedCustomBudget && savedCustomTotal > 0 && !showInlineCustomBudget && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-l-2 border-[#245940] bg-[#eff4ef] px-5 py-4">
                <div>
                  <p className="text-xs font-semibold text-[#245940]">Your saved custom budget</p>
                  <p className="mt-1 font-display text-3xl tabular-nums text-[#17312b]">
                    {money(savedCustomTotal, savedCustomBudget.currency)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#314a44]">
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
                  className="text-xs font-semibold text-[#17312b] underline underline-offset-4"
                >
                  Edit
                </button>
              </div>
            )}

            {customSaveFeedback && (
              <p role="status" className="mt-3 text-xs font-semibold text-[#245940]">
                {customSaveFeedback}
              </p>
            )}

            {/* Estimated budget: Stays + Flights + Food ONLY */}
            <div className="mt-7 grid gap-8 border-t border-[#17312b]/12 pt-7 md:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)]">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#52645b]">
                      Estimated total (stays, flights &amp; food)
                    </p>
                    <p className="mt-1 font-display text-4xl leading-none tabular-nums text-[#17312b] sm:text-5xl">
                      {budgetFxLoading || destinationPreparing
                        ? "Calculating…"
                        : coreEstimatedTotal > 0
                          ? money(coreEstimatedTotal, draft.currency)
                          : "Choose destination"}
                    </p>
                    {coreEstimatedTotal > 0 && !budgetFxLoading && (
                      <p className="mt-2 text-sm text-[#52645b]">
                        {money(corePerPerson, draft.currency)} per person · {draft.adults} {draft.adults === 1 ? "traveller" : "travellers"} · {tripNights} {tripNights === 1 ? "night" : "nights"}
                      </p>
                    )}
                  </div>

                  <div className="inline-flex rounded-full border border-[#202b28]/14 p-1" role="group" aria-label="Budget tier">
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
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 ${
                          activeScenario === scenario
                            ? "bg-[#202b28] text-[#faf9f6]"
                            : "text-[#52645b] hover:text-[#202b28]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {(modeledBudget.profileFound || stayPriceSource === "live_median") && (
                  <p className="mt-4 text-xs text-[#66766e]">
                    {stayPriceSource === "live_median" && syncedHotelPricing?.medianNightlyPrice
                      ? `Stays synced to ${activeScenario === "economy" ? "Budget" : activeScenario === "comfort" ? "Comfort" : "Expected"} hotel median (${money(syncedHotelPricing.medianNightlyPrice, draft.currency)}/night)`
                      : modeledBudget.profileLevel === "city"
                        ? "City-level seasonal estimate"
                        : "Country-level seasonal estimate"}
                    {flightEstimate ? ` · ~${flightEstimate.roundTripDistanceKm.toLocaleString()} km round-trip flight` : ""}
                    {!draft.startLocationPoint ? " · Select your departure city above to include flights" : ""}
                  </p>
                )}
              </div>

              <dl className="divide-y divide-[#202b28]/10 border-y border-[#202b28]/10">
                <div className="flex items-baseline justify-between gap-3 py-3.5 text-sm">
                  <dt className="font-medium text-[#52645b]">
                    Stays ({tripNights} {tripNights === 1 ? "night" : "nights"}, {rooms} {rooms === 1 ? "room" : "rooms"})
                  </dt>
                  <dd className="font-semibold tabular-nums text-[#202b28] transition-all duration-200">
                    {roundedStay > 0 ? money(roundedStay, draft.currency) : "—"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-3.5 text-sm">
                  <dt className="font-medium text-[#52645b]">
                    Flights {transportTotal > 0 ? "(selected)" : flightEstimate ? "(round-trip est.)" : ""}
                  </dt>
                  <dd className="font-semibold tabular-nums text-[#202b28] transition-all duration-200">
                    {roundedFlight > 0 ? money(roundedFlight, draft.currency) : "Select departure city"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-3.5 text-sm">
                  <dt className="font-medium text-[#52645b]">
                    Food &amp; dining ({draft.adults} {draft.adults === 1 ? "person" : "people"})
                    {dailyFoodPerPerson > 0 && (
                      <span className="block text-[11px] font-normal text-[#66766e]">
                        {money(dailyFoodPerPerson, draft.currency)} / person / day
                      </span>
                    )}
                  </dt>
                  <dd className="font-semibold tabular-nums text-[#202b28] transition-all duration-200">
                    {roundedFood > 0 ? money(roundedFood, draft.currency) : "—"}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Outbound Traveler Reality Strip — shown for international trips departing India */}
            {outboundReality && (
              <div className="mt-7 grid gap-4 rounded-lg border border-[#202b28]/14 bg-[#f3f1ec] p-5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#66766e]">Currency view</p>
                  <p className="mt-1 text-sm font-semibold tabular-nums text-[#202b28]">
                    {coreEstimatedTotal > 0 ? money(coreEstimatedTotal, draft.currency) : "—"}
                    {localCurrencyEstimate ? (
                      <span className="font-normal text-[#52645b]">
                        {" "}≈ {money(localCurrencyEstimate.amount, localCurrencyEstimate.currency)}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-[#66766e]">
                    Local currency: {outboundReality.destinationCurrency}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#66766e]">Visa lead time</p>
                  <p className="mt-1 text-xs leading-5 text-[#202b28]">{outboundReality.visaLeadTime}</p>
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#66766e]">eSIM &amp; arrival</p>
                  <p className="mt-1 text-xs leading-5 text-[#202b28]">{outboundReality.esimNote}</p>
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#66766e]">Dining preference</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Dietary preference">
                    {(["Vegetarian", "Halal", "Local"] as DietaryPreference[]).map(option => {
                      const active = draft.dietaryPreference === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => patch({ dietaryPreference: active ? undefined : option })}
                          aria-pressed={active}
                          className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            active
                              ? "border-[#202b28] bg-[#202b28] text-[#faf9f6]"
                              : "border-[#202b28]/18 bg-[#faf9f6] text-[#40534b] hover:border-[#202b28]"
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

          {/* Interests — balanced wrap prevents orphan chip on desktop */}
          <section id="trip-interests" className="scroll-mt-24 py-12">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
              Experiences you care about
            </h2>
            <p className="mt-1.5 text-sm text-[#52645b]">
              Helps tailor your day-by-day recommendations once your itinerary opens.
            </p>
            <div className="mt-5 flex max-w-2xl flex-wrap gap-2.5">
              {interests.map(interest => {
                const active = draft.interests.includes(interest);
                return (
                  <button
                    type="button"
                    key={interest}
                    onClick={() => toggleInterest(interest)}
                    className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      active
                        ? "border-[#17312b] bg-[#17312b] text-[#faf9f6]"
                        : "border-[#17312b]/18 bg-transparent text-[#314a44] hover:border-[#17312b]"
                    }`}
                  >
                    {interest}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="mb-6 rounded-lg border border-[#202b28]/14 bg-[#f3f1ec] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#52645b]" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-semibold text-[#202b28]">
                  Open to finding 2–4 verified travelers on this route?
                </p>
                <p className="mt-0.5 text-xs text-[#52645b]">
                  Optional early-interest list for shared cabs, stays, or group trips. No matching launches until verified.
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
                  ? "border-[#202b28] bg-[#202b28]"
                  : "border-[#202b28]/25 bg-[#faf9f6]"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full transition-transform ${
                  squadWaitlistOptIn
                    ? "translate-x-6 bg-[#faf9f6]"
                    : "translate-x-1 bg-[#52645b]"
                }`}
              />
            </button>
          </div>

          {squadWaitlistOptIn && (
            <div className="mt-4 flex flex-col gap-2.5 border-t border-[#202b28]/10 pt-4 sm:flex-row sm:items-center">
              <input
                type="email"
                value={squadEmail}
                onChange={e => setSquadEmail(e.target.value)}
                placeholder="Optional email for early access"
                aria-label="Optional email for Verified Trip Squads waitlist"
                className="h-10 min-w-0 flex-1 rounded-md border border-[#202b28]/18 bg-[#faf9f6] px-3 text-sm text-[#202b28] outline-none placeholder:text-[#7f8c85] focus:border-[#202b28]"
              />
              <button
                type="button"
                disabled={squadStatus === "saving" || squadStatus === "saved"}
                onClick={() => void handleSquadSubmit()}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md border border-[#202b28] bg-[#202b28] px-4 text-xs font-semibold text-[#faf9f6] transition-colors hover:bg-[#31423e] disabled:opacity-60"
              >
                {squadStatus === "saved" ? (
                  <>
                    <Check className="h-3.5 w-3.5" strokeWidth={1.5} /> Saved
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
                squadStatus === "error" ? "text-[#7f2814]" : "text-[#245940]"
              }`}
            >
              {squadFeedback}
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="mb-5 border-l-2 border-[#a8381d] bg-[#fdf1ed] px-5 py-3.5 text-sm font-semibold text-[#7f2814]">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={submitting}
          onClick={() => void submit()}
          className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full bg-[#17312b] px-6 text-base font-semibold text-[#faf9f6] transition hover:bg-[#23483f] disabled:opacity-65"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Preparing itinerary…
            </>
          ) : (
            <>
              Continue to itinerary <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </main>
      <SiteFooter />
    </div>
  );
}
