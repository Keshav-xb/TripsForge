import { ArrowRight, MapPin } from "lucide-react";
import { useEffect } from "react";
import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { SAMPLE_ROUTES, formatRouteBudget } from "@/lib/routeData";
import { setPageSEO } from "@/lib/seo";

const INTERNATIONAL_ROUTES = SAMPLE_ROUTES.filter((route) => route.country !== "India");
const FEATURED_ROUTE =
  INTERNATIONAL_ROUTES.find((route) => route.slug === "japan-city-and-temple-loop") ??
  INTERNATIONAL_ROUTES[0];
const ROUTES_TO_SHOW = INTERNATIONAL_ROUTES.filter(
  (route) => route.slug !== FEATURED_ROUTE?.slug,
).slice(0, 3);

const primaryLink =
  "inline-flex min-h-12 items-center justify-center gap-3 bg-[#123a35] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1d514a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#e6651b]";
const textLink =
  "inline-flex min-h-12 items-center justify-center gap-2 text-sm font-semibold text-[#123a35] transition-colors hover:text-[#a84c1b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#e6651b]";

export default function Home() {
  useEffect(() => {
    setPageSEO({
      title: "TripsForge - Custom Trip Itineraries Built Around You",
      description: "Tell us where you want to go, what you love and what you’ll spend. Get a day-by-day itinerary with routes and costs in minutes.",
      path: "/",
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
      <SiteHeader />
      <main>
        <section className="px-5 pb-12 pt-7 sm:px-8 lg:px-10 lg:pb-16 lg:pt-10">
          <div className="mx-auto max-w-[1320px]">
            <div className="grid gap-8 lg:grid-cols-[.9fr_1.1fr] lg:items-center lg:gap-12">
              <div className="max-w-[590px]">
                <p className="atlas-label text-[#a84c1b]">TripsForge · Make room for the journey</p>
                <h1 className="mt-5 font-display text-[3.25rem] leading-[.98] tracking-[-.065em] sm:text-[4.5rem] lg:text-[5.4rem]">
                  Your trip, forged around you.
                </h1>
                <p className="mt-6 max-w-[470px] text-base leading-7 text-[#5d7771] sm:text-lg sm:leading-8">
                  TripsForge builds custom day-by-day trip itineraries around your budget, pace and interests, with routes and costs included. Pick a destination, tell us what you love, and shape a plan you can edit.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <Link href="/planner" className={primaryLink}>
                    Build my trip <ArrowRight className="h-4 w-4 text-[#ffb34b]" />
                  </Link>
                  <Link href="/routes" className={textLink}>
                    Browse routes
                  </Link>
                </div>
                <p className="mt-5 max-w-[500px] text-sm leading-7 text-[#5d7771]">
                  TripsForge is a trip planner that builds custom day-by-day itineraries around your budget, pace and interests, with routes and costs included. Pick a destination, tell us what you love, and get a plan you can edit and share.
                </p>
                <div className="mt-8 flex max-w-[500px] items-center gap-4 border-t border-[#123a35]/15 pt-5">
                  <span className="font-display text-3xl tracking-[-.05em] text-[#a84c1b]">01</span>
                  <p className="text-sm leading-6 text-[#5d7771]">
                    A starting point for a journey shaped around you.
                  </p>
                </div>
              </div>

              <div className="relative">
                <div className="relative h-[350px] overflow-hidden bg-[#d9d2c1] sm:h-[480px] lg:h-[570px]">
                  <img
                    src="https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1800&q=90"
                    alt="A lantern-lit lane in Kyoto"
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#102f2a]/75 via-transparent to-[#102f2a]/10" />
                  <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between gap-4 text-white sm:bottom-8 sm:left-8 sm:right-8">
                    <div>
                      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-white/75">
                        <MapPin className="h-3.5 w-3.5 text-[#ffb34b]" /> Kyoto, Japan
                      </p>
                      <p className="mt-3 max-w-md font-display text-3xl leading-[1.05] tracking-[-.04em] sm:text-4xl">
                        Kyoto, after dusk.
                      </p>
                    </div>
                    <span className="hidden shrink-0 border border-white/50 px-3 py-2 font-mono text-[10px] tracking-[.12em] sm:block">
                      A MOMENT IN KYOTO
                    </span>
                  </div>
                </div>
                <p className="mt-3 flex justify-between gap-4 text-xs text-[#718780]">
                  <span>Ideas for a journey of your own</span>
                  <span>Japan · Evening light</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="px-5 py-14 sm:px-8 lg:px-10 lg:py-20">
          <div className="mx-auto max-w-[1320px]">
            <p className="atlas-label text-[#a84c1b]">How TripsForge works</p>
            <h2 className="mt-3 max-w-2xl font-display text-3xl tracking-[-.05em] sm:text-4xl">
              From a list of places to a journey that makes sense.
            </h2>
            <div className="mt-8 grid gap-0 sm:grid-cols-3">
              {[
                { number: "01", title: "Choose your places", copy: "Start with the destinations you want to experience and the time you have." },
                { number: "02", title: "Shape your itinerary", copy: "Set your interests, budget and pace. Bring the stops into a day-by-day plan." },
                { number: "03", title: "Make it yours", copy: "Review the route, adjust the days and refine the journey around what matters to you." },
              ].map((step) => (
                <article key={step.number} className="border-t border-[#123a35]/15 py-5 sm:mr-6 sm:last:mr-0">
                  <p className="font-mono text-xs text-[#a84c1b]">{step.number}</p>
                  <h3 className="mt-3 font-display text-xl tracking-[-.03em]">{step.title}</h3>
                  <p className="mt-2 max-w-sm text-sm leading-6 text-[#5d7771]">{step.copy}</p>
                </article>
              ))}
            </div>
            <div className="mt-8 border-t border-[#123a35]/15 pt-6">
              <Link href="/planner" className={primaryLink}>
                Plan my trip <ArrowRight className="h-4 w-4 text-[#ffb34b]" />
              </Link>
            </div>
          </div>
        </section>

        <section className="border-y border-[#123a35]/12 bg-[#f4f0e6] px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div className="mx-auto grid max-w-[1320px] gap-8 md:grid-cols-[.7fr_1.3fr] md:items-start">
            <div>
              <p className="atlas-label text-[#a84c1b]">A better way to plan</p>
              <h2 className="mt-4 max-w-sm font-display text-3xl leading-[1.05] tracking-[-.05em] sm:text-4xl">
                Keep the whole journey in view.
              </h2>
            </div>
            <div className="grid gap-0 sm:grid-cols-3">
              {[
                { n: "01", title: "Choose places", copy: "Start with the cities, towns and sights you care about." },
                { n: "02", title: "Shape your days", copy: "Set your dates and put the stops in a sensible order." },
                { n: "03", title: "Stay flexible", copy: "Move a night, swap a stop or take the slower way." },
              ].map((step) => (
                <article key={step.n} className="border-t border-[#123a35]/15 py-5 sm:ml-5 sm:border-l sm:border-t-0 sm:pl-5 sm:first:ml-0 sm:first:pl-0">
                  <p className="font-mono text-xs text-[#a84c1b]">{step.n}</p>
                  <h3 className="mt-3 font-display text-xl tracking-[-.03em]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#5d7771]">{step.copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {FEATURED_ROUTE && (
          <section className="px-5 py-14 sm:px-8 lg:px-10 lg:py-20">
            <div className="mx-auto max-w-[1320px]">
              <div className="mb-8 flex items-end justify-between gap-5">
                <div>
                  <p className="atlas-label text-[#a84c1b]">A route to get lost in</p>
                  <h2 className="mt-3 font-display text-3xl tracking-[-.05em] sm:text-4xl">
                    One good way through Japan.
                  </h2>
                </div>
                <Link href="/routes" className={textLink + " hidden sm:inline-flex"}>
                  All routes <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="grid overflow-hidden bg-[#123a35] text-white lg:grid-cols-[1.12fr_.88fr]">
                <Link
                  href={"/routes/" + FEATURED_ROUTE.slug}
                  aria-label={"Explore " + FEATURED_ROUTE.name}
                  className="group relative block min-h-[320px] overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#ffb34b] sm:min-h-[470px]"
                >
                  <img
                    src={FEATURED_ROUTE.photoUrl}
                    alt={FEATURED_ROUTE.name}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0c2c28]/85 via-[#0c2c28]/15 to-transparent" />
                  <div className="absolute bottom-7 left-6 right-6 sm:bottom-9 sm:left-9 sm:right-9">
                    <p className="text-xs font-semibold uppercase tracking-[.15em] text-white/75">
                      {FEATURED_ROUTE.country} <span className="mx-2 text-[#ffb34b]">/</span> {FEATURED_ROUTE.durationDays} days
                    </p>
                    <h3 className="mt-3 max-w-xl font-display text-3xl leading-[1.02] tracking-[-.05em] sm:text-5xl">
                      {FEATURED_ROUTE.name}
                    </h3>
                    <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#ffb34b]">
                      Explore this route <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </p>
                  </div>
                </Link>

                <div className="flex flex-col justify-between p-6 sm:p-9 lg:p-10">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[.15em] text-[#ffb34b]">The route</p>
                    <p className="mt-4 font-display text-2xl leading-tight tracking-[-.03em] sm:text-3xl">
                      {FEATURED_ROUTE.startDestination} <span className="text-[#ffb34b]">→</span> {FEATURED_ROUTE.endDestination}
                    </p>
                    <div className="mt-7 border-y border-white/20 py-5">
                      <p className="text-xs text-white/55">Stops along the way</p>
                      <p className="mt-2 text-sm leading-7 text-white/85">
                        {[FEATURED_ROUTE.startDestination, ...FEATURED_ROUTE.intermediateStops, FEATURED_ROUTE.endDestination].join("  ·  ")}
                      </p>
                    </div>
                    <div className="mt-5 flex items-center justify-between gap-4 text-sm">
                      <span className="text-white/55">Estimated budget</span>
                      <span className="font-semibold">{formatRouteBudget(FEATURED_ROUTE.budgetMin, FEATURED_ROUTE.budgetMax)}</span>
                    </div>
                  </div>
                  <p className="mt-8 max-w-sm text-sm leading-6 text-white/65">
                    A sample route for inspiration. Change the stops, timing and pace to make it yours.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="px-5 pb-16 sm:px-8 lg:px-10 lg:pb-20">
          <div className="mx-auto max-w-[1320px]">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-5 border-b border-[#123a35]/15 pb-6">
              <div>
                <p className="atlas-label text-[#a84c1b]">A place to begin</p>
                <h2 className="mt-3 font-display text-3xl tracking-[-.05em] sm:text-4xl">
                  Places worth the journey.
                </h2>
              </div>
              <Link href="/routes" className={textLink}>
                See all routes <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {ROUTES_TO_SHOW.map((route) => (
                <Link
                  key={route.slug}
                  href={"/routes/" + route.slug}
                  className="group block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e6651b]"
                >
                  <div className="relative aspect-[5/4] overflow-hidden bg-[#e8e1d4]">
                    <img
                      src={route.photoUrl}
                      alt={route.name + " landscape"}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#102f2a]/75 via-transparent to-transparent" />
                    <span className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-3 text-white">
                      <span className="font-display text-2xl leading-tight tracking-[-.04em] sm:text-3xl">{route.name}</span>
                      <span className="mb-1 flex h-9 w-9 shrink-0 items-center justify-center border border-white/60 transition-colors group-hover:border-[#ffb34b] group-hover:bg-[#ffb34b] group-hover:text-[#123a35]">
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-4 border-b border-[#123a35]/15 py-4">
                    <div>
                      <p className="text-sm text-[#5d7771]">
                        {route.startDestination} <span className="mx-1 text-[#a84c1b]">→</span> {route.endDestination}
                      </p>
                      <p className="mt-1 text-xs text-[#718780]">{route.durationDays} days · {route.country}</p>
                    </div>
                    <span className="pt-1 text-xs font-semibold text-[#123a35]">Explore</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#e9e3d6] px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div className="mx-auto flex max-w-[1320px] flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="atlas-label text-[#a84c1b]">Your trip starts somewhere</p>
              <h2 className="mt-3 font-display text-3xl tracking-[-.05em] sm:text-4xl">
                Start with a place you love.
              </h2>
            </div>
            <Link href="/planner" className={primaryLink}>
              Build your itinerary <ArrowRight className="h-4 w-4 text-[#ffb34b]" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
