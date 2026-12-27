import { useEffect, useMemo, useState } from "react";
import { Check, Star } from "lucide-react";
import { StayPartnerButtons } from "@/components/itinerary/BookingPartnerButtons";
import {
  HotelDetailModal,
  type HotelDetailOffer,
} from "@/components/itinerary/HotelDetailModal";
import {
  buildStayPartnerOptions,
  cleanRoomName,
  formatBoardLabel,
  formatGuestScoreLabel,
  sanitizeDisplayAddress,
} from "@/lib/bookingPartners";
import { formatCurrency } from "@/lib/currency";
import { estimateStayTiers } from "@/lib/diningEstimate";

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
  if (lower.includes("osaka")) return "Best bases: Namba for food & nightlife, Umeda for rail links, or Honmachi/Kitahama for quieter stays.";
  if (lower.includes("kyoto")) return "Best bases: Kawaramachi & Gion for evening walks, Kyoto Station for Shinkansen, or Nakagyo for boutique stays.";
  if (lower.includes("tokyo")) return "Best bases: Shinjuku for transit links, Shibuya for energy, Ueno/Asakusa for value, or Ginza for calm luxury.";
  if (lower.includes("jaipur")) return "Best bases: C-Scheme for cafés & boutique stays, Bani Park for heritage havelis, or near Hawa Mahal for early walks.";
  if (lower.includes("paris")) return "Best bases: Le Marais for central walks, Saint-Germain for classic cafés, or Montmartre for quieter charm.";
  if (lower.includes("london")) return "Best bases: Bloomsbury/Covent Garden for museums, South Bank for river walks, or Paddington for airport trains.";
  if (lower.includes("bangkok")) return "Best bases: Riverside for calm views, Sukhumvit for BTS access, or Old Town for temples & street food.";
  return `Pick a stay close to ${cityName}’s main transit hub or historic center so you spend less time commuting.`;
}

function countNights(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 1;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 1;
  return Math.max(1, Math.round((end - start) / 86_400_000));
}

/**
 * Standalone "Where to stay" editorial section — completely separated from Dining.
 * Never exposes internal supplier/API names. Clicking any stay opens HotelDetailModal
 * with gallery, full description, amenities, in-app directions, and branded booking buttons.
 */
export function StaysSection({
  cityName,
  fullDestination,
  startDate,
  endDate,
  adults,
  childrenCount,
  currency,
  onOpenHotelDirections,
}: {
  cityName: string;
  fullDestination: string;
  startDate: string;
  endDate: string;
  adults: number;
  childrenCount: number;
  currency: string;
  onOpenHotelDirections?: (hotel: HotelDetailOffer) => void;
}) {
  const [staySort, setStaySort] = useState<StaySortMode>("price");
  const [hotels, setHotels] = useState<HotelDetailOffer[]>([]);
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, true>>({});
  const [selectedHotel, setSelectedHotel] = useState<HotelDetailOffer | null>(null);
  const [bookingMode, setBookingMode] = useState<"sandbox" | "live">("sandbox");

  const nights = countNights(startDate, endDate);

  useEffect(() => {
    setChecked(false);
    setHotels([]);
  }, [cityName, startDate, endDate, currency]);

  useEffect(() => {
    if (checked || !cityName || !startDate || !endDate) return;
    const countryCode = inferCountryCode(fullDestination);
    if (!countryCode || endDate <= startDate) {
      setChecked(true);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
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
        return payload?.result?.data?.json as { hotels?: HotelDetailOffer[]; bookingMode?: "sandbox" | "live" } | null;
      })
      .then(data => {
        if (controller.signal.aborted) return;
        const list = data?.hotels ?? [];
        setHotels(Array.isArray(list) ? list : []);
        if (data?.bookingMode) setBookingMode(data.bookingMode);
        setChecked(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setChecked(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [adults, checked, childrenCount, cityName, currency, endDate, fullDestination, startDate]);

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
    return list.slice(0, 6);
  }, [hotels, staySort]);

  const stayTiers = useMemo(() => estimateStayTiers(cityName, currency), [cityName, currency]);

  const cityPartners = useMemo(
    () =>
      buildStayPartnerOptions({
        cityName,
        fullDestination,
        startDate,
        endDate,
        adults,
        nights,
      }),
    [adults, cityName, endDate, fullDestination, nights, startDate],
  );

  return (
    <section id="stays" className="scroll-mt-24 border-t border-[#202b28]/10 pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl tracking-[-.04em] text-[#17312b] sm:text-4xl">
            Where to stay in {cityName}
          </h2>
          <p className="mt-2 max-w-2xl text-[15px] leading-6 text-[#40534b]">
            {getNeighborhoodStayTip(cityName)}
          </p>
        </div>

        {hotels.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["price", "Lowest price"],
                ["rating", "Top rated"],
                ["refundable", "Free cancel"],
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
        )}
      </div>

      <div className="mt-7">
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map(item => (
              <div key={item} className="space-y-3">
                <div className="aspect-[4/3] animate-pulse rounded-2xl bg-[#e8e5dc]" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-[#e8e5dc]" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-[#efeee8]" />
              </div>
            ))}
          </div>
        ) : hotels.length > 0 ? (
          sortedHotels.length === 0 ? (
            <div className="rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-6 text-[15px] text-[#40534b]">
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
            <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {sortedHotels.map(hotel => {
                const key = hotel.hotelId || hotel.name;
                const showPhoto = Boolean(hotel.image && !failedImages[key]);
                const room = cleanRoomName(hotel.roomName);
                const board = formatBoardLabel(hotel.boardType);
                const stars = hotel.rating && hotel.rating >= 1 && hotel.rating <= 5 ? Math.round(hotel.rating) : 0;
                const score = hotel.reviewScore && hotel.reviewScore > 5 ? hotel.reviewScore : null;
                const scoreWord = formatGuestScoreLabel(score);
                const cleanAddress = sanitizeDisplayAddress(hotel.address);
                const rateCurrency = hotel.currency || currency;
                const hasPrice = typeof hotel.price === "number" && hotel.price > 0;
                const perNight = hasPrice ? Math.round((hotel.price as number) / nights) : null;

                return (
                  <article
                    key={key}
                    onClick={() => setSelectedHotel(hotel)}
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9] transition-all hover:border-[#17312b]/35 hover:shadow-[0_14px_34px_rgba(23,49,43,0.08)]"
                  >
                    {showPhoto && (
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#e8e5dc]">
                        <img
                          src={hotel.image}
                          alt={hotel.name}
                          loading="lazy"
                          onError={() => setFailedImages(curr => ({ ...curr, [key]: true }))}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                        {score && (
                          <div className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#0c211d]/85 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                            <span className="tabular-nums">{score.toFixed(1)}</span>
                            {scoreWord && <span className="font-normal opacity-85">{scoreWord}</span>}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-center justify-between gap-2">
                        {stars > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-[#b77b3b]" aria-label={`${stars}-star hotel`}>
                            {Array.from({ length: stars }).map((_, idx) => (
                              <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                            ))}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-[#66766e]">Hotel stay</span>
                        )}
                        {!showPhoto && score && (
                          <span className="rounded-full bg-[#17312b] px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
                            {score.toFixed(1)}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 font-display text-[22px] leading-snug tracking-[-.025em] text-[#17312b] group-hover:underline group-hover:decoration-[#17312b]/30 group-hover:underline-offset-4">
                        {hotel.name}
                      </h3>

                      {cleanAddress && (
                        <p className="mt-1 line-clamp-1 text-[13px] text-[#52645b]">{cleanAddress}</p>
                      )}

                      {room.title && (
                        <p className="mt-2 line-clamp-1 text-[14px] font-medium text-[#202b28]">
                          {room.title}
                        </p>
                      )}

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {board && (
                          <span className="rounded-full bg-[#efeee8] px-2.5 py-0.5 text-[12px] font-medium text-[#34463f]">
                            {board}
                          </span>
                        )}
                        {hotel.refundable && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f0e8] px-2.5 py-0.5 text-[12px] font-medium text-[#245940]">
                            <Check className="h-3 w-3" /> Free cancellation
                          </span>
                        )}
                        {room.smokeLabel === "Non-smoking" && (
                          <span className="rounded-full bg-[#efeee8] px-2.5 py-0.5 text-[12px] text-[#52645b]">
                            Non-smoking
                          </span>
                        )}
                      </div>

                      <div className="mt-auto flex items-end justify-between gap-3 border-t border-[#202b28]/8 pt-4">
                        <div>
                          {hasPrice && perNight ? (
                            <>
                              <p className="font-display text-2xl leading-none tabular-nums text-[#17312b]">
                                {formatCurrency(perNight, rateCurrency)}
                                <span className="ml-1 font-sans text-xs font-medium text-[#52645b]">
                                  / night
                                </span>
                              </p>
                              <p className="mt-1 text-[12px] tabular-nums text-[#52645b]">
                                {formatCurrency(hotel.price as number, rateCurrency)} total · {nights} {nights === 1 ? "night" : "nights"}
                              </p>
                            </>
                          ) : (
                            <p className="text-[14px] font-semibold text-[#17312b]">View live rates</p>
                          )}
                        </div>

                        <span className="inline-flex h-9 shrink-0 items-center rounded-full bg-[#17312b] px-4 text-[13px] font-semibold text-[#faf9f6] transition-colors group-hover:bg-[#24483f]">
                          View stay
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : (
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
        )}
      </div>

      {/* Branded booking partner bar — zero raw redirect text links */}
      <div className="mt-8 space-y-3 rounded-2xl border border-[#202b28]/10 bg-[#f4f2ec]/75 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-display text-xl text-[#17312b]">Compare stays across booking platforms</p>
          <p className="text-[13px] text-[#52645b]">
            {startDate || "Flexible"} to {endDate || "flexible"} · {Math.max(1, adults)} guest{adults === 1 ? "" : "s"}
          </p>
        </div>
        <StayPartnerButtons partners={cityPartners} />
      </div>

      {selectedHotel && (
        <HotelDetailModal
          hotel={selectedHotel}
          cityName={cityName}
          fullDestination={fullDestination}
          startDate={startDate}
          endDate={endDate}
          nights={nights}
          adults={adults}
          currency={currency}
          bookingMode={bookingMode}
          onOpenDirections={onOpenHotelDirections}
          onClose={() => setSelectedHotel(null)}
        />
      )}
    </section>
  );
}
