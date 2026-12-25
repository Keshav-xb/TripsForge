import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { getCategoryVisual, splitDestinationName } from "@/lib/destinationFormat";
import { trpc } from "@/lib/trpc";

type Category = "attraction" | "culture" | "nature" | "food" | "family" | "heritage" | "adventure";
export type AttractionPlace = {
  id: string;
  name: string;
  category: string;
  kind?: string;
  address?: string;
  description?: string;
  location: { lat: number; lng: number };
  image?: string;
  website?: string;
  openingHours?: string;
  phone?: string;
  wikipedia?: string;
  wikipediaUrl?: string;
  source?: string;
  sourceUrl?: string;
  priceStatus?: string;
};
type Place = AttractionPlace;
type DayOption = { day: number; title: string };

type NicheMeta = {
  id: Category;
  label: string;
  tagline: string;
  gradient: string;
};

const NICHES: NicheMeta[] = [
  { id: "attraction", label: "Top sights", tagline: "Icons & must-sees", gradient: "from-[#142d27] via-[#1f443b] to-[#2e5a4d]" },
  { id: "culture", label: "Culture", tagline: "Art, museums & districts", gradient: "from-[#2d2c3f] via-[#403e57] to-[#5d5a78]" },
  { id: "heritage", label: "Heritage", tagline: "Shrines, castles & history", gradient: "from-[#3a3026] via-[#534436] to-[#745f4b]" },
  { id: "food", label: "Food & markets", tagline: "Street stalls, cafés & dining", gradient: "from-[#492f21] via-[#684430] to-[#8a5d42]" },
  { id: "nature", label: "Nature", tagline: "Parks, gardens & views", gradient: "from-[#1b3629] via-[#2b523e] to-[#417357]" },
  { id: "family", label: "Family", tagline: "Easygoing stops for all ages", gradient: "from-[#253a3d] via-[#345458] to-[#4a7479]" },
  { id: "adventure", label: "Adventure", tagline: "Outdoors, trails & thrills", gradient: "from-[#1b2e3d] via-[#27445a] to-[#3a617e]" },
];

const isValidLocation = (loc?: { lat: number; lng: number }) =>
  Boolean(loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && (loc.lat !== 0 || loc.lng !== 0));

function normalizeCategory(category?: string): Category {
  const value = (category ?? "").toLowerCase();
  if (value === "history" || value === "architecture" || value === "heritage") return "heritage";
  if (value === "food") return "food";
  if (value === "nature" || value === "beaches") return "nature";
  if (value === "culture" || value === "photography" || value === "shopping" || value === "nightlife") return "culture";
  if (value === "family") return "family";
  if (value === "adventure") return "adventure";
  return "attraction";
}

export default function AttractionDiscovery({
  destination,
  location,
  days,
  existingTitles,
  seedPlaces = [],
  destinationPhoto = "",
  isResolvingLocation = false,
  defaultDayIndex = 0,
  onAdd,
  onPreviewOnMap,
}: {
  destination: string;
  location: { lat: number; lng: number };
  days: DayOption[];
  existingTitles?: Set<string>;
  seedPlaces?: Place[];
  destinationPhoto?: string;
  isResolvingLocation?: boolean;
  defaultDayIndex?: number;
  onAdd: (place: Place, dayIndex: number) => void;
  onPreviewOnMap?: (place: Place) => void;
}) {
  const [activeNiche, setActiveNiche] = useState<Category | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [targetDay, setTargetDay] = useState(defaultDayIndex);
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [failedImages, setFailedImages] = useState<Record<string, true>>({});
  const [placeType, setPlaceType] = useState("all");
  const railRef = useRef<HTMLDivElement>(null);
  const { title: cityName } = splitDestinationName(destination);

  useEffect(() => {
    setTargetDay(Math.min(defaultDayIndex, Math.max(0, days.length - 1)));
  }, [defaultDayIndex, days.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (selectedPlace) setSelectedPlace(null);
      else if (activeNiche) setActiveNiche(null);
    };
    if (activeNiche || selectedPlace) {
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }
  }, [activeNiche, selectedPlace]);

  const validLocation = isValidLocation(location);

  const nicheResult = trpc.places.nearby.useQuery(
    { lat: location.lat, lng: location.lng, category: activeNiche ?? "attraction", radius: 20000 },
    {
      enabled: validLocation && Boolean(activeNiche),
      retry: false,
      staleTime: 15 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  );

  // Group pre-fetched destination places so every sliding niche card gets real counts & imagery immediately.
  const seededByNiche = useMemo(() => {
    const map = new Map<Category, Place[]>();
    NICHES.forEach(n => map.set(n.id, []));
    seedPlaces.forEach(place => {
      const cat = normalizeCategory(place.category);
      map.get(cat)?.push(place);
    });
    if ((map.get("attraction")?.length ?? 0) === 0 && seedPlaces.length > 0) {
      map.set("attraction", seedPlaces.slice(0, 12));
    }
    return map;
  }, [seedPlaces]);

  const activePlaces = useMemo(() => {
    const live = (nicheResult.data?.places ?? []) as Place[];
    if (live.length > 0) return live;
    if (activeNiche) return seededByNiche.get(activeNiche) ?? [];
    return [];
  }, [activeNiche, nicheResult.data?.places, seededByNiche]);

  const placeTypes = useMemo(
    () =>
      Array.from(
        new Set(
          activePlaces
            .map(place => (place.kind ?? place.category).toLowerCase().replaceAll("_", " ").trim())
            .filter(Boolean),
        ),
      ).sort(),
    [activePlaces],
  );

  const visiblePlaces =
    placeType === "all"
      ? activePlaces
      : activePlaces.filter(place => (place.kind ?? place.category).toLowerCase().replaceAll("_", " ").trim() === placeType);

  const featuredPlaces = useMemo(() => {
    const withPhotos = seedPlaces.filter(place => Boolean(place.image && !failedImages[place.id]));
    const pool = withPhotos.length >= 3 ? withPhotos : seedPlaces;
    return pool.slice(0, 6);
  }, [failedImages, seedPlaces]);

  const isAdded = (place: Place) =>
    addedIds.includes(place.id) || Boolean(existingTitles?.has(place.name.trim().toLowerCase()));

  const addPlace = (place: Place) => {
    if (isAdded(place)) return;
    onAdd(place, Math.min(targetDay, Math.max(0, days.length - 1)));
    setAddedIds(current => [...current, place.id]);
  };

  const markFailed = (id: string) => setFailedImages(current => (current[id] ? current : { ...current, [id]: true }));

  const scrollRail = (direction: -1 | 1) => {
    railRef.current?.scrollBy({ left: direction * 320, behavior: "smooth" });
  };

  const activeNicheMeta = NICHES.find(n => n.id === activeNiche);

  return (
    <section id="discover-attractions" className="scroll-mt-24" aria-labelledby="attraction-discovery-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="attraction-discovery-title" className="font-display text-3xl tracking-[-.04em] text-[#202b28] sm:text-4xl">
            Discover {cityName}
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-[#52645b]">
            Swipe through curated collections. Open any card to read more, see it on your map, and add it to your trip.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollRail(-1)}
            aria-label="Scroll collections left"
            className="grid h-10 w-10 place-items-center rounded-full border border-[#202b28]/16 bg-[#fdfcf9] text-[#202b28] transition-colors hover:border-[#17312b] hover:bg-[#17312b] hover:text-[#faf9f6]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollRail(1)}
            aria-label="Scroll collections right"
            className="grid h-10 w-10 place-items-center rounded-full border border-[#202b28]/16 bg-[#fdfcf9] text-[#202b28] transition-colors hover:border-[#17312b] hover:bg-[#17312b] hover:text-[#faf9f6]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Horizontal sliding editorial niche cards */}
      <div
        ref={railRef}
        className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label={`Attraction collections in ${cityName}`}
      >
        {NICHES.map((niche, idx) => {
          const nicheItems = seededByNiche.get(niche.id) ?? [];
          const coverPlace = nicheItems.find(p => p.image && !failedImages[`niche-${p.id}`]);
          const coverSrc = coverPlace?.image || (idx === 0 ? destinationPhoto : "");
          const coverKey = coverPlace ? `niche-${coverPlace.id}` : `niche-dest-${niche.id}`;
          const showImg = Boolean(coverSrc && !failedImages[coverKey]);

          return (
            <button
              key={niche.id}
              type="button"
              onClick={() => {
                setPlaceType("all");
                setActiveNiche(niche.id);
              }}
              className={`group relative aspect-[3/4] w-[220px] shrink-0 snap-start overflow-hidden rounded-2xl bg-gradient-to-br text-left transition-transform duration-300 hover:-translate-y-1 sm:w-[255px] ${niche.gradient}`}
            >
              {showImg && (
                <img
                  src={coverSrc}
                  alt={niche.label}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => markFailed(coverKey)}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0d1f1b]/90 via-[#0d1f1b]/30 to-transparent" />
              <div className="relative flex h-full flex-col justify-between p-5 text-white">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium backdrop-blur-sm">
                    {nicheItems.length > 0 ? `${nicheItems.length} places` : "Explore"}
                  </span>
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15 backdrop-blur-sm transition-transform duration-300 group-hover:translate-x-0.5">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-2xl leading-tight tracking-[-.03em] sm:text-[26px]">
                    {niche.label}
                  </h3>
                  <p className="mt-1 text-xs text-white/80">{niche.tagline}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Editor's highlights preview strip right on the open canvas */}
      {!validLocation ? (
        <div className="mt-4 rounded-xl border border-[#202b28]/12 bg-[#fdfcf9] p-5 text-sm text-[#52645b]">
          {isResolvingLocation
            ? `Finding real places around ${cityName}…`
            : `We couldn’t pinpoint ${cityName} yet. Double-check the destination name in trip details.`}
        </div>
      ) : featuredPlaces.length > 0 ? (
        <div className="mt-8">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h3 className="font-display text-xl tracking-[-.03em] text-[#202b28] sm:text-2xl">
              Popular right now in {cityName}
            </h3>
            <button
              type="button"
              onClick={() => {
                setPlaceType("all");
                setActiveNiche("attraction");
              }}
              className="text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 hover:decoration-[#17312b]"
            >
              See all
            </button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredPlaces.map(place => {
              const visual = getCategoryVisual(place.category);
              const showPhoto = Boolean(place.image && !failedImages[place.id]);
              const added = isAdded(place);
              return (
                <article
                  key={place.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9] transition-all hover:border-[#17312b]/30 hover:shadow-[0_14px_30px_-22px_rgba(23,49,43,0.4)]"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPlace(place)}
                    className={`relative aspect-[16/10] w-full overflow-hidden text-left ${visual.bg}`}
                  >
                    {showPhoto ? (
                      <img
                        src={place.image}
                        alt={place.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => markFailed(place.id)}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className={`flex h-full flex-col justify-between p-4 ${visual.text}`}>
                        <span className="text-[11px] font-semibold uppercase tracking-[.1em] opacity-75">
                          {visual.label}
                        </span>
                        <span className="line-clamp-2 font-display text-xl leading-tight">{place.name}</span>
                      </div>
                    )}
                  </button>
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#66766e]">
                      <span className="capitalize">{(place.kind ?? place.category).replaceAll("_", " ")}</span>
                      {place.openingHours && (
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3 w-3" /> Hours listed
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPlace(place)}
                      className="mt-1.5 text-left"
                    >
                      <h4 className="line-clamp-1 font-display text-xl tracking-[-.025em] text-[#202b28] group-hover:text-[#17312b]">
                        {place.name}
                      </h4>
                    </button>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#52645b]">
                      {place.description?.trim() || place.address || `${visual.label} in ${cityName}.`}
                    </p>
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#202b28]/8 pt-3.5">
                      <button
                        type="button"
                        onClick={() => setSelectedPlace(place)}
                        className="text-xs font-semibold text-[#52645b] hover:text-[#17312b]"
                      >
                        Read more
                      </button>
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => addPlace(place)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          added
                            ? "bg-[#e7efe9] text-[#2f5d47]"
                            : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
                        }`}
                      >
                        {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        {added ? "Added" : `Day ${days[targetDay]?.day ?? 1}`}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Full editorial niche collection drawer/overlay */}
      {activeNiche && activeNicheMeta && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#faf9f6]"
          role="dialog"
          aria-modal="true"
          aria-label={`${activeNicheMeta.label} in ${cityName}`}
        >
          <header className="sticky top-0 z-10 border-b border-[#202b28]/12 bg-[#faf9f6]/95 backdrop-blur-md">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-4 lg:px-10">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveNiche(null)}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#202b28]/16 bg-[#fdfcf9] text-[#202b28] hover:border-[#17312b]"
                  aria-label="Close collection"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-2xl tracking-[-.03em] text-[#202b28]">
                    {activeNicheMeta.label} in {cityName}
                  </h2>
                  <p className="text-xs text-[#66766e]">{activeNicheMeta.tagline}</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {days.length > 0 && (
                  <label className="flex items-center gap-2 text-xs font-medium text-[#52645b]">
                    Add to
                    <select
                      value={targetDay}
                      onChange={event => setTargetDay(Number(event.target.value))}
                      className="h-9 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-3.5 text-xs font-semibold text-[#202b28]"
                    >
                      {days.map((day, index) => (
                        <option key={day.day} value={index}>
                          Day {day.day}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => setActiveNiche(null)}
                  className="grid h-9 w-9 place-items-center rounded-full text-[#52645b] hover:bg-[#efeee8] hover:text-[#202b28]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mx-auto flex max-w-[1440px] gap-2 overflow-x-auto px-5 pb-3 lg:px-10 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {NICHES.map(niche => (
                <button
                  key={niche.id}
                  type="button"
                  onClick={() => {
                    setActiveNiche(niche.id);
                    setPlaceType("all");
                  }}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    activeNiche === niche.id
                      ? "bg-[#17312b] text-[#faf9f6]"
                      : "bg-[#efeee8] text-[#52645b] hover:text-[#202b28]"
                  }`}
                >
                  {niche.label}
                </button>
              ))}
            </div>
          </header>

          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-[1440px] px-5 py-6 lg:px-10">
              {nicheResult.isLoading && activePlaces.length === 0 ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(item => (
                    <div key={item} className="overflow-hidden rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9]">
                      <div className="aspect-[16/10] animate-pulse bg-[#e8e5dc]" />
                      <div className="space-y-2 p-4">
                        <div className="h-3 w-20 animate-pulse rounded bg-[#e8e5dc]" />
                        <div className="h-5 w-3/4 animate-pulse rounded bg-[#efeee8]" />
                        <div className="h-3 w-full animate-pulse rounded bg-[#efeee8]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : nicheResult.isError && activePlaces.length === 0 ? (
                <div className="rounded-2xl border border-[#9f3a2b]/20 bg-[#f9ecea]/50 p-6">
                  <p className="text-sm font-semibold text-[#9f3a2b]">Couldn’t load places right now.</p>
                  <button
                    type="button"
                    onClick={() => void nicheResult.refetch()}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-4 py-2 text-xs font-semibold text-[#202b28]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry
                  </button>
                </div>
              ) : activePlaces.length === 0 ? (
                <div className="rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-8 text-center">
                  <p className="font-display text-2xl text-[#202b28]">No spots listed in {activeNicheMeta.label}</p>
                  <p className="mt-2 text-sm text-[#52645b]">Try another collection above to keep browsing {cityName}.</p>
                </div>
              ) : (
                <>
                  {placeTypes.length > 1 && (
                    <div className="mb-5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPlaceType("all")}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          placeType === "all"
                            ? "border-[#17312b] bg-[#17312b]/10 text-[#17312b]"
                            : "border-[#202b28]/14 text-[#52645b] hover:text-[#202b28]"
                        }`}
                      >
                        All ({activePlaces.length})
                      </button>
                      {placeTypes.slice(0, 10).map(type => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setPlaceType(type)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors ${
                            placeType === type
                              ? "border-[#17312b] bg-[#17312b]/10 text-[#17312b]"
                              : "border-[#202b28]/14 text-[#52645b] hover:text-[#202b28]"
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {visiblePlaces.slice(0, 32).map(place => {
                      const visual = getCategoryVisual(place.category);
                      const showPhoto = Boolean(place.image && !failedImages[place.id]);
                      const added = isAdded(place);

                      return (
                        <article
                          key={place.id}
                          className="group flex flex-col overflow-hidden rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9] transition-all hover:border-[#17312b]/30 hover:shadow-[0_14px_30px_-22px_rgba(23,49,43,0.4)]"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedPlace(place)}
                            className={`relative aspect-[16/10] w-full overflow-hidden text-left ${visual.bg}`}
                          >
                            {showPhoto ? (
                              <img
                                src={place.image}
                                alt={place.name}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                onError={() => markFailed(place.id)}
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                            ) : (
                              <div className={`flex h-full flex-col justify-between p-4 ${visual.text}`}>
                                <span className="text-[11px] font-semibold uppercase tracking-[.1em] opacity-75">
                                  {(place.kind ?? place.category).replaceAll("_", " ")}
                                </span>
                                <span className="line-clamp-2 font-display text-xl leading-tight">{place.name}</span>
                              </div>
                            )}
                          </button>

                          <div className="flex flex-1 flex-col p-4">
                            <span className="text-[11px] font-medium capitalize text-[#66766e]">
                              {(place.kind ?? place.category).replaceAll("_", " ")}
                            </span>
                            <button type="button" onClick={() => setSelectedPlace(place)} className="mt-1 text-left">
                              <h3 className="line-clamp-1 font-display text-xl tracking-[-.025em] text-[#202b28] group-hover:text-[#17312b]">
                                {place.name}
                              </h3>
                            </button>
                            <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-[#52645b]">
                              {place.description?.trim() || place.address || `${visual.label} in ${cityName}.`}
                            </p>
                            <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#202b28]/8 pt-3.5">
                              <button
                                type="button"
                                onClick={() => setSelectedPlace(place)}
                                className="text-xs font-semibold text-[#52645b] hover:text-[#17312b]"
                              >
                                Details
                              </button>
                              <button
                                type="button"
                                disabled={added}
                                onClick={() => addPlace(place)}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                  added
                                    ? "bg-[#e7efe9] text-[#2f5d47]"
                                    : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
                                }`}
                              >
                                {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                                {added ? "Added" : `Day ${days[targetDay]?.day ?? 1}`}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rich Place Detail Reader Modal */}
      {selectedPlace && (() => {
        const visual = getCategoryVisual(selectedPlace.category);
        const showPhoto = Boolean(selectedPlace.image && !failedImages[selectedPlace.id]);
        const added = isAdded(selectedPlace);
        return (
          <div
            className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0d1f1b]/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={selectedPlace.name}
            onClick={() => setSelectedPlace(null)}
          >
            <div
              className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-[#faf9f6] shadow-2xl sm:rounded-3xl"
              onClick={event => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setSelectedPlace(null)}
                aria-label="Close place details"
                className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-[#faf9f6]/90 text-[#202b28] shadow backdrop-blur"
              >
                <X className="h-4 w-4" />
              </button>

              <div className={`relative aspect-[16/9] w-full overflow-hidden ${visual.bg}`}>
                {showPhoto ? (
                  <img
                    src={selectedPlace.image}
                    alt={selectedPlace.name}
                    referrerPolicy="no-referrer"
                    onError={() => markFailed(selectedPlace.id)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className={`flex h-full flex-col justify-end p-6 sm:p-8 ${visual.text}`}>
                    <span className="text-xs font-semibold uppercase tracking-[.12em] opacity-80">
                      {(selectedPlace.kind ?? selectedPlace.category).replaceAll("_", " ")}
                    </span>
                    <h3 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">{selectedPlace.name}</h3>
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-8">
                <span className="inline-block rounded-full bg-[#efeee8] px-3 py-1 text-xs font-medium capitalize text-[#40534b]">
                  {(selectedPlace.kind ?? selectedPlace.category).replaceAll("_", " ")}
                </span>
                <h3 className="mt-3 font-display text-3xl leading-tight tracking-[-.035em] text-[#202b28]">
                  {selectedPlace.name}
                </h3>

                <p className="mt-3 text-sm leading-7 text-[#40534b]">
                  {selectedPlace.description?.trim() ||
                    `A notable ${visual.label.toLowerCase()} stop in ${cityName}. Add it to your itinerary to map the best route from your nearby stops.`}
                </p>

                <dl className="mt-5 space-y-2.5 border-y border-[#202b28]/10 py-4 text-sm text-[#52645b]">
                  {selectedPlace.address && (
                    <div className="flex items-start gap-2.5">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#17312b]" />
                      <dd>{selectedPlace.address}</dd>
                    </div>
                  )}
                  {selectedPlace.openingHours && (
                    <div className="flex items-start gap-2.5">
                      <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-[#17312b]" />
                      <dd>{selectedPlace.openingHours}</dd>
                    </div>
                  )}
                </dl>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  {days.length > 0 && !added && (
                    <select
                      value={targetDay}
                      onChange={event => setTargetDay(Number(event.target.value))}
                      aria-label="Choose day to add this place"
                      className="h-11 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-4 text-sm font-semibold text-[#202b28]"
                    >
                      {days.map((day, index) => (
                        <option key={day.day} value={index}>
                          Day {day.day}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    disabled={added}
                    onClick={() => addPlace(selectedPlace)}
                    className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors ${
                      added
                        ? "bg-[#e7efe9] text-[#2f5d47]"
                        : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
                    }`}
                  >
                    {added ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    {added ? "Added to itinerary" : `Add to Day ${days[targetDay]?.day ?? 1}`}
                  </button>

                  {onPreviewOnMap && isValidLocation(selectedPlace.location) && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedPlace;
                        setSelectedPlace(null);
                        setActiveNiche(null);
                        onPreviewOnMap(target);
                      }}
                      className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-5 text-sm font-semibold text-[#202b28] hover:border-[#17312b]"
                    >
                      <MapPin className="h-4 w-4" /> Show on map
                    </button>
                  )}

                  {isValidLocation(selectedPlace.location) && (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${selectedPlace.location.lat},${selectedPlace.location.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-5 text-sm font-semibold text-[#202b28] hover:border-[#17312b]"
                    >
                      <Navigation className="h-4 w-4" /> Directions
                    </a>
                  )}

                  {selectedPlace.website && (
                    <a
                      href={selectedPlace.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 items-center gap-1.5 px-2 text-sm font-semibold text-[#52645b] underline underline-offset-4 hover:text-[#17312b]"
                    >
                      Website <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
}
