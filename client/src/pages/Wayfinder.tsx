import { useEffect, useState } from "react";
import { Link } from "wouter";
import { setPageSEO } from "@/lib/seo";
import { useAuth } from "@/_core/hooks/useAuth";
import SiteHeader from "@/components/SiteHeader";
import WayfinderPanel from "@/components/WayfinderPanel";
import { getSavedTrip, ensureSavedTripWorkspace } from "@/lib/supabaseTrips";
import type { SavedTrip } from "@/lib/supabaseTrips";

export default function WayfinderPage() {
  useEffect(() => setPageSEO({ title: "Wayfinder | TripsForge", description: "Review trip disruptions and search available transport options.", path: "/wayfinder", indexable: false }), []);
  const auth = useAuth();
  const [savedTripId] = useState(() => new URLSearchParams(window.location.search).get("saved") ?? "");
  const [trip, setTrip] = useState<SavedTrip | null>(null);
  const [workspaceId, setWorkspaceId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (auth.loading) return;
    if (!auth.isAuthenticated) { setLoading(false); return; }
    if (!savedTripId) { setError("Open Wayfinder from a saved itinerary."); setLoading(false); return; }
    void getSavedTrip(savedTripId)
      .then(async saved => {
        if (!active) return;
        setTrip(saved);
        const id = await ensureSavedTripWorkspace(saved.id);
        if (active) setWorkspaceId(id);
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "This itinerary could not be connected."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [auth.loading, auth.isAuthenticated, savedTripId]);

  const origin = trip?.itinerary_json?.plan?.startLocation ?? "";
  const destination = trip?.itinerary_json?.destination?.name ?? trip?.destination ?? "";
  const travelDate = trip?.start_date ?? "";
  const transportSearch = `/transport?${new URLSearchParams({ origin, destination, travelDate, journeyOrigin: origin, journeyDestination: destination, journeyDate: travelDate }).toString()}`;

  return <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
    <SiteHeader />
    <main className="mx-auto w-full max-w-5xl px-5 py-7 sm:px-8 sm:py-10">
      <Link href={savedTripId ? `/itinerary?saved=${savedTripId}` : "/trips"} className="text-sm text-[#617a72] hover:text-[#e6651b]">← Back to itinerary</Link>
      <header className="mt-7 border-b border-[#123a35]/15 pb-5">
        <h1 className="font-display text-4xl tracking-[-.04em] sm:text-5xl">Wayfinder</h1>
        <p className="mt-2 text-sm text-[#617a72]">Trip disruption reporting and transport search.</p>
      </header>

      {auth.loading || loading ? <p className="py-8 text-sm text-[#617a72]">Loading saved trip…</p> :
        !auth.isAuthenticated ? <section className="border-b border-[#123a35]/15 py-7"><h2 className="font-display text-2xl">Sign in to continue</h2><p className="mt-2 text-sm text-[#617a72]">Wayfinder works with your saved trips.</p><Link href={`/account?next=${encodeURIComponent(window.location.pathname + window.location.search)}`} className="mt-4 inline-flex bg-[#123a35] px-5 py-3 text-sm font-semibold text-white">Sign in</Link></section> :
        error ? <section className="border-b border-[#123a35]/15 py-7" role="alert"><h2 className="font-display text-2xl">Saved trip unavailable</h2><p className="mt-2 break-words text-sm text-[#9a4e35]">{error}</p><Link href="/trips" className="mt-4 inline-flex text-sm font-semibold underline underline-offset-4">Open My Trips</Link></section> :
        trip && workspaceId ? <>
          <section className="border-b border-[#123a35]/15 py-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl">{trip.destination}</h2>
              <Link href={`/itinerary?saved=${trip.id}`} className="text-sm font-semibold underline underline-offset-4">Full itinerary</Link>
            </div>
            <p className="mt-1 text-sm text-[#617a72]">{trip.start_date} to {trip.end_date}</p>
          </section>

          <section className="border-b border-[#123a35]/15 py-7" aria-labelledby="recovery-search-heading">
            <h2 id="recovery-search-heading" className="font-display text-2xl">Search transport</h2>
            <p className="mt-2 text-sm leading-6 text-[#617a72]">Search flights, trains, buses and road routes for this trip.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
              <div><span className="block text-xs text-[#71857e]">From</span><p className="mt-1 text-base font-semibold">{origin || "Add an origin in your itinerary"}</p></div>
              <div className="hidden pb-1 text-[#a0aaa2] sm:block">→</div>
              <div><span className="block text-xs text-[#71857e]">To</span><p className="mt-1 text-base font-semibold">{destination}</p></div>
            </div>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#71857e]">Departure: {travelDate || "Choose a date in transport search"}</p>
              <Link href={transportSearch} className="inline-flex min-h-12 w-full items-center justify-center bg-[#123a35] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1d5149] sm:w-auto">Continue to transport search</Link>
            </div>
          </section>

          <section className="py-7">
            <h2 className="font-display text-2xl">Report a disruption</h2>
            <WayfinderPanel tripId={workspaceId} />
          </section>
        </> : null}
    </main>
  </div>;
}
