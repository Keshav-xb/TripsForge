import { ArrowLeft, ArrowRight, CalendarDays, Compass, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useRoute } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { formatRouteBudget, type RouteRecord } from "@/lib/routeData";
import { getExploreRoute } from "@/lib/supabaseRoutes";
import { setPageSEO } from "@/lib/seo";
import { getPreferredCurrency, type SupportedCurrency } from "@/lib/currency";
import { trpc } from "@/lib/trpc";

const imageFallback = (route: RouteRecord) => {
  const key = `${route.slug} ${route.country}`.toLowerCase();
  if (key.includes("japan")) return "/assets/dest-tokyo.jpg";
  if (key.includes("france") || key.includes("paris") || key.includes("europe")) return "/assets/dest-paris.jpg";
  if (key.includes("bali") || key.includes("indonesia")) return "/assets/dest-bali.jpg";
  if (key.includes("dubai") || key.includes("uae")) return "/assets/dest-dubai.jpg";
  if (key.includes("india") && key.includes("goa")) return "/assets/goa-coast.jpg";
  if (key.includes("india")) return "/assets/dest-udaipur.jpg";
  return "/assets/hero-explore.jpg";
};

export default function RouteDetail() {
  const [, params] = useRoute("/routes/:slug");
  const [route, setRoute] = useState<RouteRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [heroImage, setHeroImage] = useState("");
  const [currency, setCurrency] = useState<SupportedCurrency>(() => getPreferredCurrency());

  useEffect(() => {
    const sync = (event: Event) =>
      setCurrency((event as CustomEvent<SupportedCurrency>).detail || getPreferredCurrency());
    window.addEventListener("tripsforge:currency-change", sync);
    return () => window.removeEventListener("tripsforge:currency-change", sync);
  }, []);

  const budgetQuery = trpc.currency.convertRanges.useQuery(
    {
      displayCurrency: currency,
      ranges: route
        ? [{ id: route.id, min: route.budgetMin, max: route.budgetMax, sourceCurrency: route.budgetCurrency }]
        : [],
    },
    { enabled: Boolean(route), staleTime: 15 * 60_000 },
  );
  const convertedBudget = budgetQuery.data?.[0];
  const budgetIsConverted = Boolean(convertedBudget && convertedBudget.currency === currency);

  useEffect(() => {
    let active = true;
    if (!params?.slug) return;
    void getExploreRoute(params.slug)
      .then(result => {
        if (!active) return;
        setRoute(result.route);
        if (result.route) setHeroImage(result.route.photoUrl);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [params?.slug]);

  useEffect(() => {
    if (!route) return;
    setPageSEO({
      title: `${route.name} | TripsForge`,
      description: `Plan a ${route.durationDays}-day itinerary through ${route.country}, from ${route.startDestination} to ${route.endDestination}.`,
      path: `/routes/${route.slug}`,
      indexable: true,
    });
    setHeroImage(route.photoUrl);
  }, [route]);

  const fallback = route ? imageFallback(route) : "";
  const stops = route ? [route.startDestination, ...route.intermediateStops, route.endDestination] : [];
  const plannerHref = route
    ? `/journey?route=explore&origin=${encodeURIComponent(route.startDestination)}&destination=${encodeURIComponent(route.endDestination)}&currency=${encodeURIComponent(currency)}`
    : "/journey";

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17312b]">
      <SiteHeader />
      <main>
        {loading ? (
          <div className="grid min-h-[70vh] place-items-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#17312b] border-t-transparent" />
          </div>
        ) : !route ? (
          <section className="mx-auto grid min-h-[65vh] max-w-4xl place-items-center px-5 text-center">
            <div>
              <h1 className="font-display text-4xl text-[#17312b]">Route not found</h1>
              <p className="mt-3 text-sm text-[#52645b]">This route is still being prepared.</p>
              <Link
                href="/routes"
                className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-[#17312b] px-6 text-sm font-semibold text-white"
              >
                <ArrowLeft className="h-4 w-4" /> Browse all routes
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* Full-bleed photographic route hero */}
            <section className="relative isolate min-h-[380px] overflow-hidden bg-[#17312b] text-white sm:min-h-[480px]">
              <img
                src={heroImage || fallback}
                onError={() => {
                  if (heroImage !== fallback) setHeroImage(fallback);
                }}
                alt={`${route.name} landscape`}
                className="absolute inset-0 -z-20 h-full w-full object-cover"
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0d1a17]/88 via-[#0d1a17]/40 to-[#0d1a17]/20" />
              <div className="mx-auto flex min-h-[380px] max-w-[1200px] flex-col justify-between px-5 pb-12 pt-8 sm:min-h-[480px] sm:px-8 sm:pb-14 lg:px-10">
                <Link
                  href="/routes"
                  className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-white/85 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" /> All routes
                </Link>

                <div className="max-w-3xl">
                  <p className="text-sm font-medium text-white/80">
                    {route.region ? `${route.region} · ` : ""}{route.country}
                  </p>
                  <h1 className="mt-2 font-display text-4xl leading-[.98] tracking-[-.045em] sm:text-6xl lg:text-7xl">
                    {route.name}
                  </h1>
                  <p className="mt-4 max-w-2xl text-[15px] leading-7 text-white/88 sm:text-lg">
                    {route.overview}
                  </p>
                </div>
              </div>
            </section>

            {/* Clean key-stats bar */}
            <section className="border-b border-[#17312b]/12 bg-white">
              <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-6 px-5 py-6 sm:px-8 lg:grid-cols-4 lg:px-10">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#52645b]">
                    <CalendarDays className="h-3.5 w-3.5" /> Suggested length
                  </p>
                  <p className="mt-1 font-display text-2xl text-[#17312b]">{route.durationDays} days</p>
                </div>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#52645b]">
                    <MapPin className="h-3.5 w-3.5" /> Route stops
                  </p>
                  <p className="mt-1 font-display text-2xl text-[#17312b]">{stops.length} places</p>
                </div>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#52645b]">
                    <Compass className="h-3.5 w-3.5" /> Style
                  </p>
                  <p className="mt-1 font-display text-xl text-[#17312b]">{route.travelCategory}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-[#52645b]">Est. per traveller</p>
                  <p className="mt-1 font-display text-2xl tabular-nums text-[#17312b]">
                    {formatRouteBudget(
                      budgetIsConverted ? convertedBudget!.min : route.budgetMin,
                      budgetIsConverted ? convertedBudget!.max : route.budgetMax,
                      budgetIsConverted ? currency : route.budgetCurrency,
                    )}
                  </p>
                </div>
              </div>
            </section>

            {/* Main content */}
            <section className="mx-auto grid max-w-[1200px] gap-12 px-5 py-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-16 lg:px-10 lg:py-16">
              <div className="space-y-12">
                <div>
                  <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
                    Route sequence
                  </h2>
                  <div className="mt-6 space-y-3">
                    {stops.map((stop, index) => (
                      <div
                        key={`${stop}-${index}`}
                        className="flex items-center gap-4 rounded-2xl border border-[#17312b]/10 bg-white px-5 py-4"
                      >
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#eef1ec] text-xs font-bold text-[#17312b]">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display text-xl text-[#17312b]">{stop}</h3>
                          <p className="text-xs text-[#52645b]">
                            {index === 0 ? "Starting point" : index === stops.length - 1 ? "Final destination" : "Suggested stop"}
                          </p>
                        </div>
                        <Link
                          href={`/hotels?destination=${encodeURIComponent(`${stop}, ${route.country}`)}`}
                          className="shrink-0 text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 hover:decoration-[#17312b]"
                        >
                          Stays
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>

                {route.highlights.length > 0 && (
                  <div>
                    <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
                      Highlights along the way
                    </h2>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      {route.highlights.map(highlight => (
                        <div
                          key={highlight}
                          className="rounded-2xl border border-[#17312b]/10 bg-white p-5 text-sm leading-6 text-[#314a44]"
                        >
                          {highlight}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <aside className="h-fit space-y-4 rounded-2xl border border-[#17312b]/12 bg-white p-6 lg:sticky lg:top-24">
                <h3 className="font-display text-2xl text-[#17312b]">Turn this route into a trip</h3>
                <p className="text-sm leading-6 text-[#52645b]">
                  Open {route.startDestination} → {route.endDestination} pre-filled in Journey Studio to pick dates, compare flights, and browse stays.
                </p>

                <Link
                  href={plannerHref}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f]"
                >
                  Open in Journey Studio <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href={`/flights?origin=${encodeURIComponent(route.startDestination)}&destination=${encodeURIComponent(route.endDestination)}`}
                  className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#17312b]/20 text-sm font-semibold text-[#17312b] hover:border-[#17312b]"
                >
                  Compare flights
                </Link>
                {route.slug === "japan-city-and-temple-loop" && (
                  <Link
                    href="/guides/tokyo-japan"
                    className="block pt-2 text-center text-xs font-semibold text-[#52645b] underline underline-offset-4 hover:text-[#17312b]"
                  >
                    Read the Tokyo city guide
                  </Link>
                )}
              </aside>
            </section>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
