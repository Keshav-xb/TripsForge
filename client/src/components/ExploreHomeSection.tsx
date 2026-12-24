import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, MapPin, BookOpen, Route, Sun } from "lucide-react";
import { EXPLORE_DESTINATIONS } from "@/lib/tripData";


const filters = [
  { label: "Worldwide", value: "all" },
  { label: "Asia Pacific", value: "asia" },
  { label: "Europe", value: "europe" },
  { label: "Americas", value: "americas" },
  { label: "Africa", value: "africa" },
  { label: "Middle East", value: "middle-east" },
  { label: "India", value: "india" },
];

const destinationRegions: Record<string, string> = {
  Japan: "asia", Indonesia: "asia", Singapore: "asia",
  France: "europe", Italy: "europe", Switzerland: "europe", Spain: "europe",
  "United States": "americas", Peru: "americas",
  "South Africa": "africa", "United Arab Emirates": "middle-east",
  Türkiye: "middle-east",
  Rajasthan: "india", Goa: "india", "Himachal Pradesh": "india",
  Kerala: "india", Uttarakhand: "india", Kashmir: "india",
};

function matchesRegion(destination: typeof EXPLORE_DESTINATIONS[number], region: string) {
  if (region === "all") return true;
  return destinationRegions[destination.region] === region;
}

const editorialGuides = [
  {
    number: "01",
    title: "Build a trip that actually flows",
    copy: "Choose a sensible base, group nearby sights, and leave breathing room between long transfers.",
    tag: "Planning basics",
    icon: Route,
    href: "/routes",
  },
  {
    number: "02",
    title: "Choose the right season",
    copy: "Weather changes the experience. Check regional conditions before locking dates or mountain journeys.",
    tag: "When to go",
    icon: Sun,
    href: "/guides",
  },
  {
    number: "03",
    title: "Travel deeper, not faster",
    copy: "Pair major landmarks with local food, neighbourhood walks and time to understand a place.",
    tag: "Travel better",
    icon: BookOpen,
    href: "/blog",
  },
];

const regionGuides = [
  { title: "Rajasthan heritage circuit", copy: "Jaipur, Agra and Delhi, with forts, old-city lanes and Mughal architecture.", href: "/routes/golden-triangle", image: "https://images.unsplash.com/photo-1599661046827-dacff0c0f09a?auto=format&fit=crop&w=1000&q=85", label: "6-day route idea" },
  { title: "Kerala, at a slower pace", copy: "Kochi, the highlands and backwaters, with time between each landscape.", href: "/routes/kerala-coast-and-backwaters", image: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=85", label: "8-day route idea" },
  { title: "Japan, city to temple", copy: "Tokyo, Hakone, Kyoto, Nara and Osaka connected into one rail-focused journey.", href: "/routes/japan-city-and-temple-loop", image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1000&q=85", label: "10-day route idea" },
];

function destinationHref(destination: typeof EXPLORE_DESTINATIONS[number]) {
  return `/destination?name=${encodeURIComponent(destination.name)}&lat=${destination.location.lat}&lng=${destination.location.lng}`;
}

export default function ExploreHomeSection() {
  const [activeFilter, setActiveFilter] = useState("all");
  const destinations = useMemo(() => EXPLORE_DESTINATIONS.filter(destination => matchesRegion(destination, activeFilter)), [activeFilter]);

  return (
    <>
      <section id="explore-destinations" className="scroll-mt-24 bg-[#f6f2e9] px-5 py-14 sm:px-8 lg:px-10 lg:py-20">
        <div className="mx-auto max-w-[1320px]">
          <div className="flex flex-col gap-5 border-b border-[#123a35]/15 pb-7 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="atlas-label text-[#a84c1b]">Explore the world · Find your somewhere</p>
              <h2 className="mt-3 max-w-[18ch] font-display text-[clamp(2.05rem,4.8vw,3.75rem)] leading-[1.06] tracking-[-.055em] sm:mt-4 sm:max-w-[13ch] sm:text-[clamp(2.25rem,5vw,3.75rem)] sm:leading-[1.02]">The world is open.<br className="hidden sm:block" /> Where will you go?</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#5d7771] sm:mt-4 sm:text-base sm:leading-7">From iconic cities to faraway coastlines, discover destinations across continents. Find the right journey, then shape every stop with TripsForge.
                <img src="https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_00000000650492119beb968ad48d8092.jpg" alt="TripsForge destination discovery interface featuring curated places around the world" loading="lazy" decoding="async" className="mt-6 block w-full max-w-[560px] aspect-[16/9] rounded-xl object-cover" /></p>
            </div>
            <Link href="/routes" className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-bold text-[#123a35] transition hover:text-[#a84c1b] md:self-auto">Explore all route ideas <ArrowRight className="h-4 w-4" /></Link>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 sm:mt-7" aria-label="Explore destinations by region">
            {filters.map(filter => (
              <button key={filter.value} type="button" aria-pressed={activeFilter === filter.value} onClick={() => setActiveFilter(filter.value)} className={`min-h-10 rounded-full border px-4 text-xs font-bold transition ${activeFilter === filter.value ? "border-[#123a35] bg-[#123a35] text-white" : "border-[#123a35]/15 bg-[#fffdf8] text-[#526e66] hover:border-[#a84c1b]/50 hover:text-[#a84c1b]"}`}>
                {filter.label}
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-7 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-2 min-[1280px]:grid-cols-4 sm:gap-y-8">
            {destinations.map(destination => (
              <article key={destination.name} className="group min-w-0">
                <Link href={destinationHref(destination)} className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e6651b]">
                  <div className="relative aspect-[5/4] overflow-hidden rounded-[1.15rem] bg-[#ded8c9] min-[1280px]:aspect-[4/5]">
                    <img src={destination.image} alt={`${destination.name}, ${destination.region}`} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.045]" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#102d29]/85 via-[#102d29]/5 to-transparent" />
                    <span className="absolute left-4 top-4 rounded-full border border-white/35 bg-[#102d29]/45 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-white backdrop-blur">{destination.category}</span>
                    <div className="absolute bottom-4 left-4 right-4 text-white">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/75"><MapPin className="h-3 w-3 text-[#ffb34b]" /> {destination.region}</p>
                      <h3 className="mt-1 font-display text-2xl tracking-[-.035em]">{destination.name}</h3>
                      <p className="mt-2 line-clamp-2 text-xs leading-5 text-white/80">{destination.description}</p>
                    </div>
                  </div>
                </Link>
                <div className="flex items-center justify-between gap-3 px-1 pt-3">
                  <span className="text-xs text-[#718780]">Best time to visit: {destination.bestTime}</span>
                  <Link href={destinationHref(destination)} className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#a84c1b] hover:underline">Explore <ArrowRight className="h-3 w-3" /></Link>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-6 text-[11px] leading-5 text-[#87958c]">Explore destinations worldwide. Seasonal guidance is a starting point, not a live weather or access guarantee. Check local conditions before travel.</p>
        </div>
      </section>

      <section className="px-5 py-14 sm:px-8 lg:px-10 lg:py-20">
        <div className="mx-auto max-w-[1320px]">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div><p className="atlas-label text-[#a84c1b]">Routes with a point of view</p><h2 className="mt-3 font-display text-3xl tracking-[-.05em] sm:text-4xl">Ready-made journeys to shape your own.</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-[#5d7771]">Use these multi-stop route outlines as a starting structure. Open a guide to see the route line, highlights, duration and planning estimate.
              <img src="https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_0000000090c092119b8cc05cada77dd5.jpg" alt="TripsForge curated journey ideas showing ready-made multi-stop routes to adapt into a personal itinerary" loading="lazy" decoding="async" className="mt-5 block w-full max-w-[560px] aspect-[16/9] rounded-xl object-cover" /></p></div>
            <Link href="/routes" className="inline-flex items-center gap-2 text-sm font-bold text-[#123a35] hover:text-[#a84c1b]">Browse route library <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            {regionGuides.map(guide => (
              <Link key={guide.title} href={guide.href} className="group grid overflow-hidden rounded-[1.25rem] border border-[#123a35]/10 bg-white transition hover:-translate-y-1 hover:shadow-[0_18px_42px_rgba(18,58,53,.10)] sm:grid-cols-[.9fr_1.1fr] lg:grid-cols-1">
                <div className="relative min-h-[190px] overflow-hidden sm:min-h-full lg:aspect-[16/9]"><img src={guide.image} alt={guide.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" /><span className="absolute left-4 top-4 rounded-full bg-[#fffdf8]/95 px-3 py-1.5 text-[10px] font-bold text-[#123a35]">{guide.label}</span></div>
                <div className="flex flex-col p-5 sm:p-6"><h3 className="font-display text-2xl tracking-[-.035em]">{guide.title}</h3><p className="mt-2 text-sm leading-6 text-[#718780]">{guide.copy}</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-extrabold text-[#a84c1b]">Read route guide <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></span></div>
              </Link>
            ))}
          </div>
          <div className="mt-4 text-[11px] leading-5 text-[#87958c]">Route durations and budgets are planning estimates from the TripsForge route catalogue. They are not quotes or confirmed bookings.</div>
        </div>
      </section>

      <section className="bg-[#123a35] px-5 py-14 text-white sm:px-8 lg:px-10 lg:py-16">
        <div className="mx-auto grid max-w-[1320px] gap-8 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
          <div><p className="atlas-label text-[#ffb34b]">The thoughtful traveller's checklist</p><h2 className="mt-4 font-display text-3xl leading-tight tracking-[-.04em] sm:text-4xl">Good trips are made before departure.</h2><p className="mt-4 max-w-md text-sm leading-6 text-white/65">A few useful checks make the difference between a packed schedule and a journey that works in the real world.</p></div>
          <div className="grid gap-0 sm:grid-cols-3">
            {editorialGuides.map(guide => {
              const Icon = guide.icon;
              const content = <><span className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[.16em] text-[#ffb34b]">{guide.tag}</span><Icon className="h-4 w-4 text-[#ffb34b]" /></span><span className="mt-4 block font-display text-xl leading-tight">{guide.title}</span><span className="mt-2 block text-xs leading-5 text-[#f3ede0]">{guide.copy}</span><span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#ffb34b]">Read guide <ArrowRight className="h-3 w-3" /></span></>;
              return <Link key={guide.number} href={guide.href} className="border-t border-white/15 py-5 transition hover:bg-white/5 sm:ml-5 sm:border-l sm:border-t-0 sm:pl-5 sm:first:ml-0 sm:first:pl-0">{content}</Link>;
            })}
          </div>
        </div>
      </section>
    </>
  );
}
