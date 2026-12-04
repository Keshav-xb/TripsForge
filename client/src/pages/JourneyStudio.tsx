import { useEffect, useMemo, useRef, useState } from "react";
import { setPageSEO } from "@/lib/seo";
import { useLocation } from "wouter";
import { ArrowRight, CalendarDays, Compass, MapPin, Minus, Plus, Sparkles, Users, Wallet, ArrowUpRight, FileUp } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import LocationSearch from "@/components/LocationSearch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { estimateDestinationBudget, getDestinationBudgetCurrency } from "@/lib/budgetEstimate";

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
 return <div className="grid min-w-0 gap-2"><span className="text-xs font-bold uppercase tracking-[.12em] text-[#71857e]">{label}</span><Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><button type="button" className="flex min-h-[48px] w-full items-center gap-2 border-b border-[#123a35]/20 bg-transparent py-2 text-left transition hover:border-[#e6651b] focus-visible:outline-none"><span className="grid h-7 w-7 shrink-0 place-items-center text-[#a84c1b]"><CalendarDays className="h-5 w-5"/></span><span className="min-w-0 flex-1"><span className="block text-[10px] font-semibold uppercase tracking-wider text-[#87958f]">{label}</span><span className="block truncate text-sm font-bold text-[#123a35]">{selected?selected.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"}):"Choose date"}</span></span><ArrowUpRight className="h-4 w-4 text-[#9aaba4]"/></button></PopoverTrigger><PopoverContent align="start" className="z-[1400] w-[min(21rem,calc(100vw-2rem))] rounded-2xl border-[#123a35]/10 bg-white p-2 shadow-xl"><Calendar mode="single" selected={selected} onSelect={date=>{if(date){onChange(new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10));setOpen(false);}}} disabled={date=>!!minimum&&date<minimum} initialFocus className="mx-auto [--cell-size:2.35rem]"/></PopoverContent></Popover></div>;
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
    ...blankPlan,
    ...plan,
    currency: "USD",
    adults: 1,
    children: 0,
    infants: 0,
    rooms: 1,
    budget: 0,
    destination: routeDestination,
    startLocation: routeOrigin,
    destinationLocation: undefined,
    startLocationPoint: undefined,
    startDate: dateOffset(30),
    endDate: dateOffset(33),
  }));
  const [error, setError] = useState("");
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
  const [infants, setInfants] = useState(0);
  const [rooms, setRooms] = useState(1);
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
  const [activeScenario, setActiveScenario] = useState<"economy" | "expected" | "comfort">("expected");
  const [budgetFx, setBudgetFx] = useState<{ base: string; target: string; rate: number; updatedAt: string } | null>(null);
  const [budgetFxLoading, setBudgetFxLoading] = useState(false);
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
    exchangeRate: budgetFx?.base === getDestinationBudgetCurrency(draft.destination) && budgetFx?.target === draft.currency ? budgetFx.rate : undefined,
  }), [draft.destination, draft.currency, tripNights, draft.adults, draft.children, rooms, budgetFx]);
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
    children: draft.children, infants, rooms, currency: draft.currency, items: effectiveBudgetItems,
  }), [draft.startDate, draft.endDate, draft.adults, draft.children, draft.currency, infants, rooms, effectiveBudgetItems]);
  const currentBudget = budgetScenarios[activeScenario];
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
    <div className="flex min-w-0 items-center justify-between gap-2 py-2">
      <span className="font-semibold">{label}</span>
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(Math.max(minimum, value - 1))} className="grid h-7 w-7 place-items-center rounded-full border border-[#123a35]/15"><Minus className="h-4 w-4" /></button>
        <span className="w-5 text-center font-bold tabular-nums">{value}</span>
        <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(value + 1)} className="grid h-7 w-7 place-items-center rounded-full bg-[#123a35] text-white"><Plus className="h-4 w-4" /></button>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
      <SiteHeader />
      <main className="mx-auto max-w-[1120px] px-5 py-5 sm:py-7 lg:px-10 lg:py-9">
        <section className="relative mb-7 min-h-[300px] overflow-hidden rounded-[28px] bg-[#123a35] text-white sm:min-h-[360px]">
          <img src="https://www.weddingunicorn.com/_next/image?dpl=dpl_74x144Dh4qd8yzwAs6qxNZqqvUs5&q=75&url=%2Ftravel%2Famalfi-coast%2Fhero.jpg&w=3840" alt="Amalfi Coast at golden hour" className="absolute inset-0 h-full w-full object-cover object-center"/>
          <div className="absolute inset-0 bg-gradient-to-r from-[#071d1b]/85 via-[#071d1b]/45 to-[#071d1b]/10"/>
          <div className="relative flex min-h-[300px] flex-col justify-end p-6 sm:min-h-[360px] sm:p-10">
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#ffd19c]">TripsForge · Journey Studio</p>
            <h1 className="mt-3 max-w-2xl font-display text-4xl leading-[.98] tracking-[-.05em] sm:text-6xl">Your next journey, <em>beautifully planned.</em></h1>
            <p className="mt-3 max-w-lg text-sm leading-6 text-white/85 sm:text-base">Bring the route, transport, people and budget together in one considered plan.</p>
            <nav aria-label="Trip planning sections" className="mt-6 flex flex-wrap gap-2 text-xs font-bold">
            <a href="#trip-details" className="rounded-full border border-white/30 bg-white/10 px-3 py-2 text-white hover:bg-white/20"><span className="mr-2 text-[#ffd19c]">01</span>Trip details</a>
            <a href="#transport-plan" className="rounded-full border border-white/30 bg-white/10 px-3 py-2 text-white hover:bg-white/20"><span className="mr-2 text-[#ffd19c]">02</span>Transport</a>
            <a href="#trip-budget" className="rounded-full border border-white/30 bg-white/10 px-3 py-2 text-white hover:bg-white/20"><span className="mr-2 text-[#ffd19c]">03</span>Budget</a>
            <a href="#trip-interests" className="rounded-full border border-white/30 bg-white/10 px-3 py-2 text-white hover:bg-white/20"><span className="mr-2 text-[#ffd19c]">04</span>Experiences</a>
          </nav>
          </div>
        </section>
        <div className="grid items-start gap-5">
          <section className="min-w-0 space-y-8">
            <section id="trip-details" className="scroll-mt-6 rounded-2xl border border-[#123a35]/12 bg-white p-4 sm:p-6">
              <div className="mb-5"><p className="text-[10px] font-black uppercase tracking-[.16em] text-[#e6651b]">01 · Journey essentials</p><h2 className="mt-2 font-display text-2xl sm:text-3xl">Your route</h2><p className="mt-1 text-sm text-[#71857e]">Choose where the journey begins and where it takes you.</p></div>
              <div>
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
            <div>
              <LocationSearch
                label="Destination"
                value={draft.destination}
                placeholder="Search your destination city"
                onChange={value => { setRouteResearch(null); patch({ destination: value, destinationLocation: undefined }); setTransportLegs(legs => legs.map((leg, index) => index === legs.length - 1 ? { ...leg, destination: value } : leg)); }}
                onSelect={location => { setRouteResearch(null); const destinationCurrency = getDestinationBudgetCurrency(location.label); const hasEnteredCosts = budgetItems.some(item => item.unitCost > 0); patch({ destination: location.label, destinationLocation: { lat: location.lat, lng: location.lng }, ...(destinationCurrency && !hasEnteredCosts && !draft.currency ? { currency: destinationCurrency } : {}) });  setTransportLegs(legs => legs.map((leg, index) => index === legs.length - 1 ? { ...leg, destination: location.label } : leg)); }}
              />
              {draft.destinationLocation && <p className="mt-2 text-xs text-[#71857e]">Map location attached · {draft.destinationLocation.lat.toFixed(4)}, {draft.destinationLocation.lng.toFixed(4)}</p>}
            </div>
            <div className="mt-6 border-t border-[#123a35]/10 pt-5"><h2 className="mb-3 font-display text-2xl">Travel dates</h2><div className="grid gap-3 sm:grid-cols-2"><DateField label="Departure" value={draft.startDate} min={dateOffset(0)} onChange={value=>{setRouteResearch(null);patch({startDate:value,...(draft.endDate<value?{endDate:value}:{})});}}/><DateField label="Return" value={draft.endDate} min={draft.startDate||dateOffset(0)} onChange={value=>patch({endDate:value})}/></div></div>
            <div className="mt-6 border-t border-[#123a35]/10 pt-5">
              <h2 className="mb-3 font-display text-2xl">Travellers</h2>
              <div className="grid grid-cols-2 gap-x-5 gap-y-1 sm:grid-cols-4">{counter("Adults", draft.adults, adults => patch({ adults }), 1)}{counter("Children", draft.children, children => patch({ children }), 0)}{counter("Infants", infants, setInfants, 0)}{counter("Rooms", rooms, setRooms, 1)}</div>
            </div>
            </section>
            <section id="transport-plan" className="scroll-mt-6 rounded-2xl border border-[#123a35]/12 bg-white p-4 sm:p-6">
              <section className="overflow-hidden">
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#e6651b]">02 · Transportation</p>
                    <h2 className="mt-2 font-display text-2xl tracking-tight sm:text-3xl">Search transport</h2>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-[#71857e]">Compare available ways to travel between your selected cities.</p>
                    <nav aria-label="Choose transport type" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold">
                      <a className="border-b border-[#a84c1b]/40 pb-1 text-[#a84c1b] hover:border-[#a84c1b]" href={"/flights?" + transportQuery}>Flights</a>
                      <a className="border-b border-[#123a35]/15 pb-1 text-[#45645b] hover:border-[#a84c1b] hover:text-[#a84c1b]" href={"/transport/train?" + transportQuery}>Trains</a>
                      <a className="border-b border-[#123a35]/15 pb-1 text-[#45645b] hover:border-[#a84c1b] hover:text-[#a84c1b]" href={"/transport/car?" + transportQuery}>Road</a>
                      <a className="border-b border-[#123a35]/15 pb-1 text-[#45645b] hover:border-[#a84c1b] hover:text-[#a84c1b]" href={"/transport/bus?" + transportQuery}>Buses</a>
                    </nav>
                  </div>
                  <button type="button" onClick={() => {
                    const query = new URLSearchParams();
                    if (draft.startLocation) query.set("origin", draft.startLocation);
                    if (draft.destination) query.set("destination", draft.destination);
                    if (draft.startDate) { query.set("travelDate", draft.startDate); query.set("departureDate", draft.startDate); }
                    query.set("adults", String(draft.adults));
                    if (draft.startLocationPoint) { query.set("originLat", String(draft.startLocationPoint.lat)); query.set("originLng", String(draft.startLocationPoint.lng)); }
                    if (draft.destinationLocation) { query.set("destinationLat", String(draft.destinationLocation.lat)); query.set("destinationLng", String(draft.destinationLocation.lng)); }
                    navigate("/transport?" + query.toString());
                  }} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#123a35] px-6 py-3 text-sm font-extrabold text-white shadow-[0_8px_22px_rgba(18,58,53,.16)] transition hover:bg-[#1d514a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e6651b] focus-visible:ring-offset-2 sm:w-auto">
                    Search Transport <ArrowRight className="h-4 w-4"/>
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#123a35]/10 pt-3 text-xs">
                  <span className="font-bold text-[#123a35]">{draft.startLocation || "Departure city"}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#e6651b]"/>
                  <span className="font-bold text-[#123a35]">{draft.destination || "Destination"}</span>
                  <span className="text-[#a0afa6]">·</span>
                  <span className="text-[#71857e]">{draft.startDate ? new Date(draft.startDate + "T12:00:00").toLocaleDateString(undefined, {month:"short",day:"numeric",year:"numeric"}) : "Travel date not set"}</span>
                </div>
              </section>
            </section>
            <section id="trip-budget" className="scroll-mt-6 border-y border-[#123a35]/12 py-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#e6651b]">03 · Spending plan</p>
                  <h2 className="mt-2 font-display text-3xl">Trip budget</h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-[#71857e]">A destination-aware estimate you can adjust. All figures are planning estimates, not supplier quotes.</p>
                </div>
                <div className="min-w-[150px] rounded-2xl border border-[#123a35]/12 bg-white px-4 py-3">
                  <span className="block text-[10px] font-bold uppercase tracking-[.12em] text-[#71857e]">Display currency</span>
                  <Select value={draft.currency} onValueChange={async currency => {
                    const previousCurrency = draft.currency;
                    if (currency === previousCurrency) return;
                    const pricedItems = budgetItems.filter(item => item.unitCost > 0);
                    const hasCustomLimit = draft.budget > 0;
                    if (pricedItems.length || hasCustomLimit) {
                      try {
                        const response = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(previousCurrency)}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(5000) });
                        if (!response.ok) throw new Error("Exchange rate unavailable");
                        const data = await response.json() as { result?: string; rates?: Record<string, number> };
                        const rate = data.rates?.[currency];
                        if (data.result !== "success" || !Number.isFinite(rate) || !rate || rate <= 0) throw new Error("Exchange rate unavailable");
                        setBudgetItems(items => items.map(item => ({ ...item, unitCost: Math.round(item.unitCost * rate * 100) / 100, currency })));
                        if (hasCustomLimit) {
                          const convertedLimit = Math.round(draft.budget * rate * 100) / 100;
                          setBudgetInput(String(convertedLimit));
                          patch({ currency, budget: convertedLimit });
                        } else patch({ currency });
                        setBudgetImportMessage(`Custom amounts converted from ${previousCurrency} to ${currency}.`);
                      } catch {
                        setBudgetImportMessage(`Could not convert your custom amounts. They remain in ${previousCurrency}; currency was not changed.`);
                      }
                      return;
                    }
                    patch({ currency });
                    setBudgetItems(items => items.map(item => ({ ...item, currency })));
                    setBudgetImportMessage("");
                  }}>
                    <SelectTrigger aria-label="Budget currency" className="mt-1 h-8 w-full border-0 bg-transparent p-0 text-sm font-bold text-[#123a35] shadow-none"><SelectValue /></SelectTrigger>
                    <SelectContent className="z-[1300] rounded-xl bg-white text-[#123a35] shadow-xl">
                      {["USD","INR","EUR","GBP","AED","SGD","CAD","AUD","JPY","THB","IDR","VND","CHF","ZAR","TRY","NZD"].map(currency => <SelectItem key={currency} value={currency}>{currency}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="mt-5 rounded-2xl bg-[#f2f4ee] p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#71857e]">Detected destination currency</p>
                    <p className="mt-1 text-xl font-semibold">{getDestinationBudgetCurrency(draft.destination) ?? "Not detected"} <span className="text-sm font-normal text-[#71857e]">{draft.destination ? `· ${draft.destination.split(",").slice(-1)[0]?.trim()}` : "· Choose a destination"}</span></p>
                    <p className="mt-1 text-xs text-[#71857e]">Estimates are converted to your selected display currency.</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#71857e]">Estimated total</p>
                    <p className="mt-1 font-display text-3xl tabular-nums">{currentBudget.total > 0 ? money(currentBudget.total, draft.currency) : "Awaiting details"}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#123a35]/10 pt-4">
                  {(["economy","expected","comfort"] as const).map(scenario => <button type="button" key={scenario} onClick={() => setActiveScenario(scenario)} className={`rounded-full px-4 py-2 text-xs font-bold capitalize transition ${activeScenario === scenario ? "bg-[#123a35] text-white" : "border border-[#123a35]/15 bg-white text-[#58736b] hover:border-[#123a35]/40"}`}>{scenario}</button>)}
                </div>
                {currentBudget.total > 0 && <p className="mt-3 text-xs text-[#58736b]">{money(currentBudget.perPerson, draft.currency)} per traveller · {draft.adults + draft.children} paying travellers · {tripNights} nights</p>}
                {modeledBudget.profileFound && <p className="mt-2 text-[11px] leading-5 text-[#71857e]">Includes estimated accommodation, food, activities, local travel, essentials and contingency. Excludes flights, intercity transport, visas and live supplier prices.</p>}
                {modeledBudget.profileFound && budgetFx && budgetFx.base !== budgetFx.target && <p className="mt-1 text-[10px] text-[#87958f]">Converted from {budgetFx.base} at {budgetFx.rate.toFixed(4)} {budgetFx.target} per {budgetFx.base} · rate updated {budgetFx.updatedAt}</p>}
                {!modeledBudget.profileFound && getDestinationBudgetCurrency(draft.destination) && <p className="mt-2 text-xs text-[#a84c1b]">{budgetFxLoading ? "Converting destination costs into your selected currency…" : "A modeled cost profile is not available for this destination yet. You can still add your own costs below."}</p>}
                {!getDestinationBudgetCurrency(draft.destination) && <p className="mt-2 text-xs text-[#71857e]">Choose a destination with a supported local currency, or enter your own expense amounts.</p>}
              </div>
              <details className="mt-5 overflow-hidden rounded-2xl border border-[#123a35]/15 bg-white" open>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 sm:px-5">
                  <span><span className="block text-base font-semibold">Custom Budget</span><span className="mt-1 block text-xs text-[#71857e]">Set your total limit and edit individual expenses</span></span>
                  <span className="text-xs font-bold text-[#a84c1b]">Manage expenses</span>
                </summary>
                <div className="border-t border-[#123a35]/10 px-4 py-4 sm:px-5">
                  <label className="grid gap-2 text-sm font-semibold">Total trip budget ({draft.currency})
                    <input type="number" min="0" step="1" inputMode="decimal" value={budgetInput} placeholder="Set your spending limit" onChange={e => {
                      const value = e.target.value;
                      setBudgetInput(value);
                      patch({ budget: value === "" ? 0 : Math.max(0, Number(value) || 0) });
                    }} className="h-12 w-full rounded-xl border border-[#123a35]/15 bg-[#fffdf8] px-4 text-base font-semibold text-[#123a35]" />
                  </label>
                  {draft.budget > 0 && currentBudget.total > 0 && <p className={`mt-2 text-xs font-semibold ${currentBudget.total > draft.budget ? "text-[#b45309]" : "text-[#28745c]"}`}>{currentBudget.total > draft.budget ? `Estimate is ${money(currentBudget.total - draft.budget, draft.currency)} above your limit.` : `${money(draft.budget - currentBudget.total, draft.currency)} remaining against your limit.`}</p>}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <div><p className="text-sm font-semibold">Expense breakdown</p><p className="mt-1 text-xs text-[#71857e]">Edit an amount to replace its destination estimate.</p></div>
                    <button type="button" onClick={() => budgetImportRef.current?.click()} className="inline-flex items-center gap-2 rounded-full border border-[#123a35]/15 px-3 py-2 text-xs font-bold text-[#a84c1b]"><FileUp className="h-4 w-4"/> Import CSV / JSON</button>
                  </div>
                  <input ref={budgetImportRef} type="file" accept=".csv,.json,application/json,text/csv" className="hidden" onChange={event => void importBudgetFile(event.target.files?.[0])}/>
                  {budgetImportMessage && <p role="status" className="mt-3 text-xs text-[#58736b]">{budgetImportMessage}</p>}
                  <div className="mt-3 divide-y divide-[#123a35]/10 border-y border-[#123a35]/10">
                    {effectiveBudgetItems.filter(item => item.category !== "transport").map(item => <div key={item.id} className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(130px,190px)] sm:items-center sm:gap-4">
                      <div className="min-w-0"><p className="text-sm font-semibold">{item.label}</p><p className="text-[11px] text-[#87958f]">{item.sourceType === "modeled_estimate" ? "Destination model · editable" : item.sourceLabel}</p></div>
                      <label className="grid gap-1 text-[10px] font-semibold text-[#71857e]">Amount ({draft.currency})
                        <input type="number" min="0" step="1" value={item.unitCost || ""} placeholder="Add amount" onChange={e => {
                          const value = Math.max(0, Number(e.target.value) || 0);
                          if (item.id.startsWith("model-")) {
                            const replacement: BudgetCostItem = { ...item, id: item.id.replace("model-", "custom-"), unitCost: value, scenarioUnitCosts: undefined, sourceType: "traveller_input", sourceLabel: "Your custom amount" };
                            setBudgetItems(items => [...items.filter(existing => existing.category !== item.category), replacement]);
                          } else updateBudgetItem(item.id, { unitCost: value });
                        }} className="h-10 w-full rounded-lg border border-[#123a35]/15 bg-[#fffdf8] px-3 text-base font-medium text-[#123a35]"/>
                      </label>
                    </div>)}
                  </div>
                  <div className="mt-3 flex flex-wrap justify-between gap-2 text-[11px] text-[#71857e]"><span>Priced categories: {currentBudget.pricedCategoryCoverage}%</span><span>{currentBudget.unpricedCategories.length} categories still unpriced</span></div>
                  <p className="mt-2 text-[10px] leading-5 text-[#87958f]">These are planning estimates and traveller-entered amounts, not confirmed supplier prices. Transport is included only when you add a priced transport leg.</p>
                </div>
              </details>
            </section>
            <section id="trip-interests" className="scroll-mt-6 rounded-2xl border border-[#123a35]/12 bg-white p-4 sm:p-6">
              <h2 className="mb-3 font-display text-2xl">Experiences you care about</h2>
              <div className="flex flex-wrap gap-2">{interests.map(interest => <button type="button" key={interest} onClick={() => toggleInterest(interest)} className={`rounded-full border px-4 py-2.5 text-sm font-semibold ${draft.interests.includes(interest) ? "border-[#e6651b] bg-[#e6651b] text-white" : "border-[#123a35]/15 bg-white text-[#496961]"}`}>{interest}</button>)}</div>
            </section>
            {error && <p role="alert" className="rounded-xl bg-[#fff0e5] p-3 text-sm font-semibold text-[#bd4a10]">{error}</p>}
            <button type="button" onClick={submit} className="flex w-full items-center justify-between rounded-2xl bg-[#123a35] px-5 py-4 font-bold text-white transition hover:bg-[#1d514a]">Continue to itinerary <ArrowRight className="h-4 w-4 text-[#ffbd70]" /></button>
            <p className="text-xs leading-5 text-[#87958f]">Your itinerary is created from the details and transport you select.</p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
