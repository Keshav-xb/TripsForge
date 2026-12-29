import { useEffect, useMemo, useRef, useState } from "react";
import { BedDouble, ChevronLeft, ChevronRight, Search, Star } from "lucide-react";
import { Link } from "wouter";
import {
  HotelDetailModal,
  type HotelDetailOffer,
} from "@/components/itinerary/HotelDetailModal";
import {
  cleanRoomName,
  formatGuestScoreLabel,
  sanitizeDisplayAddress,
} from "@/lib/bookingPartners";
import { formatCurrency } from "@/lib/currency";
import { addLocalDays, diffLocalDays, localDateString } from "@/lib/localDate";

const countryCodes: Record<string, string> = {
  india: "IN", japan: "JP", thailand: "TH", singapore: "SG", malaysia: "MY",
  vietnam: "VN", indonesia: "ID", philippines: "PH", "south korea": "KR", korea: "KR",
  china: "CN", uae: "AE", "united arab emirates": "AE", uk: "GB", "united kingdom": "GB",
  france: "FR", italy: "IT", spain: "ES", portugal: "PT", germany: "DE",
  netherlands: "NL", switzerland: "CH", austria: "AT", greece: "GR",
  usa: "US", "united states": "US", canada: "CA", australia: "AU", "new zealand": "NZ",
};

function inferCountryCode(destination: string): string {
  const parts = destination.split(/[·,]/).map(p => p.trim().toLowerCase()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (countryCodes[parts[i]]) return countryCodes[parts[i]];
  }
  const lower = destination.toLowerCase();
  if (/\b(tokyo|kyoto|osaka|hiroshima|nara|fukuoka|sapporo)\b/.test(lower)) return "JP";
  if (/\b(jaipur|delhi|mumbai|goa|bengaluru|udaipur|manali|kochi|varanasi|agra|rishikesh)\b/.test(lower)) return "IN";
  if (/\b(paris|nice|lyon)\b/.test(lower)) return "FR";
  if (/\b(london|edinburgh|manchester)\b/.test(lower)) return "GB";
  if (/\b(rome|venice|florence|milan)\b/.test(lower)) return "IT";
  if (/\b(bangkok|phuket|chiang mai|krabi)\b/.test(lower)) return "TH";
  if (/\b(new york|san francisco|los angeles|chicago|miami)\b/.test(lower)) return "US";
  if (/\b(dubai|abu dhabi)\b/.test(lower)) return "AE";
  return "";
}

export type StayTier = "economy" | "expected" | "comfort";

export type SyncedHotelPricing = {
  medianNightlyPrice: number | null;
  currency: string;
  count: number;
  tier: StayTier;
};

const TIER_LABEL: Record<StayTier, string> = {
  economy: "Budget",
  expected: "Expected",
  comfort: "Comfort",
};

function filterHotelsByTier(list: HotelDetailOffer[], tier: StayTier, nights: number): HotelDetailOffer[] {
  if (list.length <= 2) return list;
  const priced = list
    .filter(h => typeof h.price === "number" && h.price > 0)
    .sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
  const unpriced = list.filter(h => !(typeof h.price === "number" && h.price > 0));
  if (priced.length < 3) {
    return tier === "comfort" ? [...priced].reverse().concat(unpriced) : priced.concat(unpriced);
  }
  const count = priced.length;
  const third = Math.max(2, Math.ceil(count / 3));
  if (tier === "economy") {
    return priced.slice(0, Math.min(count, Math.max(third, 4))).concat(priced.slice(Math.min(count, Math.max(third, 4)))).slice(0, 6);
  }
  if (tier === "comfort") {
    const start = Math.max(0, count - Math.max(third, 4));
    const upper = priced.slice(start).sort((a, b) => {
      const scoreDiff = (b.reviewScore ?? 0) - (a.reviewScore ?? 0);
      if (Math.abs(scoreDiff) > 0.3) return scoreDiff;
      return (b.price ?? 0) - (a.price ?? 0);
    });
    return upper.slice(0, 6);
  }
  // Expected: centered around the median nightly price
  const midStart = Math.max(0, Math.floor((count - Math.min(count, Math.max(third, 4))) / 2));
  const midSlice = priced.slice(midStart, midStart + Math.min(count, Math.max(third, 4)));
  const medianNightly = (midSlice[Math.floor(midSlice.length / 2)]?.price ?? 0) / Math.max(1, nights);
  return [...midSlice].sort((a, b) => {
    const da = Math.abs((a.price ?? 0) / Math.max(1, nights) - medianNightly);
    const db = Math.abs((b.price ?? 0) / Math.max(1, nights) - medianNightly);
    return da - db;
  }).slice(0, 6);
}

/**
 * Unified "Stays" card for Journey Studio — merges the search button right into
 * the header above the horizontal left-to-right hotel slider (zero duplicate blocks).
 */
export function HotelCarouselPreview({
  destination,
  startDate,
  endDate,
  adults = 2,
  childrenCount = 0,
  currency = "INR",
  tier = "expected",
  onTierChange,
  onPricingSync,
}: {
  destination: string;
  startDate?: string;
  endDate?: string;
  adults?: number;
  childrenCount?: number;
  currency?: string;
  tier?: StayTier;
  onTierChange?: (next: StayTier) => void;
  onPricingSync?: (summary: SyncedHotelPricing) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [allHotels, setAllHotels] = useState<HotelDetailOffer[]>([]);
  const [bookingMode, setBookingMode] = useState<"sandbox" | "live">("sandbox");
  const [loading, setLoading] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, true>>({});
  const [selectedHotel, setSelectedHotel] = useState<HotelDetailOffer | null>(null);

  const today = useMemo(() => localDateString(), []);
  const checkin = startDate && startDate >= today ? startDate : addLocalDays(today, 14);
  const checkout = endDate && endDate > checkin ? endDate : addLocalDays(checkin, 2);
  const nights = Math.max(1, diffLocalDays(checkin, checkout));
  const cityName = destination.split(/[·,]/)[0]?.trim() ?? "";

  const hotels = useMemo(
    () => filterHotelsByTier(allHotels, tier, nights),
    [allHotels, tier, nights],
  );

  // Sync displayed tier's median nightly price to parent budget in real time
  useEffect(() => {
    const nightlyPrices = hotels
      .map(h => (typeof h.price === "number" && h.price > 0 ? Math.round(h.price / nights) : null))
      .filter((p): p is number => p !== null)
      .sort((a, b) => a - b);
    const medianNightlyPrice =
      nightlyPrices.length === 0
        ? null
        : nightlyPrices.length % 2 === 1
          ? nightlyPrices[Math.floor(nightlyPrices.length / 2)]
          : Math.round((nightlyPrices[nightlyPrices.length / 2 - 1] + nightlyPrices[nightlyPrices.length / 2]) / 2);
    onPricingSync?.({
      medianNightlyPrice,
      currency: hotels[0]?.currency || currency,
      count: hotels.length,
      tier,
    });
    scrollRef.current?.scrollTo({ left: 0, behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotels, nights, currency, tier]);

  useEffect(() => {
    if (!cityName || cityName.length < 2) {
      setAllHotels([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      const guessed = inferCountryCode(destination);
      const load = async () => {
        let code = guessed;
        if (!code) {
          try {
            const r = await fetch(
              `/api/trpc/location.resolve?input=${encodeURIComponent(JSON.stringify({ json: { query: destination } }))}`,
              { signal: controller.signal },
            );
            if (r.ok) {
              const p = await r.json();
              code = String(p?.result?.data?.json?.countryCode ?? "").toUpperCase();
            }
          } catch { /* ignore */ }
        }
        if (!code || controller.signal.aborted) {
          setAllHotels([]);
          setLoading(false);
          return;
        }
        try {
          const input = JSON.stringify({
            json: {
              cityName,
              countryCode: code,
              checkin,
              checkout,
              adults: Math.max(1, adults),
              children: Math.max(0, childrenCount),
              currency: currency || "INR",
              guestNationality: code === "IN" ? "IN" : "US",
            },
          });
          const res = await fetch(`/api/trpc/hotels.search?input=${encodeURIComponent(input)}`, {
            signal: controller.signal,
          });
          if (!res.ok) return;
          const payload = await res.json();
          const data = payload?.result?.data?.json as { hotels?: HotelDetailOffer[]; bookingMode?: "sandbox" | "live" } | undefined;
          if (!controller.signal.aborted) {
            const list = Array.isArray(data?.hotels) ? data.hotels.slice(0, 18) : [];
            setAllHotels(list);
            if (data?.bookingMode) setBookingMode(data.bookingMode);
          }
        } catch {
          if (!controller.signal.aborted) {
            setAllHotels([]);
          }
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      };
      void load();
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [adults, checkin, checkout, childrenCount, cityName, currency, destination]);

  const guessedCode = inferCountryCode(destination);
  const searchHotelsHref = cityName
    ? `/hotels?destination=${encodeURIComponent(destination)}&checkin=${encodeURIComponent(checkin)}&checkout=${encodeURIComponent(checkout)}&adults=${Math.max(1, adults)}&children=${Math.max(0, childrenCount)}&currency=${encodeURIComponent(currency || "INR")}${guessedCode ? `&countryCode=${guessedCode}` : ""}`
    : "/hotels";

  const scrollBy = (dir: -1 | 1) => {
    scrollRef.current?.scrollBy({ left: dir * 310, behavior: "smooth" });
  };

  return (
    <div className="space-y-5">
      {/* Unified single header — Search hotels button sits right at the top */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-3xl tracking-[-.03em] text-[#18201e]">
            {cityName ? `Stays in ${cityName}` : "Where to stay"}
          </h2>
          <p className="mt-1 text-sm font-medium text-[#4b5552]">
            {cityName
              ? `${checkin} to ${checkout} · ${nights} ${nights === 1 ? "night" : "nights"} · ${Math.max(1, adults)} ${adults === 1 ? "guest" : "guests"}`
              : "Choose a destination above to browse real hotel rates, ratings, and facilities."}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {onTierChange && (
            <div className="inline-flex rounded-lg border border-[#18201e]/14 bg-[#f3f1ec] p-0.5" role="group" aria-label="Stay price tier">
              {(["economy", "expected", "comfort"] as const).map(option => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onTierChange(option)}
                  aria-pressed={tier === option}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors duration-200 ${
                    tier === option
                      ? "bg-[#18201e] text-white"
                      : "text-[#4b5552] hover:text-[#18201e]"
                  }`}
                >
                  {TIER_LABEL[option]}
                </button>
              ))}
            </div>
          )}
          {hotels.length > 0 && (
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                aria-label="Scroll stays left"
                className="grid h-9 w-9 place-items-center rounded-lg border border-[#18201e]/18 bg-[#faf9f6] text-[#18201e] transition hover:border-[#18201e]"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                aria-label="Scroll stays right"
                className="grid h-9 w-9 place-items-center rounded-lg border border-[#18201e]/18 bg-[#faf9f6] text-[#18201e] transition hover:border-[#18201e]"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          )}

          <Link
            href={searchHotelsHref}
            className="inline-flex h-9 min-h-[36px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#18201e] px-4 text-xs font-semibold text-white transition hover:bg-[#2c3834] sm:flex-none"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
            {cityName ? "See all hotels" : "Browse hotels"}
          </Link>
        </div>
      </div>

      {!cityName ? (
        <div className="border-y border-dashed border-[#17312b]/20 py-7 text-center text-sm text-[#52645b]">
          Select your destination above to load available stays and compare rates.
        </div>
      ) : loading ? (
        <div className="flex gap-5 overflow-hidden">
          {[1, 2, 3].map(item => (
            <div key={item} className="w-[276px] shrink-0 space-y-2.5">
              <div className="aspect-[4/3] animate-pulse rounded-xl bg-[#e8e5dc]" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-[#e8e5dc]" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-[#efeee8]" />
              <div className="h-5 w-1/3 animate-pulse rounded bg-[#e8e5dc]" />
            </div>
          ))}
        </div>
      ) : hotels.length === 0 ? (
        <div className="border-y border-[#17312b]/12 py-6 text-sm text-[#52645b]">
          Tap <strong>See all hotels</strong> to search full availability for {cityName}.
        </div>
      ) : (
        <div
          key={tier}
          ref={scrollRef}
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 transition-opacity duration-300 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {hotels.map(hotel => {
            const key = hotel.hotelId || hotel.name;
            const showPhoto = Boolean(hotel.image && !failedImages[key]);
            const perNight = hotel.price ? Math.round(hotel.price / nights) : null;
            const score = hotel.reviewScore && hotel.reviewScore > 5 ? hotel.reviewScore : null;
            const scoreWord = formatGuestScoreLabel(score);
            const stars = hotel.rating && hotel.rating >= 1 && hotel.rating <= 5 ? Math.round(hotel.rating) : 0;
            const room = cleanRoomName(hotel.roomName);
            const addr = sanitizeDisplayAddress(hotel.address);

            return (
              <article
                key={key}
                onClick={() => setSelectedHotel(hotel)}
                className="group flex w-[280px] shrink-0 cursor-pointer snap-start flex-col overflow-hidden rounded-xl border border-[#18201e]/10 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#18201e]/20 hover:shadow-[0_8px_24px_rgba(24,32,30,0.08)] sm:w-[300px]"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#eae7df]">
                  {showPhoto ? (
                    <img
                      src={hotel.image}
                      alt={hotel.name}
                      loading="lazy"
                      onError={() => setFailedImages(curr => ({ ...curr, [key]: true }))}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-[#7a8681]">
                      <BedDouble className="h-8 w-8" strokeWidth={1.5} />
                    </div>
                  )}
                  {score && (
                    <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#18201e]/90 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      <span className="tabular-nums">{score.toFixed(1)}</span>
                      {scoreWord && <span className="font-normal opacity-85">{scoreWord}</span>}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex h-6 items-center justify-between gap-2">
                    {stars > 0 ? (
                      <span className="inline-flex items-center gap-0.5 text-[#a96d2d]" aria-label={`${stars} star hotel`}>
                        {Array.from({ length: stars }).map((_, idx) => (
                          <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </span>
                    ) : <span />}
                    {hotel.refundable ? (
                      <span className="inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-full bg-[#eaf3ee] px-2 text-[11px] font-semibold text-[#1d5438]">
                        Free cancel
                      </span>
                    ) : <span className="h-5" aria-hidden="true" />}
                  </div>
                  <h3 className="mt-1.5 line-clamp-1 font-display text-[19px] leading-snug text-[#18201e] group-hover:underline group-hover:underline-offset-4">
                    {hotel.name}
                  </h3>
                  {(addr || room.title) && (
                    <p className="mt-0.5 line-clamp-1 text-xs font-medium text-[#4b5552]">
                      {addr || room.title}
                    </p>
                  )}

                  <div className="mt-auto pt-3">
                    <div className="flex items-baseline justify-between gap-2 border-t border-[#18201e]/10 pt-3">
                    {perNight ? (
                      <p className="font-display text-xl tabular-nums text-[#18201e]">
                        {formatCurrency(perNight, hotel.currency || currency)}
                        <span className="ml-1 font-sans text-xs font-medium text-[#4b5552]">/ night</span>
                      </p>
                    ) : (
                      <p className="text-xs font-semibold text-[#4b5552]">Check live rate</p>
                    )}
                    <span className="text-xs font-semibold text-[#18201e] underline decoration-[#18201e]/30 underline-offset-4">
                      View stay
                    </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedHotel && (
        <HotelDetailModal
          hotel={selectedHotel}
          cityName={cityName}
          fullDestination={destination}
          startDate={checkin}
          endDate={checkout}
          nights={nights}
          adults={adults}
          currency={currency}
          bookingMode={bookingMode}
          onClose={() => setSelectedHotel(null)}
        />
      )}
    </div>
  );
}
