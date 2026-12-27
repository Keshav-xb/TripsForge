import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Backpack,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  Footprints,
  Languages,
  MapPin,
  Navigation,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { getCategoryVisual, splitDestinationName } from "@/lib/destinationFormat";
import { capitalizeSentence, preloadImages } from "@/lib/preloadImages";
import { InAppDirectionsModal, type DirectionsTarget } from "@/components/itinerary/InAppDirectionsModal";
import { ShowToDriverModal, type DriverCardTarget } from "@/components/itinerary/ShowToDriverModal";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import {
  buildTransferGuidance,
  buildVisitBriefing,
  findItineraryFit,
} from "@/lib/placeIntelligence";
import type { DayPlan } from "@/lib/tripData";
import { trpc } from "@/lib/trpc";

type Category = "attraction" | "culture" | "nature" | "food" | "family" | "heritage" | "adventure";
export type AttractionPlace = {
  id: string;
  name: string;
  category: string;
  kind?: string;
  address?: string;
  localName?: string;
  localAddress?: string;
  description?: string;
  location: { lat: number; lng: number };
  image?: string;
  website?: string;
  openingHours?: string;
  phone?: string;
  cuisine?: string;
  priceTag?: string;
  vegetarian?: boolean;
  vegan?: boolean;
  takeaway?: boolean;
  outdoorSeating?: boolean;
  wikipedia?: string;
  wikidata?: string;
  wikipediaUrl?: string;
  source?: string;
  sourceUrl?: string;
  priceStatus?: string;
  popularityViews?: number;
};
type Place = AttractionPlace;
type DayOption = { day: number; title: string };

type NicheMeta = {
  id: Category;
  label: string;
  tagline: string;
  fallbackImage: string;
  gradient: string;
};

const NICHES: NicheMeta[] = [
  { id: "attraction", label: "Top sights", tagline: "Icons & must-sees", fallbackImage: "/assets/niche-sights.jpg", gradient: "from-[#142d27] via-[#1f443b] to-[#2e5a4d]" },
  { id: "culture", label: "Culture", tagline: "Art, museums & districts", fallbackImage: "/assets/niche-culture.jpg", gradient: "from-[#2d2c3f] via-[#403e57] to-[#5d5a78]" },
  { id: "heritage", label: "Heritage", tagline: "Shrines, castles & history", fallbackImage: "/assets/niche-heritage.jpg", gradient: "from-[#3a3026] via-[#534436] to-[#745f4b]" },
  { id: "food", label: "Food & markets", tagline: "Street stalls, cafés & dining", fallbackImage: "/assets/niche-food.jpg", gradient: "from-[#492f21] via-[#684430] to-[#8a5d42]" },
  { id: "nature", label: "Nature", tagline: "Parks, gardens & views", fallbackImage: "/assets/niche-nature.jpg", gradient: "from-[#1b3629] via-[#2b523e] to-[#417357]" },
  { id: "family", label: "Family", tagline: "Easygoing stops for all ages", fallbackImage: "/assets/niche-family.jpg", gradient: "from-[#253a3d] via-[#345458] to-[#4a7479]" },
  { id: "adventure", label: "Adventure", tagline: "Outdoors, trails & thrills", fallbackImage: "/assets/niche-adventure.jpg", gradient: "from-[#1b2e3d] via-[#27445a] to-[#3a617e]" },
];

const JUNK_PLACE_KINDS =
  /^(hotel|hostel|guest_house|motel|apartment|camp_site|chalet|alpine_hut|boundary_stone|milestone|stone|wayside_shrine|wayside_cross|grave|tomb|charcoal_pile|telephone|school|kindergarten|university|college|office|post_box|bench|waste_basket|atm|parking|toilets|recycling|information|fitness_centre|sports_centre|pitch|fuel|bank|pharmacy|hospital|clinic|dentist|nightclub|stripclub|brothel|casino|convenience|supermarket|fast_food|bar|pub)$/i;

const isJunkName = (name?: string) =>
  Boolean(
    name &&
      (/^(starbucks|mcdonald'?s|kfc|subway|burger king|wendy'?s|pizza hut|domino'?s|7-?eleven|lawson|familymart|family mart|doutor|tully'?s|costco|walmart|dunkin'?)(\b|\s|$)/i.test(name.trim()) ||
        /^(mountain|park|building|temple|shrine|monument|bridge|river|lake|street|district|station|school|museum|church|garden|island|castle)\s+in\s+/i.test(name.trim())),
  );

const isCleanPhotoUrl = (url?: string) => {
  if (!url?.trim()) return false;
  const lower = url.toLowerCase();
  if (/\.(svg|tif|tiff|pdf|ogv|webm|gif|ico)(\?|$|#)/i.test(lower)) return false;
  return !/replace[_\s-]?this[_\s-]?image|no[_\s-]?image|no[_\s-]?photo|photo[_\s-]?requested|image[_\s-]?needed|question[_\s-]?book|commons-logo|flag[_\s-]?of|coat[_\s-]?of[_\s-]?arms|seal[_\s-]?of|location[_\s-]?map|map[_\s-]?of|locator|placeholder|pictogram|magnifying|search[_\s-]?icon|ambox|emblem|insignia|disambig|stub/i.test(lower);
};

const hasNonLatin = (value?: string) =>
  Boolean(value && /[\u0400-\u04ff\u0590-\u06ff\u0900-\u0dff\u0e00-\u0e7f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/.test(value));

const isValidLocation = (loc?: { lat: number; lng: number }) =>
  Boolean(loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && (loc.lat !== 0 || loc.lng !== 0));

const isDisplayablePlace = (place: Place) =>
  Boolean(place.name?.trim()) &&
  !isJunkName(place.name) &&
  place.category !== "lodging" &&
  place.category !== "nightlife" &&
  !JUNK_PLACE_KINDS.test((place.kind ?? "").trim());

const cleanAddress = (address?: string, cityFallback?: string) => {
  if (!address?.trim()) return cityFallback ?? "";
  const englishParts = address
    .split(",")
    .map(p => p.trim())
    .filter(p => p && !hasNonLatin(p));
  return englishParts.length > 0 ? englishParts.join(", ") : cityFallback ?? "";
};

const cleanDescription = (description?: string) => {
  if (!description?.trim()) return "";
  return hasNonLatin(description) ? "" : capitalizeSentence(description);
};

const rankForDisplay = (place: Place) =>
  (!hasNonLatin(place.name) ? 14 : -10) +
  (isCleanPhotoUrl(place.image) ? 12 : 0) +
  (cleanDescription(place.description) ? 6 : 0) +
  (place.wikipedia ? 4 : 0) +
  (place.openingHours ? 2 : 0) +
  (place.website ? 1 : 0);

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

function getKindLabel(place: Place) {
  return (place.kind ?? place.category).replaceAll("_", " ");
}

function PlaceReaderModal({
  place,
  cityName,
  destinationLocation,
  days,
  itineraryDays,
  targetDay,
  setTargetDay,
  added,
  failedImages,
  markFailed,
  onAdd,
  onPreviewOnMap,
  onOpenDirections,
  onShowDriver,
  onClose,
}: {
  place: Place;
  cityName: string;
  destinationLocation: { lat: number; lng: number };
  days: DayOption[];
  itineraryDays: DayPlan[];
  targetDay: number;
  setTargetDay: (index: number) => void;
  added: boolean;
  failedImages: Record<string, true>;
  markFailed: (id: string) => void;
  onAdd: (enrichedPlace: Place, chosenDayIndex: number) => void;
  onPreviewOnMap?: (enrichedPlace: Place) => void;
  onOpenDirections: (enrichedPlace: Place) => void;
  onShowDriver: (enrichedPlace: Place) => void;
  onClose: () => void;
}) {
  const detailsQuery = trpc.places.details.useQuery(
    {
      name: place.name,
      wikipedia: place.wikipedia || undefined,
      wikidata: place.wikidata || undefined,
      destination: cityName || undefined,
    },
    { retry: false, staleTime: 30 * 60 * 1000, refetchOnWindowFocus: false },
  );

  const enriched = detailsQuery.data;
  const displayTitle = enriched?.title && !hasNonLatin(enriched.title) ? enriched.title : place.name;
  const displaySubtitle = enriched?.subtitle || "";
  const displayDescription =
    cleanDescription(enriched?.description) ||
    cleanDescription(place.description) ||
    `${getKindLabel(place).charAt(0).toUpperCase() + getKindLabel(place).slice(1)} in ${cityName}. Add it to your itinerary to map the smartest route alongside your nearby stops.`;
  const displayImage =
    (place.image && isCleanPhotoUrl(place.image) && !failedImages[place.id] ? place.image : "") ||
    (enriched?.image && isCleanPhotoUrl(enriched.image) && !failedImages[`detail-${place.id}`] ? enriched.image : "");
  const imgKey = displayImage === enriched?.image ? `detail-${place.id}` : place.id;
  const displayAddress = cleanAddress(place.address, cityName);
  const visual = getCategoryVisual(place.category);

  const fromCenter = useMemo(
    () => buildTransferGuidance(destinationLocation, place.location),
    [destinationLocation, place.location],
  );
  const fit = useMemo(
    () => findItineraryFit(place.location, itineraryDays, targetDay),
    [itineraryDays, place.location, targetDay],
  );
  const briefing = useMemo(
    () =>
      buildVisitBriefing({
        name: displayTitle,
        category: place.category,
        kind: place.kind,
        destination: cityName,
      }),
    [cityName, displayTitle, place.category, place.kind],
  );

  // Recommend the smartest day automatically when opening the reader.
  const [chosenDay, setChosenDay] = useState(fit.bestDayIndex);
  useEffect(() => {
    setChosenDay(fit.bestDayIndex);
  }, [place.id, fit.bestDayIndex]);

  const mergedPlace: Place = {
    ...place,
    name: displayTitle,
    description: cleanDescription(enriched?.description) || cleanDescription(place.description) || undefined,
    image: displayImage || place.image,
    address: displayAddress || place.address,
  };

  return (
    <div
      className="fixed inset-0 z-[1400] flex items-end justify-center bg-[#0b1f1b]/65 p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
      onClick={onClose}
    >
      <div
        className="relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[#202b28]/16 bg-[#faf9f6] shadow-sm sm:rounded-xl"
        onClick={event => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close place details"
          className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full border border-[#202b28]/14 bg-[#faf9f6] text-[#202b28]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>

        {/* Hero image */}
        <div className={`relative aspect-[16/9] w-full overflow-hidden ${visual.bg}`}>
          {displayImage ? (
            <img
              src={displayImage}
              alt={displayTitle}
              referrerPolicy="no-referrer"
              onError={() => markFailed(imgKey)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className={`flex h-full flex-col justify-end p-6 sm:p-8 ${visual.text}`}>
              <span className="text-xs font-semibold uppercase tracking-[.12em] opacity-80">
                {getKindLabel(place)}
              </span>
              <h3 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">{displayTitle}</h3>
            </div>
          )}
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          {/* Title & descriptor */}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-block rounded-full bg-[#efeee8] px-3 py-1 text-xs font-medium capitalize text-[#40534b]">
                {getKindLabel(place)}
              </span>
              {displaySubtitle && (
                <span className="text-xs font-medium text-[#66766e]">{displaySubtitle}</span>
              )}
            </div>

            <h3 className="mt-3 font-display text-3xl leading-tight tracking-[-.035em] text-[#202b28]">
              {displayTitle}
            </h3>

            {/* Quick planning strip */}
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-[#f3f1ea] p-4 sm:grid-cols-4">
              <div>
                <p className="text-[11px] font-medium text-[#66766e]">Time needed</p>
                <p className="mt-0.5 text-sm font-semibold text-[#202b28]">{briefing.suggestedDuration}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#66766e]">Best slot</p>
                <p className="mt-0.5 text-sm font-semibold text-[#202b28]">{briefing.bestSlot}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#66766e]">From center</p>
                <p className="mt-0.5 text-sm font-semibold text-[#202b28]">
                  {fromCenter ? fromCenter.distanceLabel : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#66766e]">Best fit</p>
                <p className="mt-0.5 text-sm font-semibold text-[#17312b]">Day {fit.bestDayNumber}</p>
              </div>
            </div>
          </div>

          {/* Overview */}
          <div>
            <h4 className="font-display text-lg text-[#202b28]">About this place</h4>
            {detailsQuery.isLoading && !cleanDescription(place.description) ? (
              <div className="mt-2.5 space-y-2.5" aria-busy="true">
                <div className="h-3.5 w-full animate-pulse rounded bg-[#e8e5dc]" />
                <div className="h-3.5 w-11/12 animate-pulse rounded bg-[#efeee8]" />
                <div className="h-3.5 w-3/4 animate-pulse rounded bg-[#efeee8]" />
              </div>
            ) : (
              <p className="mt-2 text-[15px] leading-7 text-[#3f5249]">{displayDescription}</p>
            )}
          </div>

          {/* How to get there + smart itinerary fit */}
          <div className="space-y-3 border-t border-[#202b28]/10 pt-5">
            <h4 className="flex items-center gap-2 font-display text-lg text-[#202b28]">
              <Footprints className="h-4 w-4 text-[#17312b]" /> How to get there
            </h4>
            {fromCenter ? (
              <div className="rounded-xl border border-[#202b28]/10 bg-[#fdfcf9] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-[#202b28]">
                    {fromCenter.mode} · {fromCenter.durationLabel}
                  </p>
                  <span className="text-xs text-[#66766e]">{fromCenter.distanceLabel} from central {cityName}</span>
                </div>
                <p className="mt-1.5 text-xs leading-5 text-[#52645b]">{fromCenter.tip}</p>
              </div>
            ) : null}

            <div className="rounded-xl border border-[#17312b]/18 bg-[#eef3ef] p-4">
              <p className="text-xs font-semibold text-[#17312b]">Recommended for Day {fit.bestDayNumber}</p>
              <p className="mt-1 text-xs leading-5 text-[#40534b]">{fit.reason}</p>
            </div>
          </div>

          {/* When to visit & entry */}
          <div className="space-y-2.5 border-t border-[#202b28]/10 pt-5">
            <h4 className="flex items-center gap-2 font-display text-lg text-[#202b28]">
              <CalendarClock className="h-4 w-4 text-[#17312b]" /> When to visit
            </h4>
            <p className="text-sm leading-6 text-[#40534b]">{briefing.bestTimeToVisit}</p>
            <p className="text-xs leading-5 text-[#66766e]">{briefing.entryNote}</p>
            {place.openingHours && (
              <p className="flex items-start gap-2 pt-1 text-sm font-medium text-[#202b28]">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-[#17312b]" />
                <span>Listed hours: {place.openingHours}</span>
              </p>
            )}
          </div>

          {/* Rules & etiquette */}
          {briefing.rulesAndEtiquette.length > 0 && (
            <div className="space-y-2.5 border-t border-[#202b28]/10 pt-5">
              <h4 className="flex items-center gap-2 font-display text-lg text-[#202b28]">
                <ShieldCheck className="h-4 w-4 text-[#17312b]" /> Rules & etiquette
              </h4>
              <ul className="space-y-2">
                {briefing.rulesAndEtiquette.map(rule => (
                  <li key={rule} className="flex items-start gap-2.5 text-sm leading-6 text-[#40534b]">
                    <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#17312b]" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* What to bring & pairing */}
          <div className="space-y-3 border-t border-[#202b28]/10 pt-5">
            <h4 className="flex items-center gap-2 font-display text-lg text-[#202b28]">
              <Backpack className="h-4 w-4 text-[#17312b]" /> Good to know
            </h4>
            <div className="flex flex-wrap gap-2">
              {briefing.whatToBring.map(item => (
                <span
                  key={item}
                  className="rounded-full bg-[#efeee8] px-3 py-1 text-xs font-medium text-[#40534b]"
                >
                  {item}
                </span>
              ))}
            </div>
            <p className="text-xs leading-5 text-[#52645b]">{briefing.pairingTip}</p>
          </div>

          {/* Practical contact & address */}
          {(displayAddress || place.phone || place.website) && (
            <dl className="space-y-2.5 border-t border-[#202b28]/10 pt-5 text-sm text-[#52645b]">
              {displayAddress && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#17312b]" />
                  <dd>{displayAddress}</dd>
                </div>
              )}
              {place.phone && (
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#17312b]" />
                  <dd>
                    <a href={`tel:${place.phone.replace(/[^\d+]/g, "")}`} className="underline underline-offset-2 hover:text-[#17312b]">
                      {place.phone}
                    </a>
                  </dd>
                </div>
              )}
              {place.website && (
                <div className="flex items-start gap-2.5">
                  <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-[#17312b]" />
                  <dd>
                    <a href={place.website} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2 hover:text-[#17312b]">
                      Official website
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          )}

          {/* Action bar */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-[#202b28]/10 pt-5">
            {days.length > 0 && !added && (
              <TripsForgePicker
                compact
                title="Add to which day?"
                ariaLabel="Choose day to add this place"
                value={String(chosenDay)}
                options={days.map((day, index) => ({
                  value: String(index),
                  label: `Day ${day.day}${index === fit.bestDayIndex ? " · Best fit" : ""}`,
                  hint: day.title,
                }))}
                onChange={val => {
                  const next = Number(val);
                  setChosenDay(next);
                  setTargetDay(next);
                }}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-4 text-sm font-semibold text-[#17312b] hover:border-[#17312b]"
              />
            )}

            <button
              type="button"
              disabled={added}
              onClick={() => onAdd(mergedPlace, chosenDay)}
              className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors ${
                added ? "bg-[#e7efe9] text-[#2f5d47]" : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
              }`}
            >
              {added ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {added ? "Added to itinerary" : `Add to Day ${days[chosenDay]?.day ?? 1}`}
            </button>

            {onPreviewOnMap && isValidLocation(place.location) && (
              <button
                type="button"
                onClick={() => onPreviewOnMap(mergedPlace)}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-5 text-sm font-semibold text-[#202b28] hover:border-[#17312b]"
              >
                <MapPin className="h-4 w-4" /> Show on map
              </button>
            )}

            {isValidLocation(place.location) && (
              <button
                type="button"
                onClick={() => onOpenDirections(mergedPlace)}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-5 text-sm font-semibold text-[#202b28] hover:border-[#17312b]"
              >
                <Navigation className="h-4 w-4" /> Directions
              </button>
            )}

            <button
              type="button"
              onClick={() => onShowDriver(mergedPlace)}
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#17312b]/20 bg-[#eef3ef] px-5 text-sm font-semibold text-[#17312b] hover:bg-[#17312b] hover:text-[#faf9f6]"
            >
              <Languages className="h-4 w-4" /> Driver card
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AttractionDiscovery({
  destination,
  location,
  days,
  itineraryDays = [],
  existingTitles,
  seedPlaces = [],
  destinationPhoto = "",
  isResolvingLocation = false,
  defaultDayIndex = 0,
  currency,
  onLogTransportCost,
  onAdd,
  onPreviewOnMap,
}: {
  destination: string;
  location: { lat: number; lng: number };
  days: DayOption[];
  itineraryDays?: DayPlan[];
  existingTitles?: Set<string>;
  seedPlaces?: Place[];
  destinationPhoto?: string;
  isResolvingLocation?: boolean;
  defaultDayIndex?: number;
  currency?: string;
  onLogTransportCost?: (amount: number, label: string) => void;
  onAdd: (place: Place, dayIndex: number) => void;
  onPreviewOnMap?: (place: Place) => void;
}) {
  const [activeNiche, setActiveNiche] = useState<Category | null>(null);
  const [collectionReady, setCollectionReady] = useState(false);
  const [collectionProgress, setCollectionProgress] = useState(18);
  const [collectionStatus, setCollectionStatus] = useState("Finding local places…");
  const preloadedNiches = useRef<Set<Category>>(new Set());
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [directionsTarget, setDirectionsTarget] = useState<DirectionsTarget | null>(null);
  const [driverTarget, setDriverTarget] = useState<DriverCardTarget | null>(null);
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
      if (driverTarget || directionsTarget) return;
      if (selectedPlace) setSelectedPlace(null);
      else if (activeNiche) setActiveNiche(null);
    };
    if (activeNiche || selectedPlace) {
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }
  }, [activeNiche, directionsTarget, driverTarget, selectedPlace]);

  const validLocation = isValidLocation(location);

  const nicheResult = trpc.places.nearby.useQuery(
    { lat: location.lat, lng: location.lng, category: activeNiche ?? "attraction", radius: 12000, destination: cityName || undefined },
    {
      enabled: validLocation && Boolean(activeNiche),
      retry: false,
      staleTime: 15 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  );

  const rawSeedCount = seedPlaces.filter(isDisplayablePlace).length;
  const trendingFallback = trpc.places.nearby.useQuery(
    { lat: location.lat, lng: location.lng, category: "attraction", radius: 10000, destination: cityName || undefined },
    {
      enabled: validLocation && rawSeedCount < 4,
      retry: 1,
      staleTime: 15 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  );

  const cleanSeedPlaces = useMemo(() => {
    const merged = [...seedPlaces, ...((trendingFallback.data?.places ?? []) as Place[])];
    const seen = new Set<string>();
    return merged
      .filter(isDisplayablePlace)
      .filter(place => {
        const key = place.name.toLowerCase().replace(/[^a-z0-9\u3040-\u9fff]+/g, "").trim();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => {
        const aScore = (a.popularityViews && a.popularityViews > 0 ? Math.min(30, Math.log10(a.popularityViews) * 8) : 0) + rankForDisplay(a);
        const bScore = (b.popularityViews && b.popularityViews > 0 ? Math.min(30, Math.log10(b.popularityViews) * 8) : 0) + rankForDisplay(b);
        return bScore - aScore;
      });
  }, [seedPlaces, trendingFallback.data?.places]);

  const seededByNiche = useMemo(() => {
    const map = new Map<Category, Place[]>();
    NICHES.forEach(n => map.set(n.id, []));
    cleanSeedPlaces.forEach(place => {
      const cat = normalizeCategory(place.category);
      map.get(cat)?.push(place);
    });
    if ((map.get("attraction")?.length ?? 0) === 0 && cleanSeedPlaces.length > 0) {
      map.set("attraction", cleanSeedPlaces.slice(0, 12));
    }
    return map;
  }, [cleanSeedPlaces]);

  const activePlaces = useMemo(() => {
    const live = ((nicheResult.data?.places ?? []) as Place[])
      .filter(isDisplayablePlace)
      .sort((a, b) => rankForDisplay(b) - rankForDisplay(a));
    if (live.length > 0) return live;
    if (activeNiche) return seededByNiche.get(activeNiche) ?? [];
    return [];
  }, [activeNiche, nicheResult.data?.places, seededByNiche]);

  const openNiche = (nicheId: Category) => {
    setPlaceType("all");
    setActiveNiche(nicheId);
    if (preloadedNiches.current.has(nicheId)) {
      setCollectionReady(true);
      setCollectionProgress(100);
    } else {
      setCollectionReady(false);
      setCollectionProgress(20);
      setCollectionStatus("Loading nearby places…");
    }
  };

  useEffect(() => {
    if (!activeNiche) return;
    if (preloadedNiches.current.has(activeNiche)) {
      setCollectionReady(true);
      return;
    }
    if (validLocation && nicheResult.isLoading && !nicheResult.isError) {
      setCollectionProgress(42);
      setCollectionStatus(`Gathering ${activeNiche === "attraction" ? "top sights" : activeNiche} in ${cityName}…`);
      return;
    }

    let cancelled = false;
    setCollectionProgress(72);
    setCollectionStatus("Loading photos…");

    const topItems = activePlaces.slice(0, 8);
    const urls = topItems.map(p => p.image).filter((u): u is string => Boolean(u));

    void preloadImages(urls, { maxCount: 8, perImageTimeoutMs: 2500, overallTimeoutMs: 3800 }).then(failedUrls => {
      if (cancelled) return;
      if (failedUrls.length) {
        const failedSet = new Set(failedUrls);
        setFailedImages(current => {
          const next = { ...current };
          topItems.forEach(p => {
            if (p.image && failedSet.has(p.image)) next[p.id] = true;
          });
          return next;
        });
      }
      setCollectionProgress(100);
      window.setTimeout(() => {
        if (cancelled) return;
        preloadedNiches.current.add(activeNiche);
        setCollectionReady(true);
      }, 180);
    });

    return () => {
      cancelled = true;
    };
  }, [activeNiche, activePlaces, cityName, nicheResult.isError, nicheResult.isLoading, validLocation]);

  const placeTypes = useMemo(
    () =>
      Array.from(
        new Set(
          activePlaces
            .map(place => getKindLabel(place).toLowerCase().trim())
            .filter(Boolean),
        ),
      ).sort(),
    [activePlaces],
  );

  const visiblePlaces =
    placeType === "all"
      ? activePlaces
      : activePlaces.filter(place => getKindLabel(place).toLowerCase().trim() === placeType);

  const featuredPlaces = useMemo(() => {
    const englishWithPhotos = cleanSeedPlaces.filter(place => !hasNonLatin(place.name) && place.image && !failedImages[place.id]);
    const withPhotos = cleanSeedPlaces.filter(place => place.image && !failedImages[place.id]);
    const pool = englishWithPhotos.length >= 3 ? englishWithPhotos : withPhotos.length >= 3 ? withPhotos : cleanSeedPlaces;
    return pool.slice(0, 6);
  }, [cleanSeedPlaces, failedImages]);

  const isAdded = (place: Place) =>
    addedIds.includes(place.id) || Boolean(existingTitles?.has(place.name.trim().toLowerCase()));

  const addPlace = (place: Place, chosenDayIndex?: number) => {
    if (isAdded(place)) return;
    const dayIdx = chosenDayIndex ?? targetDay;
    onAdd(place, Math.min(dayIdx, Math.max(0, days.length - 1)));
    setAddedIds(current => [...current, place.id]);
  };

  const markFailed = (id: string) => setFailedImages(current => (current[id] ? current : { ...current, [id]: true }));

  const scrollRail = (direction: -1 | 1) => {
    railRef.current?.scrollBy({ left: direction * 300, behavior: "smooth" });
  };

  const previewPlaceOnMap = (place: Place) => {
    if (!onPreviewOnMap || !isValidLocation(place.location)) return;
    setSelectedPlace(null);
    setActiveNiche(null);
    onPreviewOnMap(place);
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
            Swipe through curated collections. Open any place for full visit guidance, how to get there, rules, and smart day matching.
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
        {(() => {
          const usedCoverUrls = new Set<string>();
          return NICHES.map((niche, idx) => {
            const nicheItems = seededByNiche.get(niche.id) ?? [];
            const realPhotoPlace = nicheItems.find(
              p => isCleanPhotoUrl(p.image) && !failedImages[`niche-${p.id}`] && !usedCoverUrls.has(p.image!),
            );
            const primarySrc =
              realPhotoPlace?.image ||
              (idx === 0 && isCleanPhotoUrl(destinationPhoto) && !usedCoverUrls.has(destinationPhoto)
                ? destinationPhoto
                : niche.fallbackImage);
            if (primarySrc) usedCoverUrls.add(primarySrc);
            const primaryKey = realPhotoPlace ? `niche-${realPhotoPlace.id}` : `niche-primary-${niche.id}`;
            const finalSrc = failedImages[primaryKey] ? niche.fallbackImage : primarySrc;

            return (
              <button
                key={niche.id}
                type="button"
                onClick={() => openNiche(niche.id)}
                className={`group relative aspect-[3/4] w-[220px] shrink-0 snap-start overflow-hidden rounded-2xl bg-gradient-to-br text-left transition-transform duration-300 hover:-translate-y-1 sm:w-[255px] ${niche.gradient}`}
              >
                <img
                  src={finalSrc}
                  alt={niche.label}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => markFailed(primaryKey)}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b1d19]/90 via-[#0b1d19]/28 to-[#0b1d19]/42" />
                <div className="relative flex h-full flex-col justify-between p-5 text-white">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#0b1d19]/42 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                      {nicheItems.length > 0 ? `${nicheItems.length} places` : "Explore"}
                    </span>
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-[#0b1d19]/42 text-white backdrop-blur-sm transition-transform duration-300 group-hover:translate-x-0.5">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display text-2xl leading-tight tracking-[-.03em] sm:text-[26px]">
                      {niche.label}
                    </h3>
                    <p className="mt-1 text-xs text-white/85">{niche.tagline}</p>
                  </div>
                </div>
              </button>
            );
          });
        })()}
      </div>

      {/* Popular highlights */}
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
              Top trending in {cityName}
            </h3>
            <button
              type="button"
              onClick={() => openNiche("attraction")}
              className="text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 hover:decoration-[#17312b]"
            >
              See all
            </button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredPlaces.map(place => {
              const visual = getCategoryVisual(place.category);
              const showPhoto = Boolean(place.image && isCleanPhotoUrl(place.image) && !failedImages[place.id]);
              const added = isAdded(place);
              const desc = cleanDescription(place.description);
              const addr = cleanAddress(place.address, cityName);
              const transfer = buildTransferGuidance(location, place.location);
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
                      <span className="capitalize">{getKindLabel(place)}</span>
                      {transfer && <span>{transfer.distanceLabel} from center</span>}
                    </div>
                    <button type="button" onClick={() => setSelectedPlace(place)} className="mt-1.5 text-left">
                      <h4 className="line-clamp-1 font-display text-xl tracking-[-.025em] text-[#202b28] group-hover:text-[#17312b]">
                        {place.name}
                      </h4>
                    </button>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#52645b]">
                      {desc || `${visual.label} in ${addr}. Open for visit briefing & directions.`}
                    </p>
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#202b28]/8 pt-3.5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedPlace(place)}
                          className="text-xs font-semibold text-[#52645b] hover:text-[#17312b]"
                        >
                          Visit guide
                        </button>
                        {onPreviewOnMap && isValidLocation(place.location) && (
                          <button
                            type="button"
                            onClick={() => previewPlaceOnMap(place)}
                            title="Pin on TripsForge map"
                            aria-label={`Show ${place.name} on map`}
                            className="inline-flex items-center gap-1 rounded-full border border-[#202b28]/14 px-2.5 py-1 text-[11px] font-medium text-[#52645b] transition-colors hover:border-[#17312b] hover:text-[#17312b]"
                          >
                            <MapPin className="h-3 w-3" /> Map
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => addPlace(place)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          added ? "bg-[#e7efe9] text-[#2f5d47]" : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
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
      ) : trendingFallback.isLoading ? (
        <div className="mt-8" aria-busy="true">
          <div className="mb-4 h-7 w-52 animate-pulse rounded bg-[#e8e5dc]" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map(item => (
              <div key={item} className="overflow-hidden rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9]">
                <div className="aspect-[16/10] animate-pulse bg-[#e8e5dc]" />
                <div className="space-y-2 p-4">
                  <div className="h-3 w-20 animate-pulse rounded bg-[#e8e5dc]" />
                  <div className="h-5 w-2/3 animate-pulse rounded bg-[#efeee8]" />
                  <div className="h-3 w-full animate-pulse rounded bg-[#efeee8]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-5">
          <div>
            <h3 className="font-display text-xl text-[#202b28]">Top trending in {cityName}</h3>
            <p className="mt-0.5 text-xs text-[#52645b]">Tap any collection above or refresh to load local highlights.</p>
          </div>
          <button
            type="button"
            onClick={() => void trendingFallback.refetch()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#faf9f6] px-4 py-2 text-xs font-semibold text-[#17312b] hover:border-[#17312b]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh places
          </button>
        </div>
      )}

      {/* Full editorial niche collection overlay — waits for data & photos before reveal */}
      {activeNiche && activeNicheMeta && (
        <div
          className="fixed inset-0 z-[1300] flex flex-col bg-[#faf9f6]"
          role="dialog"
          aria-modal="true"
          aria-label={`${activeNicheMeta.label} in ${cityName}`}
        >
          {!collectionReady && (
            <div
              className="fixed inset-0 z-[1310] flex flex-col overflow-hidden bg-[#0c211d] text-[#faf9f6]"
              aria-live="polite"
              aria-busy="true"
            >
              <img
                src={activeNicheMeta.fallbackImage}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-30"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#0b1f1b]/80 via-[#0c211d]/85 to-[#081714]/96" />

              <div className="relative flex items-center justify-between px-6 py-6 sm:px-10">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/tripsforge-logo-192.png"
                    alt=""
                    className="h-7 w-7 rounded-full object-contain"
                  />
                  <span className="font-display text-lg tracking-[-.02em] text-[#faf9f6]">
                    TripsForge
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNiche(null)}
                  aria-label="Cancel loading collection"
                  className="grid h-9 w-9 place-items-center rounded-full bg-white/12 text-white backdrop-blur hover:bg-white/22"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-6 pb-12 sm:px-10">
                <p className="text-xs font-medium uppercase tracking-[.14em] text-[#e6d5b8]">
                  {cityName} collection
                </p>
                <h2 className="mt-2 font-display text-4xl leading-[1.02] tracking-[-.04em] text-white sm:text-6xl">
                  {activeNicheMeta.label}
                </h2>
                <p className="mt-2.5 text-sm text-white/75">{activeNicheMeta.tagline}</p>

                <div className="mt-8 h-[2px] w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-[#e6d5b8] transition-[width] duration-300 ease-out"
                    style={{ width: `${Math.min(100, Math.max(15, collectionProgress))}%` }}
                  />
                </div>
                <p className="mt-3 text-xs font-medium text-white/70">{collectionStatus}</p>
              </div>
            </div>
          )}

          <header className="sticky top-0 z-10 border-b border-[#202b28]/12 bg-[#faf9f6]">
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
                  <h2 className="truncate font-display text-xl tracking-[-.03em] text-[#202b28] sm:text-2xl">
                    {activeNicheMeta.label} in {cityName}
                  </h2>
                  <p className="text-xs text-[#66766e]">{activeNicheMeta.tagline}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {days.length > 0 && (
                  <div className="flex items-center gap-2 text-xs font-medium text-[#52645b]">
                    <span>Add to</span>
                    <TripsForgePicker
                      compact
                      title="Add places to day"
                      ariaLabel="Target day for adding places"
                      value={String(targetDay)}
                      options={days.map((day, index) => ({
                        value: String(index),
                        label: `Day ${day.day}`,
                        hint: day.title,
                      }))}
                      onChange={val => setTargetDay(Number(val))}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-3.5 text-xs font-semibold text-[#17312b] hover:border-[#17312b]"
                    />
                  </div>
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
                  onClick={() => openNiche(niche.id)}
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

          <div
            className={`flex-1 overflow-y-auto transition-opacity duration-300 ease-out ${
              collectionReady ? "opacity-100" : "opacity-0"
            }`}
          >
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
                      const showPhoto = Boolean(place.image && isCleanPhotoUrl(place.image) && !failedImages[place.id]);
                      const added = isAdded(place);
                      const desc = cleanDescription(place.description);
                      const addr = cleanAddress(place.address, cityName);
                      const transfer = buildTransferGuidance(location, place.location);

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
                                  {getKindLabel(place)}
                                </span>
                                <span className="line-clamp-2 font-display text-xl leading-tight">{place.name}</span>
                              </div>
                            )}
                          </button>

                          <div className="flex flex-1 flex-col p-4">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#66766e]">
                              <span className="capitalize">{getKindLabel(place)}</span>
                              {transfer && <span>{transfer.distanceLabel}</span>}
                            </div>
                            <button type="button" onClick={() => setSelectedPlace(place)} className="mt-1 text-left">
                              <h3 className="line-clamp-1 font-display text-xl tracking-[-.025em] text-[#202b28] group-hover:text-[#17312b]">
                                {place.name}
                              </h3>
                            </button>
                            <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-[#52645b]">
                              {desc || `${visual.label} in ${addr}. Open for visit briefing & tips.`}
                            </p>
                            <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#202b28]/8 pt-3.5">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedPlace(place)}
                                  className="text-xs font-semibold text-[#52645b] hover:text-[#17312b]"
                                >
                                  Visit guide
                                </button>
                                {onPreviewOnMap && isValidLocation(place.location) && (
                                  <button
                                    type="button"
                                    onClick={() => previewPlaceOnMap(place)}
                                    title="Pin on TripsForge map"
                                    aria-label={`Show ${place.name} on map`}
                                    className="inline-flex items-center gap-1 rounded-full border border-[#202b28]/14 px-2.5 py-1 text-[11px] font-medium text-[#52645b] transition-colors hover:border-[#17312b] hover:text-[#17312b]"
                                  >
                                    <MapPin className="h-3 w-3" /> Map
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={added}
                                onClick={() => addPlace(place)}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                  added ? "bg-[#e7efe9] text-[#2f5d47]" : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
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

      {/* Rich native TripsForge Place Intelligence Briefing */}
      {selectedPlace && (
        <PlaceReaderModal
          place={selectedPlace}
          cityName={cityName}
          destinationLocation={location}
          days={days}
          itineraryDays={itineraryDays}
          targetDay={targetDay}
          setTargetDay={setTargetDay}
          added={isAdded(selectedPlace)}
          failedImages={failedImages}
          markFailed={markFailed}
          onAdd={addPlace}
          onPreviewOnMap={onPreviewOnMap ? previewPlaceOnMap : undefined}
          onOpenDirections={enrichedPlace => {
            setDirectionsTarget({
              title: enrichedPlace.name,
              location: enrichedPlace.location,
              address: enrichedPlace.address,
              localName: enrichedPlace.localName,
              localAddress: enrichedPlace.localAddress,
            });
          }}
          onShowDriver={enrichedPlace => {
            setDriverTarget({
              title: enrichedPlace.name,
              localName: enrichedPlace.localName,
              address: enrichedPlace.address,
              localAddress: enrichedPlace.localAddress,
              location: enrichedPlace.location,
            });
          }}
          onClose={() => setSelectedPlace(null)}
        />
      )}

      {/* Embedded in-app route & directions modal (zero Google Maps redirect) */}
      {directionsTarget && (
        <InAppDirectionsModal
          target={directionsTarget}
          cityName={cityName}
          cityCenter={location}
          itineraryDays={itineraryDays}
          currency={currency}
          onLogTransportCost={onLogTransportCost}
          onClose={() => setDirectionsTarget(null)}
        />
      )}

      {/* Taxi-ready pocket card with local script */}
      {driverTarget && (
        <ShowToDriverModal
          target={driverTarget}
          cityName={cityName}
          onClose={() => setDriverTarget(null)}
        />
      )}
    </section>
  );
}
