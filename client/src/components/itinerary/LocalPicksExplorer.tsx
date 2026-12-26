import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BedDouble,
  Check,
  Compass,
  ExternalLink,
  Languages,
  MapPin,
  Plus,
  RefreshCw,
  Star,
  Utensils,
  X,
} from "lucide-react";
import { Link } from "wouter";
import type { AttractionPlace } from "@/components/AttractionDiscovery";
import { formatCurrency } from "@/lib/currency";
import { getCategoryVisual } from "@/lib/destinationFormat";
import { buildTransferGuidance, type GeoPoint } from "@/lib/placeIntelligence";
import { trpc } from "@/lib/trpc";

export type LocalPicksTab = "eat" | "stay" | "do";

export type LocalFocusAnchor = {
  title: string;
  location: GeoPoint;
};

type HotelOffer = {
  hotelId: string;
  name: string;
  address?: string;
  city?: string;
  starRating?: number;
  rating?: number;
  reviewCount?: number;
  image?: string;
  totalRate?: number;
  currency?: string;
  bookingUrl?: string;
};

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

const isValidPoint = (loc?: GeoPoint) =>
  Boolean(loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && (loc.lat !== 0 || loc.lng !== 0));

/**
 * Integrated editorial section inside the Itinerary workspace showing real
 * nearby restaurants, stays (live rates when available + date-prefilled links),
 * and things to do — scoped either to the city center or any chosen itinerary stop.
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
  const [activitySubcat, setActivitySubcat] = useState<"adventure" | "culture" | "nature" | "family">("culture");
  const [failedImages, setFailedImages] = useState<Record<string, true>>({});
  const [hotels, setHotels] = useState<HotelOffer[]>([]);
  const [hotelsLoading, setHotelsLoading] = useState(false);
  const [hotelsChecked, setHotelsChecked] = useState(false);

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
    { enabled: canQuery && activeTab === "eat", retry: 1, staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false },
  );

  const doQuery = trpc.places.nearby.useQuery(
    {
      lat: searchCenter.lat,
      lng: searchCenter.lng,
      category: activitySubcat,
      radius: focusAnchor ? 4000 : 10000,
      destination: cityName || undefined,
    },
    { enabled: canQuery && activeTab === "do", retry: 1, staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false },
  );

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
        setHotels(Array.isArray(list) ? list.slice(0, 6) : []);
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

  const activePlaces = useMemo(() => {
    const raw = (activeTab === "eat" ? foodQuery.data?.places : doQuery.data?.places) ?? [];
    return (raw as AttractionPlace[]).filter(p => p.name?.trim()).slice(0, 9);
  }, [activeTab, doQuery.data?.places, foodQuery.data?.places]);

  const activeLoading = activeTab === "eat" ? foodQuery.isLoading : doQuery.isLoading;
  const activeError = activeTab === "eat" ? foodQuery.isError : doQuery.isError;
  const refetchActive = () => (activeTab === "eat" ? void foodQuery.refetch() : void doQuery.refetch());

  const bookingUrl = `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(cityName)}${startDate ? `&checkin=${encodeURIComponent(startDate)}` : ""}${endDate ? `&checkout=${encodeURIComponent(endDate)}` : ""}&group_adults=${Math.max(1, adults)}`;
  const agodaUrl = `https://www.agoda.com/search?textToSearch=${encodeURIComponent(cityName)}${startDate ? `&checkIn=${encodeURIComponent(startDate)}` : ""}&los=2&adults=${Math.max(1, adults)}`;
  const inAppHotelsUrl = `/hotels?destination=${encodeURIComponent(fullDestination || cityName)}&checkin=${encodeURIComponent(startDate || "")}&checkout=${encodeURIComponent(endDate || "")}`;

  return (
    <section id="local-picks" className="scroll-mt-24 border-t border-[#202b28]/10 pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl tracking-[-.04em] text-[#17312b] sm:text-4xl">
            Eat, stay & do in {cityName}
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-[#52645b]">
            {focusAnchor
              ? `Showing nearby picks around ${focusAnchor.title}.`
              : "Real nearby dining, stays, and activities — tap any spot to pin on the map or add to your day."}
          </p>
        </div>

        {focusAnchor && onClearFocus && (
          <button
            type="button"
            onClick={onClearFocus}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-3.5 text-xs font-semibold text-[#17312b] hover:border-[#17312b]"
          >
            <X className="h-3.5 w-3.5" /> Show all of {cityName}
          </button>
        )}
      </div>

      {/* Editorial underline tabs */}
      <div className="mt-6 flex items-center gap-6 overflow-x-auto border-b border-[#202b28]/12" role="tablist" aria-label="Local picks">
        {(
          [
            ["eat", "Where to eat", Utensils],
            ["stay", "Places to stay", BedDouble],
            ["do", "Things to do", Compass],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(id)}
              className={`relative inline-flex shrink-0 items-center gap-2 pb-3.5 text-sm font-semibold transition-colors ${
                active ? "text-[#17312b]" : "text-[#66766e] hover:text-[#17312b]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#17312b]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Sub-filters for Things to do */}
      {activeTab === "do" && (
        <div className="mt-5 flex flex-wrap gap-2">
          {(
            [
              ["culture", "Arts & culture"],
              ["nature", "Parks & outdoors"],
              ["family", "Family"],
              ["adventure", "Active & outdoors"],
            ] as const
          ).map(([cat, label]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActivitySubcat(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activitySubcat === cat
                  ? "bg-[#17312b] text-[#faf9f6]"
                  : "bg-[#efeee8] text-[#52645b] hover:text-[#17312b]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Eat / Do grids */}
      {(activeTab === "eat" || activeTab === "do") && (
        <div className="mt-6">
          {!canQuery ? (
            <p className="text-sm text-[#52645b]">City coordinates are still resolving…</p>
          ) : activeLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {[1, 2, 3, 4, 5, 6].map(item => (
                <div key={item} className="space-y-2.5">
                  <div className="aspect-[16/10] animate-pulse rounded-xl bg-[#e8e5dc]" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-[#e8e5dc]" />
                  <div className="h-3 w-full animate-pulse rounded bg-[#efeee8]" />
                </div>
              ))}
            </div>
          ) : activeError ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#202b28]/12 bg-[#fdfcf9] p-5">
              <p className="text-sm text-[#52645b]">Couldn’t load nearby spots right now.</p>
              <button
                type="button"
                onClick={refetchActive}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#202b28]/18 px-4 py-2 text-xs font-semibold text-[#17312b]"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          ) : activePlaces.length === 0 ? (
            <div className="rounded-xl border border-[#202b28]/12 bg-[#fdfcf9] p-6 text-sm text-[#52645b]">
              No spots found right here yet. {focusAnchor && onClearFocus ? "Try clearing the stop filter to browse the whole city." : "Try switching categories above."}
            </div>
          ) : (
            <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {activePlaces.map(place => {
                const visual = getCategoryVisual(activeTab === "eat" ? "food" : place.category);
                const showPhoto = Boolean(place.image && !failedImages[place.id]);
                const added = existingTitles.has(place.name.trim().toLowerCase());
                const transfer = buildTransferGuidance(searchCenter, place.location);

                return (
                  <article key={place.id} className="group flex flex-col">
                    <div className={`relative aspect-[16/10] w-full overflow-hidden rounded-xl ${visual.bg}`}>
                      {showPhoto ? (
                        <img
                          src={place.image}
                          alt={place.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() => setFailedImages(curr => ({ ...curr, [place.id]: true }))}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className={`flex h-full flex-col justify-between p-4 ${visual.text}`}>
                          <span className="text-[11px] font-semibold capitalize opacity-75">
                            {(place.kind ?? place.category).replaceAll("_", " ")}
                          </span>
                          <span className="line-clamp-2 font-display text-xl leading-tight">
                            {place.name}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex flex-1 flex-col">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#66766e]">
                        <span className="capitalize">{(place.kind ?? place.category).replaceAll("_", " ")}</span>
                        {transfer && <span className="tabular-nums">{transfer.distanceLabel}</span>}
                      </div>
                      <h3 className="mt-0.5 line-clamp-1 font-display text-xl tracking-[-.02em] text-[#17312b]">
                        {place.name}
                      </h3>
                      {(place.address || place.openingHours) && (
                        <p className="mt-1 line-clamp-1 text-xs text-[#52645b]">
                          {[place.address, place.openingHours].filter(Boolean).join(" · ")}
                        </p>
                      )}

                      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onPreviewOnMap(place)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#52645b] hover:text-[#17312b]"
                          >
                            <MapPin className="h-3.5 w-3.5" /> Map
                          </button>
                          <button
                            type="button"
                            onClick={() => onShowDriver(place)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#52645b] hover:text-[#17312b]"
                          >
                            <Languages className="h-3.5 w-3.5" /> Driver
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={added}
                          onClick={() => onAddPlace(place, targetDayIndex)}
                          className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors ${
                            added
                              ? "bg-[#e7efe9] text-[#2f5d47]"
                              : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
                          }`}
                        >
                          {added ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                          {added ? "Added" : `Day ${days[targetDayIndex]?.day ?? 1}`}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Places to stay tab */}
      {activeTab === "stay" && (
        <div className="mt-6 space-y-6">
          <div className="border-l-2 border-[#17312b] bg-[#f3f1ea] px-4 py-3 text-sm leading-6 text-[#40534b]">
            {getNeighborhoodStayTip(cityName)}
          </div>

          {hotelsLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {[1, 2, 3].map(item => (
                <div key={item} className="space-y-2.5">
                  <div className="aspect-[16/10] animate-pulse rounded-xl bg-[#e8e5dc]" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-[#e8e5dc]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-[#efeee8]" />
                </div>
              ))}
            </div>
          ) : hotels.length > 0 ? (
            <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {hotels.map(hotel => (
                <article key={hotel.hotelId || hotel.name} className="group flex flex-col">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#e8e5dc]">
                    {hotel.image && !failedImages[hotel.hotelId] ? (
                      <img
                        src={hotel.image}
                        alt={hotel.name}
                        loading="lazy"
                        onError={() => setFailedImages(curr => ({ ...curr, [hotel.hotelId]: true }))}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="grid h-full place-items-center text-[#66766e]">
                        <BedDouble className="h-8 w-8" />
                      </div>
                    )}
                    {hotel.starRating && (
                      <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#0c211d]/80 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                        <Star className="h-3 w-3 fill-current" /> {hotel.starRating}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex flex-1 flex-col">
                    <h3 className="line-clamp-1 font-display text-xl text-[#17312b]">{hotel.name}</h3>
                    {hotel.address && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-[#66766e]">{hotel.address}</p>
                    )}
                    <div className="mt-auto flex items-baseline justify-between gap-2 pt-3">
                      <span className="font-display text-xl tabular-nums text-[#17312b]">
                        {hotel.totalRate ? formatCurrency(hotel.totalRate, hotel.currency || currency) : "Check rate"}
                      </span>
                      {hotel.bookingUrl && (
                        <a
                          href={hotel.bookingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#17312b] underline underline-offset-4"
                        >
                          View stay <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : null}

          {/* Clean horizontal stay search rows — always available with dates pre-filled */}
          <div className="divide-y divide-[#202b28]/10 border-y border-[#202b28]/10">
            <Link
              href={inAppHotelsUrl}
              className="group flex items-center justify-between gap-4 py-4 transition-colors hover:bg-[#f3f1ea]/70 sm:px-2"
            >
              <div>
                <p className="font-display text-xl text-[#17312b]">Search stays on TripsForge</p>
                <p className="mt-0.5 text-xs text-[#52645b]">
                  Live rates for {cityName} · {startDate || "flexible dates"} to {endDate || "flexible"} · {Math.max(1, adults)} guest{adults === 1 ? "" : "s"}
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#17312b] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>

            <a
              href={bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-4 py-4 transition-colors hover:bg-[#f3f1ea]/70 sm:px-2"
            >
              <div>
                <p className="font-display text-xl text-[#17312b]">Booking.com</p>
                <p className="mt-0.5 text-xs text-[#52645b]">
                  Hotels, guesthouses & apartments in {cityName} with free-cancellation filters.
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
                <p className="font-display text-xl text-[#17312b]">Agoda</p>
                <p className="mt-0.5 text-xs text-[#52645b]">
                  Often strongest member rates for Japan, India & Southeast Asia properties.
                </p>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#52645b] group-hover:text-[#17312b]" />
            </a>
          </div>
          <p className="text-xs text-[#66766e]">
            Partner stay links open in a new tab with your destination and dates pre-filled.
          </p>
        </div>
      )}
    </section>
  );
}
