import { ArrowRight, ChevronDown } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { formatRouteBudget, type RouteRecord } from "@/lib/routeData";
import { getBudgetBands, getPreferredCurrency, type SupportedCurrency } from "@/lib/currency";
import { trpc } from "@/lib/trpc";
import { listExploreRoutes } from "@/lib/supabaseRoutes";
import { setPageSEO } from "@/lib/seo";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const selectTriggerClass = "h-11 w-full rounded-none border-0 border-b border-[#123a35]/25 bg-transparent px-0 text-sm font-medium text-[#355752] shadow-none focus:ring-0 focus-visible:ring-0";

function values(routes: RouteRecord[], key: "continent" | "country" | "region") {
  return Array.from(new Set(routes.map((route) => route[key]))).sort();
}

export default function Routes() {
  const [routes, setRoutes] = useState<RouteRecord[]>([]);
  const [source, setSource] = useState<"supabase" | "empty" | "error">("empty");
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [continent, setContinent] = useState("All continents");
  const [country, setCountry] = useState("All countries");
  const [region, setRegion] = useState("All regions");
  const [budget, setBudget] = useState("Any budget");
  const [duration, setDuration] = useState("Any duration");
  const [style, setStyle] = useState("All styles");
  const [currency, setCurrency] = useState<SupportedCurrency>(() => getPreferredCurrency());
  useEffect(() => { const sync = (event: Event) => { setCurrency((event as CustomEvent<SupportedCurrency>).detail || getPreferredCurrency()); setBudget("Any budget"); }; window.addEventListener("tripsforge:currency-change", sync); return () => window.removeEventListener("tripsforge:currency-change", sync); }, []);
  const budgetQuery = trpc.currency.convertRanges.useQuery({ displayCurrency: currency, ranges: routes.map(route => ({ id: route.id, min: route.budgetMin, max: route.budgetMax, sourceCurrency: route.budgetCurrency })) }, { enabled: routes.length > 0, staleTime: 15 * 60_000 });
  const convertedBudgets = useMemo(() => new Map((budgetQuery.data ?? []).map(item => [item.id, item])), [budgetQuery.data]);
  const [lowBudget, highBudget] = getBudgetBands(currency);
  const budgetOptions = ["Any budget", `Under ${formatRouteBudget(0, lowBudget, currency).split("–")[1]}`, `${formatRouteBudget(lowBudget, highBudget, currency)}`, `${formatRouteBudget(highBudget, highBudget * 2, currency).split("–")[0]}+`];

  useEffect(() => {
    let active = true;
    void listExploreRoutes().then((result) => {
      if (active) { setRoutes(result.routes); setSource(result.source); }
    }).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setPageSEO({
      title: "Worldwide Multi-Destination Travel Routes | TripsForge",
      description: "Explore curated multi-stop travel routes across continents. Compare destinations, trip length, travel styles and budget ranges before planning your itinerary.",
      path: "/routes",
    });
  }, []);

  const filtered = useMemo(() => routes.filter((route) => {
    const converted = convertedBudgets.get(route.id);
    const min = converted?.min ?? route.budgetMin;
    const max = converted?.max ?? route.budgetMax;
    const comparable = (converted?.currency ?? route.budgetCurrency) === currency;
    const budgetMatch = budget === "Any budget" || (comparable && (budget === budgetOptions[1] ? min < lowBudget : budget === budgetOptions[2] ? min < highBudget && max >= lowBudget : min >= highBudget));
    const durationMatch = duration === "Any duration" || (duration === "1 week or less" ? route.durationDays <= 7 : duration === "8–10 days" ? route.durationDays >= 8 && route.durationDays <= 10 : route.durationDays > 10);
    const styleMatch = style === "All styles" || route.travelStyles.includes(style);
    return (continent === "All continents" || route.continent === continent) &&
      (country === "All countries" || route.country === country) &&
      (region === "All regions" || route.region === region) && budgetMatch && durationMatch && styleMatch;
  }), [routes, continent, country, region, budget, duration, style, convertedBudgets, currency, lowBudget, highBudget, budgetOptions]);

  const reset = () => {
    setContinent("All continents"); setCountry("All countries"); setRegion("All regions");
    setBudget("Any budget"); setDuration("Any duration"); setStyle("All styles");
  };
  const activeFilters = [continent !== "All continents", country !== "All countries", region !== "All regions", budget !== "Any budget", duration !== "Any duration", style !== "All styles"].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
      <SiteHeader />
      <main>
        <section className="border-b border-[#123a35]/15 bg-[#f4f0e6] px-5 pb-10 pt-12 sm:px-8 sm:pb-14 lg:px-10 lg:pt-16">
          <div className="mx-auto max-w-[1240px]">
            <p className="atlas-label text-[#a84c1b]">TripsForge / Route library</p>
            <div className="mt-5 grid gap-6 md:grid-cols-[1.2fr_.8fr] md:items-end">
              <h1 className="max-w-3xl font-display text-5xl leading-[.96] tracking-[-.065em] sm:text-6xl lg:text-7xl">The long way can be the <em>right</em> way.</h1>
              <div className="md:pb-1">
                <p className="max-w-md text-sm leading-7 text-[#40534b] sm:text-base">Thoughtful multi-stop journeys across the world. Find a route that fits your time, then make it your own.
                <img src="https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_00000000b4bc9211bc88e9c057f6eaf0.jpg" alt="TripsForge route library showing multi-stop travel routes, destinations and planning estimates" loading="eager" decoding="async" className="mt-6 block w-full aspect-[16/9] rounded-xl object-cover" /></p>
                <p className="mt-4 text-xs font-semibold uppercase tracking-[.13em] text-[#a84c1b]">{routes.length} published routes <span className="mx-2 text-[#123a35]/30">/</span> {source === "supabase" ? "Published catalogue" : source === "error" ? "Catalogue unavailable" : "No published routes"}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="px-5 py-8 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1240px]">
            {!loading && routes.length === 0 && <div role="status" className="border-b border-[#123a35]/15 py-12"><h2 className="font-display text-2xl">{source === "error" ? "The route catalogue could not be reached." : "New journeys are being mapped."}</h2><p className="mt-2 max-w-xl text-sm leading-6 text-[#5d7771]">{source === "error" ? "Try again in a moment. We will not substitute sample routes for live published journeys." : "There are no published routes available right now. Explore a destination in Journey Studio to start planning."}</p><Link href="/journey" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#a84c1b]">Open Journey Studio <ArrowRight className="h-4 w-4" /></Link></div>}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#123a35]/20 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.15em] text-[#a84c1b]">Discover</p>
                <h2 className="mt-1 font-display text-2xl tracking-[-.04em]">{loading ? "Finding routes" : `${filtered.length} journeys to explore`}</h2>
              </div>
              <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)} className="inline-flex min-h-10 items-center gap-3 border-b border-[#123a35] px-1 text-sm font-semibold text-[#123a35] transition hover:text-[#a84c1b]">
                {filtersOpen ? "Close filters" : "Refine routes"}{activeFilters > 0 && <span className="text-[#a84c1b]">({activeFilters})</span>}
                <ChevronDown className={`h-4 w-4 transition-transform ${filtersOpen ? "rotate-180" : ""}`} />
              </button>
            </div>

            {filtersOpen && <div className="grid gap-x-8 gap-y-5 border-b border-[#123a35]/15 bg-[#f8f5ed] px-1 py-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <label className="grid gap-2 text-xs font-semibold text-[#40534b]">Continent
                <Select value={continent} onValueChange={(value) => { setContinent(value); setCountry("All countries"); setRegion("All regions"); }}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className="z-[1300] bg-white text-[#123a35]"><SelectItem value="All continents">All continents</SelectItem>{values(routes, "continent").map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                </Select>
              </label>
              <label className="grid gap-2 text-xs font-semibold text-[#40534b]">Country
                <Select value={country} onValueChange={setCountry}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className="z-[1300] bg-white text-[#123a35]"><SelectItem value="All countries">All countries</SelectItem>{values(routes.filter(route => continent === "All continents" || route.continent === continent), "country").map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                </Select>
              </label>
              <label className="grid gap-2 text-xs font-semibold text-[#40534b]">State / region
                <Select value={region} onValueChange={setRegion}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className="z-[1300] bg-white text-[#123a35]"><SelectItem value="All regions">All regions</SelectItem>{values(routes.filter(route => (continent === "All continents" || route.continent === continent) && (country === "All countries" || route.country === country)), "region").map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                </Select>
              </label>
              <label className="grid gap-2 text-xs font-semibold text-[#40534b]">Budget
                <Select value={budget} onValueChange={setBudget}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className="z-[1300] bg-white text-[#123a35]">{budgetOptions.map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                </Select>
              </label>
              <label className="grid gap-2 text-xs font-semibold text-[#40534b]">Duration
                <Select value={duration} onValueChange={setDuration}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className="z-[1300] bg-white text-[#123a35]">{["Any duration","1 week or less","8–10 days","11+ days"].map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                </Select>
              </label>
              <label className="grid gap-2 text-xs font-semibold text-[#40534b]">Travel style
                <Select value={style} onValueChange={setStyle}>
                  <SelectTrigger className={selectTriggerClass}><SelectValue /></SelectTrigger>
                  <SelectContent className="z-[1300] bg-white text-[#123a35]">{["All styles","Cultural","Food","Nature","Romantic","Adventure","Road trip"].map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                </Select>
              </label>
              {activeFilters > 0 && <button onClick={reset} className="justify-self-start text-xs font-bold text-[#a84c1b] underline underline-offset-4">Clear all filters</button>}
            </div>}

            {loading ? <div className="py-20 text-sm text-[#40534b]">Loading route collection…</div> : filtered.length ? (
              <div className="divide-y divide-[#123a35]/15">
                {filtered.map((route, index) => { const converted = convertedBudgets.get(route.id); const usable = converted && converted.currency === currency; return <RouteRow key={route.slug} route={route} index={index} budgetMin={usable ? converted.min : route.budgetMin} budgetMax={usable ? converted.max : route.budgetMax} budgetCurrency={usable ? converted.currency : route.budgetCurrency} displayCurrency={currency} sourceCurrency={route.budgetCurrency} />; })}
              </div>
            ) : (
              <div className="border-b border-[#123a35]/15 py-16">
                <p className="atlas-label text-[#a84c1b]">No matching routes</p>
                <h3 className="mt-3 font-display text-3xl">Try a wider search.</h3>
                <button onClick={reset} className="mt-4 text-sm font-bold text-[#a84c1b] underline underline-offset-4">Clear filters</button>
              </div>
            )}
          </div>
        </section>

        <section className="border-t border-[#123a35]/15 bg-[#f4f0e6] px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div className="mx-auto grid max-w-[1240px] gap-6 md:grid-cols-[.7fr_1.3fr]">
            <div><p className="atlas-label text-[#a84c1b]">A better way to travel</p><h2 className="mt-3 max-w-sm font-display text-3xl leading-tight tracking-[-.05em] sm:text-4xl">Make the journey part of the story.</h2></div>
            <p className="max-w-2xl text-sm leading-7 text-[#40534b] sm:text-base">A good multi-stop trip is about more than collecting destinations. Choose a sensible order, allow time for connections and leave room to experience each place. These routes are starting points, not fixed packages. Adjust the stops, pace and travel dates to suit the journey you want to take.</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function RouteRow({ route, index, budgetMin, budgetMax, budgetCurrency, displayCurrency, sourceCurrency }: { route: RouteRecord; index: number; budgetMin: number; budgetMax: number; budgetCurrency: string; displayCurrency: string; sourceCurrency: string }) {
  return (
    <article className="group grid gap-4 py-5 sm:grid-cols-[minmax(150px,250px)_1fr_auto] sm:items-center sm:gap-6 sm:py-6 lg:grid-cols-[280px_1fr_190px] lg:gap-9">
      <Link href={`/routes/${route.slug}`} className="block overflow-hidden bg-[#e8e1d4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e6651b]">
        <div className="aspect-[16/10] overflow-hidden">
          <img src={route.photoUrl} alt={`${route.name} route`} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
        </div>
      </Link>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a84c1b]">{String(index + 1).padStart(2, "0")} <span className="mx-2 text-[#123a35]/30">/</span> {route.country} · {route.region}</p>
        <Link href={`/routes/${route.slug}`} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e6651b]">
          <h3 className="mt-2 font-display text-2xl leading-tight tracking-[-.045em] text-[#123a35] transition-colors hover:text-[#40534b] sm:text-3xl">{route.name}</h3>
        </Link>
        <p className="mt-2 line-clamp-2 max-w-2xl text-sm leading-6 text-[#40534b]">{route.overview}</p>
        <p className="mt-3 text-xs font-medium text-[#40534b]">{[route.startDestination, ...route.intermediateStops, route.endDestination].join("  ·  ")}</p>
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-[#123a35]/10 pt-3 sm:block sm:border-0 sm:pt-0 sm:text-right">
        <div><p className="text-xs text-[#40534b]">{route.durationDays} days</p><p className="mt-1 text-sm font-semibold text-[#123a35]">{formatRouteBudget(budgetMin, budgetMax, budgetCurrency)}</p>{budgetCurrency !== displayCurrency ? <p className="mt-1 text-[10px] text-[#71857e]">Original estimate · {budgetCurrency}</p> : sourceCurrency !== displayCurrency && <p className="mt-1 text-[10px] text-[#71857e]">Converted from {sourceCurrency}</p>}</div>
        <Link href={`/routes/${route.slug}`} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.1em] text-[#123a35] transition-colors hover:text-[#40534b]">View route <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></Link>
      </div>
    </article>
  );
}
