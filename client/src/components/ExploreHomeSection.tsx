import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, MapPin, BookOpen, Route, Sun } from "lucide-react";
import { EXPLORE_DESTINATIONS } from "@/lib/tripData";

const filters = [
  { label: "Everywhere", value: "all" }, { label: "Asia Pacific", value: "asia" },
  { label: "Europe", value: "europe" }, { label: "Americas", value: "americas" },
  { label: "Africa", value: "africa" }, { label: "Middle East", value: "middle-east" },
  { label: "India", value: "india" },
];
const destinationRegions: Record<string, string> = {
  Japan: "asia", Indonesia: "asia", Singapore: "asia",
  France: "europe", Italy: "europe", Switzerland: "europe", Spain: "europe",
  "United States": "americas", Peru: "americas", "South Africa": "africa",
  "United Arab Emirates": "middle-east", Türkiye: "middle-east",
  Rajasthan: "india", Goa: "india", "Himachal Pradesh": "india",
  Kerala: "india", Uttarakhand: "india", Kashmir: "india",
};
function matchesRegion(destination: typeof EXPLORE_DESTINATIONS[number], region: string) {
  return region === "all" || destinationRegions[destination.region] === region;
}
const editorialGuides = [
  { number: "01", title: "Make the route flow", copy: "Group nearby places, choose a sensible base and leave breathing room between long transfers.", tag: "Planning basics", icon: Route, href: "/routes" },
  { number: "02", title: "Go in the right season", copy: "Regional weather can change the whole experience. Check conditions before fixing dates.", tag: "When to go", icon: Sun, href: "https://www.incredibleindia.gov.in/en/plan-your-trip/weather", external: true },
  { number: "03", title: "Leave room to wander", copy: "Balance famous landmarks with neighbourhoods, local food and unplanned time.", tag: "Travel better", icon: BookOpen, href: "https://www.incredibleindia.gov.in/", external: true },
];
const regionGuides = [
  { title: "Rajasthan, in stories and stone", copy: "Jaipur, Agra and Delhi. Forts, old-city lanes and Mughal architecture.", href: "/routes/golden-triangle", image: "https://images.unsplash.com/photo-1599661046827-dacff0c0f09a?auto=format&fit=crop&w=1000&q=85", label: "6 days · India" },
  { title: "Kerala at a slower pace", copy: "Kochi, the highlands and backwaters, with time between each landscape.", href: "/routes/kerala-coast-and-backwaters", image: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=85", label: "8 days · India" },
  { title: "Japan, city to temple", copy: "Tokyo, Hakone, Kyoto, Nara and Osaka, connected into one rail-focused journey.", href: "/routes/japan-city-and-temple-loop", image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1000&q=85", label: "10 days · Japan" },
];
function destinationHref(destination: typeof EXPLORE_DESTINATIONS[number]) {
  return `/destination?name=${encodeURIComponent(destination.name)}&lat=${destination.location.lat}&lng=${destination.location.lng}`;
}

export default function ExploreHomeSection() {
  const [activeFilter, setActiveFilter] = useState("all");
  const destinations = useMemo(() => EXPLORE_DESTINATIONS.filter(destination => matchesRegion(destination, activeFilter)), [activeFilter]);
  const [feature, ...rest] = destinations;
  return <>
    <section id="explore-destinations" className="scroll-mt-24 bg-[#f1eee5] px-5 py-16 sm:px-8 lg:px-10 lg:py-24">
      <div className="mx-auto max-w-[1320px]">
        <div className="grid gap-8 border-b border-[#183b3a]/20 pb-8 md:grid-cols-[1fr_auto] md:items-end">
          <div><p className="atlas-label text-[#2f7770]">The TripsForge field guide · 01 / Discover</p>
            <h2 className="mt-4 max-w-[12ch] font-display text-[clamp(2.8rem,7vw,6rem)] leading-[.94] tracking-[-.065em]">Somewhere<br/><span className="text-[#2f7770]">is calling.</span></h2>
          </div>
          <p className="max-w-sm pb-1 text-sm leading-7 text-[#647873]">A good journey starts with a place that stays with you. Find yours, then connect the stops into a trip that makes sense.</p>
        </div>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-[#183b3a]/15 pb-5" aria-label="Filter destinations by region">
          <span className="mr-1 text-[10px] font-extrabold uppercase tracking-[.15em] text-[#647873]">Browse by region</span>
          {filters.map(filter => <button key={filter.value} type="button" aria-pressed={activeFilter === filter.value} onClick={() => setActiveFilter(filter.value)} className={`border-b-2 pb-1 text-xs font-bold transition-colors ${activeFilter === filter.value ? "border-[#2f7770] text-[#174b45]" : "border-transparent text-[#7b8981] hover:text-[#174b45]"}`}>{filter.label}</button>)}
        </div>
        {feature && <div className="mt-9 grid gap-7 lg:grid-cols-[1.2fr_.8fr] lg:items-stretch">
          <Link href={destinationHref(feature)} className="group relative block min-h-[390px] overflow-hidden bg-[#d6d4c8] sm:min-h-[520px]">
            <img src={feature.image} alt={`${feature.name}, ${feature.region}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-1000 group-hover:scale-[1.035]"/>
            <div className="absolute inset-0 bg-gradient-to-t from-[#102d29]/85 via-[#102d29]/10 to-transparent"/>
            <span className="absolute left-5 top-5 text-[10px] font-extrabold uppercase tracking-[.18em] text-white">Featured destination / {feature.category}</span>
            <div className="absolute bottom-6 left-6 right-6 text-white sm:bottom-9 sm:left-9">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-white/75"><MapPin className="h-3.5 w-3.5"/> {feature.region}</p>
              <h3 className="mt-2 font-display text-5xl tracking-[-.05em] sm:text-7xl">{feature.name}</h3>
              <p className="mt-3 max-w-md text-sm leading-6 text-white/80">{feature.description}</p>
              <span className="mt-5 inline-flex items-center gap-2 border-b border-white/60 pb-1 text-xs font-bold">Explore this place <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"/></span>
            </div>
          </Link>
          <div className="flex flex-col">
            <div className="flex items-center justify-between border-b border-[#183b3a]/20 pb-3"><span className="atlas-label text-[#2f7770]">More places to consider</span><span className="font-mono text-[10px] text-[#829087]">{String(destinations.length).padStart(2,"0")} places</span></div>
            <div className="grid flex-1 sm:grid-cols-2 lg:grid-cols-1">
              {rest.slice(0, 5).map((destination, index) => <Link key={destination.name} href={destinationHref(destination)} className="group grid grid-cols-[38px_88px_1fr_18px] items-center gap-3 border-b border-[#183b3a]/15 py-4 transition-colors hover:bg-white/40 sm:grid-cols-[38px_96px_1fr_18px] lg:grid-cols-[38px_112px_1fr_18px]">
                <span className="font-mono text-[10px] text-[#8b968d]">0{index + 2}</span>
                <img src={destination.image} alt="" loading="lazy" className="h-[66px] w-full object-cover"/>
                <span className="min-w-0"><span className="block font-display text-xl tracking-[-.03em] text-[#183b3a]">{destination.name}</span><span className="mt-1 block truncate text-[11px] text-[#74847b]">{destination.region} · {destination.bestTime}</span></span>
                <ArrowRight className="h-4 w-4 text-[#2f7770] transition-transform group-hover:translate-x-1"/>
              </Link>)}
            </div>
            <p className="pt-4 text-[11px] leading-5 text-[#87958c]">Seasonal guidance is a starting point, not a live weather or access guarantee.</p>
          </div>
        </div>}
        {!feature && <p className="py-12 text-sm text-[#647873]">No destinations in this region yet. Try another region.</p>}
      </div>
    </section>
    <section className="bg-[#f8f6ef] px-5 py-16 sm:px-8 lg:px-10 lg:py-24">
      <div className="mx-auto max-w-[1320px]">
        <div className="flex flex-col justify-between gap-5 border-b border-[#183b3a]/20 pb-6 md:flex-row md:items-end">
          <div><p className="atlas-label text-[#2f7770]">Journeys worth taking · 02 / The routebook</p><h2 className="mt-3 max-w-[14ch] font-display text-4xl leading-[1.02] tracking-[-.055em] sm:text-5xl">A route is a story<br/>with a beginning.</h2></div>
          <Link href="/routes" className="inline-flex items-center gap-2 pb-1 text-sm font-bold text-[#174b45] hover:text-[#2f7770]">Open the route library <ArrowRight className="h-4 w-4"/></Link>
        </div>
        <div className="mt-4">
          {regionGuides.map((guide,index) => <Link key={guide.title} href={guide.href} className="group grid gap-5 border-b border-[#183b3a]/15 py-6 sm:grid-cols-[58px_190px_1fr_auto] sm:items-center sm:gap-7">
            <span className="font-mono text-xs text-[#2f7770]">0{index+1}</span>
            <div className="relative h-36 overflow-hidden sm:h-28"><img src={guide.image} alt={guide.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"/></div>
            <div><span className="text-[10px] font-extrabold uppercase tracking-[.15em] text-[#7b8981]">{guide.label}</span><h3 className="mt-2 font-display text-2xl tracking-[-.035em] sm:text-3xl">{guide.title}</h3><p className="mt-2 max-w-xl text-sm leading-6 text-[#647873]">{guide.copy}</p></div>
            <ArrowRight className="hidden h-5 w-5 text-[#2f7770] transition-transform group-hover:translate-x-1 sm:block"/>
          </Link>)}
        </div>
        <p className="mt-4 text-[11px] leading-5 text-[#87958c]">Route durations and budgets are planning estimates, not quotes or confirmed bookings.</p>
      </div>
    </section>
    <section className="bg-[#174b45] px-5 py-14 text-[#f8f6ef] sm:px-8 lg:px-10 lg:py-20">
      <div className="mx-auto grid max-w-[1320px] gap-10 lg:grid-cols-[.8fr_1.2fr]">
        <div><p className="atlas-label text-[#b9d4c9]">A little preparation goes a long way</p><h2 className="mt-4 max-w-[11ch] font-display text-4xl leading-[1.02] tracking-[-.05em] sm:text-5xl">Travel well.<br/>Not just far.</h2><p className="mt-4 max-w-sm text-sm leading-7 text-white/65">Three useful habits for building a journey that works beyond the itinerary.</p></div>
        <div className="grid gap-0 sm:grid-cols-3">
          {editorialGuides.map(guide => { const Icon=guide.icon; const content=<><span className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[.16em] text-[#b9d4c9]">{guide.tag}</span><Icon className="h-4 w-4 text-[#b9d4c9]"/></span><span className="mt-5 block font-display text-2xl leading-tight">{guide.title}</span><span className="mt-3 block text-xs leading-6 text-white/65">{guide.copy}</span><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#d4e4d8]">Read guide <ArrowRight className="h-3 w-3"/></span></>; return guide.external ? <a key={guide.number} href={guide.href} target="_blank" rel="noreferrer" className="border-t border-white/20 py-5 transition hover:bg-white/5 sm:ml-6 sm:border-l sm:border-t-0 sm:pl-6 sm:first:ml-0 sm:first:pl-0">{content}</a> : <Link key={guide.number} href={guide.href} className="border-t border-white/20 py-5 transition hover:bg-white/5 sm:ml-6 sm:border-l sm:border-t-0 sm:pl-6 sm:first:ml-0 sm:first:pl-0">{content}</Link>; })}
        </div>
      </div>
    </section>
  </>;
}
