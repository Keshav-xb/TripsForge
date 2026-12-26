import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Navigation,
  Star,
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
  image?: string;
  images?: string[];
  amenities?: string[];
  checkInTime?: string;
  checkOutTime?: string;
  location?: GeoPoint;
  rating?: number | null;
  reviewScore?: number | null;
  price?: number | null;
  currency?: string;
  roomName?: string;
  boardType?: string;
  refundable?: boolean;
  offerId?: string;
};

/**
 * Rich, calm editorial detail drawer for a hotel stay — gives travelers the
 * same complete property briefing they get when inspecting an attraction.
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
  onOpenDirections?: (hotel: HotelDetailOffer) => void;
  onClose: () => void;
}) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  const [bookingOpen, setBookingOpen] = useState(false);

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

  const partners = buildStayPartnerOptions({
    hotelName: hotel.name,
    cityName,
    fullDestination,
    startDate,
    endDate,
    adults,
    nights,
  });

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
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#faf9f6] shadow-2xl sm:rounded-3xl"
      >
        {/* Top image gallery */}
        <div className="relative shrink-0 bg-[#17312b]">
          {activePhoto ? (
            <div className="relative aspect-[16/9] w-full overflow-hidden sm:aspect-[2/1]">
              <img
                src={activePhoto}
                alt={hotel.name}
                onError={() => setFailedUrls(curr => ({ ...curr, [activePhoto]: true }))}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/50 to-transparent" />
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() => setPhotoIdx(i => (i - 1 + gallery.length) % gallery.length)}
                    className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => setPhotoIdx(i => (i + 1) % gallery.length)}
                    className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="absolute bottom-3 right-3 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
                    {Math.min(photoIdx + 1, gallery.length)} / {gallery.length}
                  </span>
                </>
              )}
            </div>
          ) : (
            <div className="h-16 w-full bg-[#17312b]" />
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close hotel details"
            className="absolute right-3.5 top-3.5 grid h-9 w-9 place-items-center rounded-full bg-[#faf9f6]/92 text-[#17312b] shadow-md hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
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
                  <span>{cleanAddress}{hotel.city && !cleanAddress.toLowerCase().includes(hotel.city.toLowerCase()) ? `, ${hotel.city}` : ""}</span>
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

          {/* Primary in-app booking button — right at the top so it's immediately visible */}
          {hotel.offerId && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setBookingOpen(true)}
                className="inline-flex h-12 min-h-[48px] w-full items-center justify-center rounded-full bg-[#17312b] text-sm font-semibold text-[#faf9f6] shadow-md transition hover:-translate-y-0.5 hover:bg-[#23483f]"
              >
                Book now on TripsForge
              </button>
              <p className="text-center text-xs text-[#66766e]">
                Lock this live rate instantly without leaving TripsForge.
              </p>
            </div>
          )}

          {/* Room & rate summary */}
          {(room.title || board || hotel.refundable || room.smokeLabel || room.notes.length > 0) && (
            <div className="rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9] p-4">
              <p className="text-[12px] font-semibold uppercase tracking-[.06em] text-[#66766e]">
                Selected room option
              </p>
              {room.title && (
                <p className="mt-1 text-[16px] font-semibold text-[#17312b]">{room.title}</p>
              )}
              <div className="mt-2.5 flex flex-wrap gap-2">
                {board && (
                  <span className="inline-flex items-center rounded-full bg-[#efeee8] px-3 py-1 text-[13px] font-medium text-[#202b28]">
                    {board}
                  </span>
                )}
                {hotel.refundable && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f0e8] px-3 py-1 text-[13px] font-medium text-[#245940]">
                    <Check className="h-3.5 w-3.5" /> Free cancellation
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

          {/* Property overview */}
          {hotel.description && (
            <div>
              <h4 className="font-display text-xl text-[#17312b]">About this stay</h4>
              <p className="mt-2 text-[15px] leading-7 text-[#3f5249]">{hotel.description}</p>
            </div>
          )}

          {/* Check-in / Check-out */}
          {(hotel.checkInTime || hotel.checkOutTime) && (
            <div className="flex flex-wrap gap-6 border-y border-[#202b28]/10 py-3.5 text-[14px]">
              {hotel.checkInTime && (
                <div className="flex items-center gap-2 text-[#40534b]">
                  <Clock3 className="h-4 w-4 text-[#66766e]" />
                  <span>Check-in: <strong className="font-semibold text-[#17312b]">{hotel.checkInTime}</strong></span>
                </div>
              )}
              {hotel.checkOutTime && (
                <div className="flex items-center gap-2 text-[#40534b]">
                  <Clock3 className="h-4 w-4 text-[#66766e]" />
                  <span>Check-out: <strong className="font-semibold text-[#17312b]">{hotel.checkOutTime}</strong></span>
                </div>
              )}
            </div>
          )}

          {/* Amenities */}
          {hotel.amenities && hotel.amenities.length > 0 && (
            <div>
              <h4 className="font-display text-xl text-[#17312b]">Popular amenities</h4>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {hotel.amenities.map(item => (
                  <span
                    key={item}
                    className="inline-flex items-center rounded-full border border-[#202b28]/12 bg-[#fdfcf9] px-3 py-1 text-[13px] font-medium text-[#34463f]"
                  >
                    {item}
                  </span>
                ))}
              </div>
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

          {/* Branded booking partner buttons */}
          <div className="space-y-3 border-t border-[#202b28]/10 pt-5">
            <div>
              <h4 className="font-display text-xl text-[#17312b]">Compare &amp; book this stay</h4>
              <p className="mt-0.5 text-[14px] text-[#52645b]">
                Dates and guests are pre-filled ({startDate || "flexible"} to {endDate || "flexible"} · {Math.max(1, adults)} guest{adults === 1 ? "" : "s"}).
              </p>
            </div>
            <StayPartnerButtons partners={partners} hideInternal />
          </div>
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
