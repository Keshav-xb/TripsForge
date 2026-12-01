import { useEffect, useMemo, useRef, useState } from "react";
import { setPageSEO } from "@/lib/seo";
import { useLocation } from "wouter";
import { ArrowRight, CalendarDays, Compass, MapPin, Minus, Plus, Sparkles, Users, Wallet, Plane, TrainFront, BusFront, CarFront, ArrowUpRight } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import WebResearchPanel from "@/components/WebResearchPanel";
import { MapView, type MapMarker } from "@/components/Map";
import LocationSearch from "@/components/LocationSearch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { calculateAllBudgetScenarios, type BudgetCategory, type BudgetCostItem, type BudgetQuantityRule } from "@/lib/tripBudget";
import { createEmptyTransportLeg, getTransportLegTotal, getTransportCostCoverage, getTransportResearchDate, validateTransportLegs, type TransportLeg, type TransportMode } from "@/lib/transportLegs";
import { getTransportPlanReadiness } from "@/lib/transportPlanReadiness";
import { useTrip } from "@/contexts/TripContext";
import { defaultPlan, type Interest, type PlanInputs } from "@/lib/tripData";
import { assessTripReadiness } from "@/lib/tripReadiness";
import { createJourneyOptions } from "@/lib/journeyOptionBuilder";
import { getRouteResearchCache, getStaleRouteResearchCache, setRouteResearchCache } from "@/lib/routeResearchCache";
import type { JourneyPriority } from "../../../server/lib/transport/journeyGraph";
import { isIndiaRoute, isInternationalRoute } from "@/lib/routeCountry";

const interests: Interest[] = ["Nature", "Food", "History", "Adventure", "Shopping", "Nightlife", "Photography", "Culture", "Beaches", "Architecture", "Family"];
const budgetDefaults: Array<{ category: BudgetCategory; label: string; rule: BudgetQuantityRule }> = [
  { category: "transport", label: "Transport (entered prices only)", rule: "per_trip" },
  { category: "accommodation", label: "Accommodation", rule: "per_room_per_night" },
  { category: "food", label: "Meals and drinks", rule: "per_person_per_night" },
  { category: "activities", label: "Attractions and experiences", rule: "per_person" },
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
 return <div className="grid min-w-0 gap-2"><span className="text-xs font-bold uppercase tracking-[.12em] text-[#71857e]">{label}</span><Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><button type="button" className="flex min-h-[58px] w-full items-center gap-3 rounded-xl border border-[#123a35]/12 bg-white px-3 text-left transition hover:border-[#e6651b]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e6651b]"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#f3f5ef] text-[#45645b]"><CalendarDays className="h-5 w-5"/></span><span className="min-w-0 flex-1"><span className="block text-[10px] font-semibold uppercase tracking-wider text-[#87958f]">{label}</span><span className="block truncate text-sm font-bold text-[#123a35]">{selected?selected.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"}):"Choose date"}</span></span><ArrowUpRight className="h-4 w-4 text-[#9aaba4]"/></button></PopoverTrigger><PopoverContent align="start" className="z-[1400] w-[min(21rem,calc(100vw-2rem))] rounded-2xl border-[#123a35]/10 bg-white p-2 shadow-xl"><Calendar mode="single" selected={selected} onSelect={date=>{if(date){onChange(new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10));setOpen(false);}}} disabled={date=>!!minimum&&date<minimum} initialFocus className="mx-auto [--cell-size:2.35rem]"/></PopoverContent></Popover></div>;
}

export default function JourneyStudio() {
  useEffect(() => setPageSEO({ title: "Trip Planner | TripsForge", description: "Build a personalized TripsForge itinerary.", path: "/planner", indexable: false }), []);
  const [, navigate] = useLocation();
  const { forgeTrip, plan } = useTrip();
  const params = new URLSearchParams(window.location.search);
  // Only a curated Explore Route is allowed to prefill the journey endpoints.
  // A regular "Plan a trip" visit starts with two empty location fields.
  const isCuratedRoute = params.get("route") === "explore";
  const routeOrigin = isCuratedRoute ? (params.get("origin") ?? "") : "";
  const routeDestination = isCuratedRoute ? (params.get("destination") ?? "") : "";
  const [draft, setDraft] = useState<PlanInputs>(() => ({
    ...defaultPlan,
    ...plan,
    adults: 1,
    children: 0,
    infants: 0,
    rooms: 1,
    budget: plan.budget > 0 ? plan.budget : defaultPlan.budget,
    destination: routeDestination,
    startLocation: routeOrigin,
    destinationLocation: undefined,
    startLocationPoint: undefined,
    startDate: dateOffset(30),
    endDate: dateOffset(33),
  }));
  const [error, setError] = useState("");
  const [budgetInput, setBudgetInput] = useState(String(plan.budget > 0 ? plan.budget : defaultPlan.budget));
  const [transportLegs, setTransportLegs] = useState<TransportLeg[]>([]);
  const transportTotal = getTransportLegTotal(transportLegs);
  const transportCostCoverage = getTransportCostCoverage(transportLegs);
  const transportPlanReadiness = getTransportPlanReadiness(transportLegs);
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
          setGatewayResearchError(timedOut
            ? "Gateway research timed out before a complete itinerary was assembled. This is not proof that transport is unavailable. Repeating immediately may reuse the in-progress or cached result."
            : error instanceof Error ? error.message : "Gateway research could not be completed.");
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
        const message = error instanceof Error ? error.message : "Route research failed. Please try again.";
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
      setOnwardAccessByOption(current => ({ ...current, [optionId]: { coverage: "lookup_unavailable", note: error instanceof Error ? error.message : "Onward transport lookup failed." } }));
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
  const [infants, setInfants] = useState(0);
  const [rooms, setRooms] = useState(1);
  const [budgetItems, setBudgetItems] = useState<BudgetCostItem[]>(() => budgetDefaults.map(item => ({
    id: item.category,
    label: item.label,
    category: item.category,
    enabled: true,
    unitCost: 0,
    quantityRule: item.rule,
    sourceType: "traveller_input",
    sourceLabel: "Traveller-entered estimate",
    currency: defaultPlan.currency,
  })));
  const [activeScenario, setActiveScenario] = useState<"economy" | "expected" | "comfort">("expected");
  const budgetScenarios = useMemo(() => calculateAllBudgetScenarios({
    startDate: draft.startDate,
    endDate: draft.endDate,
    adults: draft.adults,
    children: draft.children,
    infants,
    rooms,
    currency: draft.currency,
    items: budgetItems.map(item => item.category === "transport" ? { ...item, unitCost: transportTotal, enabled: transportTotal > 0 } : item),
  }), [draft.startDate, draft.endDate, draft.adults, draft.children, draft.currency, infants, rooms, budgetItems, transportTotal]);
  const currentBudget = budgetScenarios[activeScenario];
  const readiness = useMemo(() => assessTripReadiness({
    origin: draft.startLocation, destination: draft.destination,
    originConfirmed: !!draft.startLocationPoint, destinationConfirmed: !!draft.destinationLocation,
    startDate: draft.startDate, endDate: draft.endDate,
    travellers: draft.adults + draft.children + infants, budgetLimit: draft.budget,
    estimatedTotal: currentBudget.total, pricedCategoryCoverage: currentBudget.pricedCategoryCoverage,
    enabledLegs: transportLegs.filter(leg => leg.enabled), interests: draft.interests,
    routeResearchCompleted: !!routeResearch,
  }), [draft, infants, currentBudget.total, currentBudget.pricedCategoryCoverage, transportLegs, routeResearch]);
  const updateBudgetItem = (id: string, updates: Partial<BudgetCostItem>) =>
    setBudgetItems(items => items.map(item => item.id === id ? { ...item, ...updates } : item));
  const destinationPoint = draft.destinationLocation;
  const hasDestinationPoint = !!destinationPoint && Number.isFinite(destinationPoint.lat) && Number.isFinite(destinationPoint.lng);
  const markers = useMemo<MapMarker[]>(() => hasDestinationPoint ? [{ id: "destination", label: draft.destination, position: destinationPoint!, description: "Your selected destination" }] : [], [draft.destination, hasDestinationPoint, destinationPoint]);
  const patch = (values: Partial<PlanInputs>) => setDraft(current => ({ ...current, ...values }));
  const toggleInterest = (interest: Interest) => patch({ interests: draft.interests.includes(interest) ? draft.interests.filter(item => item !== interest) : [...draft.interests, interest] });
  const submit = () => {
    if (!draft.destination.trim()) return setError("Choose a destination first.");
    if (!draft.startLocation.trim() || !draft.startLocationPoint) return setError("Choose your departure city from the location suggestions.");
    if (!draft.startDate || !draft.endDate || draft.endDate <= draft.startDate) return setError("Choose an end date after your start date.");
    if (draft.adults + draft.children < 1) return setError("Add at least one traveller.");
    const legErrors = validateTransportLegs(transportLegs);
    if (legErrors.length) return setError(legErrors[0]);
    setError("");
    forgeTrip(draft, transportLegs);
    navigate("/itinerary");
  };
  const counter = (label: string, value: number, onChange: (value: number) => void, minimum: number) => (
    <div className="flex items-center justify-between rounded-2xl border border-[#123a35]/10 bg-white p-4">
      <span className="font-semibold">{label}</span>
      <div className="flex items-center gap-4">
        <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(Math.max(minimum, value - 1))} className="grid h-9 w-9 place-items-center rounded-full border border-[#123a35]/15"><Minus className="h-4 w-4" /></button>
        <span className="w-5 text-center font-bold tabular-nums">{value}</span>
        <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(value + 1)} className="grid h-9 w-9 place-items-center rounded-full bg-[#123a35] text-white"><Plus className="h-4 w-4" /></button>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
      <SiteHeader />
      <main className="mx-auto max-w-[1440px] px-5 py-8 lg:px-10 lg:py-12">
        <div className="mb-8">
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[.18em] text-[#e6651b]"><Compass className="h-4 w-4" /> TripsForge Journey Studio</p>
          <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[.98] tracking-[-.06em] sm:text-6xl">Shape a journey around <em>your way of travelling.</em></h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-[#637e76]">Set the essentials in one workspace. Your destination stays attached as you plan.</p>
          <nav aria-label="Trip planning steps" className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <a href="#trip-details" className="rounded-xl border border-[#123a35]/10 bg-white px-3 py-3 text-sm font-bold hover:border-[#e6651b]"><span className="mr-2 text-[#e6651b]">01</span>Trip details</a>
            <a href="#transport-plan" className="rounded-xl border border-[#123a35]/10 bg-white px-3 py-3 text-sm font-bold hover:border-[#e6651b]"><span className="mr-2 text-[#e6651b]">02</span>Transport</a>
            <a href="#trip-budget" className="rounded-xl border border-[#123a35]/10 bg-white px-3 py-3 text-sm font-bold hover:border-[#e6651b]"><span className="mr-2 text-[#e6651b]">03</span>Budget</a>
            <a href="#trip-interests" className="rounded-xl border border-[#123a35]/10 bg-white px-3 py-3 text-sm font-bold hover:border-[#e6651b]"><span className="mr-2 text-[#e6651b]">04</span>Experiences</a>
          </nav>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section className="min-w-0 space-y-8">
            <div>
              <h2 className="mb-3 flex items-center gap-2 font-display text-2xl"><MapPin className="h-5 w-5 text-[#e6651b]" /> Starting point</h2>
              <LocationSearch
                label="Departure city"
                value={draft.startLocation}
                placeholder="Search your departure city"
                onChange={startLocation => { setRouteResearch(null); patch({ startLocation, startLocationPoint: undefined }); setTransportLegs(legs => legs.map((leg, index) => index === 0 ? { ...leg, origin: startLocation } : leg)); }}
                onSelect={location => { setRouteResearch(null); patch({ startLocation: location.label, startLocationPoint: { lat: location.lat, lng: location.lng } }); setTransportLegs(legs => legs.map((leg, index) => index === 0 ? { ...leg, origin: location.label } : leg)); }}
              />
              <p className="mt-2 text-xs text-[#71857e]">Required. Select a suggested place so TripsForge can estimate the journey from your actual starting point.</p>
              {draft.startLocationPoint && <p className="mt-1 text-xs font-semibold text-[#28745c]">Departure location selected · {draft.startLocationPoint.lat.toFixed(4)}, {draft.startLocationPoint.lng.toFixed(4)}</p>}
            </div>
            <div id="trip-details" className="scroll-mt-6">
              <LocationSearch
                label="Destination"
                value={draft.destination}
                placeholder="Search your destination city"
                onChange={value => { setRouteResearch(null); patch({ destination: value, destinationLocation: undefined }); setTransportLegs(legs => legs.map((leg, index) => index === legs.length - 1 ? { ...leg, destination: value } : leg)); }}
                onSelect={location => { setRouteResearch(null); patch({ destination: location.label, destinationLocation: { lat: location.lat, lng: location.lng } }); setTransportLegs(legs => legs.map((leg, index) => index === legs.length - 1 ? { ...leg, destination: location.label } : leg)); }}
              />
              {hasDestinationPoint && <p className="mt-2 text-xs text-[#71857e]">Map location attached · {destinationPoint!.lat.toFixed(4)}, {destinationPoint!.lng.toFixed(4)}</p>}
            </div>
            <div><h2 className="mb-3 flex items-center gap-2 font-display text-2xl"><CalendarDays className="h-5 w-5 text-[#e6651b]"/> Travel dates</h2><div className="grid gap-3 sm:grid-cols-2"><DateField label="Departure" value={draft.startDate} min={dateOffset(0)} onChange={value=>{setRouteResearch(null);patch({startDate:value,...(draft.endDate<value?{endDate:value}:{})});}}/><DateField label="Return" value={draft.endDate} min={draft.startDate||dateOffset(0)} onChange={value=>patch({endDate:value})}/></div></div>
            <div>
              <h2 className="mb-3 flex items-center gap-2 font-display text-2xl"><Users className="h-5 w-5 text-[#e6651b]" /> Travellers</h2>
              <div className="grid gap-3 sm:grid-cols-2">{counter("Adults", draft.adults, adults => patch({ adults }), 1)}{counter("Children", draft.children, children => patch({ children }), 0)}{counter("Infants", infants, setInfants, 0)}{counter("Rooms", rooms, setRooms, 1)}</div>
            </div>
            <div>
              <h2 className="mb-3 flex items-center gap-2 font-display text-2xl"><Wallet className="h-5 w-5 text-[#e6651b]" /> Budget</h2>
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
                <label className="grid gap-2 text-sm font-semibold">Budget limit for everyone ({draft.currency})<input type="text" inputMode="decimal" value={budgetInput} onChange={e => { const value = e.target.value; if (value === "" || /^\d*(\.\d*)?$/.test(value)) { setBudgetInput(value); if (value.trim() !== "" && Number.isFinite(Number(value))) patch({ budget: Math.max(0, Number(value)) }); } }} onBlur={() => { if (budgetInput.trim() === "") setBudgetInput(String(draft.budget > 0 ? draft.budget : defaultPlan.budget)); }} className="rounded-xl border border-[#123a35]/15 bg-white px-3 py-3" /></label>
                <div className="grid gap-2 text-sm font-semibold">
                  <span>Travel style</span>
                  <Select value={draft.travelStyle} onValueChange={value => patch({ travelStyle: value as PlanInputs["travelStyle"] })}>
                    <SelectTrigger className="h-11 w-full rounded-xl border-[#123a35]/15 bg-white px-3 text-sm font-medium text-[#123a35] shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[1300] rounded-xl bg-white text-[#123a35] shadow-xl">
                      <SelectItem value="Relaxed">Relaxed</SelectItem>
                      <SelectItem value="Balanced">Balanced</SelectItem>
                      <SelectItem value="Packed">Packed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <p className="mt-2 text-xs leading-5 text-[#71857e]">This is your spending limit for the whole group. It stays fixed when traveller numbers change; the trip estimate below recalculates from the unit prices you enter.</p><div className="mt-3 flex flex-wrap gap-2">{(["Budget", "Balanced", "Premium"] as const).map(level => <button type="button" key={level} onClick={() => patch({ budgetLevel: level })} className={`rounded-full border px-4 py-2 text-sm font-semibold ${draft.budgetLevel === level ? "border-[#123a35] bg-[#123a35] text-white" : "border-[#123a35]/15 bg-white"}`}>{level}</button>)}</div>
            </div>
            <div id="transport-plan" className="scroll-mt-6 border-y border-[#123a35]/10 py-7">
              <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[.16em] text-[#e6651b]">02 · Getting around</p><h2 className="mt-1 font-display text-2xl sm:text-3xl">Transport</h2><p className="mt-1 text-sm text-[#71857e]">Research transport options, then add a suitable mode directly to your journey segments.</p></div><span className="text-xs font-semibold text-[#71857e]">{transportLegs.length} {transportLegs.length===1?"segment":"segments"}</span></div>
              <div className="mt-7 flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">Journey segments</h3><p className="mt-1 text-xs text-[#71857e]">Add a segment for each change of transport or stop.</p></div><button type="button" onClick={()=>setTransportLegs(legs=>[...legs,createEmptyTransportLeg()])} className="inline-flex items-center gap-2 rounded-lg border border-[#123a35]/15 px-3 py-2 text-xs font-bold text-[#123a35] hover:bg-[#f3f5ef]"><Plus className="h-4 w-4"/> Add segment</button></div>
              <div className="relative mt-5 space-y-4 pl-5 before:absolute before:bottom-5 before:left-[7px] before:top-5 before:w-px before:bg-[#cbd8ce]">
                {transportLegs.map((leg,index)=>{
                  const ModeIcon = leg.mode === "flight" ? Plane : leg.mode === "train" ? TrainFront : leg.mode === "bus" ? BusFront : leg.mode === "car" ? CarFront : Compass;
                  const modeLabel = leg.mode === "unverified" ? "Choose transport" : leg.mode === "car" ? "Car / taxi" : leg.mode.charAt(0).toUpperCase()+leg.mode.slice(1);
                  const dateLabel = leg.travelDate ? new Date(leg.travelDate+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}) : "Date not set";
                  return <article key={leg.id} className={`relative min-w-0 rounded-2xl border p-4 transition sm:p-5 ${leg.enabled ? "border-[#123a35]/10 bg-white shadow-[0_8px_28px_rgba(18,58,53,.045)]" : "border-dashed border-[#123a35]/20 bg-[#f7f8f4] opacity-70"}`}>
                    <span className={`absolute -left-[25px] top-6 h-3.5 w-3.5 rounded-full border-[3px] border-[#f7f2e7] ${leg.enabled ? "bg-[#e6651b]" : "bg-[#aab8af]"}`}/>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#eef3ed] text-[#31584e]"><ModeIcon className="h-[18px] w-[18px]"/></span>
                        <div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-[.15em] text-[#87958f]">Segment {index+1}</p><p className="mt-0.5 text-sm font-bold text-[#123a35]">{modeLabel}</p>{leg.providerService && <p className="mt-1 text-[10px] leading-4 text-[#71857e]">{leg.providerService.label} · {leg.providerService.provider} · {leg.providerService.departureTime??"Departure time unavailable"} → {leg.providerService.arrivalTime??"Arrival time unavailable"}</p>}{leg.providerService && <p className="mt-1 text-[10px] font-semibold leading-4 text-[#a85a22]">Station/stop transfer not verified. Confirm the first/last-mile connection before relying on this itinerary.</p>}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#45645b]"><input type="checkbox" checked={leg.enabled} onChange={e=>updateTransportLeg(leg.id,{enabled:e.target.checked})} className="h-4 w-4 accent-[#123a35]"/> Include</label>
                        {transportLegs.length>1&&<button type="button" onClick={()=>setTransportLegs(legs=>legs.filter(item=>item.id!==leg.id))} className="text-xs font-semibold text-[#b44b3e] hover:underline">Remove</button>}
                      </div>
                    </div>
                    <div className="mt-4 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-xl bg-[#f6f8f4] px-3 py-3">
                      <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-wider text-[#87958f]">From</p><p className="mt-1 truncate text-sm font-bold text-[#123a35]">{leg.origin||"Add origin"}</p></div>
                      <ArrowRight className="h-4 w-4 text-[#a0afa6]"/>
                      <div className="min-w-0 text-right"><p className="text-[9px] font-bold uppercase tracking-wider text-[#87958f]">To</p><p className="mt-1 truncate text-sm font-bold text-[#123a35]">{leg.destination||"Add destination"}</p></div>
                    </div>
                    <details className="group mt-3">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg py-2 text-xs font-bold text-[#45645b] marker:content-none hover:text-[#d45d1b]"><span>Edit segment details</span><span className="text-base leading-none transition group-open:rotate-45">+</span></summary>
                      <div className="grid gap-3 border-t border-[#123a35]/10 pt-4 sm:grid-cols-2">
                        <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-[#45645b]">From<input value={leg.origin} onChange={e=>updateTransportLeg(leg.id,{origin:e.target.value})} placeholder="Origin" className="min-w-0 rounded-lg border border-[#123a35]/15 bg-white px-3 py-2.5 text-sm font-medium text-[#123a35]"/></label>
                        <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-[#45645b]">To<input value={leg.destination} onChange={e=>updateTransportLeg(leg.id,{destination:e.target.value})} placeholder="Destination" className="min-w-0 rounded-lg border border-[#123a35]/15 bg-white px-3 py-2.5 text-sm font-medium text-[#123a35]"/></label>
                        <div className="grid min-w-0 gap-1.5 text-xs font-semibold text-[#45645b]"><span>Transport mode</span><Select value={leg.mode} onValueChange={value=>updateTransportLeg(leg.id,{mode:value as TransportMode})}><SelectTrigger className="h-11 w-full rounded-xl border-[#123a35]/15 bg-white px-3 text-sm font-medium text-[#123a35] shadow-none"><SelectValue placeholder="Choose transport"/></SelectTrigger><SelectContent className="z-[1300] rounded-xl bg-white text-[#123a35] shadow-xl"><SelectItem value="unverified">Not decided</SelectItem><SelectItem value="flight">Flight</SelectItem><SelectItem value="train">Train</SelectItem><SelectItem value="bus">Bus</SelectItem><SelectItem value="car">Car / taxi</SelectItem><SelectItem value="ferry">Ferry</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select></div>
                        <DateField label="Travel date" value={leg.travelDate} min={draft.startDate} onChange={value=>{setRouteResearch(null);updateTransportLeg(leg.id,{travelDate:value});}}/>
                        <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-[#45645b] sm:col-span-2">Estimated cost ({draft.currency})<input type="number" min="0" value={leg.unitCost||""} onChange={e=>updateTransportLeg(leg.id,{unitCost:Math.max(0,Number(e.target.value)||0)})} placeholder="Enter your estimate" className="rounded-lg border border-[#123a35]/15 bg-white px-3 py-2.5 text-sm font-medium text-[#123a35]"/></label>
                      </div>
                      <p className="mt-3 text-[11px] leading-5 text-[#87958f]">Traveller-entered estimate only. Not a live fare or availability result.</p>
                    </details>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#123a35]/8 pt-3 text-xs"><span className="inline-flex items-center gap-1.5 text-[#71857e]"><CalendarDays className="h-3.5 w-3.5"/>{dateLabel}</span><strong className="tabular-nums text-[#123a35]">{leg.unitCost>0?money(leg.unitCost,draft.currency):"Cost not added"}</strong></div>
                  </article>;
                })}
              </div>
              <section aria-live="polite" className={transportPlanReadiness.status === "ready_with_notes" ? "mt-4 rounded-xl border border-[#b8d6c3] bg-[#f0f7f1] px-3.5 py-3" : "mt-4 rounded-xl border border-[#e6a24b]/35 bg-[#fff7e8] px-3.5 py-3"}>
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-extrabold text-[#123a35]">Journey readiness</p><span className="rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-bold text-[#45645b]">{transportPlanReadiness.status === "not_started" ? "Not started" : transportPlanReadiness.status === "ready_with_notes" ? "No flagged gaps" : "Needs review"}</span></div>
                <p className="mt-1.5 text-[11px] leading-5 text-[#71857e]">{transportPlanReadiness.enabledSegments} enabled · {transportPlanReadiness.providerSegments} provider service{transportPlanReadiness.providerSegments === 1 ? "" : "s"} · {transportPlanReadiness.manualSegments} manually entered</p>
                {transportPlanReadiness.issues.length > 0 ? <ul className="mt-2 space-y-1.5">{transportPlanReadiness.issues.map((issue,index)=><li key={index} className="text-[11px] leading-5 text-[#8a5719]">• {issue}</li>)}</ul> : <p className="mt-2 text-[11px] leading-5 text-[#45645b]">Enabled segments connect in sequence and have a transport mode and entered cost. Manual segments are not provider-verified; this is a planning check, not confirmation of live service or bookability.</p>}
              </section>
              <div className="mt-4 flex items-center justify-between text-sm"><span className="font-semibold text-[#71857e]">Priced transport subtotal</span><strong className="text-[#123a35]">{money(transportTotal,draft.currency)}</strong></div>
              {transportCostCoverage.unpricedSegments > 0 && <p role="status" className="mt-2 rounded-xl border border-[#e6a24b]/35 bg-[#fff7e8] px-3 py-2.5 text-xs leading-5 text-[#8a5719]">{transportCostCoverage.pricedSegments} of {transportCostCoverage.enabledSegments} enabled segments have a cost entered. {transportCostCoverage.unpricedSegments} {transportCostCoverage.unpricedSegments===1?"segment is":"segments are"} excluded from this subtotal and the transport budget. Add estimates in each segment to complete your budget.</p>}
              {transportCostCoverage.enabledSegments > 0 && transportCostCoverage.unpricedSegments === 0 && <p className="mt-2 text-xs text-[#71857e]">All enabled segments have traveller-entered costs. This is still an estimate, not a live fare quote.</p>}
              <div className="mt-7 border-t border-[#123a35]/10 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[.15em] text-[#e6651b]">Route intelligence</p><h3 className="mt-1 font-display text-xl">Research this route</h3><p className="mt-1 text-xs leading-5 text-[#71857e]">Research available road estimates, published train and bus services, and flight options for your selected route and date. Add a suitable result to your journey segments.</p></div><button type="button" disabled={researching||!draft.startLocationPoint||!draft.destinationLocation} onClick={runRouteResearch} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#123a35] px-4 py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45">{researching?"Researching sources…":"Research route"} <ArrowRight className="h-4 w-4"/></button></div>
                {(!draft.startLocationPoint||!draft.destinationLocation)&&<p className="mt-3 text-xs text-[#9a6a35]">Select both endpoints from the location suggestions to enable route research.</p>}
                {researching&&routeResearch&&<p className="mt-3 text-xs text-[#71857e]">Showing your previous route research while providers refresh.</p>}
                {showingStaleResearch&&routeResearch&&<div role="status" className="mt-3 rounded-xl border border-[#e6a24b]/35 bg-[#fff7e8] p-3"><p className="text-xs font-extrabold text-[#8a5719]">Previous research · not freshly verified</p><p className="mt-1 text-[11px] leading-5 text-[#9a6a35]">These results are from an earlier search and may have changed. We’ll replace this snapshot when the current route lookup completes. Check provider dates before relying on schedules or fares.</p></div>}
                {researching&&<div role="status" aria-live="polite" className="mt-5 overflow-hidden rounded-2xl border border-[#123a35]/10 bg-white p-4 shadow-[0_12px_36px_rgba(18,58,53,0.06)]"><div className="flex items-center gap-3"><span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eef3ed]"><span className="absolute h-6 w-6 animate-ping rounded-full bg-[#e6651b]/15"/><Compass className="relative h-5 w-5 text-[#123a35]"/></span><div className="min-w-0 flex-1"><p className="text-sm font-extrabold text-[#123a35]">Building your route picture</p><p className="mt-0.5 text-xs leading-5 text-[#71857e]">Checking road, rail, flight and public transport sources independently. Results appear as each check completes.</p></div><span className="h-2 w-2 animate-pulse rounded-full bg-[#e6651b]"/></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#eef3ed]"><div className="h-full w-2/5 animate-pulse rounded-full bg-[#e6651b]"/></div></div>}{researchError&&<p role="alert" className="mt-3 rounded-lg bg-[#fff0e5] p-3 text-xs leading-5 text-[#a84b19]">{researchError}</p>}
                {routeResearch&&<div className="mt-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-bold">{routeResearch.origin} <span className="px-1 text-[#e6651b]">→</span> {routeResearch.destination}</p><span className="text-[10px] text-[#87958f]">Checked {new Date(routeResearch.retrievedAt).toLocaleString()}</span></div>
                  <section className="rounded-2xl border border-[#123a35]/10 bg-white p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-[.15em] text-[#e6651b]">All ways to get there</p><h3 className="mt-1 font-display text-xl">Transport options for this journey</h3></div><span className="rounded-full bg-[#eef3ed] px-3 py-1.5 text-[10px] font-bold text-[#45645b]">Selected travel date</span></div>
                    <div className="mt-5 space-y-5">
                      {([{key:"Flights",title:"Air connections",description:"Airports and flight services for this route.",icon:Plane},{key:"Trains",title:"Rail connections",description:"Train services and reachable railway gateways.",icon:TrainFront},{key:"Buses",title:"Bus connections",description:"Published public timetable evidence.",icon:BusFront},{key:"Car",title:"Road connections",description:"Direct driving and verified ground transfers.",icon:CarFront}] as const).map(group=>{const item=modeComparison.find(result=>result.mode===group.key);const Icon=group.icon;if((group.key==="Trains"||group.key==="Buses") && isInternationalRoute(routeResearch.origin,routeResearch.destination)) return null;if(!item)return null;return <section key={group.key} className="overflow-hidden rounded-2xl border border-[#123a35]/10 bg-white shadow-[0_8px_28px_rgba(18,58,53,0.045)]">
                        <div className="flex items-center gap-3 border-b border-[#123a35]/8 bg-[#f7f9f5] px-4 py-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-[#45645b]"><Icon className="h-5 w-5"/></span><div className="min-w-0 flex-1"><h4 className="text-sm font-extrabold text-[#123a35]">{group.title}</h4><p className="text-[10px] text-[#87958f]">{group.description}</p></div><span className="rounded-full bg-white px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-[#45645b]">{item.status.replaceAll("_"," ")}</span></div>
                        <div className="p-4"><p className="text-lg font-black leading-snug text-[#123a35]">{item.headline}</p><p className="mt-1 text-xs leading-5 text-[#71857e]">{item.detail}</p>{item.status==="available"||item.status==="estimated"?<button type="button" onClick={()=>addResearchModeToJourney(item.mode)} className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-[#123a35] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1d514a]">Add {group.key.toLowerCase()} to journey <ArrowRight className="ml-2 h-3.5 w-3.5"/></button>:<p className="mt-3 text-[10px] text-[#87958f]">This provider did not return a selectable service. Check the indirect gateway results below before ruling out this mode.</p>}</div>
                      </section>})}
                    </div>
                    {journeyOptions && journeyOptions.options.length > 0 && <section className="mt-6 rounded-2xl border border-[#e6651b]/20 bg-[#fffaf5] p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div><p className="text-[10px] font-black uppercase tracking-[.15em] text-[#e6651b]">TripsForge journey intelligence</p><h3 className="mt-1 text-lg font-black">Ranked journey options</h3><p className="mt-1 text-xs text-[#71857e]">Compared from provider results and road estimates for your selected route.</p></div>
                        <span className="rounded-full bg-white px-3 py-1.5 text-[10px] font-bold text-[#45645b]">{journeyOptions.options.length} options</span>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">{([{value:"balanced",label:"Best balance"},{value:"cheapest",label:"Cheapest"},{value:"fastest",label:"Fastest"},{value:"fewest_transfers",label:"Fewest changes"}] as const).map(item=><button key={item.value} type="button" onClick={()=>{setJourneyPriority(item.value);setJourneyOptions(createJourneyOptions({research:routeResearch!,flights:journeySources?.flights,buses:journeySources?.buses,priority:item.value}));}} className={`rounded-full border px-3 py-2 text-[11px] font-bold ${journeyPriority===item.value?"border-[#123a35] bg-[#123a35] text-white":"border-[#123a35]/15 bg-white text-[#45645b]"}`}>{item.label}</button>)}</div>
                      {journeyOptions.options.length ? <div className="mt-4 space-y-3">{journeyOptions.options.slice(0,3).map((option,index)=><article key={option.id} className="rounded-xl border border-[#123a35]/10 bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-extrabold">Option {index+1} · {option.legs.map(leg=>leg.mode==="car"?"Car":leg.mode.charAt(0).toUpperCase()+leg.mode.slice(1)).join(" + ")}</p><span className="rounded-full bg-[#eef3ed] px-2.5 py-1 text-[9px] font-bold uppercase text-[#45645b]">{option.connectionStatus==="direct"?(option.legs.every(leg=>leg.evidence!=="route_estimate")?"Direct provider option":"Route estimate"):"Connection time checked"}</span></div>
                        <p className="mt-2 text-sm font-bold">{option.legs.map(leg=>leg.fromLabel).at(0)} <span className="text-[#e6651b]">→</span> {option.legs.at(-1)?.toLabel}</p>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#71857e]"><span>{option.durationMinutes!==undefined?`${Math.floor(option.durationMinutes/60)}h ${option.durationMinutes%60}m`:"Duration not supplied"}</span><span>{option.price!==undefined&&option.currency?new Intl.NumberFormat(undefined,{style:"currency",currency:option.currency,maximumFractionDigits:0}).format(option.price):"Fare not supplied"}</span></div>
                        <p className="mt-2 text-[10px] leading-5 text-[#87958f]">Evidence-backed result. This is a comparison, not a booking or availability guarantee.</p>
                      </article>)}</div> : <p className="mt-4 rounded-lg bg-white p-3 text-xs text-[#71857e]">No complete options could be built from the returned provider evidence. This is not proof that no transport service exists.</p>}
                      <p className="mt-3 text-[10px] leading-5 text-[#87958f]">Transfers between different services are not suggested unless exact shared station or terminal identifiers and reliable time-zone-aware schedules are available. Missing data is never guessed.</p>
                    </section>}
                    {gatewayResearchState === "searching" && <div role="status" aria-live="polite" className="mt-5 rounded-xl border border-[#123a35]/10 bg-white p-4"><p className="text-sm font-bold">Checking indirect gateways…</p><p className="mt-1 text-xs leading-5 text-[#71857e]">Searching nearby airports, rail stations and bus terminals, then checking provider services and road access separately.</p></div>}
                    {gatewayResearchState === "unavailable" && <div role="alert" className="mt-5 rounded-xl border border-[#b44b3e]/20 bg-[#fff4f0] p-4"><p className="text-sm font-bold text-[#9d4338]">Indirect gateway research could not complete</p><p className="mt-1 text-xs leading-5 text-[#8d625b]">{gatewayResearchError || "The gateway provider request failed. Direct transport results above remain available."}</p></div>}
                    {gatewayResearchState === "complete" && gatewayJourneyResearch && (() => {
                      const candidates = Array.isArray(gatewayJourneyResearch.candidates) ? gatewayJourneyResearch.candidates : [];
                      const networkOptions = Array.isArray(gatewayJourneyResearch.legNetwork?.connectionOptions) ? gatewayJourneyResearch.legNetwork.connectionOptions : [];
                      const checkedPairs = Number(gatewayJourneyResearch.searchedGatewayPairs ?? 0);
                      const providerChecks = Array.isArray(gatewayJourneyResearch.providerChecks) ? gatewayJourneyResearch.providerChecks : [];
                      const flightChecks = providerChecks.filter((check:any)=>check.mode==="flight");
                      const endpointAccess = gatewayJourneyResearch.endpointAccess;
                      const formatRouteTime = (value:any) => {
                        if (typeof value !== "string" || !value) return "Time not provided";
                        const parsed = new Date(value);
                        return Number.isFinite(parsed.getTime()) ? parsed.toLocaleString(undefined,{weekday:"short",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"}) : value;
                      };
                      if (gatewayJourneyResearch.researchStatus === "deadline_exceeded") return <section className="mt-6 rounded-2xl border border-[#e6651b]/20 bg-[#fffaf5] p-5"><p className="text-[10px] font-black uppercase tracking-[.14em] text-[#e6651b]">Route research paused</p><h3 className="mt-1 text-lg font-extrabold text-[#123a35]">Connecting route search reached its time limit</h3><p className="mt-2 text-sm leading-6 text-[#71857e]">The map or timetable providers did not return a complete gateway picture within 15 seconds. No service is marked unavailable because of this timeout. Your direct results remain available; retry gateway research to continue.</p><button type="button" onClick={()=>void runRouteResearch()} className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[#123a35] px-4 py-2 text-xs font-bold text-white">Retry route research <ArrowRight className="ml-2 h-3.5 w-3.5"/></button></section>;
                      return <section className="mt-6 rounded-2xl border border-[#123a35]/10 bg-[#f7f9f5] p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div><p className="text-[10px] font-black uppercase tracking-[.15em] text-[#e6651b]">Route intelligence</p><h3 className="mt-1 text-lg font-black text-[#123a35]">Airport services and verified connections</h3><p className="mt-1 max-w-xl text-xs leading-5 text-[#71857e]">Gateway-to-gateway legs are assembled into timed itineraries above. This section shows only provider-backed services for the selected endpoints.</p></div>
                          <span className="rounded-full bg-white px-3 py-1.5 text-[10px] font-bold text-[#45645b]">{networkOptions.length} timed itineraries · {candidates.length} endpoint services</span>
                        </div>
                        {endpointAccess && <section className="mt-4 grid gap-3 sm:grid-cols-2">
                          {[{label:"Start of journey",place:draft.startLocation,access:endpointAccess.origin},{label:"Arrival access",place:draft.destination,access:endpointAccess.destination}].map((item:any,index:number)=>{
                            const road=item.access?.road;
                            const gateway=item.access?.gateway;
                            const found=road?.status==="route_found";
                            return <article key={item.label} className="rounded-2xl border border-[#123a35]/10 bg-white p-4">
                              <p className="text-[10px] font-black uppercase tracking-[.14em] text-[#e6651b]">{item.label}</p>
                              <h4 className="mt-1 text-sm font-extrabold text-[#123a35]">{item.place} <span className="text-[#e6651b]">→</span> {gateway?.name ?? "Nearest scheduled airport not identified"}</h4>
                              {found ? <p className="mt-2 text-xs leading-5 text-[#71857e]">{road.distanceKm} km by road · {Math.floor((road.durationMinutes??0)/60)}h {(road.durationMinutes??0)%60}m estimated. Road fare not provided.</p> : <p className="mt-2 text-xs leading-5 text-[#9a6a35]">Local road access to a suitable airport could not be verified. No distance or transfer is assumed.</p>}
                              {gateway?.iataCode && <p className="mt-2 text-[10px] font-bold text-[#45645b]">Airport code: {gateway.iataCode} · {gateway.distanceKm} km straight-line from selected place</p>}
                              {item.access?.transit?.coverage === "arrival_date_pending" && <p className="mt-3 rounded-lg border border-[#e9d9bf] bg-[#fff8ed] p-3 text-[11px] leading-5 text-[#85633a]">Onward rail and bus timetables are pending a selected flight's actual local arrival date. The departure date is not used as a substitute.</p>}
                              {item.access?.transit?.coverage === "not_supported" && <p className="mt-3 rounded-lg border border-[#dce5dc] bg-[#f7f9f5] p-3 text-[11px] leading-5 text-[#71857e]">Connected local rail and public-bus timetable providers currently cover India only. This is a data coverage limitation, not evidence that services do not operate here.</p>}
                              {item.access?.transit?.coverage === "india_provider" && <details className="mt-3 rounded-xl bg-[#f7f9f5] p-3">
                                <summary className="cursor-pointer text-[11px] font-extrabold text-[#123a35]">Check local rail and bus to {item.access.transit.gatewayName??"gateway area"}</summary>
                                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                  <div className="rounded-lg bg-white p-3"><p className="text-[10px] font-black uppercase tracking-[.1em] text-[#e6651b]">Rail</p>
                                    {item.access.transit.rail?.status==="offers_found" ? <div className="mt-2 space-y-2">{item.access.transit.rail.trains.slice(0,2).map((train:any,index:number)=><div key={train.trainNumber??index}><p className="text-[11px] font-bold text-[#123a35]">{train.trainNumber} · {train.trainName}</p><p className="mt-1 text-[10px] text-[#71857e]">{train.departureTime??"Departure n/a"} → {train.arrivalTime??"Arrival n/a"}</p></div>)}</div> : <p className="mt-2 text-[10px] leading-4 text-[#71857e]">{item.access.transit.rail?.message??"No matching rail timetable returned. This does not prove trains do not operate."}</p>}
                                  </div>
                                  <div className="rounded-lg bg-white p-3"><p className="text-[10px] font-black uppercase tracking-[.1em] text-[#e6651b]">Public bus</p>
                                    {item.access.transit.bus?.status==="offers_found" ? <div className="mt-2 space-y-2">{item.access.transit.bus.offers.slice(0,2).map((bus:any,index:number)=><div key={bus.route??index}><p className="text-[11px] font-bold text-[#123a35]">{bus.route} · {bus.headsign}</p><p className="mt-1 text-[10px] text-[#71857e]">{bus.departureTime??"Departure n/a"} → {bus.arrivalTime??"Arrival n/a"}</p><p className="mt-1 text-[10px] text-[#87958f]">{bus.fromStop??"Stop n/a"} → {bus.toStop??"Stop n/a"}</p></div>)}</div> : <p className="mt-2 text-[10px] leading-4 text-[#71857e]">{item.access.transit.bus?.message??"No matching published bus timetable returned."}</p>}
                                  </div>
                                </div>
                                <p className="mt-3 text-[10px] leading-4 text-[#9a6a35]">{item.access.transit.note}</p>
                              </details>}
                              {item.access?.transit?.coverage === "arrival_date_pending" && <p className="mt-3 rounded-lg bg-[#fff7ef] p-3 text-[10px] leading-4 text-[#a85a22]">Onward rail and bus timetables need the selected flight's arrival date and airport. They are not searched against the departure date.</p>}
                            </article>;
                          })}
                        </section>}
                        {networkOptions.length > 0 && <section className="mt-5">
                          <div className="mb-3"><p className="text-[10px] font-black uppercase tracking-[.14em] text-[#e6651b]">Flight itinerary builder</p><h3 className="mt-1 text-base font-extrabold text-[#123a35]">Timed flight connections</h3><p className="mt-1 text-xs leading-5 text-[#71857e]">Legs are joined only when airport identifiers and provider times support the connection.</p></div>
                          <div className="space-y-3">{networkOptions.slice(0,4).map((option:any,optionIndex:number)=>{
                            const legs=Array.isArray(option.legs)?option.legs:[];
                            const originCode=String(legs[0]?.fromNode??"").split(":").at(-1);
                            const destinationCode=String(legs[legs.length-1]?.toNode??"").split(":").at(-1);
                            const originAccess=endpointAccess?.origin?.airports?.find((item:any)=>item.gateway?.iataCode===originCode);
                            const destinationAccess=endpointAccess?.destination?.airports?.find((item:any)=>item.gateway?.iataCode===destinationCode);
                            const priced=option.priceComparable&&Number.isFinite(Number(option.price))&&option.currency;
                            const onwardAccess=onwardAccessByOption[String(option.id??"")];
                            const onwardLoading=onwardAccessLoading===String(option.id??"");
                            return <article key={option.id??optionIndex} className="overflow-hidden rounded-2xl border border-[#123a35]/10 bg-white">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#123a35]/8 px-4 py-3">
                                <div><p className="text-[10px] font-black uppercase tracking-[.12em] text-[#e6651b]">{option.connectionStatus==="direct"?"Nonstop itinerary":"Connection times checked"}</p><h4 className="mt-1 text-sm font-extrabold text-[#123a35]">{legs[0]?.fromLabel??"Origin airport"} <span className="text-[#e6651b]">→</span> {legs[legs.length-1]?.toLabel??"Destination airport"}</h4></div>
                                <span className="rounded-full bg-[#edf3ed] px-3 py-1.5 text-[10px] font-bold text-[#45645b]">{option.transferCount} transfer{option.transferCount===1?"":"s"}</span>
                              </div>
                              <div className="grid gap-2 bg-[#f7f9f5] px-4 py-3 sm:grid-cols-2">
                                <div className="rounded-xl bg-white p-3"><p className="text-[9px] font-black uppercase tracking-[.12em] text-[#e6651b]">Departure access</p><p className="mt-1 text-[11px] font-bold text-[#123a35]">{draft.startLocation} → {originAccess?.gateway?.name??"Airport access not matched"}</p><p className="mt-1 text-[10px] leading-4 text-[#71857e]">{originAccess?.road?.status==="route_found"?originAccess.road.distanceKm+" km road · "+Math.floor((originAccess.road.durationMinutes??0)/60)+"h "+(originAccess.road.durationMinutes??0)%60+"m estimated":"Ground access not confirmed"}</p></div>
                                <div className="rounded-xl bg-white p-3"><p className="text-[9px] font-black uppercase tracking-[.12em] text-[#e6651b]">Arrival access</p><p className="mt-1 text-[11px] font-bold text-[#123a35]">{destinationAccess?.gateway?.name??"Airport access not matched"} → {draft.destination}</p><p className="mt-1 text-[10px] leading-4 text-[#71857e]">{destinationAccess?.road?.status==="route_found"?destinationAccess.road.distanceKm+" km road · "+Math.floor((destinationAccess.road.durationMinutes??0)/60)+"h "+(destinationAccess.road.durationMinutes??0)%60+"m estimated":"Ground access not confirmed"}</p></div>
                              </div>
                              <div className="space-y-0 px-4 py-2">{legs.map((leg:any,legIndex:number)=>{
                                const previous=legs[legIndex-1];
                                const gap=previous?.arrivalAt&&leg.departureAt?Math.round((Date.parse(leg.departureAt)-Date.parse(previous.arrivalAt))/60000):NaN;
                                return <div key={leg.id??legIndex} className="relative py-3">
                                  {legIndex>0&&<div className="mb-2 rounded-lg bg-[#fff7ef] px-3 py-2 text-[10px] font-bold text-[#a85a22]">{Number.isFinite(gap)&&gap>=0?Math.floor(gap/60)+"h "+gap%60+"m connection at "+leg.fromLabel:"Connection time unavailable"}</div>}
                                  <div className="flex items-start gap-3"><span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#edf3ed] text-[#45645b]"><Plane className="h-4 w-4"/></span><div className="min-w-0 flex-1"><p className="text-xs font-extrabold text-[#123a35]">{leg.fromLabel} <span className="text-[#e6651b]">→</span> {leg.toLabel}</p><p className="mt-1 text-[11px] leading-5 text-[#71857e]">{formatRouteTime(leg.departureAt)} <span className="text-[#e6651b]">→</span> {formatRouteTime(leg.arrivalAt)}</p><p className="mt-1 text-[10px] text-[#87958f]">{leg.provider} · {leg.evidence==="provider_offer"?"Live offer":"Provider schedule"}</p></div></div>
                                </div>;
                              })}</div>
                              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#123a35]/8 bg-[#f7f9f5] px-4 py-3">
                                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#45645b]"><span>{Number.isFinite(option.durationMinutes)?Math.floor(option.durationMinutes/60)+"h "+option.durationMinutes%60+"m total":"Total duration not provided"}</span><span>{priced?money(Number(option.price),String(option.currency)):"Combined fare not comparable"}</span></div>
                                <div className="flex flex-wrap gap-2">
                                  <button type="button" onClick={()=>addNetworkOptionToJourney(option)} className="inline-flex min-h-10 items-center rounded-xl bg-[#123a35] px-4 py-2 text-xs font-bold text-white">{originAccess?.road?.status==="route_found"&&destinationAccess?.road?.status==="route_found"?"Add full itinerary":"Add flight legs only"} <ArrowRight className="ml-2 h-3.5 w-3.5"/></button>
                                  <button type="button" disabled={onwardLoading} onClick={()=>void checkOnwardAccess(option)} className="inline-flex min-h-10 items-center rounded-xl border border-[#123a35]/15 bg-white px-4 py-2 text-xs font-bold text-[#123a35] disabled:opacity-60">{onwardLoading?"Checking onward…":"Check onward rail / bus"}</button>
                                </div>
                              </div>
                              {onwardAccess && <details className="border-t border-[#123a35]/8 px-4 py-3">
                                <summary className="cursor-pointer text-xs font-extrabold text-[#123a35]">Onward transport · local arrival date {onwardAccess.serviceDate??"pending verification"}</summary>
                                {onwardAccess.coverage==="arrival_date_pending" && <p className="mt-2 text-xs leading-5 text-[#9a6a35]">{onwardAccess.note}</p>}
                                {onwardAccess.coverage==="not_supported" && <p className="mt-2 text-xs leading-5 text-[#71857e]">{onwardAccess.note}</p>}
                                {onwardAccess.coverage==="lookup_unavailable" && <p className="mt-2 text-xs leading-5 text-[#9a6a35]">{onwardAccess.note}</p>}
                                {onwardAccess.coverage==="india_provider" && <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                  <div className="rounded-xl bg-[#f7f9f5] p-3"><p className="text-[10px] font-black uppercase tracking-[.1em] text-[#e6651b]">Rail to destination</p>
                                    {onwardAccess.rail?.status==="offers_found"?onwardAccess.rail.trains.slice(0,2).map((train:any,index:number)=><div key={train.trainNumber??index} className="mt-2 rounded-lg bg-white p-2"><p className="text-xs font-bold text-[#123a35]">{train.trainNumber} · {train.trainName}</p><p className="mt-1 text-[10px] text-[#71857e]">{train.departureTime??"Departure n/a"} → {train.arrivalTime??"Arrival n/a"}</p><button type="button" disabled={transportLegs.some(leg=>leg.mode==="train"&&leg.providerService?.serviceDate===onwardAccess.serviceDate&&leg.providerService?.label===`Train ${String(train.trainNumber??"").trim()} · ${String(train.trainName??"Rail service")}`)} onClick={()=>addSelectedOnwardService(option,train,"train")} className="mt-2 rounded-lg bg-[#123a35] px-3 py-2 text-[10px] font-bold text-white disabled:opacity-50">{transportLegs.some(leg=>leg.mode==="train"&&leg.providerService?.serviceDate===onwardAccess.serviceDate&&leg.providerService?.label===`Train ${String(train.trainNumber??"").trim()} · ${String(train.trainName??"Rail service")}`)?"Already added":"Add train to itinerary"}</button></div>):<p className="mt-2 text-[10px] leading-4 text-[#71857e]">{onwardAccess.rail?.message??"No matching rail timetable returned."}</p>}
                                  </div>
                                  <div className="rounded-xl bg-[#f7f9f5] p-3"><p className="text-[10px] font-black uppercase tracking-[.1em] text-[#e6651b]">Public bus</p>
                                    {onwardAccess.bus?.status==="offers_found"?onwardAccess.bus.offers.slice(0,2).map((bus:any,index:number)=><div key={bus.route??index} className="mt-2 rounded-lg bg-white p-2"><p className="text-xs font-bold text-[#123a35]">{bus.route} · {bus.headsign}</p><p className="mt-1 text-[10px] text-[#71857e]">{bus.departureTime??"Departure n/a"} → {bus.arrivalTime??"Arrival n/a"}</p><button type="button" disabled={transportLegs.some(leg=>leg.mode==="bus"&&leg.providerService?.serviceDate===onwardAccess.serviceDate&&leg.providerService?.label===`Public bus ${String(bus.route??"").trim()} · ${String(bus.headsign??"Scheduled service")}`)} onClick={()=>addSelectedOnwardService(option,bus,"bus")} className="mt-2 rounded-lg bg-[#123a35] px-3 py-2 text-[10px] font-bold text-white disabled:opacity-50">{transportLegs.some(leg=>leg.mode==="bus"&&leg.providerService?.serviceDate===onwardAccess.serviceDate&&leg.providerService?.label===`Public bus ${String(bus.route??"").trim()} · ${String(bus.headsign??"Scheduled service")}`)?"Already added":"Add bus to itinerary"}</button></div>):<p className="mt-2 text-[10px] leading-4 text-[#71857e]">{onwardAccess.bus?.message??"No matching published bus timetable returned."}</p>}
                                  </div>
                                  <p className="text-[10px] leading-4 text-[#9a6a35] sm:col-span-2">{onwardAccess.note}</p>
                                </div>}
                              </details>}
                            </article>;
                          })}</div>
                        </section>}
                        {candidates.length > 0 || networkOptions.length > 0 ? <div className="mt-4 space-y-3">{candidates.slice(0,6).map((candidate:any,index:number) => {
                          const services = Array.isArray(candidate.services) ? candidate.services : [];
                          const options = Array.isArray(candidate.serviceOptions) ? candidate.serviceOptions : [];
                          const access = candidate.access ?? {};
                          const accessComplete = access.origin?.status === "route_found" && access.destination?.status === "route_found";
                          const modeLabel = candidate.mode === "flight" ? "Flight" : candidate.mode === "train" ? "Train" : "Public bus";
                          const serviceTitle = (service:any) => candidate.mode === "flight"
                            ? String(service.segments?.map((segment:any)=>[segment.carrier,segment.flightNumber].filter(Boolean).join(" ")).filter(Boolean).join(" · ") || "Flight service")
                            : candidate.mode === "train" ? `Train ${service.trainNumber ?? ""} · ${service.trainName ?? "Service"}`
                            : `Route ${service.route ?? ""} · ${service.headsign ?? "Bus service"}`;
                          const serviceTime = (service:any) => candidate.mode === "flight"
                            ? (service.segments ?? []).map((segment:any)=>`${segment.from ?? "Airport"} ${segment.departure ?? "Departure n/a"} → ${segment.to ?? "Airport"} ${segment.arrival ?? "Arrival n/a"}`).join(" · ")
                            : `${service.departureTime ?? "Departure n/a"} → ${service.arrivalTime ?? "Arrival n/a"}`;
                          return <article key={candidate.originGateway?.id + "-" + candidate.destinationGateway?.id + "-" + candidate.mode + "-" + index} className="overflow-hidden rounded-2xl border border-[#123a35]/10 bg-white">
                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#123a35]/8 px-4 py-3">
                              <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-[#87958f]">{modeLabel} · Published service data</p><h4 className="mt-1 text-sm font-extrabold leading-5 text-[#123a35]">{candidate.originGateway?.name} <span className="text-[#e6651b]">→</span> {candidate.destinationGateway?.name}</h4></div>
                              <span className="rounded-full bg-[#e8eee7] px-2.5 py-1 text-[9px] font-bold uppercase text-[#31584e]">Service data found</span>
                            </div>
                            <div className="space-y-2 p-3 sm:p-4">{services.slice(0,3).map((service:any,serviceIndex:number) => {
                              const amountKnown = service.amount !== undefined && service.amount !== null && service.amount !== "" && Number.isFinite(Number(service.amount)) && Boolean(service.currency);
                              const fare = amountKnown ? new Intl.NumberFormat(undefined,{style:"currency",currency:String(service.currency),maximumFractionDigits:0}).format(Number(service.amount)) : "Fare not provided";
                              const duration = Number(service.totalDurationMinutes ?? service.durationMinutes);
                              return <div key={service.id ?? service.trainNumber ?? service.route ?? serviceIndex} className="rounded-xl bg-[#f7f9f5] p-3">
                                <p className="text-xs font-bold text-[#123a35]">{serviceTitle(service)}</p>
                                <p className="mt-1 text-xs tabular-nums text-[#45645b]">{serviceTime(service)}</p>
                                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-[#71857e]"><span>{Number.isFinite(duration) && duration > 0 ? `${Math.floor(duration/60)}h ${duration%60}m` : "Duration not provided"}</span><span>{fare}</span>{candidate.mode==="flight" && Array.isArray(service.segments) && <span>{service.segments.length} flight segment{service.segments.length===1?"":"s"}</span>}</div>
                              </div>;
                            })}</div>
                            <div className="border-t border-[#123a35]/8 px-4 py-3">
                              {accessComplete ? <p className="text-[10px] leading-5 text-[#71857e]">Verified local road access: {access.origin.distanceKm} km from your departure point and {access.destination.distanceKm} km to your destination. Times are estimates; road fares are not provided.</p> : <p className="text-[10px] leading-5 text-[#9a6a35]">Local road access is not confirmed. This provider result is shown as a service lead, not a complete door-to-door itinerary.</p>}
                              {accessComplete && options.length > 0 && <button type="button" onClick={()=>addGatewayOptionToJourney(candidate,options[0])} className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-[#123a35] px-4 py-2 text-xs font-bold text-white">Add flight and local access <ArrowRight className="ml-2 h-3.5 w-3.5"/></button>}
                            </div>
                          </article>;
                        })}</div> : <div className="mt-4 rounded-xl border border-[#dce5dc] bg-white p-4">
                          <p className="text-sm font-bold text-[#123a35]">No indirect service could be verified for this search</p>
                          <p className="mt-1 text-xs leading-5 text-[#71857e]">We checked {checkedPairs} gateway combinations, but the providers did not return usable service details. These failed checks are not shown as transport options. Direct road and any verified train or flight results remain above.</p>
                          {flightChecks.length > 0 && <div className="mt-3 rounded-lg border border-[#123a35]/10 bg-[#f7f9f5] p-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#45645b]">Flight provider checks</p>
                            <div className="mt-2 space-y-1.5">{flightChecks.slice(0,10).map((check:any,index:number)=>{
                              const outcome = check.providerOutcome==="empty" ? "No offers returned" : check.providerOutcome==="timeout" ? "Timed out" : check.providerOutcome==="provider_error" ? "Provider error" : check.providerOutcome==="not_configured" ? "Not configured" : check.providerOutcome==="unsupported" ? "Unsupported search" : check.providerOutcome==="malformed_response" ? "Invalid provider data" : check.providerOutcome==="results" ? "Offers returned" : check.providerOutcome;
                              return <div key={check.from+"-"+check.to+"-"+check.searchedDate+"-"+index} className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                                <span className="font-semibold text-[#123a35]">{check.from} → {check.to} <span className="font-normal text-[#87958f]">({check.searchedDate})</span></span>
                                <span className="text-[#71857e]">{outcome}</span>
                              </div>;
                            })}</div>
                          </div>}
                        </div>}
                        {networkOptions.length > 0 && <div className="mt-5 rounded-xl border border-[#123a35]/10 bg-white p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-wider text-[#e6651b]">Verified leg network</p><h4 className="mt-1 text-sm font-extrabold text-[#123a35]">Connected flight legs</h4></div><span className="rounded-full bg-[#eef3ed] px-2.5 py-1 text-[10px] font-bold text-[#45645b]">{Number(gatewayJourneyResearch.legNetwork?.legCount ?? 0)} provider legs</span></div>
                          <div className="mt-3 space-y-2">{networkOptions.slice(0,4).map((option:any,index:number)=><article key={option.id ?? index} className="rounded-lg bg-[#f7f9f5] p-3">
                            <p className="text-xs font-bold text-[#123a35]">{option.legs?.map((leg:any)=>leg.fromLabel).at(0)} <span className="text-[#e6651b]">→</span> {option.legs?.at(-1)?.toLabel}</p>
                            <p className="mt-1 text-[10px] text-[#71857e]">{option.legs?.map((leg:any)=>String(leg.fromNode).replace("airport:iata:","") + " → " + String(leg.toNode).replace("airport:iata:","")).join(" · ")}</p>
                            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-[#71857e]"><span>{option.transferCount} transfer{option.transferCount===1?"":"s"} · time checked</span><span>{option.durationMinutes!==undefined?Math.floor(option.durationMinutes/60)+"h "+option.durationMinutes%60+"m":"Duration unknown"}</span><span>{option.price!==undefined&&option.currency?new Intl.NumberFormat(undefined,{style:"currency",currency:option.currency,maximumFractionDigits:0}).format(option.price):"Fare not comparable"}</span></div>
                            <p className="mt-2 text-[10px] leading-5 text-[#87958f]">Provider legs joined by exact airport code and schedule. Separate fares may mean separate tickets; verify booking and transfer conditions.</p>
                          </article>)}</div>
                        </div>}
                      </section>;
                    })()}
                  </section>
                  {intelligenceReport&&<div className="rounded-xl border border-[#dce5dc] bg-white p-4"><p className="text-[10px] font-black uppercase tracking-wider text-[#e6651b]">TripsForge assessment · {intelligenceReport.confidence} confidence</p><p className="mt-2 text-sm font-semibold leading-6 text-[#123a35]">{intelligenceReport.summary}</p>{(intelligenceReport.recommendedNextSteps?.length ?? 0)>0&&<div className="mt-4"><p className="text-[10px] font-bold uppercase tracking-wider text-[#87958f]">Recommended next steps</p><ul className="mt-2 space-y-2">{intelligenceReport.recommendedNextSteps.map((step,index)=><li key={index} className="flex gap-2 text-xs leading-5 text-[#637e76]"><span className="font-bold text-[#e6651b]">{index+1}.</span>{step}</li>)}</ul></div>}</div>}
                  {routeResearch.limitations.length>0&&<div><p className="text-[10px] font-bold uppercase tracking-wider text-[#87958f]">What this research cannot confirm</p><ul className="mt-2 space-y-1.5">{routeResearch.limitations.map((item,index)=><li key={index} className="text-[11px] leading-5 text-[#87958f]">• {item}</li>)}</ul></div>}
                </div>}
              </div>
            </div>
            <WebResearchPanel origin={draft.startLocation} destination={draft.destination} travelDate={getTransportResearchDate(transportLegs, draft.startDate)} />
            <div id="trip-budget" className="scroll-mt-6 rounded-2xl border border-[#123a35]/10 bg-[#f5f7f2] p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="font-display text-2xl">Trip budget</h2><p className="mt-1 text-sm text-[#71857e]">Enter a cost per unit. Totals recalculate when prices, traveller counts, rooms or dates change.</p></div>
                <Select value={draft.currency} onValueChange={currency => { patch({ currency }); setBudgetItems(items => items.map(item => ({ ...item, currency }))); }}>
                  <SelectTrigger aria-label="Budget currency" className="h-10 w-[112px] rounded-xl border-[#123a35]/15 bg-white px-3 text-sm font-semibold text-[#123a35] shadow-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[1300] rounded-xl bg-white text-[#123a35] shadow-xl">
                    {["INR","USD","EUR","GBP","AED","SGD","CAD","AUD"].map(currency => <SelectItem key={currency} value={currency}>{currency}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {(["economy","expected","comfort"] as const).map(scenario => <button type="button" key={scenario} onClick={() => setActiveScenario(scenario)} className={`rounded-xl border px-2 py-3 text-sm font-bold capitalize ${activeScenario === scenario ? "border-[#123a35] bg-[#123a35] text-white" : "border-[#123a35]/15 bg-white"}`}>{scenario}</button>)}
              </div>
              <div className="mt-4 rounded-2xl bg-[#123a35] p-4 text-white">
                <p className="text-xs font-bold uppercase tracking-wider text-white/65">Current trip estimate · {activeScenario}</p>
                <p className="mt-1 text-3xl font-black tabular-nums">{money(currentBudget.total, draft.currency)}</p>
                <p className="mt-1 text-sm text-white/70">{money(currentBudget.perPerson, draft.currency)} per traveller · {draft.adults + draft.children + infants} travellers · {Math.max(0, Math.round((new Date(draft.endDate + "T12:00:00").getTime() - new Date(draft.startDate + "T12:00:00").getTime()) / 86400000))} nights</p>
              </div>
              <div className="mt-4 space-y-2">
                {budgetItems.filter(item => item.category !== "transport").map(item => <div key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)_minmax(92px,120px)] items-center gap-2 rounded-xl bg-white p-3">
                  <input type="checkbox" checked={item.enabled} onChange={e => updateBudgetItem(item.id, { enabled: e.target.checked })} aria-label={`Include ${item.label}`} className="h-4 w-4 accent-[#123a35]" />
                  <div className="min-w-0"><p className="truncate text-sm font-bold">{item.label}</p><p className="text-[11px] text-[#87958f]">{item.quantityRule.replaceAll("_"," ")} · traveller estimate</p></div>
                  <label className="grid gap-1 text-[10px] font-bold uppercase text-[#71857e]">Unit price
                    <input type="number" min="0" step="1" value={item.unitCost || ""} placeholder="Add price" onChange={e => updateBudgetItem(item.id, { unitCost: Math.max(0, Number(e.target.value) || 0) })} className="w-full rounded-lg border border-[#123a35]/15 px-2 py-2 text-sm font-semibold text-[#123a35]" />
                  </label>
                </div>)}
              </div>
              <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-[#71857e]">
                <span>Priced category coverage: {currentBudget.pricedCategoryCoverage}%</span>
                <span>{currentBudget.unpricedCategories.length} categories still unpriced</span>
              </div>
              <p className="mt-2 text-xs leading-5 text-[#87958f]">Only entered prices are included, so an empty breakdown can show zero. Per-person items scale with travellers; room items scale with rooms and nights; per-trip items are counted once. These are traveller-entered planning amounts, not live supplier quotes. Live fares, timetables and bookable availability are not connected yet.</p>
            </div>
            <div id="trip-interests" className="scroll-mt-6">
              <h2 className="mb-3 font-display text-2xl">Experiences you care about</h2>
              <div className="flex flex-wrap gap-2">{interests.map(interest => <button type="button" key={interest} onClick={() => toggleInterest(interest)} className={`rounded-full border px-4 py-2.5 text-sm font-semibold ${draft.interests.includes(interest) ? "border-[#e6651b] bg-[#e6651b] text-white" : "border-[#123a35]/15 bg-white text-[#496961]"}`}>{interest}</button>)}</div>
            </div>
            {error && <p role="alert" className="rounded-xl bg-[#fff0e5] p-3 text-sm font-semibold text-[#bd4a10]">{error}</p>}
            <button type="button" onClick={submit} className="flex w-full items-center justify-between rounded-2xl bg-[#123a35] px-5 py-4 font-bold text-white transition hover:bg-[#1d514a]">Continue to itinerary <span className="flex items-center gap-2 text-[#ffbd70]"><Sparkles className="h-4 w-4" /><ArrowRight className="h-4 w-4" /></span></button>
            <p className="text-xs leading-5 text-[#87958f]">This creates a draft itinerary using the current planning engine. Live availability and AI-generated recommendations are not yet connected.</p>
          </section>
          <aside className="space-y-4 lg:sticky lg:top-6">
            <section className="overflow-hidden rounded-[1.7rem] border border-[#123a35]/10 bg-[#123a35] p-5 text-white">
              <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#ffbd70]">TripsForge control tower</p><h2 className="mt-1 font-display text-2xl">Plan readiness</h2></div>
                <div className="grid h-16 w-16 place-items-center rounded-full border-[5px] border-[#ffbd70]/80 text-xl font-black tabular-nums">{readiness.score}<span className="text-[9px] font-bold">/100</span></div></div>
              <p className="mt-3 text-sm font-semibold text-white">{readiness.status}</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-[#ffbd70] transition-all" style={{ width: `${readiness.score}%` }} /></div>
              <div className="mt-4 space-y-2">{readiness.checks.map(check => <div key={check.id} className="flex items-start gap-2 text-xs leading-5"><span className={check.complete ? "text-[#9bd5b2]" : check.severity === "blocker" ? "text-[#ffbd70]" : "text-white/45"}>{check.complete ? "✓" : "○"}</span><span className={check.complete ? "text-white/75" : "text-white"}>{check.label}</span></div>)}</div>
              <div className="mt-4 rounded-xl bg-white/10 p-3"><p className="text-[10px] font-black uppercase tracking-wider text-[#ffbd70]">Next best action</p><p className="mt-1 text-xs leading-5 text-white">{readiness.nextBestAction}</p></div>
              <p className="mt-3 text-[10px] leading-4 text-white/55">{readiness.disclaimer}</p>
            </section>
            <div className="overflow-hidden rounded-[1.7rem] border border-[#123a35]/10 bg-white">
              <div className="border-b border-[#123a35]/10 px-4 py-3 text-sm font-bold">Journey preview</div>
              {hasDestinationPoint ? <MapView initialCenter={destinationPoint!} initialZoom={11} markers={markers} className="h-[300px]" /> : <div className="grid h-[300px] place-items-center bg-[#eaf1ed] p-6 text-center text-sm text-[#71857e]">Select a destination from the suggestions to preview its location.</div>}
              <div className="p-4"><p className="font-display text-2xl">{draft.destination}</p><p className="mt-1 text-sm text-[#71857e]">{draft.adults + draft.children} travellers · {draft.travelStyle} pace</p></div>
            </div>
            <button type="button" onClick={() => navigate("/explore")} className="w-full rounded-xl border border-[#123a35]/15 bg-white px-4 py-3 text-sm font-bold">Change destination</button>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
