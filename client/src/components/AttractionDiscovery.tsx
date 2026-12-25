import { useMemo, useState } from "react";
import { Check, Clock3, ExternalLink, MapPin, Plus, RefreshCw } from "lucide-react";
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

const categories: Array<{ id: Category; label: string }> = [
  { id: "attraction", label: "Top sights" },
  { id: "culture", label: "Culture" },
  { id: "heritage", label: "Heritage" },
  { id: "nature", label: "Nature" },
  { id: "food", label: "Food" },
  { id: "family", label: "Family" },
  { id: "adventure", label: "Adventure" },
];

export default function AttractionDiscovery({
  destination,
  location,
  days,
  existingTitles,
  onAdd,
  onPreviewOnMap,
}: {
  destination: string;
  location: { lat: number; lng: number };
  days: DayOption[];
  existingTitles?: Set<string>;
  onAdd: (place: Place, dayIndex: number) => void;
  onPreviewOnMap?: (place: Place) => void;
}) {
  const [category, setCategory] = useState<Category>("attraction");
  const [targetDay, setTargetDay] = useState(0);
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const [placeType, setPlaceType] = useState("all");
  const { title: cityName } = splitDestinationName(destination);

  const validLocation =
    Number.isFinite(location.lat) &&
    Number.isFinite(location.lng) &&
    (location.lat !== 0 || location.lng !== 0);

  const result = trpc.places.nearby.useQuery(
    { lat: location.lat, lng: location.lng, category, radius: 20000 },
    {
      enabled: validLocation,
      retry: false,
      staleTime: 15 * 60 * 1000,
      refetchOnWindowFocus: false,
      placeholderData: previous => previous,
    },
  );

  const places = useMemo(() => (result.data?.places ?? []) as Place[], [result.data?.places]);
  const placeTypes = useMemo(
    () =>
      Array.from(
        new Set(
          places
            .map(place => (place.kind ?? place.category).toLowerCase().replaceAll("_", " ").trim())
            .filter(Boolean),
        ),
      ).sort(),
    [places],
  );
  const visiblePlaces =
    placeType === "all"
      ? places
      : places.filter(place => (place.kind ?? place.category).toLowerCase().replaceAll("_", " ").trim() === placeType);

  const addPlace = (place: Place) => {
    const isAlreadyInTrip =
      addedIds.includes(place.id) || existingTitles?.has(place.name.trim().toLowerCase());
    if (isAlreadyInTrip) return;
    onAdd(place, Math.min(targetDay, Math.max(0, days.length - 1)));
    setAddedIds(current => [...current, place.id]);
  };

  return (
    <section id="discover-attractions" className="scroll-mt-24" aria-labelledby="attraction-discovery-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="attraction-discovery-title" className="font-display text-2xl tracking-[-.035em] text-[#202b28] sm:text-3xl">
            Explore {cityName}
          </h2>
          <p className="mt-1 text-sm text-[#52645b]">
            Browse places by interest, preview pins on your map, and add them to any day.
          </p>
        </div>
        {days.length > 0 && (
          <label className="flex items-center gap-2 text-xs font-medium text-[#52645b]">
            Add to
            <select
              value={targetDay}
              onChange={event => setTargetDay(Number(event.target.value))}
              className="h-9 rounded-md border border-[#202b28]/18 bg-[#fdfcf9] px-3 text-xs font-semibold text-[#202b28]"
            >
              {days.map((day, index) => (
                <option key={day.day} value={index}>
                  Day {day.day}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="mt-5 flex gap-1 overflow-x-auto border-b border-[#202b28]/14" role="tablist" aria-label="Categories">
        {categories.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={category === item.id}
            onClick={() => {
              setCategory(item.id);
              setPlaceType("all");
            }}
            className={`shrink-0 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors ${
              category === item.id
                ? "border-[#17312b] text-[#17312b]"
                : "border-transparent text-[#66766e] hover:text-[#202b28]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {!validLocation ? (
        <div className="mt-5 rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] p-6 text-sm text-[#52645b]">
          Location coordinates aren’t available for {cityName} yet.
        </div>
      ) : result.isLoading && places.length === 0 ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading attractions">
          {[1, 2, 3, 4, 5, 6].map(item => (
            <div key={item} className="overflow-hidden rounded-lg border border-[#202b28]/10 bg-[#fdfcf9]">
              <div className="aspect-[16/10] animate-pulse bg-[#e8e5dc]" />
              <div className="space-y-2 p-4">
                <div className="h-3 w-20 animate-pulse rounded bg-[#e8e5dc]" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-[#efeee8]" />
                <div className="h-3 w-full animate-pulse rounded bg-[#efeee8]" />
              </div>
            </div>
          ))}
        </div>
      ) : result.isError && places.length === 0 ? (
        <div className="mt-5 rounded-lg border border-[#9f3a2b]/20 bg-[#f9ecea]/50 p-6">
          <p className="text-sm font-semibold text-[#9f3a2b]">Couldn’t load nearby places right now.</p>
          <p className="mt-1 text-sm text-[#52645b]">Your saved itinerary is safe. Try again in a moment.</p>
          <button
            type="button"
            onClick={() => void result.refetch()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-[#202b28]/18 bg-[#fdfcf9] px-3.5 py-2 text-xs font-semibold text-[#202b28]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      ) : places.length === 0 ? (
        <div className="mt-5 rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] p-6">
          <p className="text-sm font-semibold text-[#202b28]">No places found in this category</p>
          <p className="mt-1 text-sm text-[#52645b]">Switch to another tab above to see more spots around {cityName}.</p>
        </div>
      ) : (
        <div className="mt-4">
          {placeTypes.length > 1 && (
            <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Filter by place type">
              <button
                type="button"
                onClick={() => setPlaceType("all")}
                className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  placeType === "all"
                    ? "bg-[#17312b] text-[#faf9f6]"
                    : "bg-[#efeee8] text-[#52645b] hover:text-[#202b28]"
                }`}
              >
                All ({places.length})
              </button>
              {placeTypes.slice(0, 10).map(type => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setPlaceType(type)}
                  className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    placeType === type
                      ? "bg-[#17312b] text-[#faf9f6]"
                      : "bg-[#efeee8] text-[#52645b] hover:text-[#202b28]"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visiblePlaces.slice(0, 24).map(place => {
              const alreadyAdded =
                addedIds.includes(place.id) || existingTitles?.has(place.name.trim().toLowerCase());
              const hasImage = Boolean(place.image && !failedImages.includes(place.id));
              const visual = getCategoryVisual(place.category);
              const kindText = (place.kind ?? place.category).replaceAll("_", " ");

              return (
                <article
                  key={place.id}
                  className="flex flex-col overflow-hidden rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] transition-colors hover:border-[#17312b]/35"
                >
                  <div className={`relative aspect-[16/10] overflow-hidden ${visual.bg}`}>
                    {hasImage ? (
                      <img
                        src={place.image}
                        alt={place.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                        onError={() => setFailedImages(current => [...current, place.id])}
                      />
                    ) : (
                      <div className={`flex h-full flex-col justify-between p-4 ${visual.text}`}>
                        <span className="text-[11px] font-semibold uppercase tracking-[.12em] opacity-80">
                          {kindText}
                        </span>
                        <p className="line-clamp-2 font-display text-xl leading-tight">{place.name}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#66766e]">
                      <span className="capitalize">{kindText}</span>
                      {place.openingHours && (
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3 w-3" /> Hours
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 line-clamp-1 font-display text-xl leading-snug tracking-[-.025em] text-[#202b28]">
                      {place.name}
                    </h3>

                    <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-[#52645b]">
                      {place.description?.trim() ||
                        (place.address ? place.address : `${visual.label} in ${cityName}.`)}
                    </p>

                    {place.address && place.description?.trim() && (
                      <p className="mt-2 flex items-start gap-1 text-[11px] text-[#66766e]">
                        <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                        <span className="line-clamp-1">{place.address}</span>
                      </p>
                    )}

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#202b28]/10 pt-3.5">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#52645b]">
                        {onPreviewOnMap && (
                          <button
                            type="button"
                            onClick={() => onPreviewOnMap(place)}
                            className="underline decoration-[#202b28]/25 underline-offset-4 transition-colors hover:text-[#17312b]"
                          >
                            View on map
                          </button>
                        )}
                        {place.website && (
                          <a
                            href={place.website}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 hover:text-[#17312b]"
                          >
                            Website <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={alreadyAdded || days.length === 0}
                        onClick={() => addPlace(place)}
                        className={`inline-flex min-h-8 items-center gap-1 rounded-md px-3 text-xs font-semibold transition-colors ${
                          alreadyAdded
                            ? "bg-[#efeee8] text-[#52645b]"
                            : "bg-[#17312b] text-[#faf9f6] hover:bg-[#21423a]"
                        } disabled:cursor-not-allowed`}
                      >
                        {alreadyAdded ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> In trip
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" /> Day {days[targetDay]?.day ?? 1}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {visiblePlaces.length > 24 && (
            <p className="mt-4 text-center text-xs text-[#66766e]">
              Showing 24 of {visiblePlaces.length} places. Filter by type above to narrow results.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

