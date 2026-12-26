import { useMemo, useState } from "react";
import { Check, ExternalLink, MapPin, Plus, RefreshCw, X } from "lucide-react";
import type { AttractionPlace } from "@/components/AttractionDiscovery";
import type { LocalFocusAnchor } from "@/components/itinerary/LocalPicksExplorer";
import {
  getDiningPhotoFallback,
  getRegionDiningPartner,
  sanitizeDisplayAddress,
} from "@/lib/bookingPartners";
import { estimateMealPrice } from "@/lib/diningEstimate";
import { formatOpeningHoursShort } from "@/lib/placeBrief";
import { buildTransferGuidance, type GeoPoint } from "@/lib/placeIntelligence";
import { trpc } from "@/lib/trpc";

type EatSortMode = "nearest" | "cheapest" | "hours";

const formatLabel = (value?: string) =>
  (value ?? "")
    .replaceAll("_", " ")
    .replaceAll(";", ", ")
    .replace(/\b\w/g, ch => ch.toUpperCase())
    .trim();

const splitCuisines = (cuisine?: string): string[] =>
  (cuisine ?? "")
    .split(/[,;/]/)
    .map(part => part.replaceAll("_", " ").trim())
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase());

const isValidPoint = (loc?: GeoPoint) =>
  Boolean(loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && (loc.lat !== 0 || loc.lng !== 0));

/**
 * Standalone editorial "Where to eat" section — completely separated from Stays.
 * Displays rich visual cards with real venue photos (or self-hosted cuisine photography),
 * consistent meal price ranges, cleaned addresses, hours, dietary tags, and clean
 * branded menu buttons (no Driver card spam, no bare "1" addresses).
 */
export function DiningSection({
  cityName,
  cityCenter,
  currency,
  days,
  targetDayIndex,
  existingTitles,
  focusAnchor,
  onClearFocus,
  onAddPlace,
  onPreviewOnMap,
}: {
  cityName: string;
  cityCenter: GeoPoint;
  currency: string;
  days: Array<{ day: number; title: string }>;
  targetDayIndex: number;
  existingTitles: Set<string>;
  focusAnchor?: LocalFocusAnchor | null;
  onClearFocus?: () => void;
  onAddPlace: (place: AttractionPlace, dayIndex: number) => void;
  onPreviewOnMap: (place: AttractionPlace) => void;
}) {
  const [eatSort, setEatSort] = useState<EatSortMode>("nearest");
  const [selectedCuisine, setSelectedCuisine] = useState<string>("All");
  const [failedImages, setFailedImages] = useState<Record<string, true>>({});

  const searchCenter = focusAnchor && isValidPoint(focusAnchor.location) ? focusAnchor.location : cityCenter;
  const canQuery = isValidPoint(searchCenter);

  const foodQuery = trpc.places.nearby.useQuery(
    {
      lat: searchCenter.lat,
      lng: searchCenter.lng,
      category: "food",
      radius: focusAnchor ? 2500 : 6000,
      destination: cityName || undefined,
    },
    { enabled: canQuery, retry: 1, staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false },
  );

  const enrichedFood = useMemo(() => {
    const raw = (foodQuery.data?.places ?? []) as AttractionPlace[];
    return raw
      .filter(place => place.name?.trim())
      .map(place => ({
        place,
        transfer: buildTransferGuidance(searchCenter, place.location),
        meal: estimateMealPrice({
          destination: cityName,
          coords: place.location,
          currency,
          kind: place.kind,
          cuisine: place.cuisine,
          priceTag: place.priceTag,
          name: place.name,
        }),
        cuisines: splitCuisines(place.cuisine),
        cleanAddress: sanitizeDisplayAddress(place.address),
      }));
  }, [cityName, currency, foodQuery.data?.places, searchCenter]);

  const cuisineOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of enrichedFood) {
      for (const c of item.cuisines) counts.set(c, (counts.get(c) ?? 0) + 1);
      if (item.cuisines.length === 0 && item.place.kind) {
        const kindLabel = formatLabel(item.place.kind);
        if (kindLabel) counts.set(kindLabel, (counts.get(kindLabel) ?? 0) + 1);
      }
    }
    const top = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 7)
      .map(([label]) => label);
    return ["All", ...top];
  }, [enrichedFood]);

  const foodCards = useMemo(() => {
    const filtered = enrichedFood.filter(item => {
      if (selectedCuisine === "All") return true;
      const needle = selectedCuisine.toLowerCase();
      if (item.cuisines.some(c => c.toLowerCase() === needle)) return true;
      return formatLabel(item.place.kind).toLowerCase() === needle;
    });
    const sorted = [...filtered].sort((a, b) => {
      if (eatSort === "hours") {
        const aHas = a.place.openingHours ? 1 : 0;
        const bHas = b.place.openingHours ? 1 : 0;
        if (bHas !== aHas) return bHas - aHas;
        return (a.transfer?.distanceKm ?? 999) - (b.transfer?.distanceKm ?? 999);
      }
      if (eatSort === "cheapest") {
        const aScore = a.meal.isProviderTag ? 999999 : a.meal.min || 999998;
        const bScore = b.meal.isProviderTag ? 999999 : b.meal.min || 999998;
        if (aScore !== bScore) return aScore - bScore;
        return (a.transfer?.distanceKm ?? 999) - (b.transfer?.distanceKm ?? 999);
      }
      return (a.transfer?.distanceKm ?? 999) - (b.transfer?.distanceKm ?? 999);
    });
    return sorted.slice(0, 9);
  }, [eatSort, enrichedFood, selectedCuisine]);

  return (
    <section id="dining" className="scroll-mt-24 border-t border-[#202b28]/10 pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl tracking-[-.04em] text-[#17312b] sm:text-4xl">
            Where to eat in {cityName}
          </h2>
          <p className="mt-2 max-w-2xl text-[15px] leading-6 text-[#40534b]">
            {focusAnchor
              ? `Cafés & restaurants within walking distance of ${focusAnchor.title}.`
              : "Compare local restaurants, cafés, and bakeries by distance, cuisine, hours, and estimated meal cost."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {focusAnchor && onClearFocus && (
            <button
              type="button"
              onClick={onClearFocus}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-3.5 text-[13px] font-semibold text-[#17312b] hover:border-[#17312b]"
            >
              <X className="h-3.5 w-3.5" /> All of {cityName}
            </button>
          )}
          {(
            [
              ["nearest", "Nearest"],
              ["cheapest", "Lowest est."],
              ["hours", "With hours"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setEatSort(mode)}
              className={`inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold transition-colors ${
                eatSort === mode
                  ? "bg-[#17312b] text-[#faf9f6]"
                  : "border border-[#202b28]/14 bg-[#fdfcf9] text-[#40534b] hover:text-[#17312b]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Cuisine filter chips */}
      {cuisineOptions.length > 2 && !foodQuery.isLoading && (
        <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {cuisineOptions.map(cuisine => (
            <button
              key={cuisine}
              type="button"
              onClick={() => setSelectedCuisine(cuisine)}
              className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-[13px] font-medium transition-colors ${
                selectedCuisine === cuisine
                  ? "bg-[#202b28] text-white"
                  : "bg-[#efeee8] text-[#40534b] hover:text-[#17312b]"
              }`}
            >
              {cuisine}
            </button>
          ))}
        </div>
      )}

      <div className="mt-6">
        {!canQuery ? (
          <p className="text-[15px] text-[#52645b]">City coordinates are still resolving…</p>
        ) : foodQuery.isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[1, 2, 3, 4, 5, 6].map(item => (
              <div key={item} className="space-y-3">
                <div className="aspect-[16/10] animate-pulse rounded-2xl bg-[#e8e5dc]" />
                <div className="h-5 w-2/3 animate-pulse rounded bg-[#e8e5dc]" />
                <div className="h-4 w-full animate-pulse rounded bg-[#efeee8]" />
              </div>
            ))}
          </div>
        ) : foodQuery.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-5">
            <p className="text-[15px] text-[#40534b]">Couldn’t load nearby restaurants right now.</p>
            <button
              type="button"
              onClick={() => void foodQuery.refetch()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#202b28]/18 px-4 text-sm font-semibold text-[#17312b]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : foodCards.length === 0 ? (
          <div className="rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-6 text-[15px] text-[#52645b]">
            No matching restaurants found here yet.
            {selectedCuisine !== "All" && (
              <button
                type="button"
                onClick={() => setSelectedCuisine("All")}
                className="ml-2 font-semibold text-[#17312b] underline underline-offset-4"
              >
                Show all cuisines
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {foodCards.map(({ place, transfer, meal, cuisines, cleanAddress }) => {
                const fallback = getDiningPhotoFallback({
                  kind: place.kind,
                  cuisine: place.cuisine,
                  name: place.name,
                });
                const hasRealPhoto = Boolean(place.image && !failedImages[place.id]);
                const imageSrc = hasRealPhoto ? (place.image as string) : fallback.src;
                const added = existingTitles.has(place.name.trim().toLowerCase());
                const partner = getRegionDiningPartner({
                  name: place.name,
                  cityName,
                  localName: place.localName,
                });
                const badgeLabel = cuisines[0] || formatLabel(place.kind) || fallback.label;
                const dietary = [
                  place.vegetarian ? "Vegetarian" : "",
                  place.vegan ? "Vegan" : "",
                  place.takeaway ? "Takeaway" : "",
                  place.outdoorSeating ? "Outdoor seating" : "",
                ].filter(Boolean);

                return (
                  <article
                    key={place.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9] transition-all hover:border-[#17312b]/30 hover:shadow-[0_12px_30px_rgba(23,49,43,0.07)]"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#e8e5dc]">
                      <img
                        src={imageSrc}
                        alt={hasRealPhoto ? place.name : `${fallback.label} atmosphere for ${place.name}`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages(curr => ({ ...curr, [place.id]: true }))}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <span className="absolute left-3 top-3 rounded-full bg-[#0c211d]/78 px-2.5 py-0.5 text-[12px] font-medium text-white backdrop-blur-sm">
                        {badgeLabel}
                      </span>
                      <span className="absolute bottom-3 right-3 rounded-full bg-[#faf9f6]/94 px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-[#17312b] shadow-sm">
                        {meal.tierLabel} · {meal.label}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-center justify-between gap-2 text-[13px] text-[#52645b]">
                        <span className="truncate">
                          {cuisines.length > 0 ? cuisines.slice(0, 2).join(" · ") : formatLabel(place.kind || "Restaurant")}
                        </span>
                        {transfer && (
                          <span className="shrink-0 tabular-nums font-medium text-[#17312b]">
                            {transfer.distanceLabel}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1 line-clamp-2 font-display text-[22px] leading-snug tracking-[-.02em] text-[#17312b]">
                        {place.name}
                      </h3>

                      {(cleanAddress || place.openingHours || dietary.length > 0) && (
                        <div className="mt-2.5 space-y-1 text-[13px] leading-5 text-[#40534b]">
                          {cleanAddress && (
                            <p className="flex items-start gap-1.5">
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#66766e]" />
                              <span className="line-clamp-1">{cleanAddress}</span>
                            </p>
                          )}
                          {place.openingHours && (
                            <p className="line-clamp-1 text-[#202b28]">
                              {formatOpeningHoursShort(place.openingHours)}
                            </p>
                          )}
                          {dietary.length > 0 && (
                            <p className="font-medium text-[#245940]">{dietary.join(" · ")}</p>
                          )}
                        </div>
                      )}

                      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[#202b28]/8 pt-4">
                        <button
                          type="button"
                          disabled={added}
                          onClick={() => onAddPlace(place, targetDayIndex)}
                          className={`inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
                            added
                              ? "bg-[#e6f0e8] text-[#245940]"
                              : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
                          }`}
                        >
                          {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                          {added ? "Added" : `Day ${days[targetDayIndex]?.day ?? 1}`}
                        </button>

                        <button
                          type="button"
                          onClick={() => onPreviewOnMap(place)}
                          className="inline-flex h-9 items-center rounded-full border border-[#202b28]/14 bg-[#faf9f6] px-3 text-[13px] font-semibold text-[#17312b] hover:border-[#17312b]"
                        >
                          Map
                        </button>

                        <a
                          href={partner.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full border border-[#202b28]/14 bg-[#faf9f6] pl-1.5 pr-3 text-[13px] font-semibold text-[#17312b] transition-colors hover:border-[#17312b]"
                        >
                          <span
                            aria-hidden="true"
                            className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${partner.badgeBg} ${partner.badgeText}`}
                          >
                            {partner.shortMark}
                          </span>
                          <span>{partner.label}</span>
                          <ExternalLink className="h-3 w-3 text-[#66766e]" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <p className="mt-4 text-[13px] text-[#52645b]">
              Meal costs are per-person estimates unless tagged by the venue. Restaurants without a public photo display a matching cuisine photograph.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
