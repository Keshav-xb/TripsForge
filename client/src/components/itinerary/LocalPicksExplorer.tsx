import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { Link } from "wouter";
import type { AttractionPlace } from "@/components/AttractionDiscovery";
import { formatCurrency } from "@/lib/currency";
import {
  estimateMealPrice,
  estimateStayTiers,
  getDiningCompareLink,
} from "@/lib/diningEstimate";
import { formatOpeningHoursShort } from "@/lib/placeBrief";
import { buildTransferGuidance, type GeoPoint } from "@/lib/placeIntelligence";
import { trpc } from "@/lib/trpc";

export type LocalPicksTab = "eat" | "stay";

export type LocalFocusAnchor = {
  title: string;
  location: GeoPoint;
};

/** Matches the exact response shape returned by api/trpc/[trpc].ts hotels.search */
type HotelOffer = {
  hotelId: string;
  name: string;
  address?: string;
  image?: string;
  rating?: number | null;
  reviewScore?: number | null;
  price?: number | null;
  currency?: string;
  roomName?: string;
  boardType?: string;
  refundable?: boolean;
  rateId?: string;
  supplier?: string;
};

type EatSortMode = "nearest" | "cheapest" | "hours";
type StaySortMode = "price" | "rating" | "refundable";

const stayCountryCodes: Record<string, string> = {
  india: "IN",
  japan: "JP",
  thailand: "TH",
  singapore: "SG",
  malaysia: "MY",
  vietnam: "VN",
  indonesia: "ID",
  philippines: "PH",
  "south korea": "KR",
  korea: "KR",
  china: "CN",
  uae: "AE",
  "united arab emirates": "AE",
  uk: "GB",
  "united kingdom": "GB",
  france: "FR",
  italy: "IT",
  spain: "ES",
  portugal: "PT",
  germany: "DE",
  netherlands: "NL",
  switzerland: "CH",
  austria: "AT",
  greece: "GR",
  usa: "US",
  "united states": "US",
  canada: "CA",
  australia: "AU",
  "new zealand": "NZ",
};

function inferCountryCode(destination: string): string {
  const parts = destination.split(",").map(p => p.trim().toLowerCase()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (stayCountryCodes[parts[i]]) return stayCountryCodes[parts[i]];
  }
  const full = destination.toLowerCase();
  if (/\b(tokyo|kyoto|osaka|hiroshima|nara|fukuoka|sapporo)\b/.test(full)) return "JP";
  if (/\b(jaipur|delhi|mumbai|goa|bengaluru|udaipur|manali|kochi|varanasi|agra)\b/.test(full)) return "IN";
  if (/\b(paris|nice|lyon)\b/.test(full)) return "FR";
  if (/\b(london|edinburgh|manchester)\b/.test(full)) return "GB";
  if (/\b(rome|venice|florence|milan)\b/.test(full)) return "IT";
  if (/\b(barcelona|madrid|seville)\b/.test(full)) return "ES";
  if (/\b(bangkok|phuket|chiang mai|krabi)\b/.test(full)) return "TH";
  if (/\b(new york|san francisco|los angeles|chicago|miami)\b/.test(full)) return "US";
  if (/\b(dubai|abu dhabi)\b/.test(full)) return "AE";
  return "";
}

function getNeighborhoodStayTip(cityName: string): string {
  const lower = cityName.toLowerCase();
  if (lower.includes("osaka")) return "Best bases: Namba for food & nightlife, Umeda for rail connections, or Honmachi for quieter mid-range stays.";
  if (lower.includes("kyoto")) return "Best bases: Kawaramachi/Gion for evening walks, Kyoto Station for Shinkansen access, or Nakagyo for boutique machiya.";
  if (lower.includes("tokyo")) return "Best bases: Shinjuku for transit links, Shibuya for energy, Ueno/Asakusa for value, or Ginza for calm luxury.";
  if (lower.includes("jaipur")) return "Best bases: C-Scheme for cafés & boutique stays, Bani Park for heritage havelis, or near Hawa Mahal for early walks.";
  if (lower.includes("paris")) return "Best bases: Le Marais for central walks, Saint-Germain for classic cafés, or Montmartre for quieter charm.";
  if (lower.includes("london")) return "Best bases: Bloomsbury/Covent Garden for museums, South Bank for river walks, or Paddington for airport trains.";
  if (lower.includes("bangkok")) return "Best bases: Riverside for calm views, Sukhumvit for BTS access, or Old Town for temples & street food.";
  return `Pick a stay close to ${cityName}’s main transit hub or historic center so you spend less time commuting between stops.`;
}

function countNights(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 1;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 1;
  return Math.max(1, Math.round((end - start) / 86_400_000));
}

function formatBoardLabel(boardType?: string): string {
  const upper = (boardType ?? "").toUpperCase();
  if (!upper || upper === "RO" || upper === "ROOM_ONLY") return "Room only";
  if (upper === "BB" || upper.includes("BREAKFAST")) return "Breakfast included";
  if (upper === "HB" || upper.includes("HALF")) return "Half board";
  if (upper === "FB" || upper.includes("FULL")) return "Full board";
  if (upper === "AI" || upper.includes("ALL")) return "All inclusive";
  return boardType ?? "";
}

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
 * Calm, high-legibility Eat & Stay comparison section inside the Itinerary page.
 * Compares nearby restaurants (cuisine, distance, estimated meal prices, hours, menu links)
 * and hotels (live rates mapped cleanly to hotels.search + honest regional stay-tier fallbacks).
 */
export function LocalPicksExplorer({
  cityName,
  fullDestination,
  cityCenter,
  startDate,
  endDate,
  adults,
  childrenCount,
  currency,
  days,
  targetDayIndex,
  existingTitles,
  activeTab,
  onTabChange,
  focusAnchor,
  onClearFocus,
  onAddPlace,
  onPreviewOnMap,
  onShowDriver,
}: {
  cityName: string;
  fullDestination: string;
  cityCenter: GeoPoint;
  startDate: string;
  endDate: string;
  adults: number;
  childrenCount: number;
  currency: string;
  days: Array<{ day: number; title: string }>;
  targetDayIndex: number;
  existingTitles: Set<string>;
  activeTab: LocalPicksTab;
  onTabChange: (tab: LocalPicksTab) => void;
  focusAnchor?: LocalFocusAnchor | null;
  onClearFocus?: () => void;
  onAddPlace: (place: AttractionPlace, dayIndex: number) => void;
  onPreviewOnMap: (place: AttractionPlace) => void;
  onShowDriver: (place: AttractionPlace) => void;
}) {
  const [eatSort, setEatSort] = useState<EatSortMode>("nearest");
  const [selectedCuisine, setSelectedCuisine] = useState<string>("All");
  const [staySort, setStaySort] = useState<StaySortMode>("price");
  const [failedImages, setFailedImages] = useState<Record<string, true>>({});
  const [hotels, setHotels] = useState<HotelOffer[]>([]);
  const [hotelsLoading, setHotelsLoading] = useState(false);
  const [hotelsChecked, setHotelsChecked] = useState(false);

  const searchCenter = focusAnchor && isValidPoint(focusAnchor.location) ? focusAnchor.location : cityCenter;
  const canQuery = isValidPoint(searchCenter);
  const nights = countNights(startDate, endDate);

  const foodQuery = trpc.places.nearby.useQuery(
    {
      lat: searchCenter.lat,
      lng: searchCenter.lng,
      category: "food",
      radius: focusAnchor ? 2500 : 6000,
      destination: cityName || undefined,
    },
    { enabled: canQuery && activeTab === "eat", retry: 1, staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false },
  );

  // Reset hotel search cache if destination or dates change
  useEffect(() => {
    setHotelsChecked(false);
    setHotels([]);
  }, [cityName, startDate, endDate, currency]);

  // Fetch live hotel offers from /api/trpc/hotels.search when the Places to stay tab opens.
  useEffect(() => {
    if (activeTab !== "stay" || hotelsChecked || !cityName || !startDate || !endDate) return;
    const countryCode = inferCountryCode(fullDestination);
    if (!countryCode || endDate <= startDate) {
      setHotelsChecked(true);
      return;
    }
    const controller = new AbortController();
    setHotelsLoading(true);
    const input = JSON.stringify({
      json: {
        cityName,
        countryCode,
        checkin: startDate,
        checkout: endDate,
        adults: Math.max(1, adults),
        children: Math.max(0, childrenCount),
        currency: currency || "USD",
        guestNationality: countryCode === "IN" ? "IN" : "US",
      },
    });
    void fetch(`/api/trpc/hotels.search?input=${encodeURIComponent(input)}`, { signal: controller.signal })
      .then(async res => {
        if (!res.ok) return null;
        const payload = await res.json();
        return (payload?.result?.data?.json?.hotels ?? []) as HotelOffer[];
      })
      .then(list => {
        if (controller.signal.aborted) return;
        setHotels(Array.isArray(list) ? list : []);
        setHotelsChecked(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setHotelsChecked(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setHotelsLoading(false);
      });
    return () => controller.abort();
  }, [activeTab, adults, childrenCount, cityName, currency, endDate, fullDestination, hotelsChecked, startDate]);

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
      }));
  }, [cityName, currency, foodQuery.data?.places, searchCenter]);

  const cuisineOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of enrichedFood) {
      for (const c of item.cuisines) {
        counts.set(c, (counts.get(c) ?? 0) + 1);
      }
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

  const foodRows = useMemo(() => {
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
    return sorted.slice(0, 12);
  }, [eatSort, enrichedFood, selectedCuisine]);

  const sortedHotels = useMemo(() => {
    let list = [...hotels];
    if (staySort === "refundable") {
      list = list.filter(h => h.refundable);
    }
    list.sort((a, b) => {
      if (staySort === "rating") {
        const aScore = a.reviewScore ?? a.rating ?? 0;
        const bScore = b.reviewScore ?? b.rating ?? 0;
        if (bScore !== aScore) return bScore - aScore;
        return (a.price ?? Number.POSITIVE_INFINITY) - (b.price ?? Number.POSITIVE_INFINITY);
      }
      return (a.price ?? Number.POSITIVE_INFINITY) - (b.price ?? Number.POSITIVE_INFINITY);
    });
    return list.slice(0, 10);
  }, [hotels, staySort]);

  const stayTiers = useMemo(() => estimateStayTiers(cityName, currency), [cityName, currency]);

  const bookingUrl = `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(cityName)}${startDate ? `&checkin=${encodeURIComponent(startDate)}` : ""}${endDate ? `&checkout=${encodeURIComponent(endDate)}` : ""}&group_adults=${Math.max(1, adults)}`;
  const agodaUrl = `https://www.agoda.com/search?textToSearch=${encodeURIComponent(cityName)}${startDate ? `&checkIn=${encodeURIComponent(startDate)}` : ""}&los=${nights}&adults=${Math.max(1, adults)}`;
  const inAppHotelsUrl = `/hotels?destination=${encodeURIComponent(fullDestination || cityName)}&checkin=${encodeURIComponent(startDate || "")}&checkout=${encodeURIComponent(endDate || "")}`;

  return (
    <section id="local-picks" className="scroll-mt-24 border-t border-[#202b28]/10 pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl tracking-[-.04em] text-[#17312b] sm:text-4xl">
            Eat &amp; stay in {cityName}
          </h2>
          <p className="mt-2 max-w-2xl text-[15px] leading-6 text-[#40534b]">
            {focusAnchor
              ? `Showing spots near ${focusAnchor.title}.`
              : "Compare nearby restaurants by distance and estimated cost, or browse stays with live rates when available."}
          </p>
        </div>

        {focusAnchor && onClearFocus && (
          <button
            type="button"
            onClick={onClearFocus}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-4 text-[13px] font-semibold text-[#17312b] hover:border-[#17312b]"
          >
            <X className="h-3.5 w-3.5" /> Show all of {cityName}
          </button>
        )}
      </div>

      {/* Clean 2-tab bar — no truncation on mobile */}
      <div
        className="mt-6 grid grid-cols-2 border-b border-[#202b28]/14 sm:inline-grid sm:gap-8"
        role="tablist"
        aria-label="Eat and stay"
      >
        {(
          [
            ["eat", "Where to eat"],
            ["stay", "Places to stay"],
          ] as const
        ).map(([id, label]) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(id)}
              className={`relative pb-3.5 text-center text-[15px] font-semibold transition-colors sm:text-left ${
                active ? "text-[#17312b]" : "text-[#66766e] hover:text-[#17312b]"
              }`}
            >
              {label}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#17312b]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Where to eat — clean comparison rows */}
      {activeTab === "eat" && (
        <div className="mt-6">
          {!canQuery ? (
            <p className="text-[15px] text-[#52645b]">City coordinates are still resolving…</p>
          ) : foodQuery.isLoading ? (
            <div className="divide-y divide-[#202b28]/10" aria-busy="true">
              {[1, 2, 3, 4].map(item => (
                <div key={item} className="space-y-2.5 py-5">
                  <div className="flex justify-between gap-4">
                    <div className="h-5 w-1/2 animate-pulse rounded bg-[#e8e5dc]" />
                    <div className="h-5 w-28 animate-pulse rounded bg-[#e8e5dc]" />
                  </div>
                  <div className="h-4 w-3/4 animate-pulse rounded bg-[#efeee8]" />
                  <div className="h-4 w-2/5 animate-pulse rounded bg-[#efeee8]" />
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
          ) : enrichedFood.length === 0 ? (
            <div className="rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-6 text-[15px] text-[#52645b]">
              No restaurants found right here yet.
              {focusAnchor && onClearFocus && (
                <button
                  type="button"
                  onClick={onClearFocus}
                  className="ml-2 font-semibold text-[#17312b] underline underline-offset-4"
                >
                  Search all of {cityName}
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Sort & cuisine filter controls */}
              <div className="space-y-3 pb-4">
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

                {cuisineOptions.length > 2 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
              </div>

              <ul className="divide-y divide-[#202b28]/12 border-y border-[#202b28]/12">
                {foodRows.map(({ place, transfer, meal, cuisines }) => {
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
                              <h3 className="font-display text-[22px] leading-snug tracking-[-.02em] text-[#17312b]">
                                {place.name}
                              </h3>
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
                              disabled={added}
                              onClick={() => onAddPlace(place, targetDayIndex)}
                              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-colors ${
                                added
                                  ? "bg-[#e7efe9] text-[#2f5d47]"
                                  : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
                              }`}
                            >
                              {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                              {added ? "Added" : `Day ${days[targetDayIndex]?.day ?? 1}`}
                            </button>

                            <button
                              type="button"
                              onClick={() => onPreviewOnMap(place)}
                              className="inline-flex h-9 items-center rounded-full border border-[#202b28]/16 bg-[#fdfcf9] px-3.5 text-[13px] font-semibold text-[#17312b] hover:border-[#17312b]"
                            >
                              Map
                            </button>

                            <button
                              type="button"
                              onClick={() => onShowDriver(place)}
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

              <p className="mt-3 text-[13px] text-[#52645b]">
                Meal ranges are local per-person estimates unless tagged by the venue. Open Menu &amp; prices for current menus.
              </p>
            </>
          )}
        </div>
      )}

      {/* Places to stay — live hotel rates mapped cleanly + honest tier fallbacks */}
      {activeTab === "stay" && (
        <div className="mt-6 space-y-6">
          <p className="border-l-2 border-[#17312b] bg-[#f3f1ea] px-4 py-3.5 text-[15px] leading-6 text-[#34463f]">
            {getNeighborhoodStayTip(cityName)}
          </p>

          {hotelsLoading ? (
            <div className="divide-y divide-[#202b28]/10" aria-busy="true">
              {[1, 2, 3].map(item => (
                <div key={item} className="space-y-2.5 py-5">
                  <div className="flex justify-between gap-4">
                    <div className="h-5 w-1/2 animate-pulse rounded bg-[#e8e5dc]" />
                    <div className="h-5 w-28 animate-pulse rounded bg-[#e8e5dc]" />
                  </div>
                  <div className="h-4 w-3/4 animate-pulse rounded bg-[#efeee8]" />
                  <div className="h-4 w-1/3 animate-pulse rounded bg-[#efeee8]" />
                </div>
              ))}
            </div>
          ) : hotels.length > 0 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-[13px] font-semibold text-[#52645b]">Sort:</span>
                {(
                  [
                    ["price", "Lowest price"],
                    ["rating", "Highest rated"],
                    ["refundable", "Free cancellation"],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setStaySort(mode)}
                    className={`inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold transition-colors ${
                      staySort === mode
                        ? "bg-[#17312b] text-[#faf9f6]"
                        : "border border-[#202b28]/14 bg-[#fdfcf9] text-[#40534b] hover:text-[#17312b]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {sortedHotels.length === 0 ? (
                <div className="rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-5 text-[15px] text-[#40534b]">
                  No free-cancellation rooms returned for these dates.
                  <button
                    type="button"
                    onClick={() => setStaySort("price")}
                    className="ml-2 font-semibold text-[#17312b] underline underline-offset-4"
                  >
                    Show all stays
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#202b28]/12 border-y border-[#202b28]/12">
                  {sortedHotels.map(hotel => {
                    const key = hotel.hotelId || hotel.name;
                    const showPhoto = Boolean(hotel.image && !failedImages[key]);
                    const rateCurrency = hotel.currency || currency;
                    const hasPrice = typeof hotel.price === "number" && hotel.price > 0;
                    const perNight = hasPrice ? Math.round((hotel.price as number) / nights) : null;
                    const starLabel = hotel.rating && hotel.rating >= 1 && hotel.rating <= 5 ? `${Math.round(hotel.rating)}-star` : "";
                    const scoreLabel = hotel.reviewScore && hotel.reviewScore > 5 ? `${hotel.reviewScore.toFixed(1)}/10 guest score` : "";
                    const boardLabel = formatBoardLabel(hotel.boardType);
                    const metaParts = [
                      starLabel,
                      scoreLabel,
                      boardLabel,
                      hotel.refundable ? "Free cancellation" : "",
                    ].filter(Boolean);
                    const hotelBookingUrl = `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${hotel.name} ${cityName}`)}${startDate ? `&checkin=${encodeURIComponent(startDate)}` : ""}${endDate ? `&checkout=${encodeURIComponent(endDate)}` : ""}&group_adults=${Math.max(1, adults)}`;

                    return (
                      <li key={key} className="py-5">
                        <div className="flex flex-col gap-4 sm:flex-row">
                          {showPhoto && (
                            <img
                              src={hotel.image}
                              alt={hotel.name}
                              loading="lazy"
                              onError={() => setFailedImages(curr => ({ ...curr, [key]: true }))}
                              className="h-44 w-full shrink-0 rounded-xl bg-[#e8e5dc] object-cover sm:h-28 sm:w-40"
                            />
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                              <div className="min-w-0">
                                <h3 className="font-display text-[22px] leading-snug tracking-[-.02em] text-[#17312b]">
                                  {hotel.name}
                                </h3>
                                {hotel.address && (
                                  <p className="mt-0.5 text-[14px] text-[#40534b]">{hotel.address}</p>
                                )}
                              </div>

                              <div className="shrink-0 text-left sm:text-right">
                                {hasPrice && perNight ? (
                                  <>
                                    <p className="font-display text-2xl leading-tight tabular-nums text-[#17312b]">
                                      {formatCurrency(perNight, rateCurrency)}
                                      <span className="ml-1 font-sans text-[13px] font-medium text-[#52645b]">
                                        / night
                                      </span>
                                    </p>
                                    <p className="text-[13px] tabular-nums text-[#52645b]">
                                      {formatCurrency(hotel.price as number, rateCurrency)} total · {nights} {nights === 1 ? "night" : "nights"}
                                    </p>
                                  </>
                                ) : (
                                  <p className="text-[15px] font-semibold text-[#17312b]">Check live rate</p>
                                )}
                              </div>
                            </div>

                            {(metaParts.length > 0 || hotel.roomName) && (
                              <p className="mt-2 text-[13px] leading-5 text-[#2f5d47]">
                                {[hotel.roomName, ...metaParts].filter(Boolean).join(" · ")}
                              </p>
                            )}

                            <div className="mt-3.5 flex flex-wrap items-center gap-3">
                              <a
                                href={hotelBookingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#17312b] px-4 text-[13px] font-semibold text-[#faf9f6] hover:bg-[#24483f]"
                              >
                                Check &amp; book
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                              {hotel.supplier && (
                                <span className="text-[13px] text-[#66766e]">
                                  Rate via {hotel.supplier}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            /* Honest regional price-tier guide when live hotel API returns empty */
            <div className="space-y-2">
              <p className="text-[13px] font-semibold text-[#52645b]">
                Typical nightly rates in {cityName} (estimates — tap a provider below for live availability)
              </p>
              <div className="divide-y divide-[#202b28]/12 border-y border-[#202b28]/12">
                {stayTiers.map(tier => (
                  <div
                    key={tier.label}
                    className="flex flex-wrap items-baseline justify-between gap-2 py-4"
                  >
                    <div>
                      <p className="font-display text-xl text-[#17312b]">{tier.label}</p>
                      <p className="mt-0.5 text-[14px] text-[#52645b]">{tier.note}</p>
                    </div>
                    <p className="text-[15px] font-semibold tabular-nums text-[#17312b]">
                      {tier.range}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Clean horizontal booking comparison rows — always available with dates pre-filled */}
          <div className="divide-y divide-[#202b28]/10 border-y border-[#202b28]/10">
            <Link
              href={inAppHotelsUrl}
              className="group flex items-center justify-between gap-4 py-4 transition-colors hover:bg-[#f3f1ea]/70 sm:px-2"
            >
              <div>
                <p className="font-display text-xl text-[#17312b]">Search stays on TripsForge</p>
                <p className="mt-0.5 text-[14px] text-[#40534b]">
                  Live rates for {cityName} · {startDate || "flexible dates"} to {endDate || "flexible"} · {Math.max(1, adults)} guest{adults === 1 ? "" : "s"}
                </p>
              </div>
              <ArrowUpRight className="h-5 w-5 shrink-0 text-[#17312b] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>

            <a
              href={bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-4 py-4 transition-colors hover:bg-[#f3f1ea]/70 sm:px-2"
            >
              <div>
                <p className="font-display text-xl text-[#17312b]">Compare on Booking.com</p>
                <p className="mt-0.5 text-[14px] text-[#40534b]">
                  Hotels, guesthouses &amp; apartments in {cityName} with free-cancellation filters.
                </p>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#52645b] group-hover:text-[#17312b]" />
            </a>

            <a
              href={agodaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-4 py-4 transition-colors hover:bg-[#f3f1ea]/70 sm:px-2"
            >
              <div>
                <p className="font-display text-xl text-[#17312b]">Compare on Agoda</p>
                <p className="mt-0.5 text-[14px] text-[#40534b]">
                  Often strongest member rates for Japan, India &amp; Southeast Asia properties.
                </p>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#52645b] group-hover:text-[#17312b]" />
            </a>
          </div>
          <p className="text-[13px] text-[#52645b]">
            Partner stay links open in a new tab with your destination, dates, and guest count pre-filled.
          </p>
        </div>
      )}
    </section>
  );
}
