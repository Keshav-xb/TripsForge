import { useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { setPageSEO } from "@/lib/seo";
import { useAuth } from "@/_core/hooks/useAuth";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import WayfinderPanel from "@/components/WayfinderPanel";
import { getSavedTrip, ensureSavedTripWorkspace } from "@/lib/supabaseTrips";
import type { SavedTrip } from "@/lib/supabaseTrips";
import { userFacingError } from "@/lib/userFacingError";

export default function WayfinderPage() {
  useEffect(() => setPageSEO({ title: "Wayfinder | TripsForge", description: "Review trip disruptions and search available transport options.", path: "/wayfinder", indexable: false }), []);
  const auth = useAuth();
  const searchString = useSearch();
  const savedTripId = useMemo(() => new URLSearchParams(searchString).get("saved") ?? "", [searchString]);
  const [trip, setTrip] = useState<SavedTrip | null>(null);
  const [workspaceId, setWorkspaceId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setTrip(null);
    setWorkspaceId("");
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
        if (active) setWorkspaceId(id);
      })
      .catch(cause => {
        if (active) setError(userFacingError(cause, "This saved trip could not be prepared for Wayfinder right now."));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [auth.loading, auth.isAuthenticated, savedTripId]);

  const origin = trip?.itinerary_json?.plan?.startLocation ?? "";
  const destination = trip?.itinerary_json?.destination?.name ?? trip?.destination ?? "";
  const travelDate = trip?.start_date ?? "";
  const transportSearch = `/transport?${new URLSearchParams({ origin, destination, travelDate, journeyOrigin: origin, journeyDestination: destination, journeyDate: travelDate }).toString()}`;

  return <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#202b28]">
    <SiteHeader />
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
      <Link href={savedTripId ? `/itinerary?saved=${savedTripId}` : "/trips"} className="text-sm font-medium text-[#52645b] transition-colors hover:text-[#202b28]">← Back to itinerary</Link>
      <header className="mt-7 border-b border-[#202b28]/14 pb-6">
        <p className="atlas-label">Wayfinder</p>
        <h1 className="mt-2 font-display text-4xl tracking-[-.04em] sm:text-5xl">Plan around what changes.</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#52645b]">Record disruptions against your saved itinerary and jump straight into transport options.</p>
      </header>

      {auth.loading || loading ? <p className="py-10 text-sm text-[#52645b]">Loading saved trip…</p> :
        !auth.isAuthenticated ? <section className="border-b border-[#202b28]/14 py-8">
          <h2 className="font-display text-2xl">Sign in to continue</h2>
          <p className="mt-2 text-sm text-[#52645b]">Wayfinder works with your saved trips.</p>
          <Link href={`/account?next=${encodeURIComponent(window.location.pathname + window.location.search)}`} className="mt-5 inline-flex min-h-11 items-center rounded-md bg-[#243b35] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1d312c]">Sign in</Link>
        </section> :
        error ? <section className="border-b border-[#202b28]/14 py-8" role="alert">
          <h2 className="font-display text-2xl">Saved trip unavailable</h2>
          <p className="mt-2 break-words text-sm text-[#8f402b]">{error}</p>
          <Link href="/trips" className="mt-4 inline-flex text-sm font-semibold underline underline-offset-4">Open My Trips</Link>
        </section> :
        trip && workspaceId ? <>
          <section className="border-b border-[#202b28]/14 py-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl">{trip.destination}</h2>
              <Link href={`/itinerary?saved=${trip.id}`} className="text-sm font-semibold underline underline-offset-4">Full itinerary</Link>
            </div>
            <p className="mt-1 text-sm text-[#52645b]">{trip.start_date} to {trip.end_date}</p>
          </section>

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
              <Link href={transportSearch} className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-[#243b35] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1d312c] sm:w-auto">Continue to transport search</Link>
            </div>
          </section>

          <WayfinderPanel tripId={workspaceId} />
        </> : null}
    </main>
    <SiteFooter />
  </div>;
}
