/** Monsoon Atlas itinerary: expandable daily route cards paired with a sticky, replaceable map visualization. */
import { setPageSEO } from "@/lib/seo";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarPlus,
  Clock,
  Globe,
  RefreshCw,
  Route,
  Undo2,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import SiteHeader from "@/components/SiteHeader";
import LiveRouteMap, { type MapPreviewPlace } from "@/components/LiveRouteMap";
import AttractionDiscovery, { type AttractionPlace } from "@/components/AttractionDiscovery";
import { ActivityCard, type SwapIntent } from "@/components/itinerary/ActivityCard";
import { InAppDirectionsModal, type DirectionsTarget } from "@/components/itinerary/InAppDirectionsModal";
import { ItineraryTransition } from "@/components/itinerary/ItineraryTransition";
import { DiningSection } from "@/components/itinerary/DiningSection";
import { type LocalFocusAnchor } from "@/components/itinerary/LocalPicksExplorer";
import { NearbyFoodModal, type NearbyFoodAnchor } from "@/components/itinerary/NearbyFoodModal";
import { OptimizationPreview } from "@/components/itinerary/OptimizationPreview";
import { ShowToDriverModal, type DriverCardTarget } from "@/components/itinerary/ShowToDriverModal";
import { StaysSection } from "@/components/itinerary/StaysSection";
import { TransportPartnersSection } from "@/components/itinerary/TransportPartnersSection";
import {
  ActionButton,
  BudgetSummary,
  Metric,
  ReplaceDialog,
  TripSummary,
} from "@/components/itinerary/ItinerarySummary";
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
import {
  formatDateRange,
  type Activity,
  type DayPlan,
  type ForgedTrip,
} from "@/lib/tripData";
import { formatCurrency } from "@/lib/currency";
import { estimateDestinationBudget, getDestinationBudgetCurrency, greatCircleDistanceKm } from "@/lib/budgetEstimate";
import { calculateAllBudgetScenarios, getTripNights } from "@/lib/tripBudget";
import { buildSingleDayPlan, scheduleActivitiesWithRouteLegs } from "@/lib/autonomousItinerary";
import { splitDestinationName } from "@/lib/destinationFormat";
import { preloadImages } from "@/lib/preloadImages";
import { computeFlightContext } from "@/lib/travelContext";
import {
  applyOptimizedDay,
  optimizeDay,
  restoreDay,
  type OptimizedDay,
} from "@/lib/itineraryOptimizer";

const TRANSITION_MIN_MS = 2300;

export default function Itinerary() {
  useEffect(() => setPageSEO({ title: "Your Itinerary | TripsForge", description: "View and edit your TripsForge itinerary.", path: "/itinerary", indexable: false }), []);
  const [mapPreview, setMapPreview] = useState<MapPreviewPlace | null>(null);
  const [buildingDayIndex, setBuildingDayIndex] = useState<number | null>(null);
  const [heroImageFailed, setHeroImageFailed] = useState(false);
  const { trip, isGenerating, finishGeneration, updateTrip } = useTrip();
  const formatMoney = (value: number) => formatCurrency(value, trip.plan.currency);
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
  const [driverTarget, setDriverTarget] = useState<DriverCardTarget | null>(null);
  const [directionsTarget, setDirectionsTarget] = useState<DirectionsTarget | null>(null);
  const [localFocus, setLocalFocus] = useState<LocalFocusAnchor | null>(null);
  const [foodModalAnchor, setFoodModalAnchor] = useState<NearbyFoodAnchor | null>(null);
  const [savedTripId, setSavedTripId] = useState<string | null>(() =>
    new URLSearchParams(window.location.search).get("saved")
  );
  const storedDestinationPoint = trip.destination.location;
  const hasDestinationCoordinates = Number.isFinite(storedDestinationPoint.lat) &&
    Number.isFinite(storedDestinationPoint.lng) && (storedDestinationPoint.lat !== 0 || storedDestinationPoint.lng !== 0);
  const destinationResolve = trpc.location.resolve.useQuery(
    { query: trip.plan.destination },
    { enabled: !hasDestinationCoordinates && trip.plan.destination.trim().length >= 2, retry: 1, staleTime: 60 * 60 * 1000 }
  );
  const destinationImage = trpc.destination.image.useQuery(
    { name: trip.destination.name || trip.plan.destination },
    { enabled: Boolean((trip.destination.name || trip.plan.destination).trim()), retry: false, staleTime: 24 * 60 * 60 * 1000 }
  );
  const destinationName = trip.destination.name || trip.plan.destination;
  const destinationPhotoFallbacks: Array<{ match: RegExp; url: string }> = [
    { match: /\bnew york\b|\bnyc\b/i, url: "/assets/hero-newyork.jpg" },
    { match: /\brome\b/i, url: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1800&q=85" },
    { match: /\bparis\b/i, url: "/assets/dest-paris.jpg" },
    { match: /\blondon\b/i, url: "/assets/dest-london.jpg" },
    { match: /\btokyo\b/i, url: "/assets/dest-tokyo.jpg" },
    { match: /\bkyoto\b/i, url: "/assets/dest-kyoto.jpg" },
    { match: /\bosaka\b/i, url: "/assets/dest-tokyo.jpg" },
    { match: /\bdubai\b/i, url: "/assets/dest-dubai.jpg" },
    { match: /\bbali\b/i, url: "/assets/dest-bali.jpg" },
    { match: /\budaipur\b/i, url: "/assets/dest-udaipur.jpg" },
    { match: /\brishikesh\b/i, url: "/assets/dest-rishikesh.jpg" },
    { match: /\bpatagonia\b/i, url: "/assets/dest-patagonia.jpg" },
    { match: /\bbarcelona\b/i, url: "https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=1800&q=85" },
    { match: /\bjaipur\b/i, url: "/assets/hero-jaipur.jpg" },
    { match: /\bdelhi\b/i, url: "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1800&q=85" },
  ];
  const destinationPhoto = trip.destination.image ||
    destinationImage.data?.image?.url ||
    destinationPhotoFallbacks.find(item => item.match.test(destinationName))?.url || "";
  const destinationPoint = hasDestinationCoordinates
    ? storedDestinationPoint
    : destinationResolve.data?.location ?? storedDestinationPoint;
  const flightContext = useMemo(
    () =>
      computeFlightContext({
        originLabel: trip.plan.startLocation,
        destinationLabel: trip.destination.name || trip.plan.destination,
        originPoint: trip.plan.startLocationPoint,
        destinationPoint:
          Number.isFinite(destinationPoint.lat) &&
          Number.isFinite(destinationPoint.lng) &&
          (destinationPoint.lat !== 0 || destinationPoint.lng !== 0)
            ? destinationPoint
            : undefined,
        travelDate: trip.plan.startDate,
      }),
    [
      trip.plan.startLocation,
      trip.destination.name,
      trip.plan.destination,
      trip.plan.startLocationPoint,
      destinationPoint,
      trip.plan.startDate,
    ],
  );
  const [swappingId, setSwappingId] = useState<string | null>(null);
  const resolvedDestination = useMemo(
    () => ({ ...trip.destination, location: destinationPoint }),
    [trip.destination, destinationPoint],
  );
  const trpcUtils = trpc.useUtils();
  const researchCityName = splitDestinationName(destinationName).title;
  const canResearchDestination = Number.isFinite(destinationPoint.lat) &&
    Number.isFinite(destinationPoint.lng) && (destinationPoint.lat !== 0 || destinationPoint.lng !== 0);
  const researchResult = trpc.places.research.useQuery(
    { lat: destinationPoint.lat, lng: destinationPoint.lng, radius: 12000, destination: researchCityName || undefined },
    { enabled: canResearchDestination, retry: 1, staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false }
  );
  useEffect(() => {
    const resolved = destinationResolve.data?.location;
    if (hasDestinationCoordinates || !resolved) return;
    if (!Number.isFinite(resolved.lat) || !Number.isFinite(resolved.lng) || (resolved.lat === 0 && resolved.lng === 0)) return;
    updateTrip({ ...trip, destination: { ...trip.destination, location: resolved } });
  }, [destinationResolve.data?.location, hasDestinationCoordinates, trip, updateTrip]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedError, setSavedError] = useState(false);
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
          await ensureSavedTripWorkspace(savedTripId);
        } catch {
          // Prepare Wayfinder lazily when the user opens /wayfinder.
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
  const [transitionProgress, setTransitionProgress] = useState(0);
  const [transitionAssetsReady, setTransitionAssetsReady] = useState(false);
  const [transitionMinDone, setTransitionMinDone] = useState(false);
  const preloadStartedRef = useRef(false);

  useEffect(() => {
    if (!isGenerating) {
      setTransitionProgress(0);
      setTransitionAssetsReady(false);
      setTransitionMinDone(false);
      preloadStartedRef.current = false;
      return;
    }
    setStage(0);
    setTransitionProgress(18);
    setTransitionMinDone(false);
    const t1 = window.setTimeout(() => { setStage(1); setTransitionProgress(current => Math.max(current, 40)); }, 550);
    const t2 = window.setTimeout(() => { setStage(2); setTransitionProgress(current => Math.max(current, 65)); }, 1150);
    const tMin = window.setTimeout(() => setTransitionMinDone(true), TRANSITION_MIN_MS);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tMin);
    };
  }, [isGenerating]);

  // Preload destination hero photo + top attraction photos while the curtain is visible
  // so everything renders instantaneously with zero pop-in once the itinerary opens.
  useEffect(() => {
    if (!isGenerating || preloadStartedRef.current) return;
    const coordsSettled = canResearchDestination || destinationResolve.isFetched || destinationResolve.isError;
    if (!coordsSettled) return;
    if (destinationImage.isLoading) return;
    if (canResearchDestination && researchResult.isLoading && !researchResult.isError) return;

    preloadStartedRef.current = true;
    let cancelled = false;
    setStage(3);
    setTransitionProgress(84);

    const placePhotos = (researchResult.data?.places ?? [])
      .map(p => p.image)
      .filter((u): u is string => Boolean(u))
      .slice(0, 4);

    void preloadImages([destinationPhoto, ...placePhotos], {
      maxCount: 5,
      perImageTimeoutMs: 2600,
      overallTimeoutMs: 4200,
    }).finally(() => {
      if (cancelled) return;
      setTransitionProgress(100);
      setTransitionAssetsReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [
    isGenerating,
    canResearchDestination,
    destinationResolve.isFetched,
    destinationResolve.isError,
    destinationImage.isLoading,
    researchResult.isLoading,
    researchResult.isError,
    researchResult.data?.places,
    destinationPhoto,
  ]);

  useEffect(() => {
    if (!isGenerating || !transitionMinDone || !transitionAssetsReady) return;
    const fadeTimer = window.setTimeout(() => {
      setResearchNotice(null);
      finishGeneration();
    }, 220);
    return () => window.clearTimeout(fadeTimer);
  }, [isGenerating, transitionMinDone, transitionAssetsReady, finishGeneration]);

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
        await ensureSavedTripWorkspace(stored.id);
      } catch {
        // Prepare Wayfinder lazily when the user opens /wayfinder.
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

  // A hard ceiling prevents a slow third-party provider trapping the user.
  useEffect(() => {
    if (!isGenerating) return;
    const timer = window.setTimeout(() => {
      setResearchNotice(null);
      finishGeneration();
    }, 10000);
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
  const addAttractionToDay = (place: AttractionPlace, dayIndex: number, replaceMealBreakId?: string) => {
    const existing = itineraryDays.some(item => item.activities.some(activity => activity.id === `osm-${place.id}`));
    if (existing && !replaceMealBreakId) {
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
      const buildActivity = (time: string, duration: string, marker: number): Activity => ({
        id: `osm-${place.id}`,
        time,
        title: place.name,
        description:
          place.description?.trim() ||
          [
            place.cuisine ? `${place.cuisine} dining` : (place.kind ?? place.category).replaceAll("_", " "),
            place.address ? `located at ${place.address}.` : `in ${splitDestinationName(trip.destination.name).title}.`,
          ].join(" "),
        category: categoryMap[place.category] ?? "Local pick",
        cost: 0,
        duration,
        distance: "Not calculated",
        marker,
        location: place.location,
        image: place.image || undefined,
        address: place.address || undefined,
        localName: place.localName || undefined,
        localAddress: place.localAddress || undefined,
        kind: place.kind,
        openingHours: place.openingHours || undefined,
        website: place.website || undefined,
        source: place.source,
        sourceUrl: place.sourceUrl,
        wikipediaUrl: place.wikipediaUrl,
      });

      if (replaceMealBreakId) {
        const replaced = item.activities.map((existingAct, idx) =>
          existingAct.id === replaceMealBreakId
            ? buildActivity(existingAct.time || times[Math.min(idx, times.length - 1)], existingAct.duration || "60 min", existingAct.marker || idx + 1)
            : existingAct,
        );
        return { ...item, activities: replaced };
      }

      const activity = buildActivity(
        times[Math.min(item.activities.length, times.length - 1)],
        "Time not verified",
        item.activities.length + 1,
      );
      return { ...item, activities: [...item.activities, activity], subtitle: `${item.activities.length + 1} selected places` };
    });
    const nextTrip = { ...trip, days: nextDays };
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    setActiveDay(dayIndex);
    setSelectedId(`osm-${place.id}`);
    toast.success(replaceMealBreakId ? `${place.name} set for lunch on Day ${dayIndex + 1}` : `${place.name} added to Day ${dayIndex + 1}`);
  };
  const logTransportCost = (amount: number, label: string) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const base = trip.budget.total > 0 ? trip.budget : displayedBudget;
    const nextTransportation = Math.round((base.transportation + amount) * 100) / 100;
    const nextBudget = {
      ...base,
      transportation: nextTransportation,
      total: Math.round((nextTransportation + base.hotels + base.food + base.activities + base.miscellaneous) * 100) / 100,
    };
    const nextTrip = { ...trip, budget: nextBudget };
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    toast.success(`Added ${formatMoney(amount)} to transport budget (${label})`);
  };
  const selectDay = (index: number, firstActivityId?: string) => {
    setMapPreview(null);
    setActiveDay(index);
    if (firstActivityId) setSelectedId(firstActivityId);
    window.requestAnimationFrame(() =>
      dayRefs.current[index]?.scrollIntoView({ block: "start", behavior: "smooth" })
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
  const buildDayOnDemand = async (targetDayIndex: number) => {
    if (!canResearchDestination) {
      toast.error("Location coordinates are missing for this destination.");
      return;
    }
    setBuildingDayIndex(targetDayIndex);
    try {
      let places =
        researchResult.data?.places?.length
          ? researchResult.data.places
          : (await researchResult.refetch()).data?.places ?? [];
      if (!places.length) {
        // Fallback to fast trending attractions endpoint if full research is unavailable.
        const nearby = await trpcUtils.places.nearby
          .fetch({
            lat: destinationPoint.lat,
            lng: destinationPoint.lng,
            category: "attraction",
            radius: 10000,
            destination: researchCityName || undefined,
          })
          .catch(() => null);
        places = (nearby?.places ?? []).map(place => ({
          ...place,
          category: (
            ["attraction", "culture", "nature", "food", "family", "heritage", "adventure"].includes(place.category)
              ? place.category
              : "attraction"
          ) as "attraction" | "culture" | "nature" | "food" | "family" | "heritage" | "adventure",
        }));
      }
      if (!places.length) {
        toast.info("No nearby places found right now. Try browsing a collection above.");
        return;
      }
      const readyTrip = {
        ...trip,
        destination: { ...trip.destination, location: destinationPoint },
        days: itineraryDays,
      };
      const isLongHaulArrivalDay = targetDayIndex === 0 && Boolean(flightContext?.isLongHaul);
      const updated = buildSingleDayPlan(readyTrip, targetDayIndex, places, {
        startHour: isLongHaulArrivalDay ? 15 : 9,
        maxStops: isLongHaulArrivalDay ? 3 : undefined,
        clusterByNeighborhood: true,
        arrivalNote: isLongHaulArrivalDay
          ? `After ${flightContext?.flightTimeLabel ?? "long-haul"} flight${flightContext?.timezoneShiftLabel ? ` (${flightContext.timezoneShiftLabel})` : ""}`
          : undefined,
      });
      const addedCount =
        updated.days[targetDayIndex].activities.length -
        itineraryDays[targetDayIndex].activities.length;
      if (addedCount <= 0) {
        toast.info("No new matching places left to add for this day.");
        return;
      }
      updateTrip(updated);
      setActiveDay(targetDayIndex);
      setSelectedId(updated.days[targetDayIndex].activities[0]?.id ?? "");
      if (user) void persistTrip(updated, false);
      toast.success(`Added ${addedCount} stops to Day ${itineraryDays[targetDayIndex].day}`);
      window.setTimeout(() => {
        document.getElementById("route-studio")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch {
      toast.error("Couldn’t build this day right now. Please try again.");
    } finally {
      setBuildingDayIndex(null);
    }
  };
  const handleQuickSwap = async (dayIndex: number, activity: Activity, intent: SwapIntent) => {
    const anchor = activity.location ?? destinationPoint;
    if (!anchor || (anchor.lat === 0 && anchor.lng === 0)) {
      setReplaceTarget(activity);
      return;
    }
    setSwappingId(activity.id);
    try {
      const usedTitles = new Set(
        itineraryDays.flatMap(d => d.activities.map(a => a.title.trim().toLowerCase())),
      );
      let pool: AttractionPlace[] = (researchResult.data?.places ?? []) as AttractionPlace[];
      if (pool.length < 4) {
        const nearby = await trpcUtils.places.nearby
          .fetch({
            lat: anchor.lat,
            lng: anchor.lng,
            category: intent === "cheaper" ? "nature" : intent === "quieter" ? "culture" : "attraction",
            radius: 6000,
            destination: researchCityName || undefined,
          })
          .catch(() => null);
        if (nearby?.places?.length) {
          pool = [...pool, ...(nearby.places as AttractionPlace[])];
        }
      }
      const candidates = pool.filter(place => {
        if (!place.name || usedTitles.has(place.name.trim().toLowerCase())) return false;
        if (place.category === "lodging") return false;
        return Number.isFinite(place.location?.lat) && Number.isFinite(place.location?.lng);
      });
      if (!candidates.length) {
        toast.info("No instant swap found — pick an alternative below.");
        setReplaceTarget(activity);
        return;
      }
      const prevActivity = itineraryDays[dayIndex]?.activities.find(
        (_, i, arr) => arr[i + 1]?.id === activity.id,
      );
      const refPoint = prevActivity?.location ?? anchor;
      const scored = candidates.map(place => {
        const dist = greatCircleDistanceKm(refPoint, place.location);
        const kind = (place.kind ?? place.category ?? "").toLowerCase();
        let score = 0;
        if (intent === "closer") {
          score = -dist;
        } else if (intent === "cheaper") {
          const isFreeFriendly = /park|garden|memorial|monument|square|viewpoint|library|beach|bridge|plaza|walk|historic|temple|church|nature/.test(kind) || place.category === "nature" || place.category === "heritage";
          score = (isFreeFriendly ? 10 : 0) - dist * 0.4;
        } else {
          // quieter
          const isCalm = /garden|gallery|library|park|nature|museum|viewpoint|historic|temple|church/.test(kind);
          const isBustling = /times square|mall|nightlife|market|theme_park|bar|club|stadium|zoo/.test(`${kind} ${place.name}`.toLowerCase());
          score = (isCalm ? 8 : 0) - (isBustling ? 10 : 0) - dist * 0.3;
        }
        return { place, score };
      });
      scored.sort((a, b) => b.score - a.score);
      const chosen = scored[0].place;
      const updatedDays = itineraryDays.map((item, idx) =>
        idx !== dayIndex
          ? item
          : {
              ...item,
              activities: item.activities.map(entry =>
                entry.id === activity.id
                  ? {
                      ...entry,
                      id: `swap-${chosen.id}`,
                      title: chosen.name,
                      description:
                        chosen.description?.trim() ||
                        (chosen.address
                          ? `${chosen.category} stop located at ${chosen.address}.`
                          : `${chosen.category} stop in ${splitDestinationName(trip.destination.name).title}.`),
                      location: chosen.location,
                      address: chosen.address,
                      localName: chosen.localName,
                      localAddress: chosen.localAddress,
                      image: chosen.image,
                      website: chosen.website,
                      openingHours: chosen.openingHours,
                      kind: chosen.kind,
                      sourceUrl: chosen.wikipediaUrl || chosen.sourceUrl,
                      distance: "Not calculated",
                      travelTime: undefined,
                      cost: 0,
                    }
                  : entry,
              ),
            },
      );
      const nextTrip = { ...trip, days: updatedDays };
      updateTrip(nextTrip);
      if (user) void persistTrip(nextTrip, false);
      toast.success(`Swapped for ${chosen.name} (${intent})`);
    } catch {
      toast.error("Couldn't swap this stop right now. Try browsing alternatives.");
    } finally {
      setSwappingId(null);
    }
  };
  const clearDay = (targetDayIndex: number) => {
    const updatedDays = itineraryDays.map((item, idx) =>
      idx === targetDayIndex ? { ...item, activities: [], subtitle: "No stops scheduled yet" } : item
    );
    const nextTrip = { ...trip, days: updatedDays };
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    toast.success(`Cleared Day ${itineraryDays[targetDayIndex].day}`);
  };
  const adjustDay = (kind: "relaxed" | "regenerate") => {
    const currentDay = itineraryDays[activeDay];
    if (!currentDay || currentDay.activities.length < 2) {
      toast.message("Add at least two stops to adjust this day.");
      return;
    }
    const updatedDays = itineraryDays.map((item, index) => {
      if (index !== activeDay) return item;
      if (kind === "relaxed" && item.activities.length > 2)
        return {
          ...item,
          subtitle: `${item.activities.length - 1} stops scheduled`,
          activities: item.activities.slice(0, -1),
        };
      return {
        ...item,
        subtitle: `${item.activities.length} stops scheduled`,
        activities: [...item.activities.slice(1), item.activities[0]].map(
          (activity, idx) => ({ ...activity, marker: idx + 1 })
        ),
      };
    });
    const nextTrip = { ...trip, days: updatedDays };
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    toast.success(
      kind === "relaxed" ? "Removed the last stop for a lighter pace" : "Day order refreshed"
    );
  };
  const replaceActivity = (place: AttractionPlace) => {
    if (!replaceTarget) return;
    const updatedDays = itineraryDays.map(item => ({
      ...item,
      activities: item.activities.map(activity =>
        activity.id === replaceTarget.id
          ? {
              ...activity,
              title: place.name,
              description:
                place.description?.trim() ||
                (place.address
                  ? `${place.category} stop located at ${place.address}.`
                  : `${place.category} stop in ${splitDestinationName(trip.destination.name).title}.`),
              location: place.location,
              address: place.address,
              localName: place.localName,
              localAddress: place.localAddress,
              image: place.image,
              website: place.website,
              openingHours: place.openingHours,
              kind: place.kind,
              sourceUrl: place.wikipediaUrl || place.sourceUrl,
              distance: "Not calculated",
              travelTime: undefined,
              cost: 0,
            }
          : activity
      ),
    }));
    const nextTrip = { ...trip, days: updatedDays };
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    setReplaceTarget(null);
    toast.success(`Replaced with ${place.name}`);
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
    if (!user) {
      toast.info("Sign in to save, share, or export this itinerary.");
      navigate("/account?next=/itinerary");
      return;
    }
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
    const transport = (trip.transportLegs ?? []).filter(leg => leg.enabled).map((leg, index) => `<li><strong>Leg ${index + 1}: ${escape(leg.origin)} → ${escape(leg.destination)}</strong><br>${escape(leg.mode)} · ${escape(leg.travelDate || "Date not set")} · ${escape(formatMoney(leg.unitCost))} traveller estimate</li>`).join("");
    const days = itineraryDays
      .map(
        item =>
          `<section><h2>Day ${item.day}: ${escape(item.title)}</h2><p>${escape(item.subtitle)}</p><ol>${item.activities.map(activity => `<li><strong>${escape(activity.time)} — ${escape(activity.title)}</strong><br>${escape(activity.description)}<br><small>${escape(activity.duration)} · ${escape(activity.distance)} · ${activity.cost ? formatCurrency(activity.cost, trip.plan.currency) : "Price not provided"}</small></li>`).join("")}</ol></section>`
      )
      .join("");
    const cleanDest = splitDestinationName(trip.destination.name).title;
    const documentHtml = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(cleanDest)} — TripsForge</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:760px;margin:48px auto;padding:0 24px;color:#202b28;background:#faf9f6;line-height:1.55}h1,h2{font-family:Georgia,serif}h1{font-size:40px;margin-bottom:6px}h2{margin-top:32px;border-bottom:1px solid #d5d7cf;padding-bottom:8px}li{margin:16px 0}small,p{color:#52645b}.meta{padding:12px 16px;background:#efeee8;border-radius:8px}</style></head><body><h1>${escape(cleanDest)}</h1><p class="meta">${escape(formatDateRange(trip.plan.startDate, trip.plan.endDate))} · ${travellers} travellers · ${escape(formatMoney(displayedBudget.total))} estimate</p>${transport ? `<section><h2>Transport</h2><ol>${transport}</ol></section>` : ""}${days}</body></html>`;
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
  if (isGenerating) {
    const { title: loadingTitle, region: loadingRegion } = splitDestinationName(
      trip.destination.name || trip.plan.destination,
    );
    return (
      <ItineraryTransition
        destination={loadingTitle}
        region={loadingRegion}
        dateRange={formatDateRange(trip.plan.startDate, trip.plan.endDate)}
        travellers={travellers}
        nights={getTripNights(trip.plan.startDate, trip.plan.endDate)}
        photoUrl={destinationPhoto}
        stage={stage}
        progress={transitionProgress}
      />
    );
  }

  if (savedTripId && (authLoading || savedLoading))
    return (
      <div className="min-h-screen bg-[#faf9f6] text-[#202b28]">
        <SiteHeader />
        <main className="mx-auto max-w-[1440px] px-5 py-5 lg:px-10 lg:py-7" aria-busy="true" aria-label="Loading itinerary">
          <div className="h-4 w-36 animate-pulse rounded bg-[#e8e5dc]" />
          <div className="mt-4 h-[260px] w-full animate-pulse rounded-lg bg-[#e6e3da] sm:h-[340px]" />
          <div className="mt-6 grid grid-cols-3 gap-6 border-y border-[#202b28]/10 py-5">
            <div className="space-y-2">
              <div className="h-3 w-20 animate-pulse rounded bg-[#e8e5dc]" />
              <div className="h-7 w-24 animate-pulse rounded bg-[#e6e3da]" />
            </div>
            <div className="space-y-2">
              <div className="h-3 w-20 animate-pulse rounded bg-[#e8e5dc]" />
              <div className="h-7 w-24 animate-pulse rounded bg-[#e6e3da]" />
            </div>
            <div className="space-y-2">
              <div className="h-3 w-20 animate-pulse rounded bg-[#e8e5dc]" />
              <div className="h-7 w-20 animate-pulse rounded bg-[#e6e3da]" />
            </div>
          </div>
          <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-4">
              <div className="h-16 w-full animate-pulse rounded-md bg-[#efeee8]" />
              <div className="h-24 w-full animate-pulse rounded-md bg-[#efeee8]" />
              <div className="h-24 w-full animate-pulse rounded-md bg-[#efeee8]" />
            </div>
            <div className="hidden h-64 animate-pulse rounded-md bg-[#efeee8] lg:block" />
          </div>
        </main>
      </div>
    );
  if (savedTripId && !isAuthenticated)
    return (
      <div className="min-h-screen bg-[#faf9f6] text-[#202b28]">
        <SiteHeader />
        <main className="grid min-h-[65vh] place-items-center px-5">
          <div className="max-w-md rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] p-8 text-center">
            <h1 className="font-display text-3xl tracking-[-.04em]">
              Sign in to open this trip
            </h1>
            <p className="mt-3 text-sm leading-6 text-[#52645b]">
              Saved itineraries are private to the account that created them.
            </p>
            <Link
              href="/account?next=/itinerary"
              className="mt-6 inline-flex min-h-11 items-center rounded-md bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#21423a]"
            >
              Sign in
            </Link>
          </div>
        </main>
      </div>
    );
  if (savedTripId && savedError)
    return (
      <div className="min-h-screen bg-[#faf9f6] text-[#202b28]">
        <SiteHeader />
        <main className="grid min-h-[65vh] place-items-center px-5">
          <div className="max-w-md rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] p-8 text-center">
            <h1 className="font-display text-3xl tracking-[-.04em]">
              Itinerary unavailable
            </h1>
            <p className="mt-3 text-sm leading-6 text-[#52645b]">
              This trip may have been removed or you may not have access to view it.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/trips"
                className="inline-flex min-h-10 items-center rounded-md bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6]"
              >
                My trips
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSavedTripId(null);
                  navigate("/itinerary", { replace: true });
                }}
                className="inline-flex min-h-10 items-center rounded-md border border-[#202b28]/18 px-5 text-sm font-semibold text-[#202b28]"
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
      <div className="min-h-screen bg-[#faf9f6] text-[#202b28]">
        <SiteHeader />
        <main className="mx-auto grid min-h-[65vh] max-w-xl place-items-center px-5 py-10 text-center">
          <section className="w-full rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] p-8 sm:p-10">
            <h1 className="font-display text-3xl tracking-[-.04em] sm:text-4xl">Plan a trip</h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#52645b]">Choose a destination and dates to build a day-by-day itinerary. Nothing is saved until you choose to save it.</p>
            <Link href="/planner" className="mt-6 inline-flex min-h-11 items-center rounded-md bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6]">Create an itinerary</Link>
          </section>
        </main>
      </div>
    );
  }
  const { title: destTitle, region: destRegion } = splitDestinationName(trip.destination.name);
  const existingTitles = new Set(itineraryDays.flatMap(entry => entry.activities.map(activity => activity.title.trim().toLowerCase())));
  const nightCount = getTripNights(trip.plan.startDate, trip.plan.endDate);
  const isResolvingLocation = !hasDestinationCoordinates && destinationResolve.isFetching;
  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#202b28]">
      <SiteHeader />

      {/* Full-bleed editorial destination cover */}
      <section className="relative isolate overflow-hidden bg-[#17312b] text-white">
        {destinationPhoto && !heroImageFailed && (
          <img
            src={destinationPhoto}
            alt={destTitle}
            className="absolute inset-0 -z-20 h-full w-full object-cover"
            loading="eager"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            onError={() => setHeroImageFailed(true)}
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b1f1b]/95 via-[#0b1f1b]/50 to-[#0b1f1b]/25" />

        <div className="mx-auto flex min-h-[360px] max-w-[1440px] flex-col justify-between px-5 py-6 sm:min-h-[440px] sm:py-8 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/planner"
              className="inline-flex items-center gap-2 rounded-md border border-white/25 bg-[#111917]/55 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#111917]/80"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} /> Edit trip
            </Link>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={saveTrip}
                disabled={isSaving}
                className="rounded-md border border-white/25 bg-[#111917]/55 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#111917]/80 disabled:opacity-50"
              >
                {isSaving ? "Saving…" : savedTripId ? "Save changes" : "Save trip"}
              </button>
              <button
                type="button"
                onClick={share}
                disabled={isSharing}
                className="rounded-md border border-white/25 bg-[#111917]/55 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#111917]/80 disabled:opacity-50"
              >
                {isSharing ? "Sharing…" : "Share"}
              </button>
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              {destRegion && (
                <p className="text-xs font-medium tracking-wide text-white/80 sm:text-sm">{destRegion}</p>
              )}
              <h1 className="mt-1 font-display text-5xl leading-[0.98] tracking-[-.045em] text-white sm:text-7xl">
                {destTitle}
              </h1>
              <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-medium text-white/90">
                <span>{formatDateRange(trip.plan.startDate, trip.plan.endDate)}</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span>{travellers} traveller{travellers === 1 ? "" : "s"}</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span>{displayedBudget.total > 0 ? `${formatCurrency(displayedBudget.total, trip.plan.currency)} est.` : "Custom budget"}</span>
                {activityCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-white/40">·</span>
                    <span>{activityCount} {activityCount === 1 ? "stop" : "stops"}</span>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {itineraryDays.length > 0 && activityCount === 0 && (
                <button
                  type="button"
                  disabled={buildingDayIndex !== null || !canResearchDestination}
                  onClick={() => void buildDayOnDemand(0)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#faf9f6] px-6 text-sm font-semibold text-[#202b28] transition-colors hover:bg-[#f3f1ec] disabled:opacity-60"
                >
                  <CalendarPlus className="h-4 w-4" strokeWidth={1.5} />
                  {buildingDayIndex === 0 ? "Building Day 1…" : "Build Day 1"}
                </button>
              )}
              <button
                type="button"
                onClick={() => scrollToSection("discover-attractions")}
                className="inline-flex min-h-11 items-center rounded-md border border-white/30 bg-[#111917]/50 px-5 text-sm font-semibold text-white transition-colors hover:bg-[#111917]/75"
              >
                Explore collections
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("itinerary-map")}
                className="inline-flex min-h-11 items-center rounded-md border border-white/30 bg-[#111917]/50 px-5 text-sm font-semibold text-white transition-colors hover:bg-[#111917]/75"
              >
                Open map
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Slim editorial section jumper & key metrics */}
      <div className="sticky top-0 z-20 border-b border-[#202b28]/12 bg-[#faf9f6]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 overflow-x-auto px-5 py-2.5 lg:px-10 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <nav aria-label="Jump to section" className="flex items-center gap-1">
            {[
              ["discover-attractions", "Discover"],
              ["route-studio", "Your plan"],
              ["itinerary-map", "Map"],
              ["stays", "Stays"],
              ["dining", "Dining"],
              ["budget-tools", "Budget"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => scrollToSection(id)}
                className="shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#52645b] transition-colors hover:bg-[#efeee8] hover:text-[#17312b] sm:text-sm"
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="hidden items-center gap-5 text-xs font-medium text-[#52645b] md:flex">
            <span>
              <strong className="font-semibold text-[#202b28]">
                {displayedBudget.total > 0 ? formatCurrency(displayedBudget.total, trip.plan.currency) : "—"}
              </strong>{" "}
              est. total
            </span>
            <span>
              <strong className="font-semibold text-[#202b28]">{itineraryDays.length}</strong>{" "}
              {itineraryDays.length === 1 ? "day" : "days"} ·{" "}
              <strong className="font-semibold text-[#202b28]">{activityCount}</strong>{" "}
              {activityCount === 1 ? "stop" : "stops"}
            </span>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1440px] space-y-16 px-5 py-10 sm:py-12 lg:px-10">
        {researchNotice && (
          <div className="border-l-2 border-[#17312b] bg-[#efeee8] px-4 py-2.5 text-sm leading-6 text-[#40534b]" aria-live="polite">
            {researchNotice}
          </div>
        )}

        {/* Signature sliding photo niche carousel + highlights */}
        <AttractionDiscovery
          destination={trip.destination.name}
          location={destinationPoint}
          days={itineraryDays.map(item => ({ day: item.day, title: item.title }))}
          itineraryDays={itineraryDays}
          existingTitles={existingTitles}
          seedPlaces={researchResult.data?.places ?? []}
          destinationPhoto={destinationPhoto}
          isResolvingLocation={isResolvingLocation}
          defaultDayIndex={activeDay}
          currency={trip.plan.currency}
          onLogTransportCost={logTransportCost}
          onAdd={addAttractionToDay}
          onPreviewOnMap={place => {
            setMapPreview({
              id: `preview-${place.id}`,
              title: place.name,
              location: place.location,
              description: place.address || place.description,
              category: place.category,
            });
            window.setTimeout(() => {
              document.getElementById("itinerary-map")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 60);
          }}
        />

        {/* Side-by-side day route planner + upgraded multi-day map studio */}
        <section id="route-studio" className="scroll-mt-24 border-t border-[#202b28]/10 pt-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl tracking-[-.04em] text-[#202b28] sm:text-4xl">
                Your plan & route map
              </h2>
              <p className="mt-1.5 text-sm text-[#52645b]">
                Build one day at a time around your interests, or see every stop together on the map with travel times.
              </p>
            </div>
            {itineraryDays.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1" aria-label="Jump to itinerary day">
                {itineraryDays.map((item, index) => (
                  <button
                    key={item.day}
                    type="button"
                    onClick={() => selectDay(index, item.activities[0]?.id)}
                    aria-current={activeDay === index ? "step" : undefined}
                    className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                      activeDay === index
                        ? "bg-[#17312b] text-[#faf9f6]"
                        : "bg-[#efeee8] text-[#52645b] hover:text-[#202b28]"
                    }`}
                  >
                    Day {item.day}
                    <span className={`ml-1.5 ${activeDay === index ? "text-white/75" : "text-[#66766e]"}`}>
                      {item.activities.length}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {itineraryDays.length === 0 ? (
            <div className="rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-8 text-center">
              <h3 className="font-display text-2xl text-[#202b28]">No day plans yet</h3>
              <p className="mt-2 text-sm text-[#52645b]">Choose travel dates in trip details to create your schedule.</p>
              <Link href="/planner" className="mt-5 inline-flex min-h-10 items-center rounded-full bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6]">
                Edit trip details
              </Link>
            </div>
          ) : (
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_480px] xl:grid-cols-[minmax(0,1fr)_520px]">
              <div className="min-w-0">
                {(() => {
                  const item = itineraryDays[activeDay];
                  if (!item) return null;
                  const index = activeDay;
                  const buildingThisDay = buildingDayIndex === index;
                  return (
                    <article
                      ref={element => {
                        dayRefs.current[index] = element;
                      }}
                      className="scroll-mt-24"
                    >
                      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#202b28]/12 pb-3">
                        <div>
                          <h3 className="font-display text-2xl tracking-[-.03em] text-[#202b28]">
                            Day {item.day}{item.title && !/^Day \d+$/i.test(item.title) ? ` · ${item.title}` : ""}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#66766e]">
                            {item.activities.length > 0
                              ? `${item.activities.length} ${item.activities.length === 1 ? "stop" : "stops"} scheduled`
                              : "Open day — build it around your interests or pick from Discover above"}
                          </p>
                        </div>
                        {item.activities.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            {item.activities.length >= 2 && (
                              <>
                                <ActionButton
                                  icon={<Route className="h-3.5 w-3.5" />}
                                  text="Optimize my day"
                                  onClick={previewOptimization}
                                />
                                <ActionButton
                                  icon={<RefreshCw className="h-3.5 w-3.5" />}
                                  text="Reorder"
                                  onClick={() => adjustDay("regenerate")}
                                />
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => clearDay(index)}
                              className="text-xs font-medium text-[#66766e] underline underline-offset-4 hover:text-[#9f3a2b]"
                            >
                              Clear day
                            </button>
                          </div>
                        )}
                      </div>

                      {optimizationPreview?.dayIndex === index && (
                        <OptimizationPreview
                          before={optimizationPreview.before}
                          result={optimizationPreview.result}
                          onApply={applyOptimization}
                          onDismiss={() => setOptimizationPreview(null)}
                        />
                      )}
                      {undoSnapshot?.dayIndex === index && (
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#202b28]/12 bg-[#efeee8] px-4 py-3 text-sm">
                          <p>
                            <strong>Concierge update applied.</strong> Day order updated.
                          </p>
                          <button
                            type="button"
                            onClick={undoOptimization}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#17312b] px-3.5 py-1.5 text-xs font-semibold text-[#faf9f6]"
                          >
                            <Undo2 className="h-3.5 w-3.5" /> Undo
                          </button>
                        </div>
                      )}

                      {index === 0 && flightContext?.isLongHaul && (
                        <div
                          role="note"
                          className="mb-5 flex flex-col gap-2 rounded-lg border border-[#202b28]/14 bg-[#f3f1ec] px-4 py-3.5 text-sm text-[#202b28]"
                        >
                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Clock className="h-3.5 w-3.5 text-[#52645b]" strokeWidth={1.5} />
                              {flightContext.flightTimeLabel} flight
                            </span>
                            {flightContext.timezoneShiftLabel && (
                              <span className="inline-flex items-center gap-1.5 text-[#40534b]">
                                <Globe className="h-3.5 w-3.5 text-[#52645b]" strokeWidth={1.5} />
                                {flightContext.timezoneShiftLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-xs leading-5 text-[#52645b]">
                            Day 1 starts lightly at 3:00 PM local time after landing — no heavy morning sightseeing scheduled.
                          </p>
                        </div>
                      )}

                      {item.activities.length === 0 ? (
                        <div className="flex flex-col items-start justify-between gap-5 rounded-lg border border-dashed border-[#202b28]/20 bg-[#f3f1ec] p-6 sm:flex-row sm:items-center sm:p-7">
                          <div>
                            <h4 className="font-display text-xl text-[#202b28]">Day {item.day} is ready to plan</h4>
                            <p className="mt-1 max-w-md text-sm leading-6 text-[#52645b]">
                              Build a neighborhood-clustered route around {trip.plan.interests.slice(0, 3).join(", ") || "top sights"}, or tap any place above to add it.
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={buildingThisDay || !canResearchDestination}
                            onClick={() => void buildDayOnDemand(index)}
                            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md bg-[#202b28] px-6 text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#31423e] disabled:opacity-50"
                          >
                            <CalendarPlus className="h-4 w-4" strokeWidth={1.5} />
                            {buildingThisDay ? `Building Day ${item.day}…` : `Build Day ${item.day}`}
                          </button>
                        </div>
                      ) : (
                        <ol className="pl-3.5 pt-1 sm:pl-4">
                          {item.activities.map((activity, activityIndex) => (
                            <li key={activity.id}>
                              <ActivityCard
                                activity={activity}
                                destinationCity={destTitle}
                                routeLeg={(() => {
                                  if (!liveRoute.data?.available || !liveRoute.data.legs) return undefined;
                                  const stopIndex = routableStops.findIndex(stop => stop.id === activity.id);
                                  return stopIndex > 0 ? liveRoute.data.legs[stopIndex - 1] : undefined;
                                })()}
                                currency={trip.plan.currency}
                                selected={selectedId === activity.id}
                                saved={saved.includes(activity.id)}
                                onSelect={() => {
                                  setMapPreview(null);
                                  setSelectedId(activity.id);
                                }}
                                onShowOnMap={() => {
                                  setMapPreview(null);
                                  setSelectedId(activity.id);
                                  document.getElementById("itinerary-map")?.scrollIntoView({ behavior: "smooth", block: "start" });
                                }}
                                onOpenDirections={() => {
                                  if (!activity.location) return;
                                  const prevActivity = activityIndex > 0 ? item.activities[activityIndex - 1] : undefined;
                                  setDirectionsTarget({
                                    title: activity.title,
                                    location: activity.location,
                                    address: activity.address,
                                    localName: activity.localName,
                                    localAddress: activity.localAddress,
                                    fromLocation: prevActivity?.location,
                                    fromTitle: prevActivity?.title,
                                  });
                                }}
                                onFindFoodNearby={() => {
                                  const isBreak = activity.kind === "meal_break";
                                  const prevWithLocation = [...item.activities.slice(0, activityIndex)]
                                    .reverse()
                                    .find(prev => prev.location && (prev.location.lat !== 0 || prev.location.lng !== 0));
                                  const anchorLoc = activity.location && (activity.location.lat !== 0 || activity.location.lng !== 0)
                                    ? activity.location
                                    : prevWithLocation?.location ?? destinationPoint;
                                  if (!anchorLoc || (anchorLoc.lat === 0 && anchorLoc.lng === 0)) return;
                                  setFoodModalAnchor({
                                    title: isBreak ? (prevWithLocation?.title || destTitle) : activity.title,
                                    location: anchorLoc,
                                    replaceMealBreakId: isBreak ? activity.id : undefined,
                                    dayIndex: index,
                                  });
                                }}
                                onSave={() => saveActivity(activity.id)}
                                onShowDriverCard={() =>
                                  setDriverTarget({
                                    title: activity.title,
                                    localName: activity.localName,
                                    address: activity.address,
                                    localAddress: activity.localAddress,
                                    location: activity.location,
                                  })
                                }
                                onReplace={() => setReplaceTarget(activity)}
                                onQuickSwap={intent => void handleQuickSwap(index, activity, intent)}
                                swapping={swappingId === activity.id}
                                dayIndex={index}
                                days={itineraryDays.map((entry, dayIdx) => ({ day: entry.day, title: entry.title, index: dayIdx }))}
                                activityIndex={activityIndex}
                                activityCount={item.activities.length}
                                onMoveUp={() => updateActivityOrder(index, activity.id, -1)}
                                onMoveDown={() => updateActivityOrder(index, activity.id, 1)}
                                onRemove={() => removeActivity(index, activity.id)}
                                onMoveDay={target => moveActivityToDay(index, activity.id, target)}
                              />
                            </li>
                          ))}
                        </ol>
                      )}
                    </article>
                  );
                })()}
              </div>

              <aside className="lg:sticky lg:top-20 lg:h-fit">
                <LiveRouteMap
                  destination={resolvedDestination}
                  activities={day?.activities ?? []}
                  allDays={itineraryDays}
                  activeDayIndex={activeDay}
                  selectedId={selectedId}
                  previewPlace={mapPreview}
                  onClearPreview={() => setMapPreview(null)}
                  isResolvingLocation={isResolvingLocation}
                  currency={trip.plan.currency}
                  onLogTransportCost={logTransportCost}
                  onSelect={(id, targetDayIndex) => {
                    setMapPreview(null);
                    if (typeof targetDayIndex === "number" && targetDayIndex !== activeDay) {
                      setActiveDay(targetDayIndex);
                    }
                    setSelectedId(id);
                  }}
                  route={liveRoute.data}
                />
              </aside>
            </div>
          )}
        </section>

        {/* Standalone Stays section — live hotels, clean room cards, detail modal & partner buttons */}
        <StaysSection
          cityName={destTitle}
          fullDestination={trip.destination.name}
          startDate={trip.plan.startDate}
          endDate={trip.plan.endDate}
          adults={trip.plan.adults}
          childrenCount={trip.plan.children}
          currency={trip.plan.currency}
          onOpenHotelDirections={hotel => {
            if (!hotel.location) return;
            setDirectionsTarget({
              title: hotel.name,
              location: hotel.location,
              address: hotel.address,
              fromLocation: itineraryDays[activeDay]?.activities?.[0]?.location ?? destinationPoint,
              fromTitle: itineraryDays[activeDay]?.activities?.[0]?.title ?? destTitle,
            });
          }}
        />

        {/* Standalone Dining section — cuisine photography, price ranges, fixed addresses & menu buttons */}
        <DiningSection
          cityName={destTitle}
          cityCenter={destinationPoint}
          currency={trip.plan.currency}
          days={itineraryDays.map(entry => ({ day: entry.day, title: entry.title }))}
          targetDayIndex={activeDay}
          existingTitles={existingTitles}
          focusAnchor={localFocus}
          onClearFocus={() => setLocalFocus(null)}
          onAddPlace={addAttractionToDay}
          onPreviewOnMap={place => {
            setMapPreview({
              id: `preview-${place.id}`,
              title: place.name,
              location: place.location,
              description: place.description,
              category: place.category,
            });
            document.getElementById("itinerary-map")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        />

        {/* Budget & trip tools band */}
        <section id="budget-tools" className="scroll-mt-24 border-t border-[#202b28]/10 pt-12">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl tracking-[-.04em] text-[#202b28] sm:text-4xl">
                Budget & trip tools
              </h2>
              <p className="mt-1.5 text-sm text-[#52645b]">
                Indicative estimates for {destTitle}, saved transport legs, and trip utilities.
              </p>
            </div>
          </div>

          <div className="mb-8 grid grid-cols-3 gap-4 border-b border-[#202b28]/12 pb-6 sm:gap-8">
            <Metric
              label="Estimated total"
              value={displayedBudget.total > 0 ? formatCurrency(displayedBudget.total, trip.plan.currency) : "Not set"}
              note={nightCount > 0 ? `${nightCount} ${nightCount === 1 ? "night" : "nights"}` : "Day trip"}
            />
            <Metric
              label="Per person"
              value={displayedBudget.total > 0 ? formatMoney(Math.round(displayedBudget.total / Math.max(1, travellers))) : "Not set"}
              note={`${travellers} ${travellers === 1 ? "traveller" : "travellers"}`}
            />
            <Metric
              label="Route"
              value={
                liveRoute.data?.available && liveRoute.data.distanceKm
                  ? `${liveRoute.data.distanceKm} km`
                  : tripRoute.data?.available && tripRoute.data.distanceKm
                    ? `${tripRoute.data.distanceKm} km`
                    : `${activityCount} stops`
              }
              note={
                liveRoute.data?.available && liveRoute.data.duration
                  ? liveRoute.data.duration
                  : tripRoute.isLoading && tripRouteDays.length > 0
                    ? "Calculating…"
                    : `${itineraryDays.length} ${itineraryDays.length === 1 ? "day" : "days"}`
              }
            />
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            <div className="space-y-6">
              <BudgetSummary trip={trip} budget={displayedBudget} />
              <TransportPartnersSection
                legs={trip.transportLegs ?? []}
                startLocation={trip.plan.startLocation}
                destinationTitle={destTitle}
                startDate={trip.plan.startDate}
                isSaved={Boolean(savedTripId)}
                formatMoney={formatMoney}
              />
            </div>

            <div className="space-y-6">
              <TripSummary
                trip={trip}
                onShare={share}
                onSave={saveTrip}
                onExport={exportTrip}
                isSaving={isSaving}
                isSharing={isSharing}
                isSaved={Boolean(savedTripId)}
                isSignedIn={Boolean(user)}
              />

              <section className="divide-y divide-[#202b28]/10 rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9]">
                <div className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl text-[#202b28]">Wayfinder</h3>
                    <p className="mt-0.5 text-sm text-[#52645b]">Log disruptions and check schedule impacts.</p>
                  </div>
                  {savedTripId ? (
                    <Link href={`/wayfinder?saved=${savedTripId}`} className="inline-flex min-h-9 items-center rounded-full bg-[#17312b] px-5 text-xs font-semibold text-[#faf9f6]">
                      Open
                    </Link>
                  ) : (
                    <button type="button" onClick={saveTrip} disabled={isSaving} className="inline-flex min-h-9 items-center rounded-full bg-[#17312b] px-5 text-xs font-semibold text-[#faf9f6] disabled:opacity-50">
                      {isSaving ? "Saving…" : "Save to open"}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl text-[#202b28]">Simulator</h3>
                    <p className="mt-0.5 text-sm text-[#52645b]">Test a different budget, pace, or duration.</p>
                  </div>
                  <Link href="/simulator" className="inline-flex min-h-9 items-center rounded-full border border-[#202b28]/18 px-5 text-xs font-semibold text-[#202b28] hover:border-[#17312b]">
                    Open
                  </Link>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl text-[#202b28]">Travel Guardian</h3>
                    <p className="mt-0.5 text-sm text-[#52645b]">Emergency numbers, trusted contacts, and nearby help.</p>
                  </div>
                  <Link href="/guardian" className="inline-flex min-h-9 items-center rounded-full border border-[#202b28]/18 px-5 text-xs font-semibold text-[#202b28] hover:border-[#17312b]">
                    Open
                  </Link>
                </div>
              </section>
            </div>
          </div>
        </section>
      </main>
      <ReplaceDialog
        target={replaceTarget}
        fallbackLocation={destinationPoint}
        existingTitles={existingTitles}
        onOpenChange={open => !open && setReplaceTarget(null)}
        onReplace={replaceActivity}
      />
      {driverTarget && (
        <ShowToDriverModal
          target={driverTarget}
          cityName={destTitle}
          onClose={() => setDriverTarget(null)}
        />
      )}
      {directionsTarget && (
        <InAppDirectionsModal
          target={directionsTarget}
          cityName={destTitle}
          cityCenter={destinationPoint}
          itineraryDays={itineraryDays}
          currency={trip.plan.currency}
          onLogTransportCost={logTransportCost}
          onClose={() => setDirectionsTarget(null)}
        />
      )}
      {foodModalAnchor && (
        <NearbyFoodModal
          anchor={foodModalAnchor}
          cityName={destTitle}
          currency={trip.plan.currency}
          dayNumber={itineraryDays[foodModalAnchor.dayIndex]?.day ?? foodModalAnchor.dayIndex + 1}
          existingTitles={existingTitles}
          onAddPlace={addAttractionToDay}
          onOpenDirections={place => {
            setDirectionsTarget({
              title: place.name,
              location: place.location,
              address: place.address,
              localName: place.localName,
              localAddress: place.localAddress,
              fromLocation: foodModalAnchor.location,
              fromTitle: foodModalAnchor.title,
            });
          }}
          onClose={() => setFoodModalAnchor(null)}
        />
      )}
    </div>
  );
}

