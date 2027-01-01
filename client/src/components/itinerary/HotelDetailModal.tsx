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
import { HotelBookModal } from "@/components/itinerary/HotelBookModal";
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

function formatCancelDate(raw?: string): string {
  if (!raw?.trim()) return "";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.trim();
  return parsed.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function splitDescriptionBlock(paragraph: string): { heading?: string; body: string } {
  const known = paragraph.match(
    /^((?:Central|Prime|Great|Ideal|Convenient)\s+Location|(?:Cozy|Modern|Comfortable|Spacious|Stylish)\s+Rooms?(?:\s+with\s+[^.]{3,36})?|(?:Helpful|Friendly|Multilingual|Dedicated)(?:\s+[A-Za-z]+){1,4}\s+Staff(?:\s+and\s+[A-Za-z\s]{3,28})?|Dining(?:\s+Options|(?:\s+and|&)\s+[A-Za-z\s]{3,24})?|Wellness(?:\s+and\s+[A-Za-z\s]{3,24})?|Nearby\s+Attractions)\s+([A-Z][\s\S]+)$/,
  );
  if (known) return { heading: known[1].trim(), body: known[2].trim() };
  return { body: paragraph.trim() };
}

/**
 * Flat editorial hotel detail sheet — zero nested rounded boxes, clean white surface,
 * crisp #E4E2DA hairline dividers, main booking partners upward in sequence, and
 * plain-text checklists. Every hotel in live search renders with this flagship UI.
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
  bookingMode,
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

  const [photoIdx, setPhotoIdx] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  const [bookingOpen, setBookingOpen] = useState(false);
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
    const inputParam = encodeURIComponent(JSON.stringify({ json: { hotelId: hotel.hotelId, limit: 15 } }));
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
  const descriptionBlocks = (hotel.description ?? "")
    .split(/\n{2,}/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(splitDescriptionBlock);
  const cancelDate = formatCancelDate(hotel.cancellationDeadline);

  const rawPartners = buildStayPartnerOptions({
    hotelName: hotel.name,
    cityName,
    fullDestination,
    startDate,
    endDate,
    adults,
    nights,
  });

  // Order main booking partners upward in sequence: Booking.com -> Agoda -> Expedia -> others
  const partnerOrder = ["booking", "agoda", "expedia"];
  const orderedPartners = [...rawPartners].sort((a, b) => {
    const ai = partnerOrder.indexOf(a.id);
    const bi = partnerOrder.indexOf(b.id);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  const reviewQuery = encodeURIComponent(`${hotel.name} ${cityName}`);
  const reviewSites = [
    {
      name: "Google Reviews",
      href: `https://www.google.com/search?q=${reviewQuery}+hotel+reviews`,
    },
    {
      name: "TripAdvisor",
      href: `https://www.tripadvisor.com/Search?q=${reviewQuery}`,
    },
    {
      name: "Booking.com",
      href:
        orderedPartners.find(p => p.id === "booking")?.href ??
        `https://www.booking.com/searchresults.html?ss=${reviewQuery}`,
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
        {/* Minimal top bar with real TripsForge logo */}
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
          {/* Full-width photo gallery */}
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
                    {hotel.reviewCount ? <span>({hotel.reviewCount.toLocaleString()} reviews)</span> : null}
                  </span>
                ) : null}

                {stars > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-[#c46f2d]" aria-label={`${stars}-star hotel`}>
                    {Array.from({ length: stars }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </span>
                ) : null}

                {cleanAddress ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    {cleanAddress}
                  </span>
                ) : null}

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

            {/* Compare prices — clean flat horizontal ledger, main partners upward */}
            <div className="border-b border-[#e4e2da] py-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-base font-semibold text-[#171d1b]">Compare prices</h4>
                <span className="text-xs tabular-nums text-[#5c6662]">
                  {nights} {nights === 1 ? "night" : "nights"} · {adults} {adults === 1 ? "guest" : "guests"}
                </span>
              </div>

              <div className="mt-3 divide-y divide-[#e4e2da]">
                {/* TripsForge Direct row */}
                <div className="flex items-center justify-between gap-3 bg-[#f6f5f0]/70 px-2 py-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src="/assets/tripsforge-logo-192.png"
                      alt="TripsForge"
                      className="h-6 w-6 shrink-0 rounded object-contain"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171d1b]">TripsForge Direct</p>
                      <p className="truncate text-xs text-[#5c6662]">
                        {room.title || "Standard room"}
                        {board ? ` · ${board}` : ""}
                        {hotel.refundable ? " · Free cancellation" : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {hasPrice && perNight ? (
                      <div className="text-right tabular-nums">
                        <p className="text-sm font-bold text-[#171d1b]">
                          {formatCurrency(perNight, rateCurrency)}
                          <span className="text-[11px] font-normal text-[#5c6662]">/n</span>
                        </p>
                        <p className="text-[11px] text-[#5c6662]">
                          {formatCurrency(hotel.price as number, rateCurrency)} total
                        </p>
                      </div>
                    ) : null}
                    {hotel.offerId && bookingMode === "live" ? (
                      <button
                        type="button"
                        onClick={() => setBookingOpen(true)}
                        className="h-8 rounded-lg bg-[#163a31] px-3.5 text-xs font-semibold text-white hover:bg-[#0f2922]"
                      >
                        Book
                      </button>
                    ) : (
                      <span className="rounded bg-[#ebf1ee] px-2 py-1 text-[11px] font-medium text-[#1d4d40]">
                        Live rate
                      </span>
                    )}
                  </div>
                </div>

                {/* Ordered partner rows: Booking.com -> Agoda -> Expedia -> others */}
                {orderedPartners.map(partner => (
                  <div key={partner.id} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171d1b]">{partner.name}</p>
                      <p className="truncate text-xs text-[#5c6662]">
                        Check live member rates &amp; availability
                      </p>
                    </div>
                    <a
                      href={partner.href}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#e4e2da] bg-white px-3 text-xs font-semibold text-[#171d1b] transition hover:border-[#163a31] hover:text-[#163a31]"
                    >
                      Check price
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </a>
                  </div>
                ))}
              </div>
            </div>

            {/* Amenities — flat plain-text checklist (no box soup) */}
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

            {/* Policies & stay facts — flat hairline dl */}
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

            {/* About this stay */}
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

            {/* Single unified Guest reviews section (real live reviews + inline source tag next to each review) */}
            <div className="py-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e4e2da] pb-3.5">
                <h4 className="text-base font-semibold text-[#171d1b]">Guest reviews</h4>
                {score ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums text-[#171d1b]">
                    <span className="inline-flex items-center rounded bg-[#163a31] px-1.5 py-0.5 text-white">
                      {score.toFixed(1)}
                    </span>
                    {scoreWord ? <span>{scoreWord}</span> : null}
                    {hotel.reviewCount ? (
                      <span className="font-normal text-[#5c6662]">
                        ({hotel.reviewCount.toLocaleString()} reviews)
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
                    {liveReviews.slice(0, visibleReviewsCount).map(rev => (
                      <article key={rev.id} className="py-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <span className="text-sm font-semibold text-[#171d1b]">
                              {rev.authorName}
                            </span>
                            <span className="inline-flex items-center bg-[#ebf1ee] px-1.5 py-0.5 text-[11px] font-medium text-[#1d4d40]">
                              {rev.source}
                            </span>
                            {rev.travelerType ? (
                              <span className="capitalize text-[#5c6662]">{rev.travelerType}</span>
                            ) : null}
                            {rev.country ? (
                              <span className="text-[#5c6662]">· {rev.country}</span>
                            ) : null}
                            {rev.date ? (
                              <span className="tabular-nums text-[#5c6662]">
                                ·{" "}
                                {new Date(rev.date).toLocaleDateString("en-US", {
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                            ) : null}
                          </div>
                          {rev.score !== null ? (
                            <span className="inline-flex items-center gap-1 rounded bg-[#f6f5f0] px-1.5 py-0.5 text-xs font-semibold tabular-nums text-[#171d1b]">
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
                          <p className="mt-1 text-sm leading-relaxed text-[#1d4d40]">
                            <span className="font-semibold">Liked: </span>
                            <span className="text-[#5c6662]">{rev.pros}</span>
                          </p>
                        ) : null}
                        {rev.cons ? (
                          <p className="mt-1 text-sm leading-relaxed text-[#7f2814]">
                            <span className="font-semibold">Note: </span>
                            <span className="text-[#5c6662]">{rev.cons}</span>
                          </p>
                        ) : null}
                        {rev.body ? (
                          <p className="mt-1 text-sm leading-relaxed text-[#5c6662]">{rev.body}</p>
                        ) : null}
                      </article>
                    ))}
                  </div>

                  {liveReviews.length > visibleReviewsCount ? (
                    <button
                      type="button"
                      onClick={() => setVisibleReviewsCount(c => c + 6)}
                      className="mt-3 h-9 rounded-lg border border-[#e4e2da] bg-white px-4 text-xs font-semibold text-[#171d1b] transition hover:border-[#163a31]"
                    >
                      Load more reviews ({liveReviews.length - visibleReviewsCount} remaining)
                    </button>
                  ) : null}
                </>
              ) : (
                <p className="py-4 text-sm text-[#5c6662]">
                  Individual reviews aren&apos;t available from the live feed for this property yet.
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#e4e2da] pt-3.5 text-xs">
                <span className="text-[#5c6662]">More reviews:</span>
                {reviewSites.map(site => (
                  <a
                    key={site.name}
                    href={site.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#163a31] hover:underline"
                  >
                    {site.name}
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </a>
                ))}
              </div>
            </div>

            {hotel.importantInfo ? (
              <div className="mb-6 border-l-2 border-[#163a31] bg-[#f6f5f0] px-4 py-3 text-xs leading-relaxed text-[#5c6662]">
                <span className="font-semibold text-[#171d1b]">Good to know:</span>{" "}
                {hotel.importantInfo}
              </div>
            ) : null}

            {hotel.location && onOpenDirections ? (
              <div className="pb-6">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDirections(hotel);
                  }}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#e4e2da] bg-white text-xs font-semibold text-[#171d1b] hover:border-[#163a31]"
                >
                  <Navigation className="h-3.5 w-3.5" strokeWidth={1.75} />
                  See directions on TripsForge map
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Clean sticky bottom action bar */}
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
              <p className="text-sm font-semibold text-[#171d1b]">Compare partner prices above</p>
            )}
          </div>
          {hotel.offerId && bookingMode === "live" ? (
            <button
              type="button"
              onClick={() => setBookingOpen(true)}
              className="h-10 shrink-0 rounded-lg bg-[#163a31] px-5 text-sm font-semibold text-white transition hover:bg-[#0f2922]"
            >
              Book now
            </button>
          ) : orderedPartners[0] ? (
            <a
              href={orderedPartners[0].href}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#163a31] px-5 text-sm font-semibold text-white transition hover:bg-[#0f2922]"
            >
              Check on {orderedPartners[0].name}
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
            </a>
          ) : null}
        </div>
      </div>

      {bookingOpen ? (
        <HotelBookModal
          hotel={hotel}
          startDate={startDate}
          endDate={endDate}
          nights={nights}
          adults={adults}
          onClose={() => setBookingOpen(false)}
        />
      ) : null}
    </div>
  );

  return createPortal(modal, document.body);
}
