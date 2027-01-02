import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flag,
  List,
  Map as MapIcon,
  Share2,
} from "lucide-react";
import { Link, useRoute } from "wouter";
import { toast } from "sonner";
import { MapView, type MapMarker, type MapRouteLine } from "@/components/Map";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";
import {
  formatCompactCount,
  formatCostRange,
  formatStopPriceText,
  formatVerifiedMonth,
  getVerifiedItinerary,
  submitItineraryRequest,
  type ReviewSignalTag,
  type VerifiedItinerary,
  type VerifiedItineraryDay,
  type VerifiedStop,
} from "@/lib/verifiedItineraries";

const REVIEW_TAGS: Array<"All" | Exclude<ReviewSignalTag, "General">> = [
  "All",
  "Solo",
  "Couple",
  "Family",
  "Value",
  "Crowds",
];

function formatCostLedgerRow(
  min: number | null,
  max: number | null,
  currency: string,
  kind?: string,
): string {
  if (kind === "free" || (min === 0 && (max === 0 || max === null))) return "Free";
  if (min === null && max === null) return "Check official site";
  const range = formatCostRange(min, max, currency);
  return kind === "estimate" ? `~${range}` : range;
}

function StopInlineDrawer({
  stop,
  city,
}: {
  stop: VerifiedStop;
  city: string;
}) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, true>>({});
  const [activeTag, setActiveTag] = useState<"All" | Exclude<ReviewSignalTag, "General">>("All");

  const validPhotos = useMemo(
    () => stop.photos.filter(p => p.url && !brokenUrls[p.url]),
    [stop.photos, brokenUrls],
  );
  const activePhoto = validPhotos[Math.min(photoIdx, Math.max(0, validPhotos.length - 1))] ?? null;

  const filteredHighlights = useMemo(() => {
    if (activeTag === "All") return stop.reviewHighlights;
    return stop.reviewHighlights.filter(h => h.tag === activeTag);
  }, [stop.reviewHighlights, activeTag]);

  const queryText = encodeURIComponent(`${stop.name} ${city}`.trim());
  const googleReviewsUrl =
    stop.googleReviewsUrl || `https://www.google.com/search?q=${queryText}+reviews`;
  const tripAdvisorUrl =
    stop.tripAdvisorUrl || `https://www.tripadvisor.com/Search?q=${queryText}`;
  const redditUrl =
    stop.redditSearchUrl || `https://www.reddit.com/search/?q=${queryText}`;

  return (
    <div className="mt-4 space-y-5 border-t border-[#e3dfd6] bg-[#f2efe9]/55 px-4 py-5 sm:px-5">
      {/* Photo strip */}
      {validPhotos.length > 0 && (
        <div>
          <div className="relative aspect-[16/9] max-w-xl overflow-hidden rounded-[2px] bg-[#e3dfd6]">
            {activePhoto && (
              <img
                src={activePhoto.url}
                alt={activePhoto.caption || stop.name}
                loading="lazy"
                onError={() => setBrokenUrls(prev => ({ ...prev, [activePhoto.url]: true }))}
                className="h-full w-full object-cover"
              />
            )}
            {validPhotos.length > 1 && (
              <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-between px-2">
                <button
                  type="button"
                  onClick={() => setPhotoIdx(i => (i <= 0 ? validPhotos.length - 1 : i - 1))}
                  aria-label="Previous stop photo"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#faf9f6]/90 text-[#1a1918]"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoIdx(i => (i >= validPhotos.length - 1 ? 0 : i + 1))}
                  aria-label="Next stop photo"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#faf9f6]/90 text-[#1a1918]"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            )}
          </div>
          {activePhoto?.caption && (
            <p className="mt-1.5 text-[12px] text-[#625e56]">{activePhoto.caption}</p>
          )}
        </div>
      )}

      {/* Opening hours & caution */}
      {stop.openingHours && (
        <div className="border-b border-[#e3dfd6] pb-4 text-[13.5px]">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#625e56]">
            Opening hours
          </p>
          <p className="mt-1 text-[#1a1918] tabular-nums">{stop.openingHours.summary}</p>
          {stop.openingHours.closedDays && (
            <p className="mt-1 text-[13px] font-medium text-[#b54b2a]">
              Closed: {stop.openingHours.closedDays}
            </p>
          )}
          {stop.openingHours.warning && (
            <p className="mt-1 text-[13px] text-[#b54b2a]">{stop.openingHours.warning}</p>
          )}
        </div>
      )}

      {/* Review signals */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#625e56]">
            Traveler review signals
          </p>
          {stop.reviewHighlights.length > 0 && (
            <div className="flex flex-wrap gap-3 text-[12px]">
              {REVIEW_TAGS.map(tag => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(tag)}
                  className={`border-b pb-0.5 transition ${
                    activeTag === tag
                      ? "border-[#1e4d3b] font-semibold text-[#1e4d3b]"
                      : "border-transparent text-[#625e56] hover:text-[#1a1918]"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredHighlights.length > 0 ? (
          <ul className="mt-3 space-y-2 text-[13.5px] leading-[1.55]">
            {filteredHighlights.map(item => (
              <li key={item.id} className="flex items-start gap-2.5">
                <span
                  className={`mt-0.5 shrink-0 text-[11px] font-semibold uppercase tracking-[0.06em] ${
                    item.sentiment === "con"
                      ? "text-[#b54b2a]"
                      : item.sentiment === "pro"
                        ? "text-[#1e4d3b]"
                        : "text-[#625e56]"
                  }`}
                >
                  {item.sentiment === "pro" ? "Pro" : item.sentiment === "con" ? "Note" : "Tip"}
                </span>
                <span className="text-[#1a1918]">
                  {item.text}
                  {item.source && (
                    <span className="ml-1.5 text-[12px] text-[#625e56]">({item.source})</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2.5 text-[13px] text-[#625e56]">
            No highlighted notes for this filter yet. Check recent traveler reports below.
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] font-medium">
          <a
            href={googleReviewsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1a1918] underline decoration-[#e3dfd6] underline-offset-4 hover:text-[#1e4d3b] hover:decoration-[#1e4d3b]"
          >
            Google Reviews
          </a>
          <a
            href={tripAdvisorUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1a1918] underline decoration-[#e3dfd6] underline-offset-4 hover:text-[#1e4d3b] hover:decoration-[#1e4d3b]"
          >
            TripAdvisor
          </a>
          <a
            href={redditUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1a1918] underline decoration-[#e3dfd6] underline-offset-4 hover:text-[#1e4d3b] hover:decoration-[#1e4d3b]"
          >
            Reddit discussions
          </a>
        </div>
      </div>

      {/* Backup swap option */}
      {stop.backupOption && (
        <div className="border-t border-[#e3dfd6] pt-4 text-[13.5px]">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#625e56]">
            Backup if rainy or crowded
          </p>
          <p className="mt-1 font-semibold text-[#1a1918]">
            {stop.backupOption.name}
            {stop.backupOption.neighborhood ? (
              <span className="font-normal text-[#625e56]">
                {" "}
                · {stop.backupOption.neighborhood}
              </span>
            ) : null}
          </p>
          {stop.backupOption.reason && (
            <p className="mt-0.5 text-[#625e56]">{stop.backupOption.reason}</p>
          )}
        </div>
      )}
    </div>
  );
}

function StopRow({
  stop,
  city,
  isActive,
  onSelect,
  onFocus,
}: {
  stop: VerifiedStop;
  city: string;
  isActive: boolean;
  onSelect: () => void;
  onFocus: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [thumbBroken, setThumbBroken] = useState(false);
  const thumbUrl = !thumbBroken ? stop.photos[0]?.url : undefined;

  const metaParts: string[] = [];
  if (stop.category) metaParts.push(stop.category);
  if (stop.rating !== null) {
    const count = formatCompactCount(stop.reviewCount);
    metaParts.push(`${stop.rating.toFixed(1)}★${count ? ` (${count})` : ""}`);
  }
  metaParts.push(formatStopPriceText(stop.price));

  return (
    <article
      id={`stop-${stop.id}`}
      onMouseEnter={onFocus}
      className={`scroll-mt-28 border-b border-[#e3dfd6] py-6 transition-colors ${
        isActive ? "bg-[#f2efe9]/35 -mx-3 px-3" : ""
      }`}
    >
      {/* Transit connector from previous stop */}
      {stop.transitFromPrev && (
        <div className="mb-4 flex items-center gap-3 text-[12px] text-[#625e56] tabular-nums">
          <span className="h-px w-6 bg-[#e3dfd6]" aria-hidden="true" />
          <span>
            {[
              stop.transitFromPrev.durationMinutes
                ? `${stop.transitFromPrev.durationMinutes} min ${stop.transitFromPrev.mode}`
                : stop.transitFromPrev.mode,
              stop.transitFromPrev.estimatedCost !== null
                ? `~${new Intl.NumberFormat("en-IN", {
                    style: "currency",
                    currency: stop.transitFromPrev.currency || "INR",
                    maximumFractionDigits: 0,
                  }).format(stop.transitFromPrev.estimatedCost)}`
                : null,
              stop.transitFromPrev.distanceKm !== null
                ? `${stop.transitFromPrev.distanceKm.toFixed(1)} km`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {/* Left time/duration rail + thumbnail */}
        <div className="flex shrink-0 items-start gap-4 sm:w-[270px]">
          <div className="w-[74px] shrink-0 pt-0.5 tabular-nums">
            <button
              type="button"
              onClick={onSelect}
              className="flex items-center gap-2 text-left"
            >
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  isActive ? "bg-[#1e4d3b] text-[#faf9f6]" : "bg-[#1a1918] text-[#faf9f6]"
                }`}
              >
                {stop.order}
              </span>
              <time className="text-[13px] font-semibold text-[#1a1918]">
                {stop.startTime || "—"}
              </time>
            </button>
            {(stop.endTime || stop.durationLabel) && (
              <p className="mt-1 pl-7 text-[11.5px] text-[#625e56]">
                {stop.durationLabel || stop.endTime}
              </p>
            )}
          </div>

          {thumbUrl && (
            <button
              type="button"
              onClick={onSelect}
              className="w-[140px] shrink-0 overflow-hidden rounded-[2px] bg-[#f2efe9] aspect-[4/3] sm:w-[168px]"
            >
              <img
                src={thumbUrl}
                alt={stop.name}
                loading="lazy"
                onError={() => setThumbBroken(true)}
                className="h-full w-full object-cover"
              />
            </button>
          )}
        </div>

        {/* Right stop content */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-serif text-[21px] font-medium leading-[1.2] tracking-[-0.015em] text-[#1a1918]">
              <button
                type="button"
                onClick={onSelect}
                className="text-left transition hover:text-[#1e4d3b]"
              >
                {stop.name}
              </button>
            </h4>
            {stop.neighborhood && (
              <span className="text-[12px] text-[#625e56]">{stop.neighborhood}</span>
            )}
          </div>

          <p className="mt-1 text-[13px] text-[#625e56] tabular-nums">{metaParts.join(" · ")}</p>

          {stop.verdict && (
            <p className="mt-2.5 max-w-[60ch] text-[14.5px] leading-[1.58] text-[#1a1918]">
              {stop.verdict}
            </p>
          )}

          {stop.facilities.length > 0 && (
            <p className="mt-2 text-[12.5px] text-[#625e56]">
              {stop.facilities.join(" · ")}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setExpanded(v => !v)}
              className="inline-flex min-h-[36px] items-center gap-1 border-b border-[#1a1918]/40 pb-0.5 text-[12.5px] font-semibold text-[#1a1918] transition hover:border-[#1e4d3b] hover:text-[#1e4d3b]"
            >
              <span>Photos, Hours &amp; Reviews</span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
            </button>

            {stop.price.officialUrl && (
              <a
                href={stop.price.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[12.5px] font-medium text-[#625e56] underline decoration-[#e3dfd6] underline-offset-4 hover:text-[#1e4d3b]"
              >
                Official site
              </a>
            )}
          </div>
        </div>
      </div>

      {expanded && <StopInlineDrawer stop={stop} city={city} />}
    </article>
  );
}

export default function ItineraryDetail() {
  const [, params] = useRoute("/itineraries/:city/:slug");
  const citySlug = params?.city ?? "";
  const slug = params?.slug ?? "";

  const [itinerary, setItinerary] = useState<VerifiedItinerary | null>(null);
  const [source, setSource] = useState<"loading" | "supabase" | "empty" | "error">("loading");
  const [activeTab, setActiveTab] = useState<string>("day-1");
  const [selectedStopId, setSelectedStopId] = useState<string | undefined>(undefined);
  const [mobileView, setMobileView] = useState<"list" | "map">("list");
  const [saved, setSaved] = useState(false);
  const [brokenHeroUrls, setBrokenHeroUrls] = useState<Record<string, true>>({});

  useEffect(() => {
    if (!citySlug || !slug) return;
    let active = true;
    setSource("loading");
    void getVerifiedItinerary(citySlug, slug).then(result => {
      if (!active) return;
      setItinerary(result.itinerary);
      setSource(result.source);
      if (result.itinerary?.days[0]) {
        setActiveTab(`day-${result.itinerary.days[0].dayNumber}`);
        setSelectedStopId(result.itinerary.days[0].stops[0]?.id);
      }
    });
    return () => {
      active = false;
    };
  }, [citySlug, slug]);

  // SEO meta + TouristTrip JSON-LD
  useEffect(() => {
    if (!itinerary) return;
    setPageSEO({
      title: `${itinerary.title} — ${itinerary.city} | TripsForge`,
      description: itinerary.summary || itinerary.overview,
      path: `/itineraries/${itinerary.citySlug}/${itinerary.slug}`,
      indexable: true,
    });

    const scriptId = "tripsforge-tourist-trip-ld";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "TouristTrip",
      name: itinerary.title,
      description: itinerary.overview || itinerary.summary,
      touristType: itinerary.travelerTypes,
      itinerary: itinerary.days.flatMap(day =>
        day.stops.map(stop => ({
          "@type": "TouristAttraction",
          name: stop.name,
          geo: {
            "@type": "GeoCoordinates",
            latitude: stop.coords.lat,
            longitude: stop.coords.lng,
          },
        })),
      ),
    });
    return () => {
      script?.remove();
    };
  }, [itinerary]);

  const activeDayNumber = useMemo(() => {
    if (activeTab.startsWith("day-")) {
      const n = Number(activeTab.replace("day-", ""));
      if (Number.isFinite(n)) return n;
    }
    return itinerary?.days[0]?.dayNumber ?? 1;
  }, [activeTab, itinerary]);

  const activeDay: VerifiedItineraryDay | undefined = useMemo(
    () => itinerary?.days.find(d => d.dayNumber === activeDayNumber) ?? itinerary?.days[0],
    [itinerary, activeDayNumber],
  );

  const mapMarkers: MapMarker[] = useMemo(() => {
    if (!activeDay) return [];
    return activeDay.stops
      .filter(s => Number.isFinite(s.coords.lat) && Number.isFinite(s.coords.lng))
      .map(stop => ({
        id: stop.id,
        label: stop.name,
        position: stop.coords,
        order: stop.order,
        badge: stop.startTime || `Stop ${stop.order}`,
        description: stop.category,
        color: stop.id === selectedStopId ? "#1E4D3B" : "#1A1918",
      }));
  }, [activeDay, selectedStopId]);

  const mapRouteLines: MapRouteLine[] = useMemo(() => {
    if (!activeDay || activeDay.stops.length < 2) return [];
    return [
      {
        points: activeDay.stops.map(s => s.coords),
        color: "#1E4D3B",
        dashed: true,
      },
    ];
  }, [activeDay]);

  const handleMarkerClick = useCallback((stopId: string) => {
    setSelectedStopId(stopId);
    setMobileView("list");
    window.setTimeout(() => {
      document.getElementById(`stop-${stopId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 60);
  }, []);

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: itinerary?.title ?? "TripsForge Itinerary",
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Link copied to clipboard");
      }
    } catch {
      // User canceled share dialog
    }
  };

  const handleReport = async () => {
    if (!itinerary) return;
    await submitItineraryRequest({
      destination: `${itinerary.city} — ${itinerary.title}`,
      notes: "User reported outdated info",
    });
    toast.success("Thanks — flagged for editorial verification");
  };

  if (source === "loading") {
    return (
      <div className="min-h-screen bg-[#faf9f6] text-[#1a1918]">
        <div className="mx-auto max-w-[1380px] px-5 py-16 text-[14px] text-[#625e56]">
          Loading itinerary…
        </div>
      </div>
    );
  }

  if (!itinerary) {
    return (
      <div className="min-h-screen bg-[#faf9f6] text-[#1a1918]">
        <header className="border-b border-[#e3dfd6] px-5 py-4 sm:px-8">
          <Link href="/itineraries" className="inline-flex items-center gap-2.5">
            <img
              src="/assets/tripsforge-logo-192.png"
              alt="TripsForge"
              className="h-6 w-6 rounded-[2px] object-contain"
            />
            <span className="font-serif text-[18px] font-medium">TripsForge</span>
          </Link>
        </header>
        <main className="mx-auto max-w-2xl px-5 py-20">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#625e56]">
            Itinerary not found
          </p>
          <h1 className="mt-2 font-serif text-4xl font-medium tracking-[-0.02em]">
            This city guide isn’t published yet.
          </h1>
          <p className="mt-3 text-[15px] leading-[1.6] text-[#625e56]">
            Browse available verified itineraries or build a custom trip plan in Journey Studio.
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <Link
              href="/itineraries"
              className="inline-flex min-h-[44px] items-center rounded-[2px] bg-[#1e4d3b] px-6 text-[13.5px] font-semibold text-[#faf9f6]"
            >
              Browse all itineraries
            </Link>
            <Link
              href="/routes"
              className="inline-flex min-h-[44px] items-center border-b border-[#1a1918]/40 text-[13.5px] font-semibold text-[#1a1918]"
            >
              Explore route ideas
            </Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const validHeroPhotos = itinerary.heroImages.filter(p => p.url && !brokenHeroUrls[p.url]);
  const primaryHero = validHeroPhotos[0];
  const secondaryHeroes = validHeroPhotos.slice(1, 3);
  const currency = itinerary.costBreakdown.currency || itinerary.currency;
  const remixHref = `/journey?destination=${encodeURIComponent(`${itinerary.city}, ${itinerary.country}`)}`;

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#1a1918]">
      {/* Top Breadcrumb & Action Bar */}
      <header className="sticky top-0 z-30 border-b border-[#e3dfd6] bg-[#faf9f6]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="shrink-0" aria-label="TripsForge home">
              <img
                src="/assets/tripsforge-logo-192.png"
                alt="TripsForge"
                className="h-6 w-6 rounded-[2px] object-contain"
              />
            </Link>
            <nav aria-label="Breadcrumb" className="min-w-0 truncate text-[12.5px] text-[#625e56]">
              <Link href="/itineraries" className="hover:text-[#1a1918]">
                Itineraries
              </Link>
              <span className="mx-1.5 text-[#c8c2b6]">/</span>
              <span>{itinerary.city}</span>
              <span className="mx-1.5 hidden text-[#c8c2b6] sm:inline">/</span>
              <span className="hidden font-medium text-[#1a1918] sm:inline">
                {itinerary.shortTitle}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => {
                setSaved(s => !s);
                toast.success(saved ? "Removed from saved" : "Saved for this session");
              }}
              className="hidden min-h-[36px] items-center gap-1.5 text-[12.5px] font-medium text-[#1a1918] hover:text-[#1e4d3b] md:inline-flex"
            >
              <Bookmark className={`h-4 w-4 ${saved ? "fill-[#1e4d3b] text-[#1e4d3b]" : ""}`} strokeWidth={1.5} />
              <span>{saved ? "Saved" : "Save"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="hidden min-h-[36px] items-center gap-1.5 text-[12.5px] font-medium text-[#1a1918] hover:text-[#1e4d3b] md:inline-flex"
            >
              <Share2 className="h-4 w-4" strokeWidth={1.5} />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={() => void handleReport()}
              className="hidden min-h-[36px] items-center gap-1.5 text-[12.5px] font-medium text-[#625e56] hover:text-[#b54b2a] lg:inline-flex"
            >
              <Flag className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Report outdated info</span>
            </button>

            <Link
              href={remixHref}
              className="inline-flex min-h-[38px] items-center justify-center rounded-[2px] bg-[#1e4d3b] px-4 text-[12.5px] font-semibold text-[#faf9f6] transition hover:bg-[#173b2d]"
            >
              Remix into Planner
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px]">
        {/* Asymmetric Opening Spread */}
        <section className="grid grid-cols-1 gap-10 border-b border-[#e3dfd6] px-5 py-10 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:py-14">
          <div className="lg:col-span-7">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#625e56]">
              {itinerary.city}, {itinerary.country}
            </p>
            <h1 className="mt-2.5 font-serif text-[clamp(2.2rem,5vw,3.6rem)] font-medium leading-[1.06] tracking-[-0.025em] text-[#1a1918]">
              {itinerary.title}
            </h1>
            <p className="mt-4 max-w-[60ch] text-[16px] leading-[1.65] text-[#625e56]">
              {itinerary.overview || itinerary.summary}
            </p>
            <p className="mt-5 text-[13px] font-medium text-[#1a1918] tabular-nums">
              {[
                `${itinerary.durationDays} ${itinerary.durationDays === 1 ? "Day" : "Days"}`,
                itinerary.travelerTypes.slice(0, 2).join(" / ") || null,
                itinerary.bestSeason ? `Best ${itinerary.bestSeason}` : null,
                `Verified ${formatVerifiedMonth(itinerary.lastSyncedAt)}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>

          {/* Single-column hairline Cost Ledger (no boxed tiles) */}
          <div className="lg:col-span-5 lg:border-l lg:border-[#e3dfd6] lg:pl-10">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#625e56]">
              Cost Ledger · Per Person
            </p>
            <dl className="mt-4 divide-y divide-[#e3dfd6] border-t border-[#e3dfd6] text-[14px] tabular-nums">
              <div className="flex items-baseline justify-between py-2.5">
                <dt className="text-[#625e56]">Stays</dt>
                <dd className="font-medium text-[#1a1918]">
                  {formatCostLedgerRow(
                    itinerary.costBreakdown.staysMin,
                    itinerary.costBreakdown.staysMax,
                    currency,
                    itinerary.costBreakdown.staysLabel,
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between py-2.5">
                <dt className="text-[#625e56]">Activities</dt>
                <dd className="font-medium text-[#1a1918]">
                  {formatCostLedgerRow(
                    itinerary.costBreakdown.activitiesMin,
                    itinerary.costBreakdown.activitiesMax,
                    currency,
                    itinerary.costBreakdown.activitiesLabel,
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between py-2.5">
                <dt className="text-[#625e56]">Food</dt>
                <dd className="font-medium text-[#1a1918]">
                  {formatCostLedgerRow(
                    itinerary.costBreakdown.foodMin,
                    itinerary.costBreakdown.foodMax,
                    currency,
                    itinerary.costBreakdown.foodLabel,
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between py-2.5">
                <dt className="text-[#625e56]">Local Transit</dt>
                <dd className="font-medium text-[#1a1918]">
                  {formatCostLedgerRow(
                    itinerary.costBreakdown.transitMin,
                    itinerary.costBreakdown.transitMax,
                    currency,
                    itinerary.costBreakdown.transitLabel,
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-[#1a1918] py-3.5">
                <dt className="font-semibold text-[#1a1918]">Estimated Total / Person</dt>
                <dd className="text-[16px] font-bold text-[#1e4d3b]">
                  {formatCostRange(
                    itinerary.costBreakdown.totalMin,
                    itinerary.costBreakdown.totalMax,
                    currency,
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Full-Bleed Asymmetric Photo Strip */}
        {primaryHero && (
          <section className="px-5 py-6 sm:px-8">
            <div
              className={`grid gap-2 ${
                secondaryHeroes.length > 0 ? "lg:grid-cols-12" : "grid-cols-1"
              }`}
            >
              <div
                className={`overflow-hidden bg-[#f2efe9] ${
                  secondaryHeroes.length > 0
                    ? "aspect-[16/10] lg:col-span-8 lg:aspect-auto lg:h-[440px]"
                    : "aspect-[21/9] lg:h-[440px]"
                }`}
              >
                <img
                  src={primaryHero.url}
                  alt={primaryHero.caption || itinerary.title}
                  onError={() => setBrokenHeroUrls(prev => ({ ...prev, [primaryHero.url]: true }))}
                  className="h-full w-full object-cover"
                />
              </div>

              {secondaryHeroes.length > 0 && (
                <div className="grid grid-cols-2 gap-2 lg:col-span-4 lg:grid-cols-1 lg:grid-rows-2 lg:h-[440px]">
                  {secondaryHeroes.map(photo => (
                    <div key={photo.url} className="overflow-hidden bg-[#f2efe9] aspect-[4/3] lg:aspect-auto">
                      <img
                        src={photo.url}
                        alt={photo.caption || itinerary.city}
                        loading="lazy"
                        onError={() => setBrokenHeroUrls(prev => ({ ...prev, [photo.url]: true }))}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Desktop Split Workspace (62% Guide / 38% Sticky Map) */}
        <section className="grid grid-cols-1 border-t border-[#e3dfd6] lg:grid-cols-[minmax(0,62%)_minmax(0,38%)]">
          {/* Left Column — Scrollable Editorial Timeline */}
          <div className={`min-w-0 px-5 pb-24 sm:px-8 ${mobileView === "map" ? "hidden lg:block" : "block"}`}>
            {/* Sticky Underlined Day Tabs */}
            <nav
              aria-label="Itinerary sections"
              className="sticky top-14 z-20 -mx-5 flex gap-5 overflow-x-auto border-b border-[#e3dfd6] bg-[#faf9f6] px-5 [scrollbar-width:none] sm:-mx-8 sm:px-8 [&::-webkit-scrollbar]:hidden"
            >
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`min-h-[48px] shrink-0 border-b-2 text-[13px] font-medium transition ${
                  activeTab === "overview"
                    ? "border-[#1e4d3b] font-semibold text-[#1e4d3b]"
                    : "border-transparent text-[#625e56] hover:text-[#1a1918]"
                }`}
              >
                Overview
              </button>
              {itinerary.days.map(day => {
                const id = `day-${day.dayNumber}`;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setSelectedStopId(day.stops[0]?.id);
                    }}
                    className={`min-h-[48px] shrink-0 border-b-2 text-[13px] font-medium tabular-nums transition ${
                      activeTab === id
                        ? "border-[#1e4d3b] font-semibold text-[#1e4d3b]"
                        : "border-transparent text-[#625e56] hover:text-[#1a1918]"
                    }`}
                  >
                    Day {day.dayNumber}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setActiveTab("survival")}
                className={`min-h-[48px] shrink-0 border-b-2 text-[13px] font-medium transition ${
                  activeTab === "survival"
                    ? "border-[#1e4d3b] font-semibold text-[#1e4d3b]"
                    : "border-transparent text-[#625e56] hover:text-[#1a1918]"
                }`}
              >
                Budget &amp; Survival
              </button>
            </nav>

            {activeTab === "overview" ? (
              <div className="py-10 space-y-8">
                <div>
                  <h2 className="font-serif text-3xl font-medium tracking-[-0.02em]">
                    How this itinerary flows
                  </h2>
                  <p className="mt-3 max-w-[64ch] text-[15px] leading-[1.7] text-[#1a1918]">
                    {itinerary.overview || itinerary.summary}
                  </p>
                </div>

                {itinerary.weatherSummary && (
                  <div className="border-t border-[#e3dfd6] pt-6">
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#625e56]">
                      Seasonal weather
                    </p>
                    <p className="mt-2 max-w-[60ch] text-[14.5px] leading-[1.6] text-[#1a1918]">
                      {itinerary.weatherSummary}
                    </p>
                  </div>
                )}

                <div className="border-t border-[#e3dfd6] pt-6">
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#625e56]">
                    Day-by-day summary
                  </p>
                  <div className="mt-3 divide-y divide-[#e3dfd6]">
                    {itinerary.days.map(day => (
                      <button
                        key={day.dayNumber}
                        type="button"
                        onClick={() => {
                          setActiveTab(`day-${day.dayNumber}`);
                          setSelectedStopId(day.stops[0]?.id);
                        }}
                        className="flex w-full items-baseline justify-between gap-4 py-4 text-left transition hover:text-[#1e4d3b]"
                      >
                        <div>
                          <p className="font-serif text-[20px] font-medium text-[#1a1918]">
                            Day {String(day.dayNumber).padStart(2, "0")} — {day.title}
                          </p>
                          {day.pacingSummary && (
                            <p className="mt-1 text-[13.5px] text-[#625e56]">{day.pacingSummary}</p>
                          )}
                        </div>
                        <span className="shrink-0 text-[12.5px] font-medium text-[#625e56] tabular-nums">
                          {day.stops.length} stops
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : activeTab === "survival" ? (
              <div className="py-10 space-y-8">
                <div>
                  <h2 className="font-serif text-3xl font-medium tracking-[-0.02em]">
                    Budget &amp; Survival Notes
                  </h2>
                  <p className="mt-2 text-[14.5px] text-[#625e56]">
                    Practical details to check before setting off in {itinerary.city}.
                  </p>
                </div>

                {itinerary.survivalTips.length > 0 ? (
                  <dl className="divide-y divide-[#e3dfd6] border-y border-[#e3dfd6]">
                    {itinerary.survivalTips.map((tip, i) => (
                      <div key={i} className="grid gap-1.5 py-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-6">
                        <dt className="text-[13.5px] font-semibold text-[#1a1918]">{tip.title}</dt>
                        <dd className="text-[14px] leading-[1.6] text-[#625e56]">{tip.detail}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-[14px] text-[#625e56]">
                    Verify official opening days and local transit passes directly before travel.
                  </p>
                )}
              </div>
            ) : activeDay ? (
              <div className="py-10">
                <div className="border-b border-[#e3dfd6] pb-6">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#625e56] tabular-nums">
                    Day {String(activeDay.dayNumber).padStart(2, "0")}
                  </p>
                  <h2 className="mt-1.5 font-serif text-[clamp(1.75rem,3.5vw,2.4rem)] font-medium leading-[1.15] tracking-[-0.02em] text-[#1a1918]">
                    {activeDay.title}
                  </h2>
                  {activeDay.pacingSummary && (
                    <p className="mt-2.5 max-w-[62ch] text-[15px] leading-[1.6] text-[#625e56]">
                      {activeDay.pacingSummary}
                    </p>
                  )}
                  {activeDay.stayNeighborhood && (
                    <p className="mt-3 text-[13px] text-[#625e56]">
                      Recommended base:{" "}
                      <Link
                        href={`/hotels?destination=${encodeURIComponent(`${activeDay.stayNeighborhood}, ${itinerary.city}`)}`}
                        className="font-semibold text-[#1e4d3b] underline decoration-[#1e4d3b]/30 underline-offset-4 hover:decoration-[#1e4d3b]"
                      >
                        {activeDay.stayNeighborhood}
                      </Link>
                    </p>
                  )}
                </div>

                {/* Vertical Ledger of Stops */}
                <div>
                  {activeDay.stops.map(stop => (
                    <StopRow
                      key={stop.id}
                      stop={stop}
                      city={itinerary.city}
                      isActive={selectedStopId === stop.id}
                      onFocus={() => setSelectedStopId(stop.id)}
                      onSelect={() => setSelectedStopId(stop.id)}
                    />
                  ))}
                </div>

                {/* End-of-Day Stay & Activity Bridge */}
                <div className="mt-8 border-t border-[#e3dfd6] pt-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#625e56]">
                        Where to stay · Day {activeDay.dayNumber}
                      </p>
                      <p className="mt-1 font-serif text-[20px] font-medium text-[#1a1918]">
                        {activeDay.stayNeighborhood || itinerary.city}
                      </p>
                      {activeDay.stayNeighborhoodNote && (
                        <p className="mt-0.5 text-[13.5px] text-[#625e56]">
                          {activeDay.stayNeighborhoodNote}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/hotels?destination=${encodeURIComponent(
                        activeDay.stayNeighborhood
                          ? `${activeDay.stayNeighborhood}, ${itinerary.city}`
                          : `${itinerary.city}, ${itinerary.country}`,
                      )}`}
                      className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-[2px] border border-[#1e4d3b] px-5 text-[13px] font-semibold text-[#1e4d3b] transition hover:bg-[#1e4d3b] hover:text-[#faf9f6]"
                    >
                      Compare live stays
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Right Column — Sticky Interactive Warm-Toned Map */}
          <aside
            className={`border-l border-[#e3dfd6] bg-[#f2efe9] ${
              mobileView === "map" ? "block h-[calc(100dvh-56px)]" : "hidden lg:block"
            }`}
          >
            <div className="sticky top-14 h-[calc(100dvh-56px)] w-full">
              {mapMarkers.length > 0 ? (
                <MapView
                  initialCenter={mapMarkers[0].position}
                  initialZoom={13}
                  markers={mapMarkers}
                  routeLines={mapRouteLines}
                  selectedMarkerId={selectedStopId}
                  onMarkerClick={handleMarkerClick}
                  tone="warm"
                  className="h-full w-full"
                />
              ) : (
                <div className="flex h-full items-center justify-center px-6 text-center text-[13.5px] text-[#625e56]">
                  Map pins appear when stops have verified locations.
                </div>
              )}
            </div>
          </aside>
        </section>
      </main>

      {/* Mobile Floating List / Map Toggle */}
      <div className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 lg:hidden">
        <div className="inline-flex overflow-hidden rounded-full border border-[#1a1918]/20 bg-[#1a1918] text-[#faf9f6]">
          <button
            type="button"
            onClick={() => setMobileView("list")}
            className={`inline-flex min-h-[44px] items-center gap-1.5 px-5 text-[13px] font-semibold transition ${
              mobileView === "list" ? "bg-[#1e4d3b] text-[#faf9f6]" : "text-[#faf9f6]/80"
            }`}
          >
            <List className="h-4 w-4" strokeWidth={1.6} />
            <span>List</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView("map")}
            className={`inline-flex min-h-[44px] items-center gap-1.5 px-5 text-[13px] font-semibold transition ${
              mobileView === "map" ? "bg-[#1e4d3b] text-[#faf9f6]" : "text-[#faf9f6]/80"
            }`}
          >
            <MapIcon className="h-4 w-4" strokeWidth={1.6} />
            <span>Map</span>
          </button>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
}
