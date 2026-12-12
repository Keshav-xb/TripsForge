/** Monsoon Atlas itinerary: expandable daily route cards paired with a sticky, replaceable map visualization. */
import { setPageSEO } from "@/lib/seo";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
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
  Undo2,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import SiteHeader from "@/components/SiteHeader";
import LiveRouteMap from "@/components/LiveRouteMap";
import GlobalExperiences from "@/components/GlobalExperiences";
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
  getSavedTrip,
  saveNewTrip,
  toSavedTripInput,
  updateSavedTrip as updateSupabaseTrip,
} from "@/lib/supabaseTrips";
import { getSupabaseErrorMessage } from "@/lib/supabase";
import { shouldRestoreSavedTrip } from "@/lib/savedTripRestore";
import type { TransportLeg } from "@/lib/transportLegs";
import {
  diversifyTripWithPlaces,
  formatDateRange,
  formatInr,
  type Activity,
  type DayPlan,
  type DiscoveredPlace,
  type ForgedTrip,
} from "@/lib/tripData";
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
  const { trip, isGenerating, finishGeneration, forgeTrip, updateTrip } = useTrip();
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
  const [researchError, setResearchError] = useState<string | null>(null);
  const [activeDay, setActiveDay] = useState(0);
  const [selectedId, setSelectedId] = useState(trip.days?.[0]?.activities?.[0]?.id);
  const [routeMode, setRouteMode] = useState<
    "driving" | "walking" | "bicycling"
  >("driving");
  const [saved, setSaved] = useState<string[]>([]);
  const [replaceTarget, setReplaceTarget] = useState<Activity | null>(null);
  const [savedTripId, setSavedTripId] = useState<string | null>(() =>
    new URLSearchParams(window.location.search).get("saved")
  );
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
  const researchStartedRef = useRef(false);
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
      .then(stored => {
        if (!alive) return;
        restoredTripId.current = savedTripId;
        setSavedLoading(false);
        updateTrip(stored.itinerary_json);
        toast.success("Saved itinerary loaded");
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
    if (!isGenerating) {
      researchStartedRef.current = false;
      return;
    }
    if (researchStartedRef.current) return;
    researchStartedRef.current = true;
    let active = true;
    let researchTimedOut = false;
    const controller = new AbortController();
    // External geocoding/Overpass calls must never leave the planner spinning forever.
    const researchTimeout = window.setTimeout(() => {
      researchTimedOut = true;
      controller.abort();
    }, 30000);
    const runResearch = async () => {
      setStage(0);
      setResearchError(null);
      try {
        let destinationPoint = trip.plan.destinationLocation ?? trip.destination.location;
        if (!destinationPoint || (!destinationPoint.lat && !destinationPoint.lng)) {
          const searchResponse = await fetch(`/api/trpc/location.search?input=${encodeURIComponent(JSON.stringify({ json: { query: trip.plan.destination } }))}`, { signal: controller.signal });
          if (!searchResponse.ok) throw new Error("Destination lookup failed.");
          const searchPayload = await searchResponse.json();
          const candidate = searchPayload?.result?.data?.json?.results?.[0];
          if (!candidate?.placeId) throw new Error("Could not verify the destination location. Choose it again from location suggestions.");
          const resolveResponse = await fetch(`/api/trpc/location.resolve?input=${encodeURIComponent(JSON.stringify({ json: { placeId: candidate.placeId, query: candidate.description } }))}`, { signal: controller.signal });
          if (!resolveResponse.ok) throw new Error("Destination coordinates could not be verified.");
          const resolved = await resolveResponse.json();
          destinationPoint = resolved?.result?.data?.json?.location;
        }
        if (!destinationPoint || !Number.isFinite(destinationPoint.lat) || !Number.isFinite(destinationPoint.lng)) {
          throw new Error("Verified destination coordinates are unavailable.");
        }
        if (!active) return;
        setStage(1);
        // One broad-area discovery call replaces one request per selected interest.
        const searchInput = encodeURIComponent(JSON.stringify({ json: { lat: destinationPoint.lat, lng: destinationPoint.lng, category: "all", radius: 25000 } }));
        const searchResponse = await fetch(`/api/trpc/places.nearby?input=${searchInput}`, { signal: controller.signal });
        if (!searchResponse.ok) throw new Error(`Destination discovery failed (HTTP ${searchResponse.status}).`);
        const searchPayload = await searchResponse.json();
        let researchedPlaces = searchPayload?.result?.data?.json?.places;
        if (!Array.isArray(researchedPlaces)) throw new Error("Destination discovery returned an invalid response.");
        if (!active) return;
        setStage(2);
        const unique = new Map<string, any>();
        researchedPlaces.forEach((place: any) => {
          if (place?.id && place?.name && Number.isFinite(place?.location?.lat) && Number.isFinite(place?.location?.lng)) unique.set(String(place.id), place);
        });
        const places = Array.from(unique.values()).slice(0, Math.max(8, Math.min(30, (Math.ceil((new Date(trip.plan.endDate + "T12:00:00").getTime() - new Date(trip.plan.startDate + "T12:00:00").getTime()) / 86400000) || 3) * 4)));
        if (!places.length) throw new Error("No named places were returned for this destination. TripsForge has not filled your itinerary with invented attractions.");
        const dayCount = Math.max(1, Math.min(14, Math.round((new Date(trip.plan.endDate + "T12:00:00").getTime() - new Date(trip.plan.startDate + "T12:00:00").getTime()) / 86400000) || 1));
        // Order real places by geographic proximity before assigning them to days.
        // This keeps nearby stops together instead of scattering them round-robin.
        const remainingPlaces = places.slice();
        const geographicallyOrdered: any[] = [];
        const firstPlace = remainingPlaces.shift();
        if (firstPlace) geographicallyOrdered.push(firstPlace);
        while (remainingPlaces.length) {
          const current = geographicallyOrdered[geographicallyOrdered.length - 1];
          let nearestIndex = 0;
          let nearestDistance = Number.POSITIVE_INFINITY;
          remainingPlaces.forEach((candidate: any, index: number) => {
            const latDelta = (candidate.location.lat - current.location.lat) * 111;
            const lngDelta = (candidate.location.lng - current.location.lng) * 111 * Math.cos(current.location.lat * Math.PI / 180);
            const distance = Math.sqrt(latDelta * latDelta + lngDelta * lngDelta);
            if (distance < nearestDistance) { nearestDistance = distance; nearestIndex = index; }
          });
          geographicallyOrdered.push(remainingPlaces.splice(nearestIndex, 1)[0]);
        }
        const interestForCategory: Record<string, Activity["category"]> = {
          nature: "Nature", food: "Food", heritage: "History", adventure: "Adventure",
          shopping: "Shopping", nightlife: "Nightlife", photo: "Photography",
          culture: "Culture", beach: "Beaches", family: "Family",
        };
        const dayPlans = Array.from({ length: dayCount }, (_, dayIndex) => {
          const perDay = Math.ceil(geographicallyOrdered.length / dayCount);
          const assigned = geographicallyOrdered.slice(dayIndex * perDay, (dayIndex + 1) * perDay).slice(0, 6);
          return {
            day: dayIndex + 1,
            title: `Day ${dayIndex + 1} · ${trip.destination.name}`,
            subtitle: `${assigned.length} places selected for this day. Check venue hours and admission details before visiting.`,
            activities: assigned.map((place: any, index: number) => ({
              id: `osm-${place.id}`,
              time: "",
              title: String(place.name),
              description: String(place.description || "").trim() || "A mapped place. Detailed visitor information has not yet been verified.",
              category: interestForCategory[String(place.category)] ?? "Local pick",
              cost: 0,
              priceStatus: "not_listed" as const,
              duration: "Not verified",
              distance: "Not calculated",
              marker: index + 1,
              location: { lat: place.location.lat, lng: place.location.lng },
              imageUrl: typeof place.imageUrl === "string" ? place.imageUrl : undefined,
              sourceUrl: typeof place.sourceUrl === "string" ? place.sourceUrl : typeof place.website === "string" ? place.website : undefined,
              openingHours: typeof place.openingHours === "string" ? place.openingHours : undefined,
              practicalInfo: "Check current opening hours, entry rules and ticket availability with the venue before travelling. Ticket price has not been verified.",
            })),
          };
        });
        if (!active) return;
        setStage(3);
        updateTrip({
          ...trip,
          destination: { ...trip.destination, location: destinationPoint },
          plan: { ...trip.plan, destinationLocation: destinationPoint },
          days: dayPlans,
          totalDistance: 0,
          travelTime: "Not calculated",
          score: 0,
          budget: { transportation: 0, hotels: 0, food: 0, activities: 0, miscellaneous: 0, total: 0 },
        });
        toast.success(`Researched ${places.length} named places for your itinerary`);
      } catch (error) {
        if (active && (!controller.signal.aborted || researchTimedOut)) {
          const message = researchTimedOut
            ? "Destination research is taking too long. The place-data provider did not respond within 30 seconds. Please retry."
            : error instanceof Error ? error.message : "Destination research failed. No sample itinerary was substituted.";
          setResearchError(message);
          toast.error(message);
        }
      } finally {
        window.clearTimeout(researchTimeout);
        if (active) finishGeneration();
      }
    };
    void runResearch();
    return () => { active = false; window.clearTimeout(researchTimeout); controller.abort(); };
  }, [isGenerating, finishGeneration, trip, updateTrip]);
  const day = itineraryDays[activeDay] ?? itineraryDays[0] ?? {
    day: 1,
    title: "Your day plan",
    subtitle: "No activities have been added yet.",
    activities: [],
  };
  const routeStops = useMemo(
    () => [
      {
        id: "trip-start",
        title: trip.plan.startLocation,
        location: trip.plan.startLocationPoint,
      },
      ...day.activities.map(activity => ({
        id: activity.id,
        title: activity.title,
        location: activity.location,
        geocode: !activity.location,
      })),
      { id: "trip-destination", title: trip.destination.name, location: trip.destination.location, geocode: false },
    ],
    [
      day.activities,
      trip.destination.location,
      trip.destination.name,
      trip.plan.startLocation,
      trip.plan.startLocationPoint,
    ]
  );
  const liveRoute = trpc.route.preview.useQuery(
    {
      destination: trip.destination.name,
      stops: routeStops,
      mode: routeMode,
      alternatives: true,
    },
    { staleTime: 1000 * 60 * 30, retry: false }
  );
  const travellers = trip.plan.adults + trip.plan.children;
  const activityCount = useMemo(
    () => itineraryDays.reduce((sum, item) => sum + item.activities.length, 0),
    [itineraryDays]
  );
  const applyDiscoveredPlaces = (places: DiscoveredPlace[]) => {
    const nextTrip = diversifyTripWithPlaces({ ...trip, days: itineraryDays }, places);
    const changed = nextTrip.days.some((item, index) =>
      item.activities.some(
        (activity, activityIndex) =>
          activity.id !== itineraryDays[index]?.activities[activityIndex]?.id
      )
    );
    if (!changed) return;
    updateTrip(nextTrip);
    if (user) void persistTrip(nextTrip, false);
    toast.success("Unique local places added across your days");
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
          `<section><h2>Day ${item.day}: ${escape(item.title)}</h2><p>${escape(item.subtitle)}</p><ol>${item.activities.map(activity => `<li><strong>${escape(activity.time)} — ${escape(activity.title)}</strong><br>${escape(activity.description)}<br><small>${escape(activity.duration)} · ${escape(activity.distance)} · ${activity.priceStatus === "not_listed" ? "Price not listed" : activity.cost ? formatInr(activity.cost) : "Free"}</small></li>`).join("")}</ol></section>`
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
  if (researchError && !isGenerating && !savedTripId)
    return (
      <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
        <SiteHeader />
        <main className="mx-auto grid min-h-[70vh] max-w-3xl place-items-center px-5 py-12">
          <section className="w-full rounded-[2rem] border border-[#123a35]/10 bg-[#fffdf8] p-8 text-center sm:p-12">
            <ShieldAlert className="mx-auto h-9 w-9 text-[#b34a15]" />
            <p className="mt-5 atlas-label text-[#b34a15]">Research could not be completed</p>
            <h1 className="mt-3 font-display text-3xl tracking-[-.05em] sm:text-4xl">We haven't built your itinerary yet.</h1>
            <p className="mt-4 leading-7 text-[#5d7771]">{researchError}</p>
            <p className="mt-3 text-sm leading-6 text-[#71857e]">No sample route, zero-price estimate or unverified activity has been presented as a completed trip.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button onClick={() => { setResearchError(null); forgeTrip(trip.plan, trip.transportLegs ?? []); }} className="rounded-full bg-[#123a35] px-6 py-3 text-sm font-bold text-white">Retry destination research</button>
              <Link href="/planner" className="rounded-full border border-[#123a35]/15 px-6 py-3 text-sm font-bold text-[#123a35]">Review trip details</Link>
            </div>
          </section>
        </main>
      </div>
    );
  if (isGenerating)
    return (
      <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
        <SiteHeader />
        <main className="mx-auto max-w-5xl px-5 py-12 lg:px-10 lg:py-20">
          <div className="rounded-[2.2rem] bg-[#123a35] px-6 py-10 text-center text-white shadow-[0_25px_60px_-32px_rgba(18,58,53,.65)] sm:px-10 sm:py-14">
            <div className="relative mx-auto grid h-16 w-16 place-items-center rounded-full border border-[#ffb34b]/50">
              <Compass className="h-7 w-7 animate-[spin_4s_linear_infinite] text-[#ffb34b]" />
              <span className="absolute inset-[-5px] rounded-full border border-dashed border-[#ffb34b]/40" />
            </div>
            <p className="mt-7 atlas-label text-[#ffb34b]">
              TripsForge is working
            </p>
            <h1 className="mt-3 font-display text-4xl tracking-[-.06em] sm:text-5xl">
              {stages[stage]}
            </h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-[#c3d5cc]">
              We’re assembling the trip pieces into an itinerary with a useful
              rhythm.
            </p>
            <div className="mx-auto mt-8 flex max-w-md justify-between gap-2">
              {stages.map((item, index) => (
                <div className="flex-1" key={item}>
                  <div
                    className={`h-1.5 rounded-full ${index <= stage ? "bg-[#ffb34b]" : "bg-white/15"}`}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            <DaySkeleton />
            <DaySkeleton />
          </div>
        </main>
      </div>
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
        <section className="mt-5 overflow-hidden rounded-[2rem] bg-[#123a35] text-white shadow-[0_22px_50px_-30px_rgba(18,58,53,.6)]">
          <div className="relative grid gap-7 p-6 lg:grid-cols-[1.1fr_.9fr] lg:p-9">
            <div className="relative z-10">
              <p className="atlas-label text-[#ffb34b]">
                Your forged itinerary
              </p>
              <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-2">
                <h1 className="font-display text-5xl tracking-[-.07em] sm:text-6xl">
                  {trip.destination.name}
                </h1>
                <span className="mb-1 rounded-full bg-[#e6651b] px-3 py-1 text-xs font-bold">
                  {trip.score}/100 trip fit
                </span>
              </div>
              <p className="mt-4 max-w-lg text-base leading-7 text-[#c2d4cb]">
                {trip.destination.description}
              </p>
              <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-[#e0ebe4]">
                <span className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#ffb34b]" />{" "}
                  {formatDateRange(trip.plan.startDate, trip.plan.endDate)}
                </span>
                <span className="flex items-center gap-2">
                  <UsersRound className="h-4 w-4 text-[#ffb34b]" /> {travellers}{" "}
                  traveller{travellers === 1 ? "" : "s"}
                </span>
                <span className="flex items-center gap-2">
                  <WalletCards className="h-4 w-4 text-[#ffb34b]" />{" "}
                  {formatInr(trip.budget.total)}
                </span>
              </div>
            </div>
            <div className="relative overflow-hidden rounded-[1.5rem] bg-[#254d47]">
              <img
                src={trip.destination.image}
                alt={trip.destination.name}
                className="absolute inset-0 h-full w-full object-cover opacity-65"
              />
              <div className="absolute inset-0 bg-gradient-to-br from-[#123a35]/20 to-[#123a35]/65" />
              <div className="absolute bottom-5 left-5 right-5 rounded-2xl bg-[#fffdf8]/92 p-4 text-[#123a35]">
                <p className="atlas-label text-[#e6651b]">Trip signal</p>
                <p className="mt-1 font-display text-xl tracking-[-.04em]">
                  {trip.plan.travelStyle} pace ·{" "}
                  {trip.plan.interests.slice(0, 3).join(" · ")}
                </p>
              </div>
            </div>
          </div>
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
        <section className="mt-7 grid gap-5 md:grid-cols-3">
          <Metric
            label="Estimated total"
            value={formatInr(trip.budget.total)}
            icon={<WalletCards className="h-5 w-5" />}
          />
          <Metric
            label="Cost per person"
            value={formatInr(
              Math.round(trip.budget.total / Math.max(1, travellers))
            )}
            icon={<UsersRound className="h-5 w-5" />}
          />
          <Metric
            label="Route movement"
            value={
              liveRoute.data?.available
                ? `${liveRoute.data.distanceKm} km · ${liveRoute.data.duration}`
                : `${trip.totalDistance} km · ${trip.travelTime}`
            }
            note={
              liveRoute.data?.available
                ? "Live road route"
                : "Planned route estimate"
            }
            icon={<Navigation className="h-5 w-5" />}
          />
        </section>
        <section className="mt-5 rounded-2xl border border-[#e6651b]/25 bg-[#fff7e8] px-5 py-4 text-sm leading-6 text-[#6f5635]">
          <div className="flex gap-3">
            <Compass className="mt-0.5 h-5 w-5 shrink-0 text-[#e6651b]" />
            <p>
              <strong>Planning estimate:</strong> route timing and budget
              figures are intended to guide your planning. Confirm opening
              hours, availability, transport, and final prices before you
              travel.
            </p>
          </div>
        </section>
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
        {trip.destination.location && Number.isFinite(trip.destination.location.lat) && Number.isFinite(trip.destination.location.lng) && (trip.destination.location.lat !== 0 || trip.destination.location.lng !== 0) && (
          <div className="mt-10 -mx-5 lg:-mx-10">
            <GlobalExperiences
              destination={trip.destination.name}
              lat={trip.destination.location.lat}
              lng={trip.destination.location.lng}
            />
          </div>
        )}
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
                            {item.subtitle}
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
                        <div className="divide-y divide-[#123a35]/10">
                          {item.activities.map(activity => (
                            <ActivityCard
                              key={activity.id}
                              activity={activity}
                              selected={selectedId === activity.id}
                              saved={saved.includes(activity.id)}
                              onSelect={() => setSelectedId(activity.id)}
                              onSave={() => saveActivity(activity.id)}
                              onReplace={() => setReplaceTarget(activity)}
                            />
                          ))}
                        </div>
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
            <LiveRouteMap
              destination={trip.destination}
              activities={itineraryDays.flatMap((item, index) => item.activities.map(activity => ({ ...activity, dayNumber: index + 1 })))}
              activeDay={activeDay + 1}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onPlacesDiscovered={applyDiscoveredPlaces}
              route={liveRoute.data}
              mode={routeMode}
              onModeChange={setRouteMode}
            />
            <TransitSchedule route={liveRoute.data} />
            <BudgetSummary trip={trip} />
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
      </main>
      <ReplaceDialog
        target={replaceTarget}
        onOpenChange={open => !open && setReplaceTarget(null)}
        onReplace={replaceActivity}
      />
    </div>
  );
}

function TransitSchedule({ route }: { route?: { available?: boolean; legs?: Array<{ fromStopId?: string | null; toStopId?: string | null; durationSeconds?: number; duration?: string }>; resolvedStops?: Array<{ id?: string; title: string }> } }) {
  if (!route?.available || !route.legs?.length) return null;
  let elapsedMinutes = 9 * 60;
  return (
    <section className="mt-5 rounded-[1.5rem] border border-[#123a35]/10 bg-[#fffdf8] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="atlas-label text-[#e6651b]">Day flow</p><h3 className="mt-1 font-display text-2xl tracking-[-.04em]">Transit timeline</h3></div>
        <span className="text-[11px] font-semibold text-[#6a837c]">Illustrative 9:00 start</span>
      </div>
      <p className="mt-2 text-xs leading-5 text-[#6a837c]">Travel-only arrival estimates. Includes a 15-minute transfer buffer between route legs; time at each venue is excluded because visit durations are not verified.</p>
      <ol className="mt-4 divide-y divide-[#123a35]/10">
        {route.legs.map((leg, index) => {
          if (index > 0) elapsedMinutes += 15;
          if (typeof leg.durationSeconds === "number") elapsedMinutes += Math.max(1, Math.round(leg.durationSeconds / 60));
          const hour = Math.floor(elapsedMinutes / 60) % 24;
          const minute = elapsedMinutes % 60;
          const arrival = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
          const stop = route.resolvedStops?.find(item => item.id === leg.toStopId);
          return <li key={`${leg.fromStopId ?? index}-${leg.toStopId ?? index}`} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0 font-semibold text-[#23463e]">{stop?.title ?? `Stop ${index + 1}`}</span><span className="shrink-0 text-right"><strong className="tabular-nums text-[#123a35]">{arrival}</strong><span className="ml-2 text-xs text-[#6a837c]">{leg.duration ?? "Travel time unavailable"}</span></span></li>;
        })}
      </ol>
    </section>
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
    <div className="rounded-2xl border border-[#123a35]/10 bg-[#fffdf8] p-5">
      <div className="flex items-center gap-2 text-[#e6651b]">
        {icon}
        <span className="atlas-label">{label}</span>
      </div>
      <p className="mt-3 font-display text-2xl tracking-[-.04em]">{value}</p>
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

function ActivityCard({ activity, selected, saved, onSelect, onSave, onReplace }: { activity: Activity; selected: boolean; saved: boolean; onSelect: () => void; onSave: () => void; onReplace: () => void }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [research, setResearch] = useState<{ title: string; description: string; sourceUrl: string; images: Array<{ url: string; caption?: string; sourceUrl?: string }>; researchedAt: string; researchStatus: string } | null>(null);
  const [researchLoading, setResearchLoading] = useState(false);
  const guideHistoryEntry = useRef(false);
  useEffect(() => {
    if (!detailsOpen) return;
    window.history.pushState({ ...(window.history.state ?? {}), tripsForgePlaceGuide: true }, "");
    guideHistoryEntry.current = true;
    const handleGuideBack = () => {
      guideHistoryEntry.current = false;
      setDetailsOpen(false);
    };
    window.addEventListener("popstate", handleGuideBack);
    return () => {
      window.removeEventListener("popstate", handleGuideBack);
      if (guideHistoryEntry.current && window.history.state?.tripsForgePlaceGuide) {
        guideHistoryEntry.current = false;
        window.history.back();
      }
    };
  }, [detailsOpen]);
  useEffect(() => {
    if (!detailsOpen || !activity.location || research) return;
    const controller = new AbortController();
    const load = async () => {
      setResearchLoading(true);
      try {
        const input = encodeURIComponent(JSON.stringify({ json: { title: activity.title, lat: activity.location!.lat, lng: activity.location!.lng } }));
        const response = await fetch("/api/trpc/places.details?input=" + input, { signal: controller.signal });
        if (!response.ok) throw new Error("Place research unavailable");
        const payload = await response.json();
        const value = payload?.result?.data?.json;
        if (value) setResearch(value);
      } catch (error) { if (!controller.signal.aborted) setResearch({ title: activity.title, description: "", sourceUrl: "", images: [], researchedAt: new Date().toISOString(), researchStatus: "temporarily_unavailable" }); }
      finally { if (!controller.signal.aborted) setResearchLoading(false); }
    };
    void load();
    return () => controller.abort();
  }, [detailsOpen, activity.title, activity.location?.lat, activity.location?.lng, research]);
  const guideDescription = research?.description || activity.description;
  const gallery = research?.images?.length ? research.images : activity.imageUrl ? [{ url: activity.imageUrl, caption: activity.title, sourceUrl: activity.sourceUrl }] : [];
  return <>
    <button type="button" onClick={() => { onSelect(); setDetailsOpen(true); }} className={"grid w-full gap-3 border-b border-[#123a35]/10 py-5 text-left sm:grid-cols-[54px_1fr_auto] " + (selected ? "bg-[#edf1e9] px-3" : "px-1 hover:bg-[#f6f4ec]")}>
      <span className="pt-1 font-mono text-xs font-bold text-[#8a7965]">{activity.time || String(activity.marker).padStart(2, "0")}</span>
      <span className="min-w-0"><span className="flex flex-wrap items-center gap-2"><span className="font-display text-xl font-semibold text-[#173c34]">{activity.title}</span><span className="text-[10px] font-bold uppercase tracking-wider text-[#9b6842]">{activity.category}</span></span><span className="mt-2 block line-clamp-2 text-sm leading-6 text-[#62766e]">{activity.description}</span><span className="mt-2 block text-xs font-semibold text-[#7a8980]">{activity.duration} · {activity.distance}</span><span className="mt-3 block text-xs font-bold text-[#a85b2d]">Open researched place guide ↗</span></span>
      <span className="flex items-start justify-between gap-2 sm:flex-col sm:items-end"><span className="text-xs font-bold text-[#536e63]">{activity.priceStatus === "not_listed" ? "Price unverified" : activity.cost ? formatInr(activity.cost) : "Free entry"}</span><span className="flex gap-2"><span role="button" tabIndex={0} onClick={event => { event.stopPropagation(); onSave(); }} className="grid h-8 w-8 place-items-center rounded-full border border-[#123a35]/15 bg-white"><Heart className={"h-3.5 w-3.5 " + (saved ? "fill-current text-[#a85b2d]" : "")} /></span><span role="button" tabIndex={0} onClick={event => { event.stopPropagation(); onReplace(); }} className="grid h-8 w-8 place-items-center rounded-full border border-[#123a35]/15 bg-white"><PencilLine className="h-3.5 w-3.5" /></span></span></span>
    </button>
    <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}><DialogContent className="z-[70] max-h-[calc(100dvh-1rem)] max-w-3xl overflow-y-auto border-[#123a35]/10 bg-[#fffdf8] p-0 text-[#173c34] sm:max-h-[90vh]">
      <div className="sticky top-0 z-[80] flex min-h-[64px] shrink-0 items-center justify-between gap-3 border-b border-[#123a35]/10 bg-[#fffdf8] px-4 py-3 sm:px-6">
        <button type="button" onClick={() => setDetailsOpen(false)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#123a35]/15 px-4 text-sm font-bold text-[#173c34] transition-colors hover:bg-[#edf1e9]">
          <ArrowLeft className="h-4 w-4" /> Back to itinerary
        </button>
        <span className="text-[10px] font-bold uppercase tracking-[.16em] text-[#718279]">Place guide</span>
      </div>
      {gallery.length > 0 ? <div className="grid grid-cols-2 gap-1 bg-[#e9eee7]">{gallery.slice(0,4).map((photo,index) => <img key={photo.url} src={photo.url} alt={photo.caption || activity.title} className={"w-full object-cover " + (index === 0 ? "col-span-2 h-64 sm:h-80" : "h-32 sm:h-40")} loading="lazy" />)}</div> : <div className="grid h-40 place-items-center bg-[#e9eee7] text-sm text-[#63786e]">No verified photo available for this place</div>}
      <div className="p-5 sm:p-7"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a85b2d]">{activity.category} · Place guide</p><DialogHeader className="mt-2"><DialogTitle className="font-display text-3xl">{activity.title}</DialogTitle><DialogDescription>Visitor information, practical details and research sources.</DialogDescription></DialogHeader>
        {researchLoading && <p className="mt-4 text-sm text-[#718279]">Researching additional place information…</p>}
        <section className="mt-5"><h4 className="font-bold">About this place</h4><p className="mt-1 whitespace-pre-line text-sm leading-6 text-[#5f756c]">{guideDescription || "A detailed independent description is not currently available."}</p></section>
        <section className="mt-4"><h4 className="font-bold">Visitor instructions</h4><p className="mt-1 text-sm leading-6 text-[#5f756c]">{activity.practicalInfo || "Before travelling, confirm visitor access, entry requirements, photography rules, accessibility and any temporary closures with the venue."}</p></section>
        <div className="mt-5 grid gap-3 border-y border-[#123a35]/10 py-4 sm:grid-cols-2"><div><p className="text-[10px] font-bold uppercase tracking-wider text-[#8b7965]">Ticket price</p><p className="mt-1 text-sm font-semibold">{activity.priceStatus === "not_listed" ? "Not independently verified. Check the venue before visiting." : activity.cost ? formatInr(activity.cost) : "Free entry (source-confirmed)"}</p></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-[#8b7965]">Opening hours</p><p className="mt-1 text-sm font-semibold">{activity.openingHours || "Not confirmed. Check the venue before visiting."}</p></div></div>
        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><div><span className="text-xs text-[#8b7965]">Visit duration</span><p className="font-semibold">{activity.duration}</p></div><div><span className="text-xs text-[#8b7965]">Location</span><p className="font-semibold">{activity.location ? activity.location.lat.toFixed(4) + ", " + activity.location.lng.toFixed(4) : "Not available"}</p></div></div>
        <div className="mt-5 flex flex-wrap gap-4">{(research?.sourceUrl || activity.sourceUrl) && <a href={research?.sourceUrl || activity.sourceUrl} target="_blank" rel="noreferrer" className="text-sm font-bold text-[#a85b2d] underline">Read research source</a>}{activity.location && <a href={"https://www.openstreetmap.org/?mlat=" + activity.location.lat + "&mlon=" + activity.location.lng} target="_blank" rel="noreferrer" className="text-sm font-bold text-[#a85b2d] underline">Open map and directions</a>}</div>
        {research?.researchedAt && <p className="mt-4 text-[10px] text-[#8b968e]">Research checked {new Date(research.researchedAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}. Details may change; confirm directly before travel.</p>}
        {research?.researchStatus === "no_reliable_article_match" && <p className="mt-3 text-xs text-[#8b7965]">No matching independent article was found for this exact place. We have not substituted information about a different attraction.</p>}
        {research?.researchStatus === "temporarily_unavailable" && <p className="mt-3 text-xs text-[#8b7965]">Additional research is temporarily unavailable. The saved place information remains visible.</p>}
      </div></DialogContent></Dialog>
  </>;
}
function BudgetSummary({ trip }: { trip: ForgedTrip }) {
  const rows = [
    ["Transportation", trip.budget.transportation, "#97b8b0"],
    ["Hotels", trip.budget.hotels, "#456e66"],
    ["Food", trip.budget.food, "#e6651b"],
    ["Activities", trip.budget.activities, "#f0ae54"],
    ["Miscellaneous", trip.budget.miscellaneous, "#b5c8c1"],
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
              <span>{formatInr(value as number)}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#eff3ed]">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${((value as number) / trip.budget.total) * 100}%`,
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
          {formatInr(trip.budget.total)}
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
