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
  "inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#174b45] px-6 py-3.5 text-sm font-bold text-white shadow-[0_8px_22px_rgba(23,75,69,.16)] transition-all hover:-translate-y-0.5 hover:bg-[#23645b] hover:shadow-[0_12px_26px_rgba(23,75,69,.2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#e6651b]";
const textLink =
  "inline-flex min-h-12 items-center justify-center gap-2 text-sm font-semibold text-[#123a35] transition-colors hover:text-[#a84c1b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#e6651b]";

export default function Home() {
  return (
    <div className="min-h-screen bg-[#f8f6ef] text-[#183b3a]">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden bg-[#f8f6ef] px-5 pb-14 pt-10 sm:px-8 lg:px-10 lg:pb-20 lg:pt-14">
          <div className="mx-auto max-w-[1320px]">
            <div className="grid gap-9 lg:grid-cols-[.88fr_1.12fr] lg:items-center lg:gap-12">
              <div className="relative z-10 py-3">
                <p className="atlas-label text-[#2f7770]">TripsForge / The art of going further</p>
                <h1 className="mt-6 max-w-[11ch] font-display text-[clamp(3.5rem,8vw,7.2rem)] leading-[.91] tracking-[-.07em]">The journey<br/><span className="text-[#2f7770]">is yours</span><br/>to shape.</h1>
                <p className="mt-7 max-w-[390px] text-[15px] leading-7 text-[#647873] sm:text-base sm:leading-8">Bring every stop, every connection and every way to get there into one thoughtful travel plan.</p>
                <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
                  <Link href="/planner" className="inline-flex min-h-12 items-center gap-3 border-b-2 border-[#174b45] pb-1 text-sm font-extrabold text-[#174b45] transition-colors hover:border-[#2f7770] hover:text-[#2f7770]">Build your journey <ArrowRight className="h-4 w-4"/></Link>
                  <Link href="/routes" className="inline-flex min-h-12 items-center gap-2 text-sm font-semibold text-[#647873] transition-colors hover:text-[#174b45]">Explore route ideas</Link>
                </div>
                <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-t border-[#183b3a]/15 pt-5">
                  <span className="text-[10px] font-bold uppercase tracking-[.13em] text-[#718780]">01 / Discover places</span>
                  <span className="text-[10px] font-bold uppercase tracking-[.13em] text-[#718780]">02 / Connect the route</span>
                  <span className="text-[10px] font-bold uppercase tracking-[.13em] text-[#718780]">03 / Make it yours</span>
                </div>
              </div>
              <div className="relative min-h-[420px] overflow-hidden bg-[#d7d8cd] sm:min-h-[570px]">
                <img src={FEATURED_ROUTE.photoUrl} alt={FEATURED_ROUTE.name} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high"/>
                <div className="absolute inset-0 bg-gradient-to-t from-[#102d29]/75 via-transparent to-[#102d29]/10"/>
                <div className="absolute left-5 top-5 flex items-center gap-3 text-white sm:left-8 sm:top-8"><span className="h-px w-8 bg-white/75"/><span className="text-[10px] font-bold uppercase tracking-[.18em]">A journey to begin with</span></div>
                <div className="absolute bottom-6 left-6 right-6 text-white sm:bottom-9 sm:left-9">
                  <p className="text-[10px] font-bold uppercase tracking-[.16em] text-white/75">{FEATURED_ROUTE.country} / {FEATURED_ROUTE.durationDays} days</p>
                  <h2 className="mt-2 max-w-[12ch] font-display text-4xl leading-[.98] tracking-[-.05em] sm:text-6xl">{FEATURED_ROUTE.name}</h2>
                  <Link href={"/routes/" + FEATURED_ROUTE.slug} className="mt-5 inline-flex items-center gap-2 border-b border-white/65 pb-1 text-xs font-bold">See the route <ArrowRight className="h-3.5 w-3.5"/></Link>
                </div>
                <span className="absolute bottom-7 right-7 hidden font-mono text-[10px] tracking-[.15em] text-white/65 sm:block">TF / 001</span>
              </div>
            </div>
          </div>
        </section>

        <ExploreHomeSection />

        <section className="border-y border-[#123a35]/12 bg-[#e9eee8] px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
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

        <section className="bg-[#dcebe5] px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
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
