import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useRoute } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { formatRouteBudget, SAMPLE_ROUTES, type RouteRecord } from "@/lib/routeData";
import { getExploreRoute } from "@/lib/supabaseRoutes";
import { setPageSEO } from "@/lib/seo";
import { getPreferredCurrency, type SupportedCurrency } from "@/lib/currency";
import { trpc } from "@/lib/trpc";

const imageFallback = (route: RouteRecord) => {
  const key = `${route.slug} ${route.country}`.toLowerCase();
  if (key.includes("canada") || key.includes("rockies")) return "https://images.unsplash.com/photo-1503614472-8c93d56cdccf?auto=format&fit=crop&w=2200&q=88";
  if (key.includes("japan")) return "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=2200&q=88";
  if (key.includes("portugal")) return "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?auto=format&fit=crop&w=2200&q=88";
  if (key.includes("patagonia") || key.includes("chile") || key.includes("argentina")) return "https://images.unsplash.com/photo-1530789253388-582c481c54b0?auto=format&fit=crop&w=2200&q=88";
  if (key.includes("new-zealand")) return "https://images.unsplash.com/photo-1469521669194-babb45599def?auto=format&fit=crop&w=2200&q=88";
  return "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2200&q=88";
};

export default function RouteDetail() {
  const [, params] = useRoute("/routes/:slug");
  const [route, setRoute] = useState<RouteRecord | null>(() => SAMPLE_ROUTES.find((item) => item.slug === params?.slug) ?? null);
  const [loading, setLoading] = useState(() => !SAMPLE_ROUTES.some((item) => item.slug === params?.slug));
  const [heroImage, setHeroImage] = useState("");
  const [currency, setCurrency] = useState<SupportedCurrency>(() => getPreferredCurrency());
  useEffect(() => { const sync = (event: Event) => setCurrency((event as CustomEvent<SupportedCurrency>).detail || getPreferredCurrency()); window.addEventListener("tripsforge:currency-change", sync); return () => window.removeEventListener("tripsforge:currency-change", sync); }, []);
  const budgetQuery = trpc.currency.convertRanges.useQuery({ displayCurrency: currency, ranges: route ? [{ id: route.id, min: route.budgetMin, max: route.budgetMax, sourceCurrency: route.budgetCurrency }] : [] }, { enabled: Boolean(route), staleTime: 15 * 60_000 });
  const convertedBudget = budgetQuery.data?.[0];
  const budgetIsConverted = Boolean(convertedBudget && convertedBudget.currency === currency);

  useEffect(() => {
    let active = true;
    if (!params?.slug) return;
    void getExploreRoute(params.slug).then((result) => {
      if (!active) return;
      setRoute(result.route);
      if (result.route) setHeroImage(result.route.photoUrl);
    }).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [params?.slug]);

  useEffect(() => {
    if (!route) return;
    setPageSEO({
      title: `${route.name} Itinerary | TripsForge`,
      description: `Plan a ${route.durationDays}-day itinerary through ${route.country}, from ${route.startDestination} to ${route.endDestination}. Explore the route with TripsForge.`,
      path: `/routes/${route.slug}`,
      indexable: true,
    });
    setHeroImage(route.photoUrl);
  }, [route]);

  const fallback = route ? imageFallback(route) : "";
  const stops = route ? [route.startDestination, ...route.intermediateStops, route.endDestination] : [];

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
      <SiteHeader />
      <main>
        {loading ? <div className="grid min-h-[70vh] place-items-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[#a84c1b] border-t-transparent" /></div> : !route ? (
          <section className="mx-auto grid min-h-[65vh] max-w-5xl place-items-center px-5 text-center">
            <div><p className="atlas-label text-[#a84c1b]">Route library</p><h1 className="mt-4 font-display text-4xl">This route is still being mapped.</h1><Link href="/routes" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#a84c1b]"><ArrowLeft className="h-4 w-4" /> Back to routes</Link></div>
          </section>
        ) : (
          <>
            <div className="mx-auto max-w-[1440px] px-5 pt-5 sm:px-8 lg:px-10">
              <Link href="/routes" className="inline-flex items-center gap-2 text-sm font-semibold text-[#5b756e] transition hover:text-[#a84c1b]"><ArrowLeft className="h-4 w-4" /> All routes</Link>
            </div>

            <section className="relative mt-5 min-h-[520px] overflow-hidden bg-[#123a35] text-white sm:min-h-[600px] lg:min-h-[680px]">
              <img src={heroImage || fallback} onError={() => { if (heroImage !== fallback) setHeroImage(fallback); }} alt={`${route.name} landscape`} className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071e1b]/90 via-[#071e1b]/35 to-[#071e1b]/10" />
              <div className="relative mx-auto flex min-h-[520px] max-w-[1240px] flex-col justify-end px-5 pb-10 pt-24 sm:min-h-[600px] sm:px-8 sm:pb-14 lg:min-h-[680px] lg:px-10 lg:pb-16">
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#ffd08a] sm:text-xs">{route.continent} <span className="mx-2 text-white/50">/</span> {route.country} <span className="mx-2 text-white/50">/</span> {route.region}</p>
                <h1 className="mt-4 max-w-4xl font-display text-5xl leading-[.94] tracking-[-.065em] sm:text-7xl lg:text-[5.8rem]">{route.name}</h1>
                <p className="mt-5 max-w-2xl text-base leading-7 text-white/85 sm:text-lg sm:leading-8">{route.overview}</p>
                <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-white/35 pt-5 text-xs font-semibold uppercase tracking-[.12em] text-white/90">
                  <span>{route.startDestination} <span className="mx-2 text-[#ffd08a]">→</span> {route.endDestination}</span>
                  <span>{route.durationDays} days</span>
                  <span>{route.travelCategory}</span>
                </div>
              </div>
            </section>

            <section className="mx-auto grid max-w-[1240px] gap-12 px-5 py-12 sm:px-8 lg:grid-cols-[1.25fr_.75fr] lg:gap-20 lg:px-10 lg:py-16">
              <div>
                <p className="atlas-label text-[#a84c1b]">The route</p>
                <h2 className="mt-3 font-display text-3xl tracking-[-.05em] sm:text-4xl">One journey, {stops.length} stops.</h2>
                <div className="mt-8 border-t border-[#123a35]/20">
                  {stops.map((stop, index) => (
                    <div key={`${stop}-${index}`} className="grid grid-cols-[44px_1fr] gap-3 border-b border-[#123a35]/15 py-4 sm:grid-cols-[56px_1fr] sm:py-5">
                      <span className="pt-1 font-display text-xl text-[#a84c1b]">{String(index + 1).padStart(2, "0")}</span>
                      <div><h3 className="font-display text-xl tracking-[-.025em] sm:text-2xl">{stop}</h3><p className="mt-1 text-xs text-[#71857e]">{index === 0 ? "Begin your journey" : index === stops.length - 1 ? "Final stop" : "Along the way"}</p></div>
                    </div>
                  ))}
                </div>
                <div className="mt-12">
                  <p className="atlas-label text-[#a84c1b]">Worth the detour</p>
                  <div className="mt-5 grid gap-x-8 sm:grid-cols-2">
                    {route.highlights.map((highlight, index) => <p key={highlight} className="border-t border-[#123a35]/20 py-4 text-base leading-6 text-[#355b53]"><span className="mr-3 text-xs font-bold text-[#a84c1b]">0{index + 1}</span>{highlight}</p>)}
                  </div>
                </div>
              </div>

              <aside className="lg:pt-1">
                <div className="border-y border-[#123a35]/25 py-6">
                  <p className="atlas-label text-[#a84c1b]">Plan at a glance</p>
                  <div className="mt-5 grid grid-cols-2 gap-y-6">
                    <div><p className="text-xs text-[#71857e]">Suggested duration</p><p className="mt-1 font-display text-2xl">{route.durationDays} days</p></div>
                    <div><p className="text-xs text-[#71857e]">Travel style</p><p className="mt-1 font-display text-xl">{route.travelCategory}</p></div>
                    <div className="col-span-2 border-t border-[#123a35]/15 pt-5"><p className="text-xs text-[#71857e]">Estimated budget · per traveller</p><p className="mt-1 font-display text-2xl">{formatRouteBudget(budgetIsConverted ? convertedBudget!.min : route.budgetMin, budgetIsConverted ? convertedBudget!.max : route.budgetMax, budgetIsConverted ? currency : route.budgetCurrency)}</p>{budgetIsConverted && convertedBudget?.conversionStatus === "converted" && <p className="mt-1 text-[11px] text-[#71857e]">Converted from {route.budgetCurrency}{convertedBudget.rateUpdatedAt ? ` · rate updated ${new Date(convertedBudget.rateUpdatedAt).toLocaleDateString()}` : ""}</p>}{!budgetIsConverted && route.budgetCurrency !== currency && <p className="mt-1 text-[11px] text-[#a84c1b]">{budgetQuery.isFetching ? `Converting from ${route.budgetCurrency}…` : `Showing the original ${route.budgetCurrency} estimate because conversion is unavailable.`}</p>}<p className="mt-2 text-xs leading-5 text-[#71857e]">Planning estimate only. Not a live fare or booking quote.</p></div>
                  </div>
                  <Link href={`/journey?route=explore&origin=${encodeURIComponent(route.startDestination)}&destination=${encodeURIComponent(route.endDestination)}`} className="mt-7 inline-flex min-h-12 w-full items-center justify-between bg-[#123a35] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1d514a]">Shape this route in TripsForge <ArrowRight className="h-4 w-4 text-[#ffb34b]" /></Link>
                </div>
                <div className="mt-7">
                  <p className="atlas-label text-[#a84c1b]">A note before you go</p>
                  <p className="mt-3 text-sm leading-7 text-[#5d7771]">Treat this route as a starting point, not a fixed package. Check current transport schedules, local conditions, entry requirements and prices for your travel dates before making plans.</p>{route.slug === "japan-city-and-temple-loop" && <Link href="/guides/tokyo-japan" className="mt-5 inline-flex text-sm font-bold text-[#a84c1b] underline underline-offset-4">Read the Tokyo city handbook</Link>}
                </div>
              </aside>
            </section>

            <section className="border-y border-[#123a35]/15 bg-[#f4f0e6] px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
              <div className="mx-auto grid max-w-[1240px] gap-6 md:grid-cols-[.7fr_1.3fr]">
                <div><p className="atlas-label text-[#a84c1b]">Make it your own</p><h2 className="mt-3 max-w-sm font-display text-3xl leading-tight tracking-[-.05em] sm:text-4xl">The best route is the one that fits you.</h2></div>
                <div className="max-w-2xl space-y-4 text-sm leading-7 text-[#5d7771] sm:text-base">
                  <p>This suggested journey is planned for {route.durationDays} days, starting in {route.startDestination} and finishing in {route.endDestination}. It includes {route.intermediateStops.length} intermediate {route.intermediateStops.length === 1 ? "stop" : "stops"}. Adjust the sequence, overnight stays and pace around the places you most want to experience.</p>
                  <p>This route may appeal to travellers interested in {route.travelStyles.join(", ").toLowerCase()}. Check seasonal conditions and local opening hours before setting dates. For every connection, compare departure points, travel time and the final transfer to your accommodation.</p>
                  <p>Budget ranges are early planning estimates, not confirmed prices. Verify transport, accommodation, activities and entry costs independently before booking.</p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
