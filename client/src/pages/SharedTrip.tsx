import { useEffect, useState } from "react";
import { setPageSEO } from "@/lib/seo";
import { Link, useRoute } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { formatCurrency } from "@/lib/currency";
import { splitDestinationName } from "@/lib/destinationFormat";
import { getSharedTrip, type SavedTrip } from "@/lib/supabaseTrips";
import { formatDateRange } from "@/lib/tripData";

export default function SharedTrip() {
  useEffect(() => {
    setPageSEO({
      title: "Shared Trip | TripsForge",
      description: "A shared travel itinerary on TripsForge.",
      path: "/trip/shared",
      indexable: false,
    });
  }, []);

  const [, params] = useRoute("/trip/:shareCode");
  const shareCode = params?.shareCode ?? "";
  const [data, setData] = useState<SavedTrip | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    if (!shareCode) {
      setLoading(false);
      return;
    }
    void getSharedTrip(shareCode)
      .then(trip => alive && setData(trip))
      .catch(() => alive && setData(null))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [shareCode]);

  const trip = data?.itinerary_json ?? null;
  const currency = trip?.plan?.currency || "USD";
  const dest = trip ? splitDestinationName(trip.destination.name) : { title: "", region: "" };

  return (
    <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#202b28]">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-6 sm:px-8 sm:py-9">
        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading shared trip">
            <div className="h-44 w-full animate-pulse rounded-lg bg-[#e6e3da]" />
            <div className="h-32 w-full animate-pulse rounded-lg bg-[#efeee8]" />
            <div className="h-32 w-full animate-pulse rounded-lg bg-[#efeee8]" />
          </div>
        ) : !trip ? (
          <section className="mx-auto max-w-md rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] p-8 text-center">
            <h1 className="font-display text-3xl tracking-[-.04em] text-[#202b28]">
              Shared trip unavailable
            </h1>
            <p className="mt-3 text-sm leading-6 text-[#52645b]">
              This link may be incomplete, private, or removed by its owner.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex min-h-10 items-center rounded-md bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] hover:bg-[#21423a]"
            >
              Back to TripsForge
            </Link>
          </section>
        ) : (
          <>
            <header className="rounded-lg bg-[#17312b] px-6 py-8 text-[#faf9f6] sm:px-9">
              {dest.region && <p className="text-xs font-medium text-white/75">{dest.region}</p>}
              <h1 className="mt-1 font-display text-4xl leading-[1.03] tracking-[-.045em] sm:text-5xl">
                {dest.title}
              </h1>
              <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-white/85">
                <span>{formatDateRange(trip.plan.startDate, trip.plan.endDate)}</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span>{trip.plan.adults + trip.plan.children} travellers</span>
                {trip.budget.total > 0 && (
                  <>
                    <span aria-hidden="true" className="text-white/40">·</span>
                    <span>{formatCurrency(trip.budget.total, currency)} estimate</span>
                  </>
                )}
              </p>
            </header>

            <section className="mt-7 space-y-5">
              {trip.days.map(day => (
                <article key={day.day} className="rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] p-5 sm:p-6">
                  <div className="flex items-baseline justify-between gap-2 border-b border-[#202b28]/12 pb-3">
                    <h2 className="font-display text-2xl tracking-[-.03em] text-[#202b28]">
                      Day {day.day}: {day.title}
                    </h2>
                    <span className="shrink-0 text-xs text-[#66766e]">
                      {day.activities.length} {day.activities.length === 1 ? "stop" : "stops"}
                    </span>
                  </div>
                  {day.activities.length === 0 ? (
                    <p className="py-4 text-sm text-[#66766e]">No stops added for this day.</p>
                  ) : (
                    <ol className="divide-y divide-[#202b28]/10">
                      {day.activities.map(activity => (
                        <li key={activity.id} className="grid gap-1.5 py-4 sm:grid-cols-[72px_1fr_auto] sm:gap-4">
                          <span className="text-xs font-semibold tabular-nums text-[#52645b]">
                            {activity.time || "TBC"}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#202b28]">{activity.title}</p>
                            <p className="mt-1 text-sm leading-6 text-[#52645b]">{activity.description}</p>
                            <p className="mt-1 text-xs text-[#66766e]">
                              {activity.duration}
                              {activity.distance && activity.distance !== "Not calculated" ? ` · ${activity.distance}` : ""}
                            </p>
                          </div>
                          {activity.cost > 0 && (
                            <span className="text-sm font-semibold tabular-nums text-[#202b28]">
                              {formatCurrency(activity.cost, currency)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </article>
              ))}
            </section>

            <p className="mt-7 text-xs leading-5 text-[#66766e]">
              Timings and budget figures are planning estimates — confirm current hours and prices before travel.
            </p>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
