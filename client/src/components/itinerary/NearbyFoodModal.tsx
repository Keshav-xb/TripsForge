import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ExternalLink,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import type { AttractionPlace } from "@/components/AttractionDiscovery";
import {
  estimateMealPrice,
  getDiningCompareLink,
} from "@/lib/diningEstimate";
import { formatOpeningHoursShort } from "@/lib/placeBrief";
import { buildTransferGuidance, type GeoPoint } from "@/lib/placeIntelligence";
import { trpc } from "@/lib/trpc";

export type NearbyFoodAnchor = {
  title: string;
  location: GeoPoint;
  replaceMealBreakId?: string;
  dayIndex: number;
};

type SortMode = "nearest" | "cheapest" | "hours";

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

/**
 * Stop-anchored nearby dining comparison sheet.
 * Opens directly over the itinerary so travelers can compare distance, cuisine,
 * estimated meal cost, hours, and menu links without scrolling down the page.
 */
export function NearbyFoodModal({
  anchor,
  cityName,
  currency,
  dayNumber,
  existingTitles,
  onAddPlace,
  onOpenDirections,
  onShowDriver,
  onClose,
}: {
  anchor: NearbyFoodAnchor;
  cityName: string;
  currency: string;
  dayNumber: number;
  existingTitles: Set<string>;
  onAddPlace: (place: AttractionPlace, dayIndex: number, replaceMealBreakId?: string) => void;
  onOpenDirections: (place: AttractionPlace) => void;
  onShowDriver: (place: AttractionPlace) => void;
  onClose: () => void;
}) {
  const [sortMode, setSortMode] = useState<SortMode>("nearest");
  const [selectedCuisine, setSelectedCuisine] = useState<string>("All");
  const [failedImages, setFailedImages] = useState<Record<string, true>>({});

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const foodQuery = trpc.places.nearby.useQuery(
    {
      lat: anchor.location.lat,
      lng: anchor.location.lng,
      category: "food",
      radius: 2500,
      destination: cityName || undefined,
    },
    { retry: 1, staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false },
  );

  const enriched = useMemo(() => {
    const raw = (foodQuery.data?.places ?? []) as AttractionPlace[];
    return raw
      .filter(place => place.name?.trim())
      .map(place => {
        const transfer = buildTransferGuidance(anchor.location, place.location);
        const meal = estimateMealPrice({
          destination: cityName,
          coords: place.location,
          currency,
          kind: place.kind,
          cuisine: place.cuisine,
          priceTag: place.priceTag,
          name: place.name,
        });
        const cuisines = splitCuisines(place.cuisine);
        return { place, transfer, meal, cuisines };
      });
  }, [anchor.location, cityName, currency, foodQuery.data?.places]);

  const cuisineOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of enriched) {
      for (const c of item.cuisines) {
        counts.set(c, (counts.get(c) ?? 0) + 1);
      }
      if (item.cuisines.length === 0 && item.place.kind) {
        const kindLabel = formatLabel(item.place.kind);
        if (kindLabel) counts.set(kindLabel, (counts.get(kindLabel) ?? 0) + 1);
      }
    }
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 7)
      .map(([label]) => label);
    return ["All", ...sorted];
  }, [enriched]);

  const rows = useMemo(() => {
    const filtered = enriched.filter(item => {
      if (selectedCuisine === "All") return true;
      const needle = selectedCuisine.toLowerCase();
      if (item.cuisines.some(c => c.toLowerCase() === needle)) return true;
      return formatLabel(item.place.kind).toLowerCase() === needle;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sortMode === "hours") {
        const aHas = a.place.openingHours ? 1 : 0;
        const bHas = b.place.openingHours ? 1 : 0;
        if (bHas !== aHas) return bHas - aHas;
        return (a.transfer?.distanceKm ?? 999) - (b.transfer?.distanceKm ?? 999);
      }
      if (sortMode === "cheapest") {
        const aScore = a.meal.isProviderTag ? 999999 : a.meal.min || 999998;
        const bScore = b.meal.isProviderTag ? 999999 : b.meal.min || 999998;
        if (aScore !== bScore) return aScore - bScore;
        return (a.transfer?.distanceKm ?? 999) - (b.transfer?.distanceKm ?? 999);
      }
      return (a.transfer?.distanceKm ?? 999) - (b.transfer?.distanceKm ?? 999);
    });

    return sorted.slice(0, 18);
  }, [enriched, selectedCuisine, sortMode]);

  const priceRangeSummary = useMemo(() => {
    const estimated = enriched.filter(item => !item.meal.isProviderTag && item.meal.min > 0);
    if (estimated.length === 0) return null;
    const min = Math.min(...estimated.map(i => i.meal.min));
    const max = Math.max(...estimated.map(i => i.meal.max));
    const closest = [...enriched]
      .filter(i => i.transfer)
      .sort((a, b) => (a.transfer?.distanceKm ?? 999) - (b.transfer?.distanceKm ?? 999))[0];
    return {
      count: enriched.length,
      minLabel: estimated.find(i => i.meal.min === min)?.meal.label.split("–")[0].replace("Est. ", "") ?? "",
      maxLabel: estimated.find(i => i.meal.max === max)?.meal.label.split("–")[1] ?? "",
      closestLabel: closest?.transfer ? `${closest.transfer.distanceLabel} away` : "",
    };
  }, [enriched]);

  const isReplacingLunch = Boolean(anchor.replaceMealBreakId);

  const modal = (
    <div
      className="fixed inset-0 z-[1550] flex items-end justify-center bg-[#0c211d]/55 backdrop-blur-[2px] sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="nearby-food-title"
        onClick={event => event.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-[#faf9f6] shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#202b28]/12 px-5 pb-4 pt-5 sm:px-7">
          <div className="min-w-0">
            <h3
              id="nearby-food-title"
              className="font-display text-2xl leading-tight tracking-[-.03em] text-[#17312b] sm:text-3xl"
            >
              Eat near {anchor.title}
            </h3>
            <p className="mt-1 text-[15px] leading-6 text-[#40534b]">
              {priceRangeSummary
                ? `${priceRangeSummary.count} spots within 2.5 km${priceRangeSummary.closestLabel ? ` · closest ${priceRangeSummary.closestLabel}` : ""}${priceRangeSummary.minLabel && priceRangeSummary.maxLabel ? ` · Est. ${priceRangeSummary.minLabel}–${priceRangeSummary.maxLabel} / person` : ""}`
                : `Compare nearby restaurants, cafes & meal costs within 2.5 km of ${anchor.title}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close nearby dining"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#202b28]/14 bg-[#fdfcf9] text-[#17312b] hover:border-[#17312b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sort + cuisine filter bar */}
        <div className="space-y-3 border-b border-[#202b28]/10 bg-[#f4f2ec] px-5 py-3.5 sm:px-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[13px] font-semibold text-[#52645b]">Sort:</span>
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
                onClick={() => setSortMode(mode)}
                className={`inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold transition-colors ${
                  sortMode === mode
                    ? "bg-[#17312b] text-[#faf9f6]"
                    : "border border-[#202b28]/14 bg-[#fdfcf9] text-[#40534b] hover:text-[#17312b]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {cuisineOptions.length > 2 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {cuisineOptions.map(cuisine => (
                <button
                  key={cuisine}
                  type="button"
                  onClick={() => setSelectedCuisine(cuisine)}
                  className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-[13px] font-medium transition-colors ${
                    selectedCuisine === cuisine
                      ? "bg-[#202b28] text-white"
                      : "bg-[#e7e4db] text-[#40534b] hover:text-[#17312b]"
                  }`}
                >
                  {cuisine}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Comparison list */}
        <div className="flex-1 overflow-y-auto px-5 py-2 sm:px-7">
          {foodQuery.isLoading ? (
            <div className="divide-y divide-[#202b28]/10" aria-busy="true">
              {[1, 2, 3, 4].map(item => (
                <div key={item} className="space-y-2.5 py-5">
                  <div className="flex justify-between gap-4">
                    <div className="h-5 w-1/2 animate-pulse rounded bg-[#e8e5dc]" />
                    <div className="h-5 w-24 animate-pulse rounded bg-[#e8e5dc]" />
                  </div>
                  <div className="h-4 w-3/4 animate-pulse rounded bg-[#efeee8]" />
                  <div className="h-4 w-2/5 animate-pulse rounded bg-[#efeee8]" />
                </div>
              ))}
            </div>
          ) : foodQuery.isError ? (
            <div className="my-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-5">
              <p className="text-[15px] text-[#40534b]">Couldn’t load nearby restaurants right now.</p>
              <button
                type="button"
                onClick={() => void foodQuery.refetch()}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#202b28]/18 px-4 text-sm font-semibold text-[#17312b]"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          ) : rows.length === 0 ? (
            <div className="py-12 text-center text-[15px] text-[#52645b]">
              No matching dining spots found within 2.5 km of this stop.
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
            <ul className="divide-y divide-[#202b28]/12">
              {rows.map(({ place, transfer, meal, cuisines }) => {
                const showThumb = Boolean(place.image && !failedImages[place.id]);
                const added = existingTitles.has(place.name.trim().toLowerCase());
                const compare = getDiningCompareLink({
                  name: place.name,
                  cityName,
                  localName: place.localName,
                });
                const tags = [
                  place.vegetarian ? "Vegetarian" : "",
                  place.vegan ? "Vegan" : "",
                  place.takeaway ? "Takeaway" : "",
                  place.outdoorSeating ? "Outdoor seating" : "",
                ].filter(Boolean);
                const subtitle = [
                  cuisines.length > 0 ? cuisines.join(", ") : formatLabel(place.kind || "Restaurant"),
                  transfer ? `${transfer.distanceLabel} · ${transfer.durationLabel}` : "",
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <li key={place.id} className="py-5">
                    <div className="flex gap-4">
                      {showThumb && (
                        <img
                          src={place.image}
                          alt={place.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() => setFailedImages(curr => ({ ...curr, [place.id]: true }))}
                          className="hidden h-20 w-24 shrink-0 rounded-xl bg-[#e8e5dc] object-cover sm:block"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                          <div className="min-w-0">
                            <h4 className="font-display text-xl leading-snug tracking-[-.02em] text-[#17312b] sm:text-[22px]">
                              {place.name}
                            </h4>
                            <p className="mt-0.5 text-[14px] text-[#40534b]">{subtitle}</p>
                          </div>

                          <div className="shrink-0 text-left sm:text-right">
                            <p className="text-[15px] font-semibold tabular-nums text-[#17312b]">
                              {meal.label}
                            </p>
                            <p className="text-[13px] text-[#52645b]">
                              {meal.isProviderTag ? "Venue tag" : `${meal.tierLabel} · per person`}
                            </p>
                          </div>
                        </div>

                        {(place.address || place.openingHours || place.phone) && (
                          <dl className="mt-2.5 space-y-1 text-[13px] leading-5">
                            {place.address && (
                              <div className="flex gap-2.5">
                                <dt className="w-16 shrink-0 font-semibold text-[#66766e]">Address</dt>
                                <dd className="min-w-0 text-[#40534b]">{place.address}</dd>
                              </div>
                            )}
                            {place.openingHours && (
                              <div className="flex gap-2.5">
                                <dt className="w-16 shrink-0 font-semibold text-[#66766e]">Hours</dt>
                                <dd className="min-w-0 text-[#202b28]">
                                  {formatOpeningHoursShort(place.openingHours)}
                                </dd>
                              </div>
                            )}
                            {place.phone && (
                              <div className="flex gap-2.5">
                                <dt className="w-16 shrink-0 font-semibold text-[#66766e]">Phone</dt>
                                <dd className="min-w-0 tabular-nums text-[#40534b]">{place.phone}</dd>
                              </div>
                            )}
                          </dl>
                        )}

                        {tags.length > 0 && (
                          <p className="mt-2 text-[13px] font-medium text-[#2f5d47]">
                            {tags.join(" · ")}
                          </p>
                        )}

                        <div className="mt-3.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={added && !isReplacingLunch}
                            onClick={() => {
                              onAddPlace(place, anchor.dayIndex, anchor.replaceMealBreakId);
                              onClose();
                            }}
                            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-colors ${
                              added && !isReplacingLunch
                                ? "bg-[#e7efe9] text-[#2f5d47]"
                                : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
                            }`}
                          >
                            {added && !isReplacingLunch ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Plus className="h-3.5 w-3.5" />
                            )}
                            {added && !isReplacingLunch
                              ? "In itinerary"
                              : isReplacingLunch
                                ? "Use for lunch"
                                : `Add to Day ${dayNumber}`}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenDirections(place);
                            }}
                            className="inline-flex h-9 items-center rounded-full border border-[#202b28]/16 bg-[#fdfcf9] px-3.5 text-[13px] font-semibold text-[#17312b] hover:border-[#17312b]"
                          >
                            Route
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onShowDriver(place);
                            }}
                            className="inline-flex h-9 items-center rounded-full border border-[#202b28]/16 bg-[#fdfcf9] px-3.5 text-[13px] font-semibold text-[#17312b] hover:border-[#17312b]"
                          >
                            Driver card
                          </button>

                          <a
                            href={compare.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center gap-1 px-2 text-[13px] font-semibold text-[#17312b] underline underline-offset-4 hover:text-[#2f5d47]"
                          >
                            {compare.label}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Honest footnote */}
        <div className="border-t border-[#202b28]/10 bg-[#f4f2ec] px-5 py-3 text-[13px] text-[#52645b] sm:px-7">
          Meal prices are estimated local ranges per person unless marked by the venue. Open Menu &amp; prices for current menus.
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
