import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Accessibility,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coffee,
  Dumbbell,
  MapPin,
  Navigation,
  PawPrint,
  Plane,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Star,
  Utensils,
  Waves,
  Wifi,
  Wine,
  X,
} from "lucide-react";
import { StayPartnerButtons } from "@/components/itinerary/BookingPartnerButtons";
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

function getFacilityIcon(name: string) {
  const lower = name.toLowerCase();
  if (/wi-?fi|internet|wireless/.test(lower)) return Wifi;
  if (/park|garage|valet/.test(lower)) return Car;
  if (/breakfast|coffee|tea|cafe/.test(lower)) return Coffee;
  if (/restaurant|dining|room service/.test(lower)) return Utensils;
  if (/bar|lounge|pub/.test(lower)) return Wine;
  if (/pool|swim|hot tub|jacuzzi/.test(lower)) return Waves;
  if (/gym|fitness|workout/.test(lower)) return Dumbbell;
  if (/spa|sauna|massage|wellness/.test(lower)) return Sparkles;
  if (/shuttle|airport/.test(lower)) return Plane;
  if (/air condition|a\/c|climate|heating/.test(lower)) return Snowflake;
  if (/24|front desk|reception|concierge|luggage/.test(lower)) return Clock3;
  if (/pet|dog|cat/.test(lower)) return PawPrint;
  if (/access|wheelchair|disabled/.test(lower)) return Accessibility;
  if (/safe|security/.test(lower)) return ShieldCheck;
  return Check;
}

function formatCancelDate(raw?: string): string {
  if (!raw?.trim()) return "";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.trim();
  return parsed.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Separates concatenated heading phrases from raw hotel descriptions into crisp heading + body pairs. */
function splitDescriptionBlock(paragraph: string): { heading?: string; body: string } {
  const known = paragraph.match(
    /^((?:Central|Prime|Great|Ideal|Convenient)\s+Location|(?:Cozy|Modern|Comfortable|Spacious|Stylish)\s+Rooms?(?:\s+with\s+[^.]{3,36})?|(?:Helpful|Friendly|Multilingual|Dedicated)(?:\s+[A-Za-z]+){1,4}\s+Staff(?:\s+and\s+[A-Za-z\s]{3,28})?|Dining(?:\s+Options|(?:\s+and|&)\s+[A-Za-z\s]{3,24})?|Wellness(?:\s+and\s+[A-Za-z\s]{3,24})?|Nearby\s+Attractions)\s+([A-Z][\s\S]+)$/,
  );
  if (known) return { heading: known[1].trim(), body: known[2].trim() };
  return { body: paragraph.trim() };
}

/**
 * Rich, calm editorial detail drawer for a hotel stay — presents real rates,
 * categorized facilities & services, policies, room info, multi-photo gallery,
 * verified guest review links, and structured brand-logo partner comparison rows.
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
  const [photoIdx, setPhotoIdx] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  const [bookingOpen, setBookingOpen] = useState(false);
  const [showAllFacilities, setShowAllFacilities] = useState(false);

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

  const gallery = (hotel.images && hotel.images.length > 0 ? hotel.images : hotel.image ? [hotel.image] : [])
    .filter(url => url && !failedUrls[url]);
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
  const visibleFacilities = showAllFacilities ? facilities : facilities.slice(0, 8);
  const descriptionBlocks = (hotel.description ?? "")
    .split(/\n{2,}/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(splitDescriptionBlock);
  const cancelDate = formatCancelDate(hotel.cancellationDeadline);

  const partners = buildStayPartnerOptions({
    hotelName: hotel.name,
    cityName,
    fullDestination,
    startDate,
    endDate,
    adults,
    nights,
  });

  const reviewQuery = encodeURIComponent(`${hotel.name} ${cityName}`);
  const reviewSites = [
    { name: "Google Reviews", note: "Verified guest photos & ratings", href: `https://www.google.com/search?q=${reviewQuery}+hotel+reviews` },
    { name: "TripAdvisor", note: "Detailed traveler reviews", href: `https://www.tripadvisor.com/Search?q=${reviewQuery}` },
    { name: "Booking.com", note: "Confirmed-stay guest scores", href: partners.find(p => p.id === "booking")?.href ?? `https://www.booking.com/searchresults.html?ss=${reviewQuery}` },
  ];

  const checkInText = [hotel.checkInTime, hotel.checkInUntil ? `until ${hotel.checkInUntil}` : ""]
    .filter(Boolean)
    .join(" ");

  const modal = (
    <div
      className="fixed inset-0 z-[1520] flex items-end justify-center bg-[#0c211d]/60 backdrop-blur-[2px] sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hotel-detail-title"
        onClick={event => event.stopPropagation()}
        className="flex h-[92dvh] max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#faf9f6] shadow-2xl sm:h-auto sm:rounded-3xl"
      >
        {/* Top image gallery — fixed height so body never scrolls underneath */}
        <div className="relative h-52 w-full shrink-0 overflow-hidden bg-[#17312b] sm:h-64">
          {activePhoto ? (
            <>
              <img
                src={activePhoto}
                alt={hotel.name}
                onError={() => setFailedUrls(curr => ({ ...curr, [activePhoto]: true }))}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 to-transparent" />
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() => setPhotoIdx(i => (i - 1 + gallery.length) % gallery.length)}
                    className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => setPhotoIdx(i => (i + 1) % gallery.length)}
                    className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-medium text-white">
                    {Math.min(photoIdx + 1, gallery.length)} / {gallery.length}
                  </span>
                </>
              )}
            </>
          ) : (
            <div className="h-full w-full bg-[#17312b]" />
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close hotel details"
            className="absolute right-3.5 top-3.5 grid h-9 w-9 place-items-center rounded-full bg-[#faf9f6]/95 text-[#17312b] shadow-md hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable content — min-h-0 prevents flex clipping on mobile */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pb-8 pt-6 sm:px-7">
          {/* Header & ratings */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#202b28]/10 pb-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {stars > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[#b77b3b]" aria-label={`${stars}-star hotel`}>
                    {Array.from({ length: stars }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </span>
                )}
                {score && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#17312b] px-2.5 py-0.5 text-xs font-semibold text-[#faf9f6]">
                    <span className="tabular-nums">{score.toFixed(1)}</span>
                    {scoreWord && <span className="font-normal opacity-85">{scoreWord}</span>}
                    {hotel.reviewCount ? (
                      <span className="font-normal opacity-75">· {hotel.reviewCount.toLocaleString()} reviews</span>
                    ) : null}
                  </span>
                )}
              </div>

              <h3
                id="hotel-detail-title"
                className="mt-2 font-display text-2xl leading-tight tracking-[-.03em] text-[#17312b] sm:text-3xl"
              >
                {hotel.name}
              </h3>

              {cleanAddress && (
                <p className="mt-1.5 flex items-start gap-1.5 text-[14px] leading-5 text-[#40534b]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#66766e]" />
                  <span>
                    {cleanAddress}
                    {hotel.city && !cleanAddress.toLowerCase().includes(hotel.city.toLowerCase())
                      ? `, ${hotel.city}`
                      : ""}
                  </span>
                </p>
              )}
            </div>

            {hasPrice && perNight && (
              <div className="shrink-0 rounded-2xl bg-[#f1efe8] px-4 py-3 text-left sm:text-right">
                <p className="font-display text-2xl leading-none tabular-nums text-[#17312b]">
                  {formatCurrency(perNight, rateCurrency)}
                  <span className="ml-1 font-sans text-xs font-medium text-[#52645b]">/ night</span>
                </p>
                <p className="mt-1 text-xs tabular-nums text-[#52645b]">
                  {formatCurrency(hotel.price as number, rateCurrency)} total · {nights} {nights === 1 ? "night" : "nights"}
                </p>
              </div>
            )}
          </div>

          {/* Primary booking & partner comparison table — right at the top with verified rate summary */}
          <div className="space-y-3">
            {hotel.offerId && bookingMode === "live" && (
              <button
                type="button"
                onClick={() => setBookingOpen(true)}
                className="inline-flex h-12 min-h-[48px] w-full items-center justify-center rounded-full bg-[#17312b] text-sm font-semibold text-[#faf9f6] shadow-md transition hover:bg-[#23483f]"
              >
                Book now on TripsForge
                {perNight ? ` · ${formatCurrency(perNight, rateCurrency)} / night` : ""}
              </button>
            )}

            <div>
              <h4 className="font-display text-xl text-[#17312b]">Compare prices</h4>
              <p className="mt-1 text-[13px] text-[#52645b]">
                {nights} {nights === 1 ? "night" : "nights"} · {adults} {adults === 1 ? "guest" : "guests"}. Partner links open {hotel.name} directly to check member rates.
              </p>
            </div>

            <StayPartnerButtons
              partners={partners}
              hideInternal
              verifiedRateLabel={perNight ? `${formatCurrency(perNight, rateCurrency)} / night` : undefined}
            />
          </div>

          {/* Selected room option */}
          {(room.title || board || hotel.refundable || room.smokeLabel || room.notes.length > 0) && (
            <div className="rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9] p-4">
              <p className="text-[12px] font-semibold text-[#66766e]">Selected room</p>
              {room.title && (
                <p className="mt-1 text-[16px] font-semibold text-[#17312b]">{room.title}</p>
              )}
              <div className="mt-2.5 flex flex-wrap gap-2">
                {board && (
                  <span className="inline-flex items-center rounded-full bg-[#efeee8] px-3 py-1 text-[13px] font-medium text-[#202b28]">
                    {board}
                  </span>
                )}
                {hotel.refundable ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f0e8] px-3 py-1 text-[13px] font-medium text-[#245940]">
                    <Check className="h-3.5 w-3.5" /> Free cancellation{cancelDate ? ` until ${cancelDate}` : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-[#f4f1ea] px-3 py-1 text-[13px] text-[#52645b]">
                    Check cancellation terms
                  </span>
                )}
                {room.smokeLabel && (
                  <span className="inline-flex items-center rounded-full bg-[#efeee8] px-3 py-1 text-[13px] font-medium text-[#40534b]">
                    {room.smokeLabel}
                  </span>
                )}
                {room.notes.map(note => (
                  <span
                    key={note}
                    className="inline-flex items-center rounded-full bg-[#efeee8] px-3 py-1 text-[13px] text-[#52645b]"
                  >
                    {note}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Booking.com-style Top Facilities & Services grid */}
          {facilities.length > 0 && (
            <div>
              <h4 className="font-display text-xl text-[#17312b]">Facilities &amp; services</h4>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-2">
                {visibleFacilities.map(item => {
                  const Icon = getFacilityIcon(item);
                  return (
                    <div
                      key={item}
                      className="flex items-center gap-2.5 rounded-xl border border-[#202b28]/10 bg-[#fdfcf9] px-3 py-2.5 text-[13px] font-medium text-[#202b28]"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[#245940]" />
                      <span className="truncate">{item}</span>
                    </div>
                  );
                })}
              </div>
              {facilities.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllFacilities(v => !v)}
                  className="mt-3 text-[13px] font-semibold text-[#17312b] underline underline-offset-4 hover:text-[#245940]"
                >
                  {showAllFacilities ? "Show fewer facilities" : `Show all ${facilities.length} facilities`}
                </button>
              )}
            </div>
          )}

          {/* Property policies & check-in/out table */}
          {(checkInText || hotel.checkOutTime || hotel.phone || hotel.propertyType || hotel.chain) && (
            <div className="rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9] p-4">
              <h4 className="font-display text-lg text-[#17312b]">Stay details &amp; policies</h4>
              <dl className="mt-3 divide-y divide-[#202b28]/8 text-[14px]">
                {checkInText && (
                  <div className="flex justify-between gap-4 py-2">
                    <dt className="text-[#52645b]">Check-in</dt>
                    <dd className="text-right font-semibold text-[#17312b]">{checkInText}</dd>
                  </div>
                )}
                {hotel.checkOutTime && (
                  <div className="flex justify-between gap-4 py-2">
                    <dt className="text-[#52645b]">Check-out</dt>
                    <dd className="text-right font-semibold text-[#17312b]">{hotel.checkOutTime}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-[#52645b]">Cancellation</dt>
                  <dd className="text-right font-medium text-[#17312b]">
                    {hotel.refundable
                      ? cancelDate
                        ? `Free until ${cancelDate}`
                        : "Free cancellation included"
                      : "Non-refundable or varies by partner"}
                  </dd>
                </div>
                {hotel.propertyType && (
                  <div className="flex justify-between gap-4 py-2">
                    <dt className="text-[#52645b]">Property type</dt>
                    <dd className="text-right font-medium text-[#17312b]">{hotel.propertyType}</dd>
                  </div>
                )}
                {hotel.phone && (
                  <div className="flex justify-between gap-4 py-2">
                    <dt className="text-[#52645b]">Property phone</dt>
                    <dd className="text-right tabular-nums text-[#17312b]">{hotel.phone}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {/* Formatted multi-paragraph property overview */}
          {descriptionBlocks.length > 0 && (
            <div>
              <h4 className="font-display text-xl text-[#17312b]">About this stay</h4>
              <div className="mt-3 space-y-4">
                {descriptionBlocks.map((block, idx) => (
                  <div key={idx}>
                    {block.heading && (
                      <h5 className="text-[14px] font-semibold text-[#17312b]">{block.heading}</h5>
                    )}
                    <p className="mt-1 text-[14px] leading-7 text-[#3f5249]">{block.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Guest reviews across verified sites (clearly attributed, zero fabricated quotes) */}
          <div className="border-t border-[#17312b]/10 pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-display text-xl text-[#17312b]">Guest reviews</h4>
              {score && (
                <span className="text-sm font-semibold tabular-nums text-[#17312b]">
                  {score.toFixed(1)} / 10{scoreWord ? ` · ${scoreWord}` : ""}
                  {hotel.reviewCount ? ` (${hotel.reviewCount.toLocaleString()})` : ""}
                </span>
              )}
            </div>
            <p className="mt-1 text-[13px] text-[#52645b]">
              Read verified traveler reviews and real guest photos directly on each review platform.
            </p>
            <div className="mt-3 divide-y divide-[#17312b]/10 overflow-hidden rounded-2xl border border-[#17312b]/12 bg-white">
              {reviewSites.map(site => (
                <a
                  key={site.name}
                  href={site.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 transition hover:bg-[#f6f4ee]"
                >
                  <div>
                    <p className="text-[14px] font-semibold text-[#17312b]">{site.name}</p>
                    <p className="text-[12px] text-[#52645b]">{site.note}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[#17312b]">
                    Read <ChevronRight className="h-4 w-4 text-[#66766e] transition group-hover:translate-x-0.5" />
                  </span>
                </a>
              ))}
            </div>
          </div>

          {/* Good to know / important notices */}
          {hotel.importantInfo && (
            <div className="rounded-2xl border-l-2 border-[#17312b] bg-[#f3f1ea] px-4 py-3.5 text-[14px] leading-6 text-[#34463f]">
              <p className="font-semibold text-[#17312b]">Good to know</p>
              <p className="mt-1">{hotel.importantInfo}</p>
            </div>
          )}

          {/* In-app route shortcut */}
          {hotel.location && onOpenDirections && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDirections(hotel);
              }}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#17312b]/25 bg-[#fdfcf9] text-sm font-semibold text-[#17312b] transition-colors hover:border-[#17312b]"
            >
              <Navigation className="h-4 w-4" />
              See directions on TripsForge map
            </button>
          )}
        </div>
      </div>
      {bookingOpen && (
        <HotelBookModal
          hotel={hotel}
          startDate={startDate}
          endDate={endDate}
          nights={nights}
          adults={adults}
          onClose={() => setBookingOpen(false)}
        />
      )}
    </div>
  );

  return createPortal(modal, document.body);
}
