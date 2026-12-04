import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { SAMPLE_ROUTES } from "@/lib/routeData";
import ExploreHomeSection from "@/components/ExploreHomeSection";

const INTERNATIONAL_ROUTES = SAMPLE_ROUTES.filter((route) => route.country !== "India");
const FEATURED_ROUTE =
  INTERNATIONAL_ROUTES.find((route) => route.slug === "japan-city-and-temple-loop") ??
  INTERNATIONAL_ROUTES[0];
const ROUTES_TO_SHOW = [FEATURED_ROUTE, ...INTERNATIONAL_ROUTES.filter(
  (route) => route.slug !== FEATURED_ROUTE?.slug,
)].filter(Boolean).slice(0, 3);

const primaryLink =
  "inline-flex min-h-12 items-center justify-center gap-3 bg-[#123a35] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1d514a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#e6651b]";
const textLink =
  "inline-flex min-h-12 items-center justify-center gap-2 text-sm font-semibold text-[#123a35] transition-colors hover:text-[#a84c1b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#e6651b]";

export default function Home() {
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
                  Start with the places. We’ll help you connect them.
                </h1>
                <p className="mt-5 max-w-[420px] text-sm leading-6 text-[#5d7771] sm:text-base">
                  Plan multi-stop journeys. Compare ways to travel. Keep every stop in one place.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <Link href="/planner" className={primaryLink}>
                    Build my trip <ArrowRight className="h-4 w-4 text-[#ffb34b]" />
                  </Link>
                  <Link href="/routes" className={textLink}>
                    Browse routes
                  </Link>
                </div>
                <div className="mt-9 flex max-w-[440px] items-center gap-4 border-t border-[#123a35]/15 pt-5">
                  <span className="font-display text-3xl tracking-[-.05em] text-[#a84c1b]">01</span>
                  <p className="text-sm leading-6 text-[#5d7771]">
                    A few ideas to get you started. Make the route your own.
                  </p>
                </div>
              </div>

              <div className="border-t border-[#123a35]/15 pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="atlas-label text-[#a84c1b]">Explore routes</p>
                    <h2 className="mt-2 font-display text-2xl tracking-[-.045em] sm:text-3xl">Where could you go?</h2>
                  </div>
                  <Link href="/routes" className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#a84c1b] hover:underline">All routes <ArrowRight className="h-3.5 w-3.5" /></Link>
                </div>
                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
                  {ROUTES_TO_SHOW.map((route) => (
                    <Link key={route.slug} href={"/routes/" + route.slug} className="group flex min-w-0 items-center gap-3 border-b border-[#123a35]/12 pb-3 text-left last:border-0 last:pb-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e6651b]">
                      <div className="relative h-[82px] w-[104px] shrink-0 overflow-hidden bg-[#e8e1d4] sm:h-[92px] sm:w-full lg:h-[104px] lg:w-[136px]">
                        <img src={route.photoUrl} alt={route.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold uppercase tracking-[.13em] text-[#a84c1b]">{route.country} · {route.durationDays} days</p>
                        <h3 className="mt-1 font-display text-lg leading-tight tracking-[-.03em] sm:text-base lg:text-xl">{route.name}</h3>
                        <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#5d7771] group-hover:text-[#a84c1b]">View route <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" /></span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <ExploreHomeSection />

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
