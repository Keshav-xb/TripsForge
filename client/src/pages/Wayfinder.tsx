import { useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { toast } from "sonner";
import { setPageSEO } from "@/lib/seo";
import { useAuth } from "@/_core/hooks/useAuth";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import JourneyTimeline from "@/components/JourneyTimeline";
import WayfinderPanel from "@/components/WayfinderPanel";
import { buildJourneyHealth, type TimelineDayInput, type TimelineDisruptionInput, type TimelineItemInput } from "@/lib/journeyHealth";
import { supabase } from "@/lib/supabase";
import { getSavedTrip, ensureSavedTripWorkspace } from "@/lib/supabaseTrips";
import type { SavedTrip } from "@/lib/supabaseTrips";
import { trpc } from "@/lib/trpc";
import { userFacingError } from "@/lib/userFacingError";

export default function WayfinderPage() {
  useEffect(() => setPageSEO({ title: "Wayfinder | TripsForge", description: "Review trip disruptions and search available transport options.", path: "/wayfinder", indexable: false }), []);
  const auth = useAuth();
  const utils = trpc.useUtils();
  const searchString = useSearch();
  const savedTripId = useMemo(() => new URLSearchParams(searchString).get("saved") ?? "", [searchString]);
  const [trip, setTrip] = useState<SavedTrip | null>(null);
  const [workspaceId, setWorkspaceId] = useState("");
  const [days, setDays] = useState<TimelineDayInput[]>([]);
  const [items, setItems] = useState<TimelineItemInput[]>([]);
  const [itemsLoadFailed, setItemsLoadFailed] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState("");
  const [updatingDisruptionId, setUpdatingDisruptionId] = useState<string | null>(null);
  const [savingScheduleItemId, setSavingScheduleItemId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setTrip(null);
    setWorkspaceId("");
    setDays([]);
    setItems([]);
    setItemsLoadFailed(false);
    setSelectedItemId("");
    setError("");
    if (auth.loading) return;
    if (!auth.isAuthenticated) { setLoading(false); return; }
    if (!savedTripId) { setError("Open Wayfinder from a saved itinerary."); setLoading(false); return; }
    setLoading(true);
    void getSavedTrip(savedTripId)
      .then(async saved => {
        if (!active) return;
        setTrip(saved);
        const id = await ensureSavedTripWorkspace(saved.id);
        if (!active) return;
        setWorkspaceId(id);
        const [daysResult, itemsResult] = await Promise.all([
          supabase.from("trip_days").select("id,day_number,trip_date,title").eq("trip_id", id).order("day_number", { ascending: true }),
          supabase.from("trip_items").select("id,day_id,item_type,title,description,starts_at,ends_at,sort_order,verification_status,source_metadata").eq("trip_id", id).order("sort_order", { ascending: true }),
        ]);
        if (!active) return;
        if (!daysResult.error) setDays((daysResult.data ?? []) as TimelineDayInput[]);
        if (itemsResult.error) {
          setItemsLoadFailed(true);
        } else {
          setItems((itemsResult.data ?? []) as TimelineItemInput[]);
          setItemsLoadFailed(false);
        }
      })
      .catch(cause => {
        if (active) setError(userFacingError(cause, "This saved trip could not be prepared for Wayfinder right now."));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [auth.loading, auth.isAuthenticated, savedTripId]);

  const reports = trpc.wayfinder.listDisruptions.useQuery(
    { tripId: workspaceId },
    { enabled: Boolean(workspaceId), retry: false },
  );

  const updateStatusMutation = trpc.wayfinder.updateDisruptionStatus.useMutation();
  const updateScheduleMutation = trpc.wayfinder.updateItemSchedule.useMutation();

  const handleUpdateDisruptionStatus = async (disruptionId: string, status: "reported" | "resolved" | "dismissed") => {
    if (!workspaceId) return;
    setUpdatingDisruptionId(disruptionId);
    try {
      await updateStatusMutation.mutateAsync({ tripId: workspaceId, disruptionId, status });
      await utils.wayfinder.listDisruptions.invalidate({ tripId: workspaceId });
      toast.success(
        status === "resolved"
          ? "Report marked resolved."
          : status === "dismissed"
            ? "Report dismissed."
            : "Report reopened.",
      );
    } catch (cause) {
      toast.error(userFacingError(cause, "Could not update this report right now. Please try again."));
    } finally {
      setUpdatingDisruptionId(null);
    }
  };

  const handleSaveSchedule = async (itemId: string, startsAt: string | null, endsAt: string | null): Promise<boolean> => {
    if (!workspaceId) return false;
    setSavingScheduleItemId(itemId);
    try {
      const result = await updateScheduleMutation.mutateAsync({ tripId: workspaceId, itemId, startsAt, endsAt });
      setItems(current => current.map(item => (item.id === itemId ? (result.item as TimelineItemInput) : item)));
      if (result.reassessedCount > 0) {
        await utils.wayfinder.listDisruptions.invalidate({ tripId: workspaceId });
        toast.success(startsAt ? "Stop time saved and impacts updated." : "Stop time cleared and impacts updated.");
      } else {
        toast.success(startsAt ? "Stop time saved." : "Stop time cleared.");
      }
      return true;
    } catch (cause) {
      toast.error(userFacingError(cause, "Could not update this stop's schedule right now."));
      return false;
    } finally {
      setSavingScheduleItemId(null);
    }
  };

  const disruptions = useMemo(
    () => (reports.data ?? []) as TimelineDisruptionInput[],
    [reports.data],
  );

  const health = useMemo(
    () => buildJourneyHealth(days, items, disruptions),
    [days, items, disruptions],
  );

  const origin = trip?.itinerary_json?.plan?.startLocation ?? "";
  const destination = trip?.itinerary_json?.destination?.name ?? trip?.destination ?? "";
  const travelDate = trip?.start_date ?? "";
  const transportSearch = `/transport?${new URLSearchParams({ origin, destination, travelDate, journeyOrigin: origin, journeyDestination: destination, journeyDate: travelDate }).toString()}`;

  const handleReportItem = (item: TimelineItemInput) => {
    setSelectedItemId(item.id);
    document.getElementById("wayfinder-report-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#202b28]">
    <SiteHeader />
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-5 sm:px-8 sm:py-7">
      <Link href={savedTripId ? `/itinerary?saved=${savedTripId}` : "/trips"} className="inline-flex items-center text-sm font-medium text-[#52645b] transition-colors hover:text-[#202b28]">← Back to itinerary</Link>
      <header className="mt-3 border-b border-[#202b28]/14 pb-5">
        <h1 className="font-display text-3xl tracking-[-.035em] text-[#202b28] sm:text-4xl">Wayfinder</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#52645b]">Review your saved route, log disruptions, and jump into backup transport.</p>
      </header>

      {auth.loading || loading ? (
        <div className="space-y-4 py-6" aria-busy="true" aria-label="Loading saved trip">
          <div className="h-6 w-48 animate-pulse rounded bg-[#e8e5dc]" />
          <div className="h-24 w-full animate-pulse rounded-lg bg-[#efeee8]" />
          <div className="h-16 w-full animate-pulse rounded-md bg-[#efeee8]" />
        </div>
      ) :
        !auth.isAuthenticated ? <section className="border-b border-[#202b28]/14 py-7">
          <h2 className="font-display text-2xl">Sign in to continue</h2>
          <p className="mt-2 text-sm text-[#52645b]">Wayfinder works with your saved trips.</p>
          <Link href={`/account?next=${encodeURIComponent(window.location.pathname + window.location.search)}`} className="mt-5 inline-flex min-h-11 items-center rounded-md bg-[#17312b] px-5 py-3 text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#21423a]">Sign in</Link>
        </section> :
        error ? <section className="border-b border-[#202b28]/14 py-7" role="alert">
          <h2 className="font-display text-2xl">Saved trip unavailable</h2>
          <p className="mt-2 break-words text-sm text-[#9f3a2b]">{error}</p>
          <Link href="/trips" className="mt-4 inline-flex text-sm font-semibold underline underline-offset-4">Open My Trips</Link>
        </section> :
        trip && workspaceId ? <>
          <section className="border-b border-[#202b28]/14 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl text-[#202b28] sm:text-2xl">{trip.destination}</h2>
              <Link href={`/itinerary?saved=${trip.id}`} className="text-sm font-semibold underline underline-offset-4">Full itinerary</Link>
            </div>
            <p className="mt-0.5 text-sm text-[#52645b]">{trip.start_date} to {trip.end_date}</p>
          </section>

          <JourneyTimeline
            health={health}
            transportSearchHref={transportSearch}
            onReportItem={handleReportItem}
            onSaveSchedule={handleSaveSchedule}
            savingScheduleItemId={savingScheduleItemId}
            onUpdateDisruptionStatus={handleUpdateDisruptionStatus}
            updatingDisruptionId={updatingDisruptionId}
            loading={reports.isLoading}
          />

          <section className="border-b border-[#202b28]/14 py-7" aria-labelledby="recovery-search-heading">
            <h2 id="recovery-search-heading" className="font-display text-2xl">Search transport</h2>
            <p className="mt-2 text-sm leading-6 text-[#52645b]">Search flights, trains, buses and road routes for this trip.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
              <div><span className="block text-xs font-semibold uppercase tracking-[.12em] text-[#66766e]">From</span><p className="mt-1 text-base font-semibold">{origin || "Add an origin in your itinerary"}</p></div>
              <div className="hidden pb-1 text-[#8f9d95] sm:block">→</div>
              <div><span className="block text-xs font-semibold uppercase tracking-[.12em] text-[#66766e]">To</span><p className="mt-1 text-base font-semibold">{destination}</p></div>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#66766e]">Departure: {travelDate || "Choose a date in transport search"}</p>
              <Link href={transportSearch} className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-[#17312b] px-6 py-3 text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#21423a] sm:w-auto">Continue to transport search</Link>
            </div>
          </section>

          <WayfinderPanel
            tripId={workspaceId}
            items={items}
            itemsLoadFailed={itemsLoadFailed}
            selectedItemId={selectedItemId}
            onSelectItemId={setSelectedItemId}
            disruptions={disruptions}
            disruptionsLoading={reports.isLoading}
            disruptionsError={reports.isError}
            onRetryDisruptions={() => void reports.refetch()}
            onUpdateDisruptionStatus={handleUpdateDisruptionStatus}
            updatingDisruptionId={updatingDisruptionId}
          />
        </> : null}
    </main>
    <SiteFooter />
  </div>;
}

