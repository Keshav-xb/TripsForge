import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Navigation,
  Phone,
  Star,
  X,
} from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import {
  buildStayPartnerOptions,
  cleanRoomName,
  formatBoardLabel,
  formatGuestScoreLabel,
  sanitizeDisplayAddress,
} from "@/lib/bookingPartners";
import type { GeoPoint } from "@/lib/placeIntelligence";

export type HotelDetailOffer = {
  hotelId: string;
  name: string;
  address?: string;
  city?: string;
  country?: string;
  description?: string;
  importantInfo?: string;
  image?: string;
  images?: string[];
  amenities?: string[];
  checkInTime?: string;
  checkInUntil?: string;
  checkOutTime?: string;
  cancellationDeadline?: string;
  phone?: string;
  propertyType?: string;
  chain?: string;
  location?: GeoPoint;
  rating?: number | null;
  reviewScore?: number | null;
  reviewCount?: number | null;
  price?: number | null;
  currency?: string;
  roomName?: string;
  boardType?: string;
  refundable?: boolean;
  offerId?: string;
};

type LiveGuestReview = {
  id: string;
  authorName: string;
  country: string | null;
  travelerType: string | null;
  date: string | null;
  headline: string | null;
  pros: string | null;
  cons: string | null;
  body: string | null;
  score: number | null;
  source: string;
};

function formatCancelDate(raw?: string): string {
  if (!raw?.trim()) return "";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.trim();
  return parsed.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function cleanDescriptionParagraphs(raw?: string): Array<{ heading?: string; body: string }> {
  if (!raw?.trim()) return [];
  const promoRegex =
    /^(don['’]t miss the chance|book your stay|elevate your stay|reserve your room today|experience the magic)/i;
  return raw
    .split(/\n{2,}/)
    .map(p => p.trim())
    .filter(p => p.length > 0 && !promoRegex.test(p))
    .map(paragraph => {
      const cleaned = paragraph
        .replace(/\s*(Don['’]t miss the chance[^.!?]*[.!?]?)/gi, "")
        .replace(/\s*(Book your stay[^.!?]*today[.!?]?)/gi, "")
        .trim();
      const known = cleaned.match(
        /^((?:Central|Prime|Great|Ideal|Convenient)\s+Location|(?:Cozy|Modern|Comfortable|Spacious|Stylish)\s+Rooms?(?:\s+with\s+[^.]{3,36})?|(?:Helpful|Friendly|Multilingual|Dedicated)(?:\s+[A-Za-z]+){1,4}\s+Staff(?:\s+and\s+[A-Za-z\s]{3,28})?|Dining(?:\s+Options|(?:\s+and|&)\s+[A-Za-z\s]{3,24})?|Wellness(?:\s+and\s+[A-Za-z\s]{3,24})?|Nearby\s+Attractions)\s+([A-Z][\s\S]+)$/,
      );
      if (known) return { heading: known[1].trim(), body: known[2].trim() };
      return { body: cleaned };
    })
    .filter(block => block.body.length > 0);
}

/**
 * Clean flat editorial hotel detail sheet:
 * - Zero TripsForge booking button (direct Booking.com / Agoda / Expedia links only)
 * - Clean partner sequence without duplicate rows
 * - Proper Selected room, Amenities, Location & map, Policies, About, and unified Reviews
 */
export function HotelDetailModal({
  hotel,
  cityName,
  fullDestination,
  startDate,
  endDate,
  nights,
  adults,
  currency,
  onOpenDirections,
  onClose,
}: {
  hotel: HotelDetailOffer;
  cityName: string;
  fullDestination: string;
  startDate: string;
  endDate: string;
  nights: number;
  adults: number;
  currency: string;
  bookingMode?: "sandbox" | "live";
  onOpenDirections?: (hotel: HotelDetailOffer) => void;
  onClose: () => void;
}) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  const [showAllFacilities, setShowAllFacilities] = useState(false);
  const [liveReviews, setLiveReviews] = useState<LiveGuestReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [visibleReviewsCount, setVisibleReviewsCount] = useState(6);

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

  useEffect(() => {
    if (!hotel.hotelId) return;
    let active = true;
    setReviewsLoading(true);
    setLiveReviews([]);
    setVisibleReviewsCount(6);
    const inputParam = encodeURIComponent(
      JSON.stringify({ json: { hotelId: hotel.hotelId, limit: 15 } }),
    );
    fetch(`/api/trpc/hotels.reviews?input=${inputParam}`)
      .then(res => (res.ok ? res.json() : null))
      .then((payload: { result?: { data?: { json?: { reviews?: LiveGuestReview[] } } } } | null) => {
        if (!active) return;
        const list = payload?.result?.data?.json?.reviews;
        if (Array.isArray(list)) setLiveReviews(list);
      })
      .catch(() => {
        // Keep empty state cleanly if reviews feed times out
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hotel.hotelId]);

  const gallery = (
    hotel.images && hotel.images.length > 0 ? hotel.images : hotel.image ? [hotel.image] : []
  ).filter(url => url && !failedUrls[url]);
  const activePhoto = gallery[Math.min(photoIdx, Math.max(0, gallery.length - 1))] ?? "";

  const room = cleanRoomName(hotel.roomName);
  const board = formatBoardLabel(hotel.boardType);
  const score = hotel.reviewScore && hotel.reviewScore > 5 ? hotel.reviewScore : null;
  const scoreWord = formatGuestScoreLabel(score);
  const stars = hotel.rating && hotel.rating >= 1 && hotel.rating <= 5 ? Math.round(hotel.rating) : 0;
  const cleanAddress = sanitizeDisplayAddress(hotel.address);
  const rateCurrency = hotel.currency || currency;
  const hasPrice = typeof hotel.price === "number" && hotel.price > 0;
  const perNight = hasPrice ? Math.round((hotel.price as number) / Math.max(1, nights)) : null;

  const facilities = hotel.amenities ?? [];
  const visibleFacilities = showAllFacilities ? facilities : facilities.slice(0, 12);
  const descriptionBlocks = cleanDescriptionParagraphs(hotel.description);
  const cancelDate = formatCancelDate(hotel.cancellationDeadline);

  // Exclude internal "tripsforge" entry completely — show only real booking partners
  const partnerOrder = ["booking", "agoda", "expedia", "hotels"];
  const orderedPartners = buildStayPartnerOptions({
    hotelName: hotel.name,
    cityName,
    fullDestination,
    startDate,
    endDate,
    adults,
    nights,
  })
    .filter(p => p.id !== "tripsforge")
    .sort((a, b) => {
      const ai = partnerOrder.indexOf(a.id);
      const bi = partnerOrder.indexOf(b.id);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });

  const bookingPartner = orderedPartners.find(p => p.id === "booking") ?? orderedPartners[0] ?? null;

  const mapsUrl = hotel.location
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${hotel.location.lat},${hotel.location.lng}`,
      )}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${hotel.name} ${cleanAddress || ""} ${cityName}`,
      )}`;

  const reviewQuery = encodeURIComponent(`${hotel.name} ${cityName}`);
  const reviewSites = [
    { name: "Google Reviews", href: `https://www.google.com/search?q=${reviewQuery}+hotel+reviews` },
    { name: "TripAdvisor", href: `https://www.tripadvisor.com/Search?q=${reviewQuery}` },
    {
      name: "Booking.com",
      href: bookingPartner?.href ?? `https://www.booking.com/searchresults.html?ss=${reviewQuery}`,
    },
  ];

  const checkInText = [hotel.checkInTime, hotel.checkInUntil ? `until ${hotel.checkInUntil}` : ""]
    .filter(Boolean)
    .join(" ");

  const modal = (
    <div
      className="fixed inset-0 z-[1520] flex items-end justify-center bg-[#171d1b]/55 backdrop-blur-[2px] sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hotel-detail-title"
        onClick={event => event.stopPropagation()}
        className="flex h-[94dvh] max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-xl border border-[#e4e2da] bg-white shadow-2xl sm:h-auto sm:max-h-[90dvh] sm:rounded-xl"
        style={{ fontFamily: "var(--font-inter)", color: "#171d1b" }}
      >
        {/* Top bar */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#e4e2da] bg-[#f6f5f0] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <img
              src="/assets/tripsforge-logo-192.png"
              alt="TripsForge"
              className="h-6 w-6 shrink-0 rounded object-contain"
            />
            <span
              className="truncate text-sm font-semibold text-[#171d1b]"
              style={{ fontFamily: "var(--font-playfair)" }}
            >
              TripsForge
            </span>
            {cityName ? (
              <span className="truncate text-xs text-[#5c6662]">/ {cityName}</span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hotel details"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#5c6662] transition hover:bg-[#e4e2da]/60 hover:text-[#171d1b]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Continuous flat editorial reading surface */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white">
          {/* Photo gallery */}
          {activePhoto ? (
            <div className="relative h-56 w-full overflow-hidden bg-[#f6f5f0] sm:h-72">
              <img
                src={activePhoto}
                alt={hotel.name}
                onError={() => setFailedUrls(curr => ({ ...curr, [activePhoto]: true }))}
                className="h-full w-full object-cover"
              />
              {gallery.length > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() => setPhotoIdx(i => (i - 1 + gallery.length) % gallery.length)}
                    className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-[#171d1b]/75 text-white hover:bg-[#171d1b]"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => setPhotoIdx(i => (i + 1) % gallery.length)}
                    className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-[#171d1b]/75 text-white hover:bg-[#171d1b]"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <span className="absolute bottom-3 right-3 rounded bg-[#171d1b]/80 px-2 py-0.5 text-xs font-medium tabular-nums text-white">
                    {Math.min(photoIdx + 1, gallery.length)} / {gallery.length}
                  </span>
                </>
              ) : null}
            </div>
          ) : null}

          <div className="px-5 sm:px-7">
            {/* Property Title & Quick-Facts Bar */}
            <div className="border-b border-[#e4e2da] py-5">
              <h3
                id="hotel-detail-title"
                className="text-2xl font-semibold leading-tight tracking-tight text-[#171d1b] sm:text-3xl"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                {hotel.name}
              </h3>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#5c6662]">
                {score ? (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span className="inline-flex items-center rounded bg-[#163a31] px-1.5 py-0.5 font-semibold text-white">
                      {score.toFixed(1)}
                    </span>
                    {scoreWord ? <span className="font-medium text-[#171d1b]">{scoreWord}</span> : null}
                    {hotel.reviewCount ? (
                      <span>({hotel.reviewCount.toLocaleString()} reviews)</span>
                    ) : null}
                  </span>
                ) : null}

                {stars > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-[#c46f2d]" aria-label={`${stars}-star hotel`}>
                    {Array.from({ length: stars }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </span>
                ) : null}

                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#171d1b] hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  <span>{cleanAddress || cityName}</span>
                </a>

                {checkInText || hotel.checkOutTime ? (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock3 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    {checkInText ? `In ${checkInText}` : ""}
                    {checkInText && hotel.checkOutTime ? " · " : ""}
                    {hotel.checkOutTime ? `Out ${hotel.checkOutTime}` : ""}
                  </span>
                ) : null}

                {hotel.phone ? (
                  <a href={`tel:${hotel.phone}`} className="inline-flex items-center gap-1 tabular-nums hover:underline">
                    <Phone className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    {hotel.phone}
                  </a>
                ) : null}
              </div>
            </div>

            {/* Room summary & cancellation (flat hairline section) */}
            {(room.title || board || hasPrice) ? (
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4e2da] py-5">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c6662]">
                    Room option
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#171d1b]">
                    {room.title || "Standard Room"}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5c6662]">
                    {board || "Room only"}
                    {" · "}
                    {hotel.refundable
                      ? cancelDate
                        ? `Free cancellation until ${cancelDate}`
                        : "Free cancellation"
                      : "Non-refundable or varies by partner"}
                  </p>
                </div>
                {hasPrice && perNight ? (
                  <div className="text-left tabular-nums sm:text-right">
                    <p className="text-xl font-bold leading-none text-[#171d1b]">
                      {formatCurrency(perNight, rateCurrency)}
                      <span className="ml-1 text-xs font-normal text-[#5c6662]">/ night</span>
                    </p>
                    <p className="mt-1 text-xs text-[#5c6662]">
                      {formatCurrency(hotel.price as number, rateCurrency)} total · {nights}{" "}
                      {nights === 1 ? "night" : "nights"}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Compare & book on partners — NO duplicate TripsForge booking buttons */}
            <div className="border-b border-[#e4e2da] py-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-base font-semibold text-[#171d1b]">Book on a partner site</h4>
                <span className="text-xs tabular-nums text-[#5c6662]">
                  {nights} {nights === 1 ? "night" : "nights"} · {adults} {adults === 1 ? "guest" : "guests"}
                </span>
              </div>

              <div className="mt-3 divide-y divide-[#e4e2da]">
                {orderedPartners.map((partner, idx) => {
                  const isPrimary = idx === 0;
                  return (
                    <div
                      key={partner.id}
                      className={`flex items-center justify-between gap-3 py-3.5 ${
                        isPrimary ? "bg-[#f6f5f0]/65 px-2 -mx-2" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#171d1b]">{partner.name}</p>
                        <p className="truncate text-xs text-[#5c6662]">
                          {isPrimary && hasPrice && perNight
                            ? `From ${formatCurrency(perNight, rateCurrency)}/night · Check exact room rate`
                            : "Compare live prices & availability"}
                        </p>
                      </div>
                      <a
                        href={partner.href}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-3.5 text-xs font-semibold transition ${
                          isPrimary
                            ? "bg-[#163a31] text-white hover:bg-[#0f2922]"
                            : "border border-[#e4e2da] bg-white text-[#171d1b] hover:border-[#163a31] hover:text-[#163a31]"
                        }`}
                      >
                        {isPrimary ? "Book" : "Check price"}
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Amenities */}
            {facilities.length > 0 ? (
              <div className="border-b border-[#e4e2da] py-6">
                <h4 className="text-base font-semibold text-[#171d1b]">Amenities</h4>
                <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm text-[#171d1b] sm:grid-cols-2">
                  {visibleFacilities.map(item => (
                    <li key={item} className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[#1d4d40]" strokeWidth={1.75} />
                      <span className="truncate">{item}</span>
                    </li>
                  ))}
                </ul>
                {facilities.length > 12 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllFacilities(v => !v)}
                    className="mt-3 text-xs font-semibold text-[#163a31] hover:underline"
                  >
                    {showAllFacilities ? "Show fewer" : `Show all ${facilities.length} amenities`}
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* Location & map */}
            <div className="border-b border-[#e4e2da] py-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-base font-semibold text-[#171d1b]">Location &amp; directions</h4>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#163a31] hover:underline"
                >
                  Open in Google Maps
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </a>
              </div>
              <p className="mt-2 text-sm text-[#171d1b]">
                {cleanAddress || `${hotel.name}, ${cityName}`}
              </p>
              {hotel.location ? (
                <p className="mt-1 text-xs tabular-nums text-[#5c6662]">
                  Coordinates: {hotel.location.lat.toFixed(5)}, {hotel.location.lng.toFixed(5)}
                </p>
              ) : null}
              {hotel.location && onOpenDirections ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDirections(hotel);
                  }}
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e4e2da] bg-white px-3.5 text-xs font-semibold text-[#171d1b] hover:border-[#163a31]"
                >
                  <Navigation className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Directions on TripsForge map
                </button>
              ) : null}
            </div>

            {/* Policies & stay details */}
            <div className="border-b border-[#e4e2da] py-6">
              <h4 className="text-base font-semibold text-[#171d1b]">Policies &amp; stay details</h4>
              <dl className="mt-3 divide-y divide-[#e4e2da] text-sm">
                {checkInText ? (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#5c6662]">Check-in</dt>
                    <dd className="font-medium tabular-nums text-[#171d1b]">{checkInText}</dd>
                  </div>
                ) : null}
                {hotel.checkOutTime ? (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#5c6662]">Check-out</dt>
                    <dd className="font-medium tabular-nums text-[#171d1b]">{hotel.checkOutTime}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#5c6662]">Cancellation</dt>
                  <dd className="text-right font-medium text-[#171d1b]">
                    {hotel.refundable
                      ? cancelDate
                        ? `Free until ${cancelDate}`
                        : "Free cancellation included"
                      : "Non-refundable or varies by partner"}
                  </dd>
                </div>
                {hotel.propertyType ? (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#5c6662]">Property type</dt>
                    <dd className="font-medium text-[#171d1b]">{hotel.propertyType}</dd>
                  </div>
                ) : null}
                {hotel.phone ? (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#5c6662]">Property phone</dt>
                    <dd className="font-medium tabular-nums text-[#171d1b]">
                      <a href={`tel:${hotel.phone}`} className="hover:underline">
                        {hotel.phone}
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {/* About this stay (promo filler stripped) */}
            {descriptionBlocks.length > 0 ? (
              <div className="border-b border-[#e4e2da] py-6">
                <h4 className="text-base font-semibold text-[#171d1b]">About this stay</h4>
                <div className="mt-3 space-y-3">
                  {descriptionBlocks.map((block, idx) => (
                    <div key={idx}>
                      {block.heading ? (
                        <h5 className="text-sm font-semibold text-[#171d1b]">{block.heading}</h5>
                      ) : null}
                      <p className="mt-0.5 text-sm leading-relaxed text-[#5c6662]">{block.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Single unified Guest reviews section — clean formatting, score pinned top-right */}
            <div className="py-6">
              <div className="flex items-center justify-between gap-3 border-b border-[#e4e2da] pb-3.5">
                <h4 className="text-base font-semibold text-[#171d1b]">Guest reviews</h4>
                {score ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums text-[#171d1b]">
                    <span className="inline-flex items-center rounded bg-[#163a31] px-1.5 py-0.5 text-white">
                      {score.toFixed(1)}
                    </span>
                    {scoreWord ? <span>{scoreWord}</span> : null}
                    {hotel.reviewCount ? (
                      <span className="font-normal text-[#5c6662]">
                        ({hotel.reviewCount.toLocaleString()})
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </div>

              {reviewsLoading ? (
                <p className="py-5 text-sm text-[#5c6662]">Loading guest reviews…</p>
              ) : liveReviews.length > 0 ? (
                <>
                  <div className="divide-y divide-[#e4e2da]">
                    {liveReviews.slice(0, visibleReviewsCount).map(rev => {
                      const metaParts = [
                        rev.travelerType,
                        rev.country,
                        rev.date
                          ? new Date(rev.date).toLocaleDateString("en-US", {
                              month: "short",
                              year: "numeric",
                            })
                          : null,
                      ].filter(Boolean);

                      return (
                        <article key={rev.id} className="py-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-[#171d1b]">
                                  {rev.authorName}
                                </span>
                                {rev.source && rev.source !== "Verified stay" ? (
                                  <span className="bg-[#ebf1ee] px-1.5 py-0.5 text-[11px] font-medium text-[#1d4d40]">
                                    {rev.source}
                                  </span>
                                ) : null}
                              </div>
                              {metaParts.length > 0 ? (
                                <p className="mt-0.5 text-xs tabular-nums text-[#5c6662]">
                                  {metaParts.join(" · ")}
                                </p>
                              ) : null}
                            </div>

                            {rev.score !== null ? (
                              <span className="shrink-0 rounded bg-[#f6f5f0] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#171d1b]">
                                {rev.score.toFixed(1)}
                              </span>
                            ) : null}
                          </div>

                          {rev.headline ? (
                            <h5 className="mt-2 text-sm font-semibold text-[#171d1b]">
                              {rev.headline}
                            </h5>
                          ) : null}
                          {rev.pros ? (
                            <p className="mt-1.5 text-sm leading-relaxed text-[#5c6662]">
                              <span className="font-semibold text-[#1d4d40]">Liked: </span>
                              {rev.pros}
                            </p>
                          ) : null}
                          {rev.cons ? (
                            <p className="mt-1 text-sm leading-relaxed text-[#5c6662]">
                              <span className="font-semibold text-[#7f2814]">Could improve: </span>
                              {rev.cons}
                            </p>
                          ) : null}
                          {rev.body ? (
                            <p className="mt-1.5 text-sm leading-relaxed text-[#5c6662]">
                              {rev.body}
                            </p>
                          ) : null}
                        </article>
                      );
                    })}
                  </div>

                  {liveReviews.length > visibleReviewsCount ? (
                    <button
                      type="button"
                      onClick={() => setVisibleReviewsCount(c => c + 6)}
                      className="mt-3 h-9 w-full rounded-lg border border-[#e4e2da] bg-white px-4 text-xs font-semibold text-[#171d1b] transition hover:border-[#163a31] sm:w-auto"
                    >
                      Show more reviews ({liveReviews.length - visibleReviewsCount} remaining)
                    </button>
                  ) : null}
                </>
              ) : (
                <p className="py-4 text-sm text-[#5c6662]">
                  Individual reviews aren&apos;t available for this property yet.
                </p>
              )}

              {/* Clean bordered buttons for reading more reviews externally */}
              <div className="mt-5 border-t border-[#e4e2da] pt-4">
                <p className="mb-2.5 text-xs font-medium text-[#5c6662]">Read more guest reviews on</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {reviewSites.map(site => (
                    <a
                      key={site.name}
                      href={site.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[#e4e2da] bg-white px-3 text-xs font-semibold text-[#171d1b] transition hover:border-[#163a31] hover:text-[#163a31]"
                    >
                      {site.name}
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {hotel.importantInfo ? (
              <div className="mb-6 border-l-2 border-[#163a31] bg-[#f6f5f0] px-4 py-3 text-xs leading-relaxed text-[#5c6662]">
                <span className="font-semibold text-[#171d1b]">Good to know:</span>{" "}
                {hotel.importantInfo}
              </div>
            ) : null}
          </div>
        </div>

        {/* Sticky bottom bar linking directly to Booking.com */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#e4e2da] bg-white px-5 py-3.5 sm:px-7">
          <div className="min-w-0 tabular-nums">
            {hasPrice && perNight ? (
              <>
                <p className="text-lg font-bold leading-none text-[#171d1b]">
                  {formatCurrency(perNight, rateCurrency)}
                  <span className="ml-1 text-xs font-normal text-[#5c6662]">/ night</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#5c6662]">
                  {formatCurrency(hotel.price as number, rateCurrency)} total · {nights}{" "}
                  {nights === 1 ? "night" : "nights"}
                </p>
              </>
            ) : (
              <p className="text-sm font-semibold text-[#171d1b]">Check live prices</p>
            )}
          </div>
          {bookingPartner ? (
            <a
              href={bookingPartner.href}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#163a31] px-5 text-sm font-semibold text-white transition hover:bg-[#0f2922]"
            >
              Book on {bookingPartner.name}
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
