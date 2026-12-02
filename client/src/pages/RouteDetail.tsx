import { ArrowLeft, ArrowRight, CalendarDays, Check, Compass, Globe2, MapPin, Route as RouteIcon, WalletCards } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useRoute } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { formatRouteBudget, SAMPLE_ROUTES, type RouteRecord } from "@/lib/routeData";
import { getExploreRoute } from "@/lib/supabaseRoutes";
import { setPageSEO } from "@/lib/seo";

export default function RouteDetail() {
  const [, params] = useRoute("/routes/:slug");
  const [route, setRoute] = useState<RouteRecord | null>(() => SAMPLE_ROUTES.find((item) => item.slug === params?.slug) ?? null);
  const [loading, setLoading] = useState(() => !SAMPLE_ROUTES.some((item) => item.slug === params?.slug));
  useEffect(() => { let active = true; if (!params?.slug) return; void getExploreRoute(params.slug).then((result) => active && setRoute(result.route)).finally(() => active && setLoading(false)); return () => { active = false; }; }, [params?.slug]);

  useEffect(() => {
    if (!route) return;
    setPageSEO({
      title: `${route.name} Itinerary | TripsForge`,
      description: `Plan a ${route.durationDays}-day itinerary through ${route.country}, from ${route.startDestination} to ${route.endDestination}. Explore the route with TripsForge.`,
      path: `/routes/${route.slug}`,
      indexable: !route.isSample,
    });
  }, [route]);

  return <div className="min-h-screen bg-[#fffdf8] text-[#123a35]"><SiteHeader /><main className="mx-auto max-w-[1440px] px-5 py-8 lg:px-10 lg:py-12">{loading ? <div className="grid min-h-[500px] place-items-center"><div className="h-9 w-9 animate-spin rounded-full border-2 border-[#e6651b] border-t-transparent" /></div> : !route ? <section className="grid min-h-[500px] place-items-center rounded-[2rem] bg-[#f2eddf] p-8 text-center"><div><Compass className="mx-auto h-10 w-10 text-[#e6651b]" /><h1 className="mt-5 font-display text-4xl">This route is still being mapped.</h1><Link href="/routes" className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white"><ArrowLeft className="h-4 w-4" /> Back to routes</Link></div></section> : <><Link href="/routes" className="inline-flex items-center gap-2 text-sm font-bold text-[#5b756e] transition-colors hover:text-[#e6651b]"><ArrowLeft className="h-4 w-4" /> All routes</Link><section className="relative mt-6 overflow-hidden rounded-[2rem] bg-[#123a35] text-white"><img src={route.photoUrl} alt={`${route.name} landscape`} className="absolute inset-0 h-full w-full object-cover opacity-45" /><div className="absolute inset-0 bg-gradient-to-r from-[#0c2c28]/95 via-[#0c2c28]/75 to-[#0c2c28]/25" /><div className="relative px-6 py-14 sm:px-10 lg:px-16 lg:py-20"><p className="flex items-center gap-2 text-xs font-black uppercase tracking-[.18em] text-[#ffb34b]"><Globe2 className="h-4 w-4" /> {route.continent} · {route.country} · {route.region}</p><h1 className="mt-5 max-w-3xl font-display text-5xl leading-[.94] tracking-[-.07em] sm:text-7xl">{route.name}</h1><p className="mt-6 max-w-2xl text-lg leading-8 text-[#d1e0d8]">{route.overview}</p><div className="mt-8 flex flex-wrap gap-3"><span className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold backdrop-blur">{route.startDestination} <span className="mx-2 text-[#ffb34b]">→</span> {route.endDestination}</span><span className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold backdrop-blur">{route.durationDays} days</span><span className="rounded-full bg-[#ffb34b] px-4 py-2 text-sm font-black text-[#123a35]">{route.isSample ? "Suggested route" : "Published route"}</span></div></div></section><div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_.8fr]"><section><div className="rounded-[1.6rem] border border-[#123a35]/10 bg-white p-6 sm:p-8"><div className="flex items-center gap-2"><RouteIcon className="h-5 w-5 text-[#e6651b]" /><p className="atlas-label text-[#e6651b]">The route line</p></div><div className="mt-7 space-y-0">{[route.startDestination, ...route.intermediateStops, route.endDestination].map((stop, index, stops) => <div key={`${stop}-${index}`} className="relative flex gap-4 pb-7 last:pb-0"><div className="relative flex w-7 shrink-0 justify-center"><span className={`relative z-10 grid h-7 w-7 place-items-center rounded-full text-xs font-black ${index === 0 || index === stops.length - 1 ? "bg-[#e6651b] text-white" : "bg-[#dfe9df] text-[#123a35]"}`}>{index + 1}</span>{index < stops.length - 1 && <span className="absolute top-7 h-full border-l-2 border-dashed border-[#e6651b]/40" />}</div><div className="pt-1"><p className="font-bold">{stop}</p><p className="mt-1 text-sm text-[#71857e]">{index === 0 ? "Start here" : index === stops.length - 1 ? "Finish with time to linger" : "A considered stop on the way"}</p></div></div>)}</div></div><div className="mt-6 rounded-[1.6rem] border border-[#123a35]/10 bg-[#f2eddf] p-6 sm:p-8"><p className="atlas-label text-[#e6651b]">Why this route works</p><div className="mt-5 grid gap-4 sm:grid-cols-3">{route.highlights.map((highlight) => <div key={highlight} className="rounded-2xl bg-white/75 p-4"><Check className="h-4 w-4 text-[#e6651b]" /><p className="mt-3 text-sm font-bold leading-6 text-[#355b53]">{highlight}</p></div>)}</div></div></section><aside className="space-y-5"><div className="rounded-[1.6rem] bg-[#123a35] p-6 text-white sm:p-7"><p className="atlas-label text-[#ffb34b]">Route snapshot</p><div className="mt-5 grid gap-5"><div className="flex gap-3"><CalendarDays className="mt-0.5 h-5 w-5 text-[#ffb34b]" /><div><p className="text-xs font-bold uppercase tracking-[.12em] text-[#a9c0b6]">Recommended duration</p><p className="mt-1 text-xl font-bold">{route.durationDays} days</p></div></div><div className="flex gap-3"><WalletCards className="mt-0.5 h-5 w-5 text-[#ffb34b]" /><div><p className="text-xs font-bold uppercase tracking-[.12em] text-[#a9c0b6]">Estimated budget</p><p className="mt-1 text-xl font-bold">{formatRouteBudget(route.budgetMin, route.budgetMax)}</p><p className="mt-1 text-xs text-[#a9c0b6]">Per traveller · planning estimate</p></div></div><div className="flex gap-3"><MapPin className="mt-0.5 h-5 w-5 text-[#ffb34b]" /><div><p className="text-xs font-bold uppercase tracking-[.12em] text-[#a9c0b6]">Travel category</p><p className="mt-1 text-xl font-bold">{route.travelCategory}</p></div></div></div><Link href={`/journey?route=explore&origin=${encodeURIComponent(route.startDestination)}&destination=${encodeURIComponent(route.endDestination)}`} className="mt-7 inline-flex w-full items-center justify-between rounded-xl bg-[#ffb34b] px-4 py-3 text-sm font-black text-[#123a35] transition hover:bg-[#ffd078]">Shape this route in TripsForge <ArrowRight className="h-4 w-4" /></Link></div><div className="rounded-[1.6rem] border border-[#e6651b]/25 bg-[#fff5e7] p-5 text-sm leading-6 text-[#75512d]"><strong>Planning note:</strong> budgets are estimates for route discovery, not live quotes or booking confirmations.</div></aside></div>
        <section className="mt-8 grid gap-6 lg:grid-cols-2">
          <article className="rounded-[1.6rem] border border-[#123a35]/10 bg-white p-6 sm:p-8">
            <p className="atlas-label text-[#e6651b]">Route planning guide</p>
            <h2 className="mt-3 font-display text-3xl tracking-[-.05em]">How to plan the {route.name}</h2>
            <p className="mt-4 leading-7 text-[#5d7771]">{route.overview}</p>
            <p className="mt-4 leading-7 text-[#5d7771]">This sample journey is planned for {route.durationDays} days, starting in {route.startDestination} and finishing in {route.endDestination}. It includes {route.intermediateStops.length} intermediate {route.intermediateStops.length === 1 ? "stop" : "stops"}. Review the sequence before choosing your overnight bases so that travel days do not take time away from the places you most want to experience.</p>
            <p className="mt-4 leading-7 text-[#5d7771]">The route is a planning framework rather than a fixed tour. Adjust the number of nights, activities and pace to suit your dates, interests and mobility. Check current transport schedules and local conditions before relying on any transfer.</p>
          </article>
          <article className="rounded-[1.6rem] border border-[#123a35]/10 bg-[#f2eddf] p-6 sm:p-8">
            <p className="atlas-label text-[#e6651b]">Who this journey may suit</p>
            <h2 className="mt-3 font-display text-3xl tracking-[-.05em]">Travel styles and highlights</h2>
            <p className="mt-4 leading-7 text-[#5d7771]">This route is categorized as {route.travelCategory.toLowerCase()}. It may appeal to travellers interested in {route.travelStyles.join(", ").toLowerCase()}. The suggested highlights give you a starting point for deciding where to spend more time.</p>
            <ul className="mt-4 space-y-2 text-sm leading-6 text-[#355b53]">{route.highlights.map((highlight) => <li key={highlight} className="flex gap-2"><span className="font-bold text-[#e6651b]">•</span><span>{highlight}</span></li>)}</ul>
            <p className="mt-4 text-sm leading-6 text-[#637e76]">The best season, local opening hours and entry requirements can vary. Confirm these details with current destination and transport sources for your travel dates.</p>
          </article>
          <article className="rounded-[1.6rem] border border-[#123a35]/10 bg-white p-6 sm:p-8">
            <p className="atlas-label text-[#e6651b]">Budget and transfers</p>
            <h2 className="mt-3 font-display text-3xl tracking-[-.05em]">What to check before you go</h2>
            <p className="mt-4 leading-7 text-[#5d7771]">The displayed budget range is {formatRouteBudget(route.budgetMin, route.budgetMax)} per traveller, shown in Indian rupees as an early planning estimate. It is not a live quote, booking price or guarantee, and the included cost categories should be checked before comparing it with other trips.</p>
            <p className="mt-4 leading-7 text-[#5d7771]">For each leg between {route.startDestination}, {route.intermediateStops.join(", ") || route.endDestination} and {route.endDestination}, compare available transport modes, departure points, transfer time and the final connection to your accommodation. Allow extra time for long-distance travel and border formalities where applicable.</p>
          </article>
          <article className="rounded-[1.6rem] border border-[#123a35]/10 bg-[#fff5e7] p-6 sm:p-8">
            <p className="atlas-label text-[#e6651b]">Quick answers</p>
            <h2 className="mt-3 font-display text-3xl tracking-[-.05em]">About this itinerary</h2>
            <div className="mt-4 space-y-4 text-sm leading-6 text-[#75512d]">
              <div><h3 className="font-bold text-[#553d24]">How long is the route?</h3><p className="mt-1">The suggested duration is {route.durationDays} days. You can shorten or extend it when shaping your trip.</p></div>
              <div><h3 className="font-bold text-[#553d24]">Where does it start and finish?</h3><p className="mt-1">The sample route starts in {route.startDestination} and finishes in {route.endDestination}.</p></div>
              <div><h3 className="font-bold text-[#553d24]">Are transport and prices confirmed?</h3><p className="mt-1">No. Route stops and budget ranges are planning guidance. Verify live schedules, prices, availability and entry rules before travel.</p></div>
            </div>
          </article>
        </section></>}</main><SiteFooter /></div>;
}
