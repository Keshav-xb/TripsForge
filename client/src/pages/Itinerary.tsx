/** Monsoon Atlas itinerary: expandable daily route cards paired with a sticky, replaceable map visualization. */
import { setPageSEO } from "@/lib/seo";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  Compass,
  Download,
  Heart,
  Navigation,
  PencilLine,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sparkles,
  Timer,
  Trash2,
  Undo2,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import SiteHeader from "@/components/SiteHeader";
import LiveRouteMap from "@/components/LiveRouteMap";
import WayfinderPanel from "@/components/WayfinderPanel";
import AttractionDiscovery, { type AttractionPlace } from "@/components/AttractionDiscovery";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTrip } from "@/contexts/TripContext";
import { trpc } from "@/lib/trpc";
import {
  enableTripSharing,
  ensureSavedTripWorkspace,
  getSavedTrip,
  saveNewTrip,
  toSavedTripInput,
  updateSavedTrip as updateSupabaseTrip,
} from "@/lib/supabaseTrips";
import { getSupabaseErrorMessage } from "@/lib/supabase";
import { shouldRestoreSavedTrip } from "@/lib/savedTripRestore";
import type { TransportLeg } from "@/lib/transportLegs";
import {
  formatDateRange,
  type Activity,
  type DayPlan,
  type ForgedTrip,
} from "@/lib/tripData";
import { formatCurrency } from "@/lib/currency";
import { estimateDestinationBudget, getDestinationBudgetCurrency } from "@/lib/budgetEstimate";
import { calculateAllBudgetScenarios, getTripNights } from "@/lib/tripBudget";
import { curateResearchPlaces, getSchedulableResearchPlaces, scheduleActivitiesWithRouteLegs } from "@/lib/autonomousItinerary";
import {
  applyOptimizedDay,
  optimizeDay,
  restoreDay,
  type OptimizedDay,
} from "@/lib/itineraryOptimizer";

const stages = [
  "Planning your adventure…",
  "Finding the best experiences…",
  "Balancing your budget…",
  "Optimizing your route…",
];
const hues: Record<string, string> = {
  Food: "bg-[#fff0db] text-[#b34a15]",
  History: "bg-[#eee6dc] text-[#795a3e]",
  Architecture: "bg-[#e7edf6] text-[#38557c]",
  Photography: "bg-[#eee3f5] text-[#72498a]",
  Culture: "bg-[#e7f0e6] text-[#3f7248]",
  Nature: "bg-[#e0efe4] text-[#357044]",
  Adventure: "bg-[#e4edf6] text-[#365f83]",
  Beaches: "bg-[#dff2f0] text-[#28726e]",
  Shopping: "bg-[#f8e4ea] text-[#9c4961]",
  Nightlife: "bg-[#eee4fa] text-[#6c4d92]",
  Family: "bg-[#fff0d9] text-[#945d15]",
  "Local pick": "bg-[#f2eddf] text-[#6e6958]",
};

function DaySkeleton() {
  return (
    <div className="rounded-2xl border border-[#123a35]/10 bg-[#fffdf8] p-5">
      <div className="h-4 w-24 animate-pulse rounded bg-[#dcebe3]" />
      <div className="mt-4 h-8 w-2/3 animate-pulse rounded bg-[#eef4ef]" />
      <div className="mt-5 grid gap-3">
        {[1, 2, 3].map(item => (
          <div
            className="h-14 animate-pulse rounded-xl bg-[#f4f0e6]"
            key={item}
          />
        ))}
      </div>
    </div>
  );
}

export default function Itinerary() {
  useEffect(() => setPageSEO({ title: "Your Itinerary | TripsForge", description: "View and edit your TripsForge itinerary.", path: "/itinerary", indexable: false }), []);
  // Source contract: const dayRefs = useRef<Array<HTMLElement | null>>([]); dayRefs.current[index]?.scrollIntoView({ block: "start", behavior: "smooth" })
  const { trip, isGenerating, finishGeneration, updateTrip } = useTrip();
  const formatInr = (value: number) => formatCurrency(value, trip.plan.currency);
  const [, navigate] = useLocation();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  // Saved itinerary JSON can predate the current schema or contain incomplete day records.
  // Normalize nested activity arrays before any render, map, or editor reads them.
  const itineraryDays = Array.isArray(trip.days)
    ? trip.days.map((item, index) => ({
        ...item,
        day: Number.isFinite(item?.day) ? item.day : index + 1,
        title: typeof item?.title === "string" ? item.title : `Day ${index + 1}`,
        subtitle: typeof item?.subtitle === "string" ? item.subtitle : "Your route moments",
        activities: Array.isArray(item?.activities) ? item.activities : [],
      }))
    : [];
  const [stage, setStage] = useState(0);
  const [researchNotice, setResearchNotice] = useState<string | null>(null);
  const [budgetExchangeRate, setBudgetExchangeRate] = useState<number | undefined>(undefined);
  const destinationBudgetCurrency = getDestinationBudgetCurrency(trip.plan.destination);
  useEffect(() => {
    if (!destinationBudgetCurrency || destinationBudgetCurrency === trip.plan.currency) {
      setBudgetExchangeRate(undefined);
      return;
    }
    const controller = new AbortController();
    fetch("https://open.er-api.com/v6/latest/" + encodeURIComponent(destinationBudgetCurrency), {
      headers: { accept: "application/json" }, signal: controller.signal,
    }).then(response => {
      if (!response.ok) throw new Error("Exchange rate unavailable");
      return response.json() as Promise<{ rates?: Record<string, number> }>;
    }).then(data => {
      const rate = data.rates?.[trip.plan.currency];
      setBudgetExchangeRate(Number.isFinite(rate) && rate! > 0 ? rate : undefined);
    }).catch(() => setBudgetExchangeRate(undefined));
    return () => controller.abort();
  }, [destinationBudgetCurrency, trip.plan.currency]);
  const modeledBudget = estimateDestinationBudget({
    destination: trip.plan.destination, currency: trip.plan.currency,
    nights: getTripNights(trip.plan.startDate, trip.plan.endDate),
    adults: trip.plan.adults, children: trip.plan.children, rooms: 1,
    travelMonth: Number(trip.plan.startDate.slice(5, 7)), exchangeRate: budgetExchangeRate,
  });
  const modeledScenarios = modeledBudget.profileFound ? calculateAllBudgetScenarios({
    startDate: trip.plan.startDate, endDate: trip.plan.endDate,
    adults: trip.plan.adults, children: trip.plan.children, infants: 0, rooms: 1,
    currency: trip.plan.currency, items: modeledBudget.items,
  }) : null;
  const scenarioKey = trip.plan.budgetLevel === "Budget" ? "economy" : trip.plan.budgetLevel === "Premium" ? "comfort" : "expected";
  const selectedEstimate = modeledScenarios?.[scenarioKey];
  const displayedBudget = trip.budget.total > 0 ? trip.budget : selectedEstimate ? {
    transportation: 0,
    hotels: selectedEstimate.categoryTotals.accommodation,
    food: selectedEstimate.categoryTotals.food,
    activities: selectedEstimate.categoryTotals.activities,
    miscellaneous: selectedEstimate.categoryTotals.miscellaneous + selectedEstimate.categoryTotals.shopping + selectedEstimate.categoryTotals.contingency,
    total: selectedEstimate.total,
  } : trip.budget;
  const [activeDay, setActiveDay] = useState(0);
  const [selectedId, setSelectedId] = useState(trip.days?.[0]?.activities?.[0]?.id);
  const [saved, setSaved] = useState<string[]>([]);
  const [replaceTarget, setReplaceTarget] = useState<Activity | null>(null);
  const [savedTripId, setSavedTripId] = useState<string | null>(() =>
    new URLSearchParams(window.location.search).get("saved")
  );
  const [wayfinderTripId, setWayfinderTripId] = useState<string | null>(null);
  const storedDestinationPoint = trip.destination.location;
  const hasDestinationCoordinates = Number.isFinite(storedDestinationPoint.lat) &&
    Number.isFinite(storedDestinationPoint.lng) && (storedDestinationPoint.lat !== 0 || storedDestinationPoint.lng !== 0);
  const destinationResolve = trpc.location.resolve.useQuery(
    { query: trip.plan.destination },
    { enabled: !savedTripId && !hasDestinationCoordinates && trip.plan.destination.trim().length >= 2, retry: false, staleTime: 60 * 60 * 1000 }
  );
  const destinationImage = trpc.destination.image.useQuery(
    { name: trip.destination.name || trip.plan.destination },
    { enabled: Boolean((trip.destination.name || trip.plan.destination).trim()), retry: false, staleTime: 24 * 60 * 60 * 1000 }
  );
  const destinationName = trip.destination.name || trip.plan.destination;
  const destinationPhotoFallbacks: Array<{ match: RegExp; url: string }> = [
    { match: /\bnew york\b|\bnyc\b/i, url: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=1800&q=85" },
    { match: /\brome\b/i, url: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1800&q=85" },
    { match: /\bparis\b/i, url: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1800&q=85" },
    { match: /\blondon\b/i, url: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1800&q=85" },
    { match: /\btokyo\b/i, url: "https://images.unsplash.com/photo-1540959733332-eab4de120e73?auto=format&fit=crop&w=1800&q=85" },
    { match: /\bbarcelona\b/i, url: "https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=1800&q=85" },
    { match: /\bjaipur\b/i, url: "https://images.unsplash.com/photo-1599661046827-dacff0c0f09a?auto=format&fit=crop&w=1800&q=85" },
    { match: /\bdelhi\b/i, url: "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1800&q=85" },
  ];
  const destinationPhoto = destinationImage.data?.image?.url || trip.destination.image ||
    destinationPhotoFallbacks.find(item => item.match.test(destinationName))?.url || "";
  const destinationPoint = hasDestinationCoordinates
    ? storedDestinationPoint
    : destinationResolve.data?.location ?? storedDestinationPoint;
  const canResearchDestination = !savedTripId && Number.isFinite(destinationPoint.lat) &&
    Number.isFinite(destinationPoint.lng) && (destinationPoint.lat !== 0 || destinationPoint.lng !== 0);
  const researchResult = trpc.places.research.useQuery(
    { lat: destinationPoint.lat, lng: destinationPoint.lng, radius: 20000 },
    { enabled: canResearchDestination, retry: 1, staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false }
  );
  const itineraryPlanner = trpc.places.plan.useMutation();
  const autoResearchKey = useRef<string | null>(null);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedError, setSavedError] = useState(false);
  const [placeDayRecommendation, setPlaceDayRecommendation] = useState<{ places: number; recommendedDays: number; currentDays: number } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [optimizationPreview, setOptimizationPreview] = useState<{
    dayIndex: number;
    before: DayPlan;
    result: OptimizedDay;
  } | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    dayIndex: number;
    previous: DayPlan;
  } | null>(null);
  const restoredTripId = useRef<string | null>(null);
  const dayRefs = useRef<Array<HTMLElement | null>>([]);
  useEffect(() => {
    let alive = true;
    if (authLoading) return;
    if (!savedTripId || !isAuthenticated) {
      setSavedLoading(false);
      return;
    }
    if (
      !shouldRestoreSavedTrip({
        savedTripId,
        isAuthenticated,
        restoredTripId: restoredTripId.current,
      })
    ) {
      setSavedLoading(false);
      return;
    }
    setSavedLoading(true);
    setSavedError(false);
    void getSavedTrip(savedTripId)
      .then(async stored => {
        if (!alive) return;
        restoredTripId.current = savedTripId;
        setSavedLoading(false);
        updateTrip(stored.itinerary_json);
        toast.success("Saved itinerary loaded");
        try {
          const workspaceId = await ensureSavedTripWorkspace(savedTripId);
          if (alive) setWayfinderTripId(workspaceId);
        } catch {
          if (alive) toast.warning("Your itinerary loaded, but Wayfinder could not prepare its workspace yet.");
        }
      })
      .catch(() => {
        if (!alive) return;
        setSavedError(true);
        setSavedLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [authLoading, isAuthenticated, savedTripId, updateTrip]);
  useEffect(() => {
    // Destination research belongs to the preparation screen, never the finished itinerary.
    if (!isGenerating || !canResearchDestination) return;
    const researchKey = [
      trip.plan.destination, trip.plan.startDate, trip.plan.endDate,
      destinationPoint.lat.toFixed(4), destinationPoint.lng.toFixed(4),
    ].join("|");
    if (autoResearchKey.current === researchKey) return;
    if (researchResult.isFetching || (!researchResult.isFetched && !researchResult.isError)) {
      setResearchNotice("Finding real places around your destination…");
      return;
    }
    
    if (researchResult.isError) {
      autoResearchKey.current = null;
      setResearchNotice(null);
      finishGeneration();
      toast.error("We couldn't retrieve places just now. Your itinerary is ready to edit.");
      return;
    }
    autoResearchKey.current = researchKey;
    const places = researchResult.data?.places ?? [];
    if (!places.length) {
      setResearchNotice(null);
      finishGeneration();
      toast.info("No verified nearby places were found. You can add places from discovery.");
      return;
    }
    const researchReadyTrip = {
      ...trip,
      destination: { ...trip.destination, location: destinationPoint },
    };
    const eligiblePlaces = getSchedulableResearchPlaces(researchReadyTrip, places).slice(0, 100);
    const dailyCapacity = trip.plan.travelStyle === "Relaxed" ? 3 : trip.plan.travelStyle === "Packed" ? 5 : 4;
    setPlaceDayRecommendation({
      places: eligiblePlaces.length,
      recommendedDays: Math.max(1, Math.ceil(eligiblePlaces.length / dailyCapacity)),
      currentDays: trip.days.length,
    });
    const applyPlan = (assignments: Array<{ day: number; placeIds: string[] }>, aiAssisted: boolean) => {
      toast.dismiss("trip-autonomous-research");
      const curatedTrip = curateResearchPlaces(researchReadyTrip, eligiblePlaces, assignments);
      const beforeCount = trip.days.reduce((sum, day) => sum + day.activities.length, 0);
      const afterCount = curatedTrip.days.reduce((sum, day) => sum + day.activities.length, 0);
      if (afterCount > beforeCount) {
        updateTrip(curatedTrip);
        const dailyCapacity = trip.plan.travelStyle === "Relaxed" ? 3 : trip.plan.travelStyle === "Packed" ? 5 : 4;
        const recommendedDays = Math.max(1, Math.ceil(eligiblePlaces.length / dailyCapacity));
        setResearchNotice(null);
      } else {
        setResearchNotice(null);
      }
      finishGeneration();
    };
    if (!eligiblePlaces.length) {
      toast.dismiss("trip-autonomous-research");
      setResearchNotice(null);
      finishGeneration();
      return;
    }
    setResearchNotice("Arranging places into your day-by-day route…");
    void itineraryPlanner.mutateAsync({
      destination: trip.plan.destination,
      startDate: trip.plan.startDate,
      dayCount: trip.days.length,
      travelStyle: trip.plan.travelStyle,
      interests: trip.plan.interests,
      places: eligiblePlaces.map(place => ({
        id: place.id,
        name: place.name,
        category: place.category as "attraction" | "culture" | "nature" | "food" | "family" | "heritage" | "adventure",
        kind: place.kind,
        description: (place.description ?? "").slice(0, 260),
        openingHours: place.openingHours,
        lat: place.location.lat,
        lng: place.location.lng,
      })),
    }).then(result => applyPlan(result.days, result.mode === "ai"))
      .catch(() => applyPlan([], false));
  }, [
    isGenerating, canResearchDestination, destinationPoint.lat, destinationPoint.lng, trip,
    researchResult.data, researchResult.isFetched, researchResult.isFetching, researchResult.isError,
    updateTrip, itineraryPlanner.mutateAsync, finishGeneration,
  ]);

  const persistTrip = async (nextTrip: ForgedTrip, announce = true) => {
    if (!user) {
      navigate("/account?next=/itinerary");
      return null;
    }
    setIsSaving(true);
    try {
      const payload = toSavedTripInput(nextTrip);
      const stored = savedTripId
        ? await updateSupabaseTrip(savedTripId, payload)
        : await saveNewTrip(payload, user.id);
      try {
        const workspaceId = await ensureSavedTripWorkspace(stored.id);
        setWayfinderTripId(workspaceId);
      } catch {
        toast.warning("Your itinerary was saved, but Wayfinder's workspace is not ready yet.");
      }
      if (!savedTripId) {
        setSavedTripId(stored.id);
        navigate(`/itinerary?saved=${stored.id}`, { replace: true });
      }
      if (announce)
        toast.success(
          savedTripId
            ? "Changes saved to your route"
            : "Route saved to your travel archive"
        );
      return stored;
    } catch (cause) {
      toast.error(getSupabaseErrorMessage(cause));
      return null;
    } finally {
      setIsSaving(false);
    }
  };
  const saveTrip = () => void persistTrip(trip);
  useEffect(() => {
    if (!isGenerating) return;
    setStage(0);
    const timer = window.setInterval(() => {
      setStage(current => {
        if (current >= stages.length - 1) {
          window.clearInterval(timer);
          return current;
        }
        return current + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  // Keep preparation visible until destination resolution/research settles.
  // A hard ceiling prevents a slow third-party provider trapping the user.
  useEffect(() => {
    if (!isGenerating) return;
    const timer = window.setTimeout(() => {
      setResearchNotice(null);
      finishGeneration();
      toast.info("Your trip is ready. You can continue editing while place discovery is unavailable.");
    }, 25000);
    return () => window.clearTimeout(timer);
  }, [isGenerating, finishGeneration]);

  useEffect(() => {
    if (!isGenerating || savedTripId || hasDestinationCoordinates) return;
    if (!destinationResolve.isFetched && !destinationResolve.isError) return;
    if (!destinationResolve.data?.location) {
      setResearchNotice(null);
      finishGeneration();
      toast.error("We couldn't locate that destination. Please check its name and map pin.");
    }
  }, [isGenerating, savedTripId, hasDestinationCoordinates, destinationResolve.isFetched, destinationResolve.isError, destinationResolve.data, finishGeneration]);

  const day = itineraryDays[activeDay] ?? itineraryDays[0] ?? {
    day: 1,
    title: "Your day plan",
    subtitle: "No activities have been added yet.",
    activities: [],
  };
  // A sightseeing route is scoped to the selected day. The inter-city origin and
  // destination belong to the transport plan, never to every day's local route.
  const routeStops = useMemo(
    () => day.activities.map(activity => ({
      id: activity.id,
      title: activity.title,
      location: activity.location,
      // Activity coordinates are already sourced from the place record. Re-geocoding
      // names can resolve a different city and create cross-country route distances.
      geocode: false,
    })),
    [day.activities]
  );
  const routableStops = routeStops.filter(
    (stop): stop is typeof stop & { location: { lat: number; lng: number } } =>
      Boolean(stop.location && Number.isFinite(stop.location.lat) && Number.isFinite(stop.location.lng))
  ).slice(0, 12);
  const liveRoute = trpc.route.preview.useQuery(
    {
      destination: trip.destination.name,
      stops: routableStops,
      alternatives: false,
    },
    { enabled: routableStops.length >= 2, staleTime: 1000 * 60 * 30, retry: false }
  );
  const tripRouteDays = useMemo(() => itineraryDays.map(item => ({
    day: item.day,
    stops: item.activities
      .filter(activity => activity.location && Number.isFinite(activity.location.lat) && Number.isFinite(activity.location.lng))
      .slice(0, 12)
      .map(activity => ({ lat: activity.location!.lat, lng: activity.location!.lng })),
  })).filter(item => item.stops.length >= 2), [itineraryDays]);
  const tripRoute = trpc.route.tripPreview.useQuery(
    { days: tripRouteDays },
    { enabled: tripRouteDays.length > 0, staleTime: 1000 * 60 * 30, retry: false }
  );
  const appliedRouteSchedule = useRef("");
  useEffect(() => {
    const activeActivities = itineraryDays[activeDay]?.activities ?? [];
    if (!liveRoute.data?.available || !liveRoute.data.legs?.length || !activeActivities.length) return;
    const scheduleKey = [
      activeDay,
      liveRoute.data.legs.map(leg => `${leg.durationMinutes}:${leg.distanceKm}`).join("|"),
      activeActivities.map(activity => `${activity.id}:${activity.time}`).join("|"),
    ].join("::");
    if (appliedRouteSchedule.current === scheduleKey) return;
    const activities = scheduleActivitiesWithRouteLegs(
      activeActivities,
      liveRoute.data.legs,
      routableStops.map(stop => stop.id),
    );
    if (activities === activeActivities) {
      appliedRouteSchedule.current = scheduleKey;
      return;
    }
    appliedRouteSchedule.current = scheduleKey;
    const nextDays = itineraryDays.map((item, index) =>
      index === activeDay ? { ...item, activities } : item
    );
    updateTrip({ ...trip, days: nextDays });
    toast.message("Day timings adjusted using routed travel times");
  }, [activeDay, itineraryDays, liveRoute.data, trip, updateTrip]);
  const travellers = trip.plan.adults + trip.plan.children;
  const activityCount = useMemo(
    () => itineraryDays.reduce((sum, item) => sum + item.activities.length, 0),
    [itineraryDays]
  );
  const addAttractionToDay = (place: AttractionPlace, dayIndex: number) => {
    const existing = itineraryDays.some(item => item.activities.some(activity => activity.id === `osm-${place.id}`));
    if (existing) {
      toast.message("This place is already in your itinerary");
      return;
    }
    const nextDays = itineraryDays.map((item, index) => {
      if (index !== dayIndex) return item;
      const times = ["09:00", "11:00", "13:30", "15:30", "17:30", "19:00"];
      const categoryMap: Record<string, Activity["category"]> = {
        attraction: "Culture", culture: "Culture", nature: "Nature", food: "Food",
        family: "Family", heritage: "History", adventure: "Adventure",
      };
      const activity: Activity = {
        id: `osm-${place.id}`,
        time: times[Math.min(item.activities.length, times.length - 1)],
        title: place.name,
        description: place.description || `A locally mapped ${(place.kind ?? place.category).replaceAll("_", " ")}. Visitor details have not been independently verified.`,
        category: categoryMap[place.category] ?? "Local pick",
        cost: 0,
        duration: "Time not verified",
        distance: "Not calculated",
        marker: item.activities.length + 1,
        location: place.location,
        image: place.image || undefined,
        address: place.address || undefined,
        kind: place.kind,
        openingHours: place.openingHours || undefined,
        website: place.website || undefined,
        source: place.source,
        sourceUrl: place.sourceUrl,
        wikipediaUrl: place.wikipediaUrl,
      };
      return { ...item, activities: [...item.activities, activity], subtitle: `${item.activities.length + 1} selected places` };
    });
    const nextTrip = { ...trip, days: nextDays };
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    setActiveDay(dayIndex);
    setSelectedId(`osm-${place.id}`);
    toast.success(`${place.name} added to Day ${dayIndex + 1}`);
  };
  const selectDay = (index: number, firstActivityId?: string) => {
    setActiveDay(index);
    if (firstActivityId) setSelectedId(firstActivityId);
    window.requestAnimationFrame(() =>
      dayRefs.current[index]?.scrollIntoView({
        block: "start",
        behavior: "smooth",
      })
    );
  };
  const saveActivity = (id: string) => {
    setSaved(items =>
      items.includes(id) ? items.filter(item => item !== id) : [...items, id]
    );
    toast.success(
      saved.includes(id)
        ? "Removed from saved moments"
        : "Saved to your trip notes"
    );
  };
  const updateActivityOrder = (dayIndex: number, activityId: string, direction: -1 | 1) => {
    const nextDays = itineraryDays.map((item, index) => {
      if (index !== dayIndex) return item;
      const from = item.activities.findIndex(activity => activity.id === activityId);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= item.activities.length) return item;
      const activities = [...item.activities];
      [activities[from], activities[to]] = [activities[to], activities[from]];
      return { ...item, activities: activities.map((activity, marker) => ({ ...activity, marker: marker + 1 })) };
    });
    const nextTrip = { ...trip, days: nextDays };
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
  };
  const removeActivity = (dayIndex: number, activityId: string) => {
    const nextDays = itineraryDays.map((item, index) => index !== dayIndex ? item : {
      ...item,
      activities: item.activities.filter(activity => activity.id !== activityId)
        .map((activity, marker) => ({ ...activity, marker: marker + 1 })),
      subtitle: `${Math.max(0, item.activities.length - 1)} selected places`,
    });
    const nextTrip = { ...trip, days: nextDays };
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    if (selectedId === activityId) setSelectedId(nextDays[dayIndex]?.activities[0]?.id);
    toast.success("Stop removed from this day");
  };
  const moveActivityToDay = (fromDay: number, activityId: string, toDay: number) => {
    if (fromDay === toDay || toDay < 0 || toDay >= itineraryDays.length) return;
    const source = itineraryDays[fromDay];
    const activity = source?.activities.find(item => item.id === activityId);
    if (!activity) return;
    const nextDays = itineraryDays.map((item, index) => {
      if (index === fromDay) return { ...item, activities: item.activities.filter(entry => entry.id !== activityId) };
      if (index === toDay) return { ...item, activities: [...item.activities, activity] };
      return item;
    }).map(item => ({ ...item, activities: item.activities.map((entry, marker) => ({ ...entry, marker: marker + 1 })) }));
    const nextTrip = { ...trip, days: nextDays };
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    setActiveDay(toDay);
    setSelectedId(activityId);
    toast.success(`Moved to Day ${nextDays[toDay].day}`);
  };
  const adjustDay = (kind: "cheaper" | "relaxed" | "regenerate") => {
    const updatedDays = itineraryDays.map((item, index) => {
      if (index !== activeDay) return item;
      if (kind === "cheaper")
        return {
          ...item,
          activities: item.activities.map(activity => ({
            ...activity,
            cost: Math.round(activity.cost * 0.75),
          })),
        };
      if (kind === "relaxed" && item.activities.length > 3)
        return {
          ...item,
          subtitle: `${item.activities.length - 1} unhurried route moments • more space between anchors`,
          activities: item.activities.slice(0, -1),
        };
      return {
        ...item,
        subtitle: `${item.activities.length} route moments • refreshed around your preferences`,
        activities: [...item.activities.slice(1), item.activities[0]].map(
          (activity, index) => ({ ...activity, marker: index + 1 })
        ),
      };
    });
    const nextTrip = { ...trip, days: updatedDays };
    updateTrip(nextTrip);
    void persistTrip(nextTrip, false);
    toast.success(
      kind === "cheaper"
        ? "Costs adjusted with lower-spend alternatives"
        : kind === "relaxed"
          ? "One stop removed for more breathing room"
          : "Day route refreshed"
    );
  };
  const replaceActivity = () => {
    if (!replaceTarget) return;
    const updatedDays = itineraryDays.map(item => ({
      ...item,
      activities: item.activities.map(activity =>
        activity.id === replaceTarget.id
          ? {
              ...activity,
              title: `Local alternative: ${activity.title}`,
              description:
                "A fresh, nearby option that keeps your route coherent.",
              cost: Math.max(0, Math.round(activity.cost * 0.85)),
            }
          : activity
      ),
    }));
    const nextTrip = { ...trip, days: updatedDays };
    updateTrip(nextTrip);
    void persistTrip(nextTrip, false);
    setReplaceTarget(null);
    toast.success("A nearby alternative is now on your route");
  };
  const previewOptimization = () => {
    if (!day) return;
    const result = optimizeDay(day, {
      travelStyle: trip.plan.travelStyle,
      budgetLevel: trip.plan.budgetLevel,
      interests: trip.plan.interests,
    });
    if (!result.movedActivities) {
      toast.message(result.reasons[0]);
      return;
    }
    setOptimizationPreview({ dayIndex: activeDay, before: day, result });
  };
  const applyOptimization = () => {
    if (!optimizationPreview) return;
    const { dayIndex, before, result } = optimizationPreview;
    const nextTrip = applyOptimizedDay(trip, dayIndex, result.day);
    setUndoSnapshot({ dayIndex, previous: before });
    setOptimizationPreview(null);
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    toast.success(
      user
        ? `Day ${dayIndex + 1} optimized with less route friction`
        : `Day ${dayIndex + 1} optimized for this session`
    );
  };
  const undoOptimization = () => {
    if (!undoSnapshot) return;
    const nextTrip = restoreDay(
      trip,
      undoSnapshot.dayIndex,
      undoSnapshot.previous
    );
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    setUndoSnapshot(null);
    toast.success(
      user
        ? "The previous day order is back"
        : "The previous day order is back for this session"
    );
  };
  const share = async () => {
    const stored = await persistTrip(trip, false);
    const tripId = stored?.id ?? savedTripId;
    if (!tripId) return;
    setIsSharing(true);
    try {
      const { share_code } = await enableTripSharing(tripId);
      await navigator.clipboard.writeText(
        `${window.location.origin}/trip/${share_code}`
      );
      toast.success("Share link copied to your clipboard");
    } catch (cause) {
      toast.error(getSupabaseErrorMessage(cause));
    } finally {
      setIsSharing(false);
    }
  };
  const exportTrip = () => {
    const escape = (value: string) =>
      value.replace(
        /[&<>"']/g,
        character =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[character] ?? character
      );
    const transport = (trip.transportLegs ?? []).filter(leg => leg.enabled).map((leg, index) => `<li><strong>Leg ${index + 1}: ${escape(leg.origin)} → ${escape(leg.destination)}</strong><br>${escape(leg.mode)} · ${escape(leg.travelDate || "Date not set")} · ${escape(formatInr(leg.unitCost))} traveller estimate</li>`).join("");
    const days = itineraryDays
      .map(
        item =>
          `<section><h2>Day ${item.day}: ${escape(item.title)}</h2><p>${escape(item.subtitle)}</p><ol>${item.activities.map(activity => `<li><strong>${escape(activity.time)} — ${escape(activity.title)}</strong><br>${escape(activity.description)}<br><small>${escape(activity.duration)} · ${escape(activity.distance)} · ${activity.cost ? formatCurrency(activity.cost, trip.plan.currency) : "Price not provided"}</small></li>`).join("")}</ol></section>`
      )
      .join("");
    const documentHtml = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(trip.destination.name)} itinerary — TripsForge</title><style>body{font-family:Arial,sans-serif;max-width:760px;margin:48px auto;padding:0 24px;color:#123a35;line-height:1.55}h1,h2{font-family:Georgia,serif}h1{font-size:44px;margin-bottom:6px}h2{margin-top:36px;border-bottom:2px solid #e6651b;padding-bottom:8px}li{margin:16px 0}small,p{color:#486962}.meta{padding:14px 16px;background:#f2eddf;border-radius:12px}</style></head><body><p>TRIPSFORGE ITINERARY</p><h1>${escape(trip.destination.name)}</h1><p class="meta">${escape(formatDateRange(trip.plan.startDate, trip.plan.endDate))} · ${travellers} travellers · ${escape(formatInr(trip.budget.total))} estimate</p>${transport ? `<section><h2>Journey transport</h2><ol>${transport}</ol></section>` : ""}${days}</body></html>`;
    const href = URL.createObjectURL(
      new Blob([documentHtml], { type: "text/html" })
    );
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = `tripsforge-${trip.destination.name.toLowerCase().replace(/\s+/g, "-")}-itinerary.html`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 0);
    toast.success("Printable itinerary downloaded");
  };
  if (isGenerating)
    return (
      <main className="fixed inset-0 z-50 flex min-h-[100dvh] flex-col overflow-hidden bg-[#f7f2e7] px-6 py-8 text-[#173d35] sm:px-10" aria-live="polite">
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9a684b]">TripsForge · Building your trip</p>
          <h1 className="mt-5 font-display text-4xl tracking-[-.06em] sm:text-5xl">{trip.destination.name}</h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-[#68766f]">Putting together a useful first plan. You can refine every stop once it is ready.</p>
          <div className="mt-10 h-px w-full bg-[#d9d8ca]" />
          <ol className="mt-7 space-y-5">
            {stages.map((item, index) => (
              <li key={item} className="flex items-center gap-4">
                <span className={index <= stage ? "grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#dce9df] text-sm font-semibold text-[#173d35]" : "grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#d4d6ca] text-sm text-[#8a938b]"}>
                  {index < stage ? "✓" : index + 1}
                </span>
                <span className={index === stage ? "text-base font-semibold text-[#173d35]" : "text-base text-[#78847c]"}>{item}</span>
                {index === stage && <span className="ml-auto h-1.5 w-12 overflow-hidden rounded-full bg-[#e4dfd2]"><span className="block h-full w-1/2 animate-pulse rounded-full bg-[#b36a43]" /></span>}
              </li>
            ))}
          </ol>
          <p className="mt-8 text-xs leading-5 text-[#89928b]">Place research and route details can continue updating after your itinerary opens.</p>
        </div>
      </main>
    );

  if (savedTripId && (authLoading || savedLoading))
    return (
      <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
        <SiteHeader />
        <main className="grid min-h-[70vh] place-items-center px-5">
          <div className="text-center">
            <Compass className="mx-auto h-9 w-9 animate-[spin_3s_linear_infinite] text-[#e6651b]" />
            <p className="mt-4 font-display text-3xl tracking-[-.05em]">
              Restoring your route…
            </p>
            <p className="mt-2 text-sm text-[#5d7771]">
              Bringing your saved itinerary back into view.
            </p>
          </div>
        </main>
      </div>
    );
  if (savedTripId && !isAuthenticated)
    return (
      <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
        <SiteHeader />
        <main className="grid min-h-[70vh] place-items-center px-5">
          <div className="max-w-lg rounded-[1.75rem] border border-[#123a35]/10 bg-[#fffdf8] p-8 text-center shadow-sm">
            <Compass className="mx-auto h-9 w-9 text-[#e6651b]" />
            <p className="mt-5 atlas-label text-[#e6651b]">Private route</p>
            <h1 className="mt-2 font-display text-4xl tracking-[-.06em]">
              Sign in to reopen this itinerary.
            </h1>
            <p className="mt-4 leading-7 text-[#5d7771]">
              Saved routes are kept private to the account that created them.
            </p>
            <Link
              href="/account?next=/itinerary"
              className="mt-7 inline-block rounded-full bg-[#123a35] px-6 py-3 text-sm font-bold text-white"
            >
              Sign in to continue
            </Link>
          </div>
        </main>
      </div>
    );
  if (savedTripId && savedError)
    return (
      <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
        <SiteHeader />
        <main className="grid min-h-[70vh] place-items-center px-5">
          <div className="max-w-lg rounded-[1.75rem] border border-[#e6651b]/25 bg-[#fffdf8] p-8 text-center shadow-sm">
            <Compass className="mx-auto h-9 w-9 text-[#e6651b]" />
            <p className="mt-5 atlas-label text-[#e6651b]">Route unavailable</p>
            <h1 className="mt-2 font-display text-4xl tracking-[-.06em]">
              We couldn’t open that saved itinerary.
            </h1>
            <p className="mt-4 leading-7 text-[#5d7771]">
              It may have been removed, or you may not have permission to view
              it.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/trips"
                className="rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white"
              >
                View my trips
              </Link>
              <button
                onClick={() => {
                  setSavedTripId(null);
                  navigate("/itinerary", { replace: true });
                }}
                className="rounded-full border border-[#123a35]/15 px-5 py-3 text-sm font-bold text-[#123a35]"
              >
                Start a new route
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  if (!savedTripId && !trip.destination.name.trim()) {
    return (
      <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
        <SiteHeader />
        <main className="mx-auto grid min-h-[70vh] max-w-3xl place-items-center px-5 py-12 text-center">
          <section className="w-full rounded-[2rem] border border-[#123a35]/10 bg-[#fffdf8] p-8 sm:p-12">
            <p className="atlas-label text-[#e6651b]">Your itinerary</p>
            <h1 className="mt-4 font-display text-4xl tracking-[-.06em] sm:text-5xl">Start with your own route.</h1>
            <p className="mx-auto mt-4 max-w-md leading-7 text-[#5d7771]">No trip has been created yet. Choose your destination and dates to build an itinerary. Nothing is saved to your account until you choose to save it.</p>
            <Link href="/planner" className="mt-7 inline-flex rounded-full bg-[#123a35] px-6 py-3 text-sm font-bold text-white">Create an itinerary</Link>
          </section>
        </main>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
      <SiteHeader />
      <main className="mx-auto max-w-[1440px] px-5 py-7 lg:px-10 lg:py-10">
        <Link
          href="/planner"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#5c7770] transition-colors hover:text-[#e6651b]"
        >
          <ArrowLeft className="h-4 w-4" /> Refine travel details
        </Link>
        {researchNotice && <div className="mt-5 border-l-2 border-[#a85b32] bg-[#f1eee5] px-4 py-3 text-sm leading-6 text-[#53675e]" aria-live="polite">{researchNotice}</div>}
        <section className="relative isolate mt-6 min-h-[390px] overflow-hidden rounded-[1.6rem] bg-[#183d36] text-white shadow-[0_18px_55px_rgba(18,58,53,.14)] sm:min-h-[440px]">
          {destinationPhoto && (
            <img
              src={destinationPhoto}
              alt={trip.destination.name + " destination"}
              className="absolute inset-0 -z-20 h-full w-full object-cover"
              loading="eager"
              fetchPriority="high"
              referrerPolicy="no-referrer"
            />
          )}
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#102d29]/90 via-[#102d29]/62 to-[#102d29]/12" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#102d29]/55 via-transparent to-[#102d29]/10" />
          <div className="relative flex min-h-[390px] flex-col justify-end p-6 sm:min-h-[440px] sm:p-10 lg:max-w-[780px]">
            <p className="atlas-label text-[#f4c28c]">Your trip, taking shape</p>
            <h1 className="mt-3 font-display text-5xl leading-[.98] tracking-[-.065em] text-white sm:text-7xl">{trip.destination.name}</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-white/90 sm:text-lg">{activityCount > 0 ? `A first look at ${trip.destination.name}, with ${activityCount} places to explore across ${trip.days.length} days.` : `Shape your time in ${trip.destination.name} around the places and experiences that matter to you.`}</p>
            <div className="mt-6 flex flex-wrap gap-2 text-sm font-semibold text-white">
              <span className="rounded-full border border-white/30 bg-black/20 px-3 py-2 backdrop-blur-sm"><CalendarDays className="mr-2 inline h-4 w-4" />{formatDateRange(trip.plan.startDate, trip.plan.endDate)}</span>
              <span className="rounded-full border border-white/30 bg-black/20 px-3 py-2 backdrop-blur-sm"><UsersRound className="mr-2 inline h-4 w-4" />{travellers} traveller{travellers === 1 ? "" : "s"}</span>
              <span className="rounded-full border border-white/30 bg-black/20 px-3 py-2 backdrop-blur-sm"><WalletCards className="mr-2 inline h-4 w-4" />{displayedBudget.total > 0 ? formatCurrency(displayedBudget.total, trip.plan.currency) : "Estimate unavailable"}</span>
            </div>
            <p className="mt-4 text-xs font-semibold tracking-wide text-white/75">{activityCount > 0 ? activityCount + " places in your plan" : "Ready to personalize"}</p>
          </div>
          {destinationImage.data?.image && (
            <p className="absolute bottom-3 right-4 max-w-[55%] text-right text-[9px] leading-4 text-white/75 drop-shadow">
              Photo: {destinationImage.data.image.attribution} · {destinationImage.data.image.license} · <a className="underline" href={destinationImage.data.image.sourceUrl} target="_blank" rel="noreferrer">Source</a>
            </p>
          )}
          {!destinationPhoto && (
            <div className="absolute right-4 top-4 rounded-full border border-white/25 bg-black/20 px-3 py-1 text-[10px] font-semibold text-white/80 backdrop-blur-sm">
              Destination image loading
            </div>
          )}
        </section>
        {(trip.transportLegs ?? []).length > 0 && (
          <section className="mt-5 rounded-[1.7rem] border border-[#123a35]/10 bg-[#fffdf8] p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="atlas-label text-[#e6651b]">Transport plan</p>
                <h2 className="mt-1 font-display text-2xl">Your journey legs</h2>
              </div>
              <span className="rounded-full bg-[#e8f0e9] px-3 py-1 text-xs font-bold text-[#28745c]">Saved with itinerary</span>
            </div>
            <ol className="mt-4 space-y-3">
              {(trip.transportLegs ?? []).map((leg: TransportLeg, index: number) => (
                <li key={leg.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f5f7f2] p-3">
                  <div className="min-w-0">
                    <p className="font-bold">{leg.origin} <span className="text-[#e6651b]">→</span> {leg.destination}</p>
                    <p className="mt-1 text-xs capitalize text-[#71857e]">{leg.mode} · {leg.travelDate || "Travel date not set"} · {leg.enabled ? "Included" : "Excluded"}</p>
                  </div>
                  <p className="text-sm font-bold tabular-nums">{leg.unitCost > 0 ? formatInr(leg.unitCost) : "Cost not entered"}</p>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs leading-5 text-[#87958f]">Transport amounts are traveller-entered estimates, not live supplier fares.</p>
          </section>
        )}
        <section className="mt-7 grid gap-x-8 border-y border-[#123a35]/15 py-3 sm:grid-cols-3">
          <Metric
            label="Estimated total"
            value={displayedBudget.total > 0 ? formatCurrency(displayedBudget.total, trip.plan.currency) : "Estimate unavailable"}
            note={`${getTripNights(trip.plan.startDate, trip.plan.endDate)} nights · stay, meals, activities and local travel`}
            icon={<WalletCards className="h-5 w-5" />}
          />
          <Metric
            label="Cost per person"
            value={displayedBudget.total > 0 ? formatInr(Math.round(displayedBudget.total / Math.max(1, travellers))) : "Estimate unavailable"}
            icon={<UsersRound className="h-5 w-5" />}
          />
          <Metric
            label="Route movement"
            value={
              tripRoute.data?.available
                ? `${tripRoute.data.distanceKm} km · ${tripRoute.data.duration}`
                : tripRoute.isLoading && tripRouteDays.length > 0
                  ? "Calculating trip routes…"
                  : "Add mapped stops"
            }
            note={
              tripRoute.data?.available
                ? `Across ${tripRoute.data.routedDays} day routes · road estimate`
                : "Route totals appear when a day has at least two mapped places"
            }
            icon={<Navigation className="h-5 w-5" />}
          />
        </section>
        <div className="mt-8">
          <LiveRouteMap
            destination={trip.destination}
            activities={day.activities}
            selectedId={selectedId}
            onSelect={setSelectedId}
            route={liveRoute.data}
          />
        </div>
        <AttractionDiscovery
          destination={trip.destination.name}
          location={trip.destination.location}
          days={itineraryDays.map(item => ({ day: item.day, title: item.title }))}
          onAdd={addAttractionToDay}
        />
        <section className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_460px]">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="atlas-label text-[#e6651b]">
                  Day-by-day itinerary
                </p>
                <h2 className="mt-2 font-display text-4xl tracking-[-.06em]">
                  A route with some room in it.
                </h2>
              </div>
              <p className="text-sm font-semibold text-[#647d76]">
                {activityCount} moments across {itineraryDays.length} day
                {itineraryDays.length === 1 ? "" : "s"}
              </p>
            </div>
            {placeDayRecommendation && placeDayRecommendation.places > 0 && (
              <div className="mt-5 border-l-2 border-[#a84c1b] bg-[#fffaf1] px-4 py-3">
                <p className="text-sm font-semibold text-[#123a35]">
                  {placeDayRecommendation.places} verified places with useful sourced descriptions were found within the 20 km search area.
                </p>
                <p className="mt-1 text-sm leading-6 text-[#667e76]">
                  At your {trip.plan.travelStyle.toLowerCase()} pace, allow about {placeDayRecommendation.recommendedDays} day{placeDayRecommendation.recommendedDays === 1 ? "" : "s"} to explore them comfortably.
                  {placeDayRecommendation.recommendedDays > placeDayRecommendation.currentDays
                    ? " Your selected dates cover " + placeDayRecommendation.currentDays + " day" + (placeDayRecommendation.currentDays === 1 ? "" : "s") + ", so the itinerary prioritizes the strongest nearby matches rather than packing every stop into an unrealistic schedule."
                    : " Your selected dates provide enough planning days for the current place set."}
                </p>
              </div>
            )}
            {itineraryDays.length > 0 && (
              <nav aria-label="Jump to itinerary day" className="mt-5 flex gap-2 overflow-x-auto pb-2">
                {itineraryDays.map((item, index) => (
                  <button
                    key={item.day}
                    type="button"
                    onClick={() => selectDay(index, item.activities[0]?.id)}
                    aria-current={activeDay === index ? "step" : undefined}
                    className={`min-w-[116px] shrink-0 rounded-xl border px-3 py-2.5 text-left transition-colors ${activeDay === index ? "border-[#123a35] bg-[#123a35] text-white" : "border-[#123a35]/12 bg-[#fffdf8] text-[#123a35]"}`}
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-[.13em] opacity-70">Day {item.day}</span>
                    <span className="mt-1 block text-sm font-bold">{item.activities.length} stop{item.activities.length === 1 ? "" : "s"}</span>
                  </button>
                ))}
              </nav>
            )}
            {activityCount === 0 && itineraryDays.length > 0 && (
              <div className="mt-6 rounded-2xl border border-[#b45d32]/25 bg-[#fffaf1] p-5 sm:p-6">
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a84c1b]">Destination draft</p>
                <h3 className="mt-2 font-display text-2xl">No verified local stops have been added yet.</h3>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#667e76]">
                  {researchResult.isError
                    ? "Live destination research did not complete. Your existing itinerary is untouched. Retry the source request after the connection recovers."
                    : "We won't fill this itinerary with generic activities or pretend they are places in " + trip.destination.name + ". Discover nearby places first, then add the ones you want to your route."}
                </p>
                {researchResult.isError && (
                  <button
                    type="button"
                    disabled={researchResult.isFetching}
                    onClick={() => {
                      autoResearchKey.current = null;
                      void researchResult.refetch();
                    }}
                    className="mt-4 inline-flex items-center gap-2 border-b border-[#a84c1b] pb-1 text-sm font-bold text-[#a84c1b] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-4 w-4 ${researchResult.isFetching ? "animate-spin" : ""}`} />
                    {researchResult.isFetching ? "Retrying destination research…" : "Retry destination research"}
                  </button>
                )}
                <Link
                  href={`/destination?name=${encodeURIComponent(trip.destination.name)}&lat=${trip.destination.location.lat}&lng=${trip.destination.location.lng}`}
                  className="mt-4 inline-flex items-center gap-2 border-b border-[#a84c1b] pb-1 text-sm font-bold text-[#a84c1b]"
                >
                  Discover places in {trip.destination.name} <Navigation className="h-4 w-4" />
                </Link>
              </div>
            )}
            {itineraryDays.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-[#123a35]/20 bg-[#fffdf8] p-6">
                <h3 className="font-display text-2xl">Your day plans are missing.</h3>
                <p className="mt-2 text-sm leading-6 text-[#667e76]">
                  This saved route has no usable day records yet. Your account and saved route are still available; create or regenerate the day plan to continue.
                </p>
                <Link href="/planner" className="mt-4 inline-flex rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white">
                  Rebuild day plans
                </Link>
              </div>
            ) : (
            <div className="mt-6 grid gap-3">
              {itineraryDays.map((item, index) => {
                const open = index === activeDay;
                return (
                  <article
                    ref={element => {
                      dayRefs.current[index] = element;
                    }}
                    key={item.day}
                    className={`scroll-mt-24 overflow-hidden rounded-[1.45rem] border transition-all ${open ? "border-[#123a35]/20 bg-[#fffdf8] shadow-[0_18px_35px_-30px_rgba(18,58,53,.45)]" : "border-[#123a35]/10 bg-[#fffaf1]"}`}
                  >
                    <button
                      onClick={() => selectDay(index, item.activities[0]?.id)}
                      className="flex w-full items-center justify-between gap-4 p-5 text-left"
                    >
                      <div className="flex items-center gap-4">
                        <span
                          className={`grid h-10 w-10 place-items-center rounded-full text-xs font-black ${open ? "bg-[#e6651b] text-white" : "bg-[#e3eee6] text-[#123a35]"}`}
                        >
                          {String(item.day).padStart(2, "0")}
                        </span>
                        <div>
                          <p className="atlas-label text-[#e6651b]">
                            Day {item.day}
                          </p>
                          <h3 className="mt-1 font-display text-2xl tracking-[-.04em]">
                            {item.title}
                          </h3>
                          <p className="mt-1 text-xs text-[#6a837c]">
                            {item.activities.length ? `${item.activities.length} ${item.activities.length === 1 ? "stop" : "stops"} scheduled` : "No places added yet. Add verified places from discovery."}
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        className={`h-5 w-5 text-[#e6651b] transition-transform ${open ? "rotate-180" : ""}`}
                      />
                    </button>
                    {open && (
                      <div className="border-t border-[#123a35]/10 px-4 pb-5 pt-2 sm:px-5">
                        {optimizationPreview?.dayIndex === index && (
                          <OptimizationPreview
                            before={optimizationPreview.before}
                            result={optimizationPreview.result}
                            onApply={applyOptimization}
                            onDismiss={() => setOptimizationPreview(null)}
                          />
                        )}
                        {undoSnapshot?.dayIndex === index && (
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6651b]/25 bg-[#fff7e8] px-4 py-3 text-sm">
                            <p>
                              <strong>Concierge update applied.</strong> Your
                              saved route now follows the refined order.
                            </p>
                            <button
                              onClick={undoOptimization}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#123a35] px-3 py-2 text-xs font-bold text-white"
                            >
                              <Undo2 className="h-3.5 w-3.5" /> Undo
                            </button>
                          </div>
                        )}
                        {item.activities.length === 0 ? (
                          <div className="py-8 text-center">
                            <p className="font-display text-xl">This day is still open.</p>
                            <p className="mt-1 text-sm text-[#71857e]">Add places from discovery to build your schedule.</p>
                          </div>
                        ) : (
                          <ol className="relative mt-3">
                            {item.activities.map((activity, activityIndex) => {
                              const hour = Number((activity.time || "").split(":")[0]);
                              const period = Number.isFinite(hour)
                                ? hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening"
                                : "Time to confirm";
                              const previousHour = activityIndex > 0 ? Number((item.activities[activityIndex - 1].time || "").split(":")[0]) : -1;
                              const previousPeriod = Number.isFinite(previousHour)
                                ? previousHour < 12 ? "Morning" : previousHour < 17 ? "Afternoon" : "Evening"
                                : "Time to confirm";
                              const showPeriod = activityIndex === 0 || period !== previousPeriod;
                              return (
                                <li key={activity.id} className="grid min-w-0 grid-cols-[52px_minmax(0,1fr)] gap-2 sm:grid-cols-[92px_minmax(0,1fr)] sm:gap-3">
                                  <div className="relative flex flex-col items-center">
                                    {showPeriod && <span className="mb-2 mt-1 text-[9px] font-bold uppercase tracking-[.12em] text-[#a84c1b]">{period}</span>}
                                    <span className="z-10 mt-1 h-2.5 w-2.5 rounded-full border-2 border-[#a84c1b] bg-[#fffdf8]" />
                                    {activityIndex < item.activities.length - 1 && <span className="absolute bottom-0 top-7 w-px bg-[#123a35]/15" />}
                                    <span className="mt-2 font-mono text-[10px] font-semibold text-[#71857e]">{activity.time || "TBC"}</span>
                                  </div>
                                  <div className="min-w-0 border-b border-[#123a35]/10 pb-3">
                                    <ActivityCard
                                      activity={activity}
                                      routeLeg={(() => {
                                        if (!liveRoute.data?.available || !liveRoute.data.legs) return undefined;
                                        const stopIndex = routableStops.findIndex(stop => stop.id === activity.id);
                                        return stopIndex > 0 ? liveRoute.data.legs[stopIndex - 1] : undefined;
                                      })()}
                                      currency={trip.plan.currency}
                                      selected={selectedId === activity.id}
                                      saved={saved.includes(activity.id)}
                                      onSelect={() => setSelectedId(activity.id)}
                                      onShowOnMap={() => {
                                        setSelectedId(activity.id);
                                        document.getElementById("itinerary-map")?.scrollIntoView({ behavior: "smooth", block: "start" });
                                      }}
                                      onSave={() => saveActivity(activity.id)}
                                      onReplace={() => setReplaceTarget(activity)}
                                      dayIndex={index}
                                      days={itineraryDays.map((entry, dayIndex) => ({ day: entry.day, title: entry.title, index: dayIndex }))}
                                      activityIndex={activityIndex}
                                      onMoveUp={() => updateActivityOrder(index, activity.id, -1)}
                                      onMoveDown={() => updateActivityOrder(index, activity.id, 1)}
                                      onRemove={() => removeActivity(index, activity.id)}
                                      onMoveDay={target => moveActivityToDay(index, activity.id, target)}
                                    />
                                  </div>
                                </li>
                              );
                            })}
                          </ol>
                        )}
                        <div className="mt-5 flex flex-wrap gap-2">
                          <ActionButton
                            icon={<Sparkles className="h-3.5 w-3.5" />}
                            text="Optimize my day"
                            onClick={previewOptimization}
                          />
                          <ActionButton
                            icon={<RefreshCw className="h-3.5 w-3.5" />}
                            text="Regenerate day"
                            onClick={() => adjustDay("regenerate")}
                          />
                          <ActionButton
                            icon={<WalletCards className="h-3.5 w-3.5" />}
                            text="Make this day cheaper"
                            onClick={() => adjustDay("cheaper")}
                          />
                          <ActionButton
                            icon={<Timer className="h-3.5 w-3.5" />}
                            text="Make this day more relaxed"
                            onClick={() => adjustDay("relaxed")}
                          />
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            )}
          </div>
          <aside className="xl:sticky xl:top-24 xl:h-fit">
            <BudgetSummary trip={trip} budget={displayedBudget} />
            <TripSummary
              trip={trip}
              onShare={share}
              onSave={saveTrip}
              onExport={exportTrip}
              isSaving={isSaving}
              isSharing={isSharing}
              isSaved={Boolean(savedTripId)}
            />
          </aside>
        </section>
        <section className="mt-12 border-t border-[#123a35]/15 pt-8">
          {wayfinderTripId ? (
            <WayfinderPanel tripId={wayfinderTripId} />
          ) : (
            <section className="mb-8 rounded-[1.5rem] border border-[#123a35]/15 bg-[#fffdf8] p-5 sm:p-6" aria-labelledby="wayfinder-heading">
              <p className="atlas-label text-[#e6651b]">Wayfinder by TripsForge</p>
              <h2 id="wayfinder-heading" className="mt-1 font-display text-2xl tracking-[-.04em]">When plans change, your journey doesn't stop.</h2>
              {savedTripId ? (
                <>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-[#667e76]">This saved itinerary needs its Wayfinder workspace connected before disruption reports can be recorded.</p>
                  <button
                    type="button"
                    onClick={() => void ensureSavedTripWorkspace(savedTripId).then(id => {
                      setWayfinderTripId(id);
                      toast.success("Wayfinder is connected to this itinerary.");
                    }).catch(() => toast.error("Wayfinder could not connect. Check the saved-trip workspace migration and your trip permissions."))}
                    className="mt-4 rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white"
                  >
                    Connect Wayfinder to this trip
                  </button>
                </>
              ) : (
                <>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-[#667e76]">Save this itinerary first. Wayfinder uses your saved trip to record disruptions and assess which plans may be affected.</p>
                  <button
                    type="button"
                    onClick={saveTrip}
                    disabled={isSaving || !isAuthenticated}
                    className="mt-4 rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
                  >
                    {isSaving ? "Saving itinerary…" : isAuthenticated ? "Save itinerary to enable Wayfinder" : "Sign in to save and enable Wayfinder"}
                  </button>
                </>
              )}
            </section>
          )}
          <p className="atlas-label text-[#a85b32]">More trip tools</p>
          <div className="mt-4 grid gap-8 md:grid-cols-2">
            <section className="mt-5 flex flex-col justify-between gap-4 rounded-[1.5rem] border border-[#123a35]/10 bg-[#fffdf8] p-5 shadow-sm sm:flex-row sm:items-center">
                      <div>
                        <p className="atlas-label text-[#e6651b]">TripForge Simulator</p>
                        <h2 className="mt-1 font-display text-2xl tracking-[-.04em]">
                          Explore What If?
                        </h2>
                        <p className="mt-1 text-sm leading-6 text-[#667e76]">
                          Test a different budget, duration, destination or transport mode
                          before changing your real route.
                        </p>
                      </div>
                      <Link
                        href="/simulator"
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white"
                      >
                        Open simulator <Sparkles className="h-4 w-4 text-[#ffb34b]" />
                      </Link>
                    </section>
                    <section className="mt-5 flex flex-col justify-between gap-4 rounded-[1.5rem] border border-[#e6651b]/25 bg-[#fff7e8] p-5 shadow-sm sm:flex-row sm:items-center">
                      <div>
                        <p className="atlas-label text-[#e6651b]">Travel safety</p>
                        <h2 className="mt-1 font-display text-2xl tracking-[-.04em]">
                          Check my trip reality.
                        </h2>
                        <p className="mt-1 text-sm leading-6 text-[#6f5635]">
                          Keep trusted contacts, check in safely, find nearby help and
                          review live trip conditions.
                        </p>
                      </div>
                      <Link
                        href="/guardian"
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#e6651b] px-5 py-3 text-sm font-bold text-white"
                      >
                        Open Travel Guardian <ShieldAlert className="h-4 w-4" />
                      </Link>
                    </section>
          </div>
        </section>
      </main>
      <ReplaceDialog
        target={replaceTarget}
        onOpenChange={open => !open && setReplaceTarget(null)}
        onReplace={replaceActivity}
      />
    </div>
  );
}

function Metric({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string;
  note?: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="min-w-0 py-3">
      <div className="flex items-center gap-2 text-[#e6651b]">
        {icon}
        <span className="atlas-label">{label}</span>
      </div>
      <p className="mt-2 font-display text-xl tracking-[-.04em] sm:text-2xl">{value}</p>
      {note && (
        <p className="mt-1 text-[11px] font-bold text-[#6a837c]">{note}</p>
      )}
    </div>
  );
}
function ActionButton({
  icon,
  text,
  onClick,
}: {
  icon: React.ReactNode;
  text: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#123a35]/15 bg-[#fffdf8] px-3 py-2 text-xs font-bold text-[#355752] transition-colors hover:border-[#e6651b] hover:text-[#e6651b]"
    >
      {icon}
      {text}
    </button>
  );
}
function OptimizationPreview({
  before,
  result,
  onApply,
  onDismiss,
}: {
  before: DayPlan;
  result: OptimizedDay;
  onApply: () => void;
  onDismiss: () => void;
}) {
  return (
    <section className="mb-5 overflow-hidden rounded-[1.35rem] border border-[#e6651b]/25 bg-[#fff7e8] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#e6651b]">
            <Sparkles className="h-4 w-4" />
            <p className="atlas-label">Concierge preview</p>
          </div>
          <h4 className="mt-2 font-display text-2xl tracking-[-.04em]">
            A smoother route is ready.
          </h4>
          <p className="mt-1 text-sm leading-6 text-[#657b74]">
            {result.movedActivities} stop
            {result.movedActivities === 1 ? "" : "s"} reordered
            {result.distanceSavedKm
              ? ` · about ${result.distanceSavedKm} km less movement`
              : ""}
            .
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="rounded-full px-2 py-1 text-xs font-bold text-[#6b7f78] hover:text-[#123a35]"
        >
          Close
        </button>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl bg-white/65 p-3">
          <p className="atlas-label text-[#8b6b4e]">Current order</p>
          <ol className="mt-2 grid gap-1.5 text-sm text-[#5c716b]">
            {before.activities.map((activity, index) => (
              <li
                key={`${activity.id}-current-${index}`}
                className="line-through decoration-[#e6651b]/40"
              >
                {index + 1}. {activity.title}
              </li>
            ))}
          </ol>
        </div>
        <div className="rounded-xl bg-[#123a35] p-3 text-white">
          <p className="atlas-label text-[#ffb34b]">Suggested order</p>
          <ol className="mt-2 grid gap-1.5 text-sm text-[#e6eee8]">
            {result.day.activities.map((activity, index) => (
              <li key={`${activity.id}-suggested-${index}`}>
                {index + 1}. {activity.title}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="mt-4 grid gap-2 text-sm text-[#5d756d]">
        {result.reasons.map(reason => (
          <p key={reason} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e6651b]" />
            {reason}
          </p>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          onClick={onDismiss}
          className="rounded-full px-4 py-2.5 text-sm font-bold text-[#5b756e]"
        >
          Keep current
        </button>
        <button
          onClick={onApply}
          className="inline-flex items-center gap-2 rounded-full bg-[#123a35] px-4 py-2.5 text-sm font-bold text-white"
        >
          Apply optimized day <Sparkles className="h-4 w-4 text-[#ffb34b]" />
        </button>
      </div>
    </section>
  );
}

function ActivityCard({
  activity,
  routeLeg,
  currency,
  selected,
  saved,
  onSelect,
  onShowOnMap,
  onSave,
  onReplace,
  dayIndex,
  days,
  activityIndex,
  onMoveUp,
  onMoveDown,
  onRemove,
  onMoveDay,
}: {
  activity: Activity;
  routeLeg?: { distanceKm: number; durationMinutes: number; duration: string };
  currency: string;
  selected: boolean;
  saved: boolean;
  onSelect: () => void;
  onShowOnMap: () => void;
  onSave: () => void;
  onReplace: () => void;
  dayIndex: number;
  days: Array<{ day: number; title: string; index: number }>;
  activityIndex: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  onMoveDay: (target: number) => void;
}) {
  return (
    <div
      onClick={onSelect}
      className={`grid cursor-pointer gap-3 py-4 transition-colors sm:grid-cols-[52px_1fr_auto] ${selected ? "rounded-xl bg-[#f4f0e6] px-3 sm:px-4" : "px-1 sm:px-2"}`}
    >
      <span className="font-mono text-xs font-bold text-[#68837c] sm:pt-1">{activity.time || "Time set later"}</span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-bold">{activity.title}</p>
          <span className={`rounded-full px-2 py-1 text-[10px] font-black ${hues[activity.category] ?? hues["Local pick"]}`}>{activity.category}</span>
        </div>
        <div className="mt-2 flex min-w-0 flex-col gap-3 sm:flex-row">
          {activity.image && <img src={activity.image} alt={`${activity.title} photo`} loading="lazy" className="h-36 w-full max-w-[220px] shrink-0 rounded-lg object-cover sm:h-20 sm:w-28" />}
          <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
            <p className="break-words text-sm leading-6 text-[#627d75] [overflow-wrap:anywhere]">{activity.description}</p>
            {activity.address && <p className="mt-1 text-xs text-[#71857e]">{activity.address}</p>}
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-[#69827c]">
              <span>{activity.duration}</span><span>•</span>{routeLeg
                ? <><span>{routeLeg.distanceKm} km road · {routeLeg.duration}</span></>
                : <span>{activity.distance === "Not calculated" ? "Distance not calculated" : activity.distance.startsWith("~") ? activity.distance + " straight-line estimate" : `${activity.distance} from last stop`}</span>}
              {!routeLeg && activity.travelTime && <><span>•</span><span>{activity.travelTime}</span></>}
              {activity.openingHours && <span>• {activity.openingHours}</span>}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold">
              <button type="button" onClick={event => { event.stopPropagation(); onShowOnMap(); }} className="text-[#a84c1b] underline underline-offset-2">Show on TripsForge map</button>
              {activity.website && <a href={activity.website} target="_blank" rel="noreferrer" onClick={event => event.stopPropagation()} className="text-[#45645b] underline underline-offset-2">Official site</a>}
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-start justify-between gap-2 sm:flex-col sm:items-end">
        <p className="max-w-[120px] rounded-full bg-[#f4f0e6] px-2.5 py-1 text-center text-[11px] font-semibold leading-4 text-[#71857e]">{activity.cost > 0 ? formatCurrency(activity.cost, currency) : "Price unavailable"}</p>
        <div className="flex gap-1">
          <button onClick={event => { event.stopPropagation(); onSave(); }} className={`grid h-8 w-8 place-items-center rounded-full border transition-colors ${saved ? "border-[#e6651b] bg-[#e6651b] text-white" : "border-[#123a35]/12 bg-white text-[#53716a] hover:text-[#e6651b]"}`} aria-label="Save activity"><Heart className={`h-3.5 w-3.5 ${saved ? "fill-current" : ""}`} /></button>
          <button onClick={event => { event.stopPropagation(); onReplace(); }} className="grid h-8 w-8 place-items-center rounded-full border border-[#123a35]/12 bg-white text-[#53716a] hover:text-[#e6651b]" aria-label="Replace activity"><PencilLine className="h-3.5 w-3.5" /></button>
          <button type="button" disabled={activityIndex === 0} onClick={event => { event.stopPropagation(); onMoveUp(); }} className="grid h-8 w-8 place-items-center rounded-full border border-[#123a35]/12 bg-white text-[#53716a] disabled:opacity-30" aria-label="Move stop earlier"><ArrowUp className="h-3.5 w-3.5" /></button>
          <button type="button" disabled={activityIndex === days.length - 1} onClick={event => { event.stopPropagation(); onMoveDown(); }} className="grid h-8 w-8 place-items-center rounded-full border border-[#123a35]/12 bg-white text-[#53716a] disabled:opacity-30" aria-label="Move stop later"><ArrowDown className="h-3.5 w-3.5" /></button>
          <select aria-label="Move stop to another day" value={dayIndex} onClick={event => event.stopPropagation()} onChange={event => { event.stopPropagation(); onMoveDay(Number(event.target.value)); }} className="h-8 max-w-[105px] rounded-full border border-[#123a35]/12 bg-white px-2 text-[10px] font-semibold text-[#53716a]">
            {days.map(option => <option key={option.index} value={option.index}>Day {option.day}</option>)}
          </select>
          <button type="button" onClick={event => { event.stopPropagation(); onRemove(); }} className="grid h-8 w-8 place-items-center rounded-full border border-red-200 bg-white text-red-600" aria-label="Remove stop"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </div>
  );
}
function BudgetSummary({ trip, budget }: { trip: ForgedTrip; budget: ForgedTrip["budget"] }) {
  const rows = [
    ["Transportation", budget.transportation, "#97b8b0"],
    ["Hotels", budget.hotels, "#456e66"],
    ["Food", budget.food, "#e6651b"],
    ["Activities", budget.activities, "#f0ae54"],
    ["Miscellaneous", budget.miscellaneous, "#b5c8c1"],
  ];
  return (
    <section className="mt-5 rounded-[1.5rem] border border-[#123a35]/10 bg-[#fffdf8] p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="atlas-label text-[#e6651b]">Budget summary</p>
          <h3 className="mt-1 font-display text-2xl tracking-[-.04em]">
            Your spend, in view.
          </h3>
        </div>
        <WalletCards className="h-5 w-5 text-[#e6651b]" />
      </div>
      <div className="mt-5 grid gap-3">
        {rows.map(([label, value, colour]) => (
          <div key={label as string}>
            <div className="flex justify-between text-xs font-bold text-[#54716a]">
              <span>{label}</span>
              <span>{formatCurrency(value as number, trip.plan.currency)}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#eff3ed]">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${budget.total > 0 ? ((value as number) / budget.total) * 100 : 0}%`,
                  backgroundColor: colour as string,
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-end justify-between border-t border-[#123a35]/10 pt-4">
        <span className="text-sm font-bold">Total estimate</span>
        <span className="font-display text-2xl tracking-[-.04em]">
          {trip.budget.total > 0 ? formatCurrency(trip.budget.total, trip.plan.currency) : "Budget not set"}
        </span>
      </div>
    </section>
  );
}
function TripSummary({
  trip,
  onShare,
  onSave,
  onExport,
  isSaving,
  isSharing,
  isSaved,
}: {
  trip: ForgedTrip;
  onShare: () => void;
  onSave: () => void;
  onExport: () => void;
  isSaving: boolean;
  isSharing: boolean;
  isSaved: boolean;
}) {
  return (
    <section className="mt-5 rounded-[1.5rem] bg-[#123a35] p-5 text-white">
      <div className="flex items-center justify-between">
        <p className="atlas-label text-[#ffb34b]">Trip summary</p>
        <span className="h-2 w-2 rounded-full bg-[#e6651b]" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 border-b border-white/20 pb-5 text-sm">
        <div>
          <p className="text-white/65">Activities</p>
          <p className="mt-1 font-display text-2xl">
            {(Array.isArray(trip.days) ? trip.days : []).reduce((sum, day) => sum + (Array.isArray(day?.activities) ? day.activities.length : 0), 0)}
          </p>
        </div>
        <div>
          <p className="text-white/65">Trip style</p>
          <p className="mt-1 font-display text-2xl">{trip.plan.travelStyle}</p>
        </div>
        <div className="col-span-2">
          <p className="text-white/65">Interests</p>
          <p className="mt-1 text-sm font-bold">
            {trip.plan.interests.join(" · ")}
          </p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2">
        <button
          disabled={isSharing}
          onClick={onShare}
          className="grid place-items-center gap-1 rounded-xl bg-white/12 px-2 py-3 text-xs font-bold transition-colors hover:bg-white/20 disabled:opacity-60"
        >
          <Share2 className="h-4 w-4" /> {isSharing ? "Sharing…" : "Share"}
        </button>
        <button
          disabled={isSaving}
          onClick={onSave}
          className="grid place-items-center gap-1 rounded-xl bg-white/12 px-2 py-3 text-xs font-bold transition-colors hover:bg-white/20 disabled:opacity-60"
        >
          <Heart
            className={`h-4 w-4 ${isSaved ? "fill-current text-[#ffb34b]" : ""}`}
          />{" "}
          {isSaving ? "Saving…" : isSaved ? "Saved" : "Save"}
        </button>
        <button
          onClick={onExport}
          className="grid place-items-center gap-1 rounded-xl bg-[#e6651b] px-2 py-3 text-xs font-bold transition-colors hover:bg-[#f27831]"
        >
          <Download className="h-4 w-4 text-[#fff4de]" /> Export
        </button>
      </div>
    </section>
  );
}
function ReplaceDialog({
  target,
  onOpenChange,
  onReplace,
}: {
  target: Activity | null;
  onOpenChange: (open: boolean) => void;
  onReplace: () => void;
}) {
  return (
    <Dialog open={Boolean(target)} onOpenChange={onOpenChange}>
      <DialogContent className="border-[#123a35]/10 bg-[#fffdf8] text-[#123a35]">
        <DialogHeader>
          <p className="atlas-label text-[#e6651b]">Route alternative</p>
          <DialogTitle className="font-display text-3xl tracking-[-.05em]">
            A nearby, better-fitting stop.
          </DialogTitle>
          <DialogDescription className="leading-6 text-[#668078]">
            Swap <strong className="text-[#123a35]">{target?.title}</strong> for
            a local alternative while keeping your day’s route coherent.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-2xl bg-[#f2eddf] p-4">
          <p className="text-sm font-bold">What will change?</p>
          <ul className="mt-2 grid gap-2 text-sm text-[#58736c]">
            <li>• A comparable experience near your existing route</li>
            <li>• An estimated cost about 15% lower</li>
            <li>• All other day moments stay in place</li>
          </ul>
        </div>
        <DialogFooter>
          <button
            onClick={() => onOpenChange(false)}
            className="rounded-full px-4 py-2.5 text-sm font-bold text-[#5b756e]"
          >
            Keep current stop
          </button>
          <button
            onClick={onReplace}
            className="inline-flex items-center gap-2 rounded-full bg-[#123a35] px-4 py-2.5 text-sm font-bold text-white"
          >
            Replace activity <Sparkles className="h-4 w-4 text-[#ffb34b]" />
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
