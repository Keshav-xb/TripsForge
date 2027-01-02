import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { setPageSEO } from "@/lib/seo";
import {
  formatCostRange,
  formatVerifiedMonth,
  listVerifiedItineraries,
  submitItineraryRequest,
  type VerifiedItinerary,
} from "@/lib/verifiedItineraries";

type DurationFilter = "all" | "1-2" | "3-4" | "5-7" | "7+";
type BudgetFilter = "all" | "budget" | "mid" | "luxury";
type SortOption = "complete" | "lowest-cost" | "highest-rated";

function matchesDuration(days: number, filter: DurationFilter): boolean {
  if (filter === "all") return true;
  if (filter === "1-2") return days <= 2;
  if (filter === "3-4") return days >= 3 && days <= 4;
  if (filter === "5-7") return days >= 5 && days <= 7;
  return days >= 7;
}

function EditorialItineraryRow({ itinerary }: { itinerary: VerifiedItinerary }) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, true>>({});

  const validPhotos = useMemo(
    () => itinerary.heroImages.filter(img => img.url && !brokenUrls[img.url]),
    [itinerary.heroImages, brokenUrls],
  );
  const activePhoto = validPhotos[Math.min(photoIdx, Math.max(0, validPhotos.length - 1))] ?? null;
  const href = `/itineraries/${encodeURIComponent(itinerary.citySlug)}/${encodeURIComponent(itinerary.slug)}`;

  const handlePrev = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPhotoIdx(i => (i <= 0 ? validPhotos.length - 1 : i - 1));
  };
  const handleNext = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPhotoIdx(i => (i >= validPhotos.length - 1 ? 0 : i + 1));
  };

  const costText = formatCostRange(
    itinerary.costBreakdown.totalMin,
    itinerary.costBreakdown.totalMax,
    itinerary.costBreakdown.currency || itinerary.currency,
  );

  return (
    <article className="group border-b border-[#e3dfd6] py-8 first:pt-6">
      <Link
        href={href}
        className="grid grid-cols-1 gap-6 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1e4d3b] md:grid-cols-12 md:items-stretch md:gap-9"
      >
        {/* Left 42% (5 of 12 cols): clean real photo */}
        <div className="relative overflow-hidden rounded-[2px] bg-[#f2efe9] aspect-[16/10] md:col-span-5">
          {activePhoto ? (
            <img
              src={activePhoto.url}
              alt={activePhoto.caption || `${itinerary.city} — ${itinerary.title}`}
              loading="lazy"
              onError={() =>
                setBrokenUrls(prev => ({
                  ...prev,
                  [activePhoto.url]: true,
                }))
              }
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#f2efe9] px-6 text-center text-[13px] text-[#625e56]">
              <span>{itinerary.city}, {itinerary.country}</span>
            </div>
          )}

          {validPhotos.length > 1 && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-between px-2 opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous photo"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#faf9f6]/90 text-[#1a1918] transition hover:bg-[#faf9f6]"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next photo"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#faf9f6]/90 text-[#1a1918] transition hover:bg-[#faf9f6]"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          )}
        </div>

        {/* Right 58% (7 of 12 cols): editorial typography + aligned ledger */}
        <div className="flex min-w-0 flex-col justify-between md:col-span-7">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#625e56] tabular-nums">
              {itinerary.city}, {itinerary.country} · {itinerary.durationDays}{" "}
              {itinerary.durationDays === 1 ? "Day" : "Days"}
              {itinerary.pace ? ` · ${itinerary.pace} Pace` : ""}
            </p>

            <h2 className="mt-2 font-serif text-[26px] font-medium leading-[1.16] tracking-[-0.02em] text-[#1a1918] transition-colors group-hover:text-[#1e4d3b] sm:text-[32px]">
              {itinerary.title}
            </h2>

            <p className="mt-3 line-clamp-2 max-w-[60ch] text-[15px] leading-[1.6] text-[#625e56]">
              {itinerary.summary || itinerary.overview}
            </p>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#e3dfd6] pt-4 sm:grid-cols-4">
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#625e56]">
                Est. Cost / Person
              </dt>
              <dd className="mt-1 text-[14px] font-semibold text-[#1a1918] tabular-nums">
                {costText}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#625e56]">
                Verified Stops
              </dt>
              <dd className="mt-1 text-[14px] font-semibold text-[#1a1918] tabular-nums">
                {itinerary.verifiedStopsCount}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#625e56]">
                Avg Rating
              </dt>
              <dd className="mt-1 text-[14px] font-semibold text-[#1a1918] tabular-nums">
                {itinerary.avgRating !== null ? `${itinerary.avgRating.toFixed(1)} / 5` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#625e56]">
                Last Verified
              </dt>
              <dd className="mt-1 text-[14px] font-semibold text-[#1e4d3b] tabular-nums">
                {formatVerifiedMonth(itinerary.lastSyncedAt)}
              </dd>
            </div>
          </dl>
        </div>
      </Link>
    </article>
  );
}

export default function Itineraries() {
  const [itineraries, setItineraries] = useState<VerifiedItinerary[]>([]);
  const [source, setSource] = useState<"loading" | "supabase" | "empty" | "error">("loading");

  const [query, setQuery] = useState("");
  const [durationFilter, setDurationFilter] = useState<DurationFilter>("all");
  const [budgetFilter, setBudgetFilter] = useState<BudgetFilter>("all");
  const [travelerFilter, setTravelerFilter] = useState<string>("all");
  const [styleFilter, setStyleFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("complete");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [requestDestination, setRequestDestination] = useState("");
  const [requestEmail, setRequestEmail] = useState("");
  const [requestStatus, setRequestStatus] = useState<"idle" | "saving" | "sent" | "error">("idle");

  useEffect(() => {
    setPageSEO({
      title: "City Itineraries | TripsForge",
      description:
        "Browse editorial city itineraries built around verified places, real timings, transparent costs, and interactive maps.",
      path: "/itineraries",
      indexable: true,
    });
  }, []);

  useEffect(() => {
    let active = true;
    void listVerifiedItineraries().then(result => {
      if (!active) return;
      setItineraries(result.itineraries);
      setSource(result.source);
    });
    return () => {
      active = false;
    };
  }, []);

  // Inject ItemList JSON-LD when verified itineraries load
  useEffect(() => {
    if (itineraries.length === 0) return;
    const scriptId = "tripsforge-itineraries-itemlist-ld";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "TripsForge Verified City Itineraries",
      itemListElement: itineraries.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: item.title,
        url: `https://www.tripsforge.com/itineraries/${item.citySlug}/${item.slug}`,
      })),
    });
    return () => {
      script?.remove();
    };
  }, [itineraries]);

  const travelerOptions = useMemo(() => {
    const set = new Set<string>();
    itineraries.forEach(item => item.travelerTypes.forEach(t => set.add(t)));
    return Array.from(set).sort();
  }, [itineraries]);

  const styleOptions = useMemo(() => {
    const set = new Set<string>();
    itineraries.forEach(item => item.styles.forEach(s => set.add(s)));
    return Array.from(set).sort();
  }, [itineraries]);

  const citySuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, string>();
    itineraries.forEach(item => {
      const label = `${item.city}, ${item.country}`;
      if (!q || label.toLowerCase().includes(q) || item.title.toLowerCase().includes(q)) {
        map.set(item.citySlug, label);
      }
    });
    return Array.from(map.values()).slice(0, 6);
  }, [itineraries, query]);

  const filteredItineraries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = itineraries.filter(item => {
      if (q) {
        const hay = `${item.city} ${item.country} ${item.title} ${item.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (!matchesDuration(item.durationDays, durationFilter)) return false;
      if (budgetFilter !== "all" && item.budgetTier !== budgetFilter) return false;
      if (
        travelerFilter !== "all" &&
        !item.travelerTypes.some(t => t.toLowerCase() === travelerFilter.toLowerCase())
      ) {
        return false;
      }
      if (
        styleFilter !== "all" &&
        !item.styles.some(s => s.toLowerCase() === styleFilter.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === "lowest-cost") {
        return (a.costBreakdown.totalMin ?? Infinity) - (b.costBreakdown.totalMin ?? Infinity);
      }
      if (sortBy === "highest-rated") {
        return (b.avgRating ?? -1) - (a.avgRating ?? -1);
      }
      return (b.qualityScore ?? b.verifiedStopsCount) - (a.qualityScore ?? a.verifiedStopsCount);
    });
    return sorted;
  }, [itineraries, query, durationFilter, budgetFilter, travelerFilter, styleFilter, sortBy]);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestDestination.trim() || requestStatus === "saving") return;
    setRequestStatus("saving");
    const result = await submitItineraryRequest({
      destination: requestDestination,
      email: requestEmail,
    });
    if (result.ok) {
      setRequestStatus("sent");
      setRequestDestination("");
      setRequestEmail("");
    } else {
      setRequestStatus("error");
    }
  };

  const resetFilters = () => {
    setQuery("");
    setDurationFilter("all");
    setBudgetFilter("all");
    setTravelerFilter("all");
    setStyleFilter("all");
    setSortBy("complete");
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#1a1918]">
      <SiteHeader />

      <main className="mx-auto max-w-[1280px] px-5 pb-20 pt-10 sm:px-8 lg:px-10 lg:pt-14">
        {/* Clean Editorial Header */}
        <header className="border-b border-[#e3dfd6] pb-8">
          <div className="flex items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#625e56]">
            <img
              src="/assets/tripsforge-logo-192.png"
              alt="TripsForge"
              className="h-5 w-5 rounded-[2px] object-contain"
            />
            <span>TripsForge Editorial Guides</span>
          </div>
          <h1 className="mt-3 font-serif text-[clamp(2.4rem,5.5vw,4rem)] font-medium leading-[1.03] tracking-[-0.025em] text-[#1a1918]">
            City Itineraries
          </h1>
          <p className="mt-3 max-w-[58ch] text-[15.5px] leading-[1.6] text-[#625e56]">
            Every guide uses verified places, realistic timings, and transparent per-person cost
            estimates—built to be read calmly and followed on the ground.
          </p>
        </header>

        {/* Sticky Minimal Inline Search & Filter Rail */}
        <nav
          aria-label="Filter city itineraries"
          className="sticky top-0 z-20 border-b border-[#e3dfd6] bg-[#faf9f6]/95 py-3.5"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Search input with live autocomplete */}
            <div className="relative w-full lg:max-w-xs">
              <Search
                className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-[#625e56]"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => window.setTimeout(() => setShowSuggestions(false), 150)}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search city or destination"
                className="w-full border-b border-[#e3dfd6] bg-transparent py-2 pl-6 pr-2 text-[14px] text-[#1a1918] placeholder:text-[#625e56]/70 focus:border-[#1e4d3b] focus:outline-none"
              />
              {showSuggestions && citySuggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-full z-30 mt-1 border border-[#e3dfd6] bg-[#faf9f6] py-1">
                  {citySuggestions.map(label => (
                    <li key={label}>
                      <button
                        type="button"
                        onMouseDown={() => {
                          setQuery(label.split(",")[0] ?? label);
                          setShowSuggestions(false);
                        }}
                        className="w-full px-3 py-2 text-left text-[13.5px] text-[#1a1918] transition hover:bg-[#f2efe9]"
                      >
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Inline minimal selects separated cleanly */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
              <label className="inline-flex items-center gap-1.5 text-[#625e56]">
                <span className="sr-only">Duration</span>
                <select
                  value={durationFilter}
                  onChange={e => setDurationFilter(e.target.value as DurationFilter)}
                  className="bg-transparent py-1.5 font-medium text-[#1a1918] focus:outline-none"
                >
                  <option value="all">Any duration</option>
                  <option value="1-2">1–2 days</option>
                  <option value="3-4">3–4 days</option>
                  <option value="5-7">5–7 days</option>
                  <option value="7+">7+ days</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-[#625e56]">
                <span className="sr-only">Budget</span>
                <select
                  value={budgetFilter}
                  onChange={e => setBudgetFilter(e.target.value as BudgetFilter)}
                  className="bg-transparent py-1.5 font-medium text-[#1a1918] focus:outline-none"
                >
                  <option value="all">Any budget</option>
                  <option value="budget">Budget</option>
                  <option value="mid">Mid-range</option>
                  <option value="luxury">Luxury</option>
                </select>
              </label>

              {travelerOptions.length > 0 && (
                <label className="inline-flex items-center gap-1.5 text-[#625e56]">
                  <span className="sr-only">Traveler type</span>
                  <select
                    value={travelerFilter}
                    onChange={e => setTravelerFilter(e.target.value)}
                    className="bg-transparent py-1.5 font-medium text-[#1a1918] focus:outline-none"
                  >
                    <option value="all">All travelers</option>
                    {travelerOptions.map(opt => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {styleOptions.length > 0 && (
                <label className="inline-flex items-center gap-1.5 text-[#625e56]">
                  <span className="sr-only">Style</span>
                  <select
                    value={styleFilter}
                    onChange={e => setStyleFilter(e.target.value)}
                    className="bg-transparent py-1.5 font-medium text-[#1a1918] focus:outline-none"
                  >
                    <option value="all">All styles</option>
                    {styleOptions.map(opt => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="inline-flex items-center gap-1.5 border-l border-[#e3dfd6] pl-5 text-[#625e56]">
                <span>Sort</span>
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value as SortOption)}
                  className="bg-transparent py-1.5 font-medium text-[#1e4d3b] focus:outline-none"
                >
                  <option value="complete">Most Complete</option>
                  <option value="lowest-cost">Lowest Cost</option>
                  <option value="highest-rated">Highest Rated</option>
                </select>
              </label>
            </div>
          </div>
        </nav>

        {/* Main Content */}
        {source === "loading" ? (
          <div className="py-16 text-[14px] text-[#625e56]">Loading verified itineraries…</div>
        ) : source === "empty" || source === "error" ? (
          <section className="mx-auto max-w-2xl py-16">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#625e56]">
              Editorial index
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium tracking-[-0.02em] text-[#1a1918] sm:text-4xl">
              Verified city itineraries are being published.
            </h2>
            <p className="mt-3 text-[15px] leading-[1.65] text-[#625e56]">
              We only publish itineraries after checking opening hours, transit links, and real
              costs. Request a city below or browse multi-stop routes while our editors verify the
              next release.
            </p>

            <form
              onSubmit={handleRequestSubmit}
              className="mt-8 border-t border-[#e3dfd6] pt-6"
            >
              <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-[#625e56]">
                Request a city guide
              </p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={requestDestination}
                  onChange={e => setRequestDestination(e.target.value)}
                  placeholder="City (e.g., Jaipur, Kyoto, Lisbon)"
                  className="border-b border-[#e3dfd6] bg-transparent py-2.5 text-[14px] text-[#1a1918] placeholder:text-[#625e56]/70 focus:border-[#1e4d3b] focus:outline-none"
                />
                <input
                  type="email"
                  value={requestEmail}
                  onChange={e => setRequestEmail(e.target.value)}
                  placeholder="Email (optional, to notify you)"
                  className="border-b border-[#e3dfd6] bg-transparent py-2.5 text-[14px] text-[#1a1918] placeholder:text-[#625e56]/70 focus:border-[#1e4d3b] focus:outline-none"
                />
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-5">
                <button
                  type="submit"
                  disabled={requestStatus === "saving"}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] bg-[#1e4d3b] px-6 text-[13.5px] font-semibold text-[#faf9f6] transition hover:bg-[#173b2d] disabled:opacity-60"
                >
                  {requestStatus === "saving" ? "Submitting…" : "Request destination"}
                </button>
                <Link
                  href="/routes"
                  className="text-[13.5px] font-semibold text-[#1a1918] underline decoration-[#e3dfd6] underline-offset-4 transition hover:text-[#1e4d3b] hover:decoration-[#1e4d3b]"
                >
                  Browse route library
                </Link>
              </div>
              {requestStatus === "sent" && (
                <p className="mt-3 text-[13px] font-medium text-[#1e4d3b]">
                  Thanks — your city request has been recorded.
                </p>
              )}
              {requestStatus === "error" && (
                <p className="mt-3 text-[13px] text-[#b54b2a]">
                  Could not save the request right now. Please try again later.
                </p>
              )}
            </form>
          </section>
        ) : filteredItineraries.length === 0 ? (
          <section className="py-16">
            <h2 className="font-serif text-2xl font-medium text-[#1a1918]">
              No itineraries match these filters.
            </h2>
            <p className="mt-2 text-[14.5px] text-[#625e56]">
              Try clearing one or more filters to view all verified city guides.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 border-b border-[#1e4d3b] pb-0.5 text-[13.5px] font-semibold text-[#1e4d3b]"
            >
              Reset all filters
            </button>
          </section>
        ) : (
          <section aria-label="Verified city itineraries">
            {filteredItineraries.map(itinerary => (
              <EditorialItineraryRow key={itinerary.id} itinerary={itinerary} />
            ))}
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
