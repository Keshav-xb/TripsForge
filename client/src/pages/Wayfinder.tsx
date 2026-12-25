import { useEffect, useState } from "react";
import { Link } from "wouter";
import { setPageSEO } from "@/lib/seo";
import { useAuth } from "@/_core/hooks/useAuth";
import SiteHeader from "@/components/SiteHeader";
import WayfinderPanel from "@/components/WayfinderPanel";
import { getSavedTrip, ensureSavedTripWorkspace } from "@/lib/supabaseTrips";
import type { SavedTrip } from "@/lib/supabaseTrips";

export default function WayfinderPage() {
  useEffect(() => setPageSEO({ title: "Wayfinder | TripsForge", description: "Understand travel disruption reports and their impact on your saved itinerary.", path: "/wayfinder", indexable: false }), []);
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
    if (!savedTripId) { setError("Open Wayfinder from a saved itinerary. Each report must belong to a specific trip."); setLoading(false); return; }
    void getSavedTrip(savedTripId)
      .then(async saved => {
        if (!active) return;
        setTrip(saved);
        const id = await ensureSavedTripWorkspace(saved.id);
        if (active) setWorkspaceId(id);
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "This itinerary could not be connected to Wayfinder."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [auth.loading, auth.isAuthenticated, savedTripId]);

  return <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
    <SiteHeader />
    <main className="mx-auto w-full max-w-5xl px-5 py-9 sm:px-8 sm:py-14">
      <Link href={savedTripId ? `/itinerary?saved=${savedTripId}` : "/trips"} className="text-sm font-semibold text-[#617a72] hover:text-[#e6651b]">← Back to itinerary</Link>
      <header className="mt-10 max-w-3xl border-b border-[#123a35]/15 pb-8">
        <p className="atlas-label text-[#e6651b]">TripsForge / Wayfinder</p>
        <h1 className="mt-3 font-display text-5xl leading-[.98] tracking-[-.06em] sm:text-6xl">When plans change, your journey doesn't stop.</h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-[#617a72]">Record a disruption against a saved trip and see which parts of the itinerary may be affected. Reports are traveller-submitted, not live provider alerts.</p>
      </header>

      {auth.loading || loading ? <p className="py-10 text-sm text-[#617a72]">Connecting your saved itinerary…</p> :
        !auth.isAuthenticated ? <section className="border-b border-[#123a35]/15 py-8"><h2 className="font-display text-3xl">Sign in to use Wayfinder.</h2><p className="mt-2 text-sm leading-6 text-[#617a72]">Disruption reports are private to the trip and require an authenticated account.</p><Link href={`/account?next=${encodeURIComponent(window.location.pathname + window.location.search)}`} className="mt-5 inline-flex rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white">Sign in</Link></section> :
        error ? <section className="border-b border-[#123a35]/15 py-8" role="alert"><h2 className="font-display text-3xl">This trip isn't connected yet.</h2><p className="mt-3 max-w-2xl break-words text-sm leading-6 text-[#9a4e35]">{error}</p><Link href="/trips" className="mt-5 inline-flex text-sm font-bold underline underline-offset-4">Open My Trips</Link></section> :
        trip && workspaceId ? <>
          <section className="grid gap-3 border-b border-[#123a35]/15 py-7 sm:grid-cols-[1fr_auto] sm:items-end">
            <div><p className="atlas-label text-[#e6651b]">Selected itinerary</p><h2 className="mt-2 font-display text-3xl">{trip.destination}</h2><p className="mt-1 text-sm text-[#617a72]">{trip.start_date} to {trip.end_date}</p></div>
            <Link href={`/itinerary?saved=${trip.id}`} className="text-sm font-bold underline underline-offset-4">View full itinerary</Link>
          </section>
          <WayfinderPanel tripId={workspaceId} />
        </> : null}
    </main>
  </div>;
}
