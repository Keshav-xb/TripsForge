import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Check, Clock3, ExternalLink, Luggage, Plane, Plus, ShieldCheck, X } from "lucide-react";

export type FlightSegmentView = {
  from: string;
  to: string;
  departure: string;
  arrival: string;
  carrier: string;
  marketingCarrier?: string;
  flightNumber?: string;
  duration?: string;
  baggage?: string[];
};

export type FlightOfferView = {
  id: string;
  amount: string;
  currency: string;
  owner: string;
  totalDurationMinutes?: number;
  connectionNote?: string;
  priceDisplay?: {
    originalAmount: string;
    originalCurrency: string;
    displayAmount?: string;
    displayCurrency: string;
    conversionStatus: string;
  };
  segments: FlightSegmentView[];
};

const formatDateTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      }).format(date);
};

const formatTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
};

const formatDuration = (value?: string | number) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    const hours = Math.floor(value / 60);
    const minutes = value % 60;
    return [hours ? `${hours}h` : "", minutes ? `${minutes}m` : ""].filter(Boolean).join(" ") || "0m";
  }
  if (typeof value !== "string" || !value) return "";
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?$/);
  if (!match) return value;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  return [hours ? `${hours}h` : "", minutes ? `${minutes}m` : ""].filter(Boolean).join(" ") || "0m";
};

const layoverMinutes = (segments: FlightSegmentView[], index: number) => {
  const arrival = new Date(segments[index]?.arrival).getTime();
  const departure = new Date(segments[index + 1]?.departure).getTime();
  return Number.isFinite(arrival) && Number.isFinite(departure)
    ? Math.max(0, Math.round((departure - arrival) / 60000))
    : undefined;
};

/**
 * In-app flight briefing & journey-save modal.
 * Keeps all flight comparison and trip-building inside TripsForge with zero
 * internal provider or API names leaked to the traveler.
 */
export function FlightDetailsModal({
  offer,
  priceLabel,
  originLabel,
  destinationLabel,
  departureDate,
  adults,
  totalMinutes,
  alreadyAdded,
  onAddToJourney,
  onClose,
}: {
  offer: FlightOfferView;
  priceLabel: string;
  originLabel: string;
  destinationLabel: string;
  departureDate: string;
  adults: number;
  totalMinutes: number;
  alreadyAdded: boolean;
  onAddToJourney: () => void;
  onClose: () => void;
}) {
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

  const first = offer.segments[0];
  const last = offer.segments[offer.segments.length - 1];
  const stops = Math.max(0, offer.segments.length - 1);
  const airlineName = first?.carrier || "Airline";
  const fareSearchUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(
    `Flights from ${first?.from || originLabel} to ${last?.to || destinationLabel} on ${departureDate} ${airlineName}`,
  )}`;

  const modal = (
    <div
      className="fixed inset-0 z-[1550] flex items-end justify-center bg-[#0c211d]/60 backdrop-blur-[3px] sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="flight-detail-title"
        onClick={event => event.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#faf9f6] shadow-2xl transition-all duration-300 sm:rounded-3xl"
      >
        {/* Dark forest editorial header */}
        <div className="relative bg-gradient-to-br from-[#0f2924] via-[#17312b] to-[#1f453c] px-6 pb-6 pt-5 text-[#faf9f6] sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold backdrop-blur-sm">
                  {stops === 0 ? "Nonstop" : `${stops} stop${stops > 1 ? "s" : ""}`}
                </span>
                <span className="text-xs text-white/75">{airlineName}</span>
              </div>
              <h3 id="flight-detail-title" className="mt-2 font-display text-3xl tracking-[-.03em]">
                {first?.from || originLabel} <span className="mx-1 text-white/50">→</span> {last?.to || destinationLabel}
              </h3>
              <p className="mt-1 text-sm text-white/80">
                {formatDuration(totalMinutes)} total · {adults} traveller{adults === 1 ? "" : "s"} · {departureDate}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close flight details"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable segment timeline */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 sm:px-7">
          {offer.connectionNote && (
            <div className="rounded-2xl border border-[#e9cda9] bg-[#fff6e9] p-4 text-sm leading-6 text-[#7c4a18]">
              {offer.connectionNote}
            </div>
          )}

          <div className="space-y-4">
            {offer.segments.map((segment, index) => {
              const layover = index < offer.segments.length - 1 ? layoverMinutes(offer.segments, index) : undefined;
              return (
                <div key={`${segment.from}-${segment.to}-${index}`} className="space-y-3">
                  <div className="rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9] p-4">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#52645b]">
                      <span>{segment.carrier}{segment.flightNumber ? ` · ${segment.flightNumber}` : ""}</span>
                      {segment.duration && <span>{formatDuration(segment.duration)}</span>}
                    </div>

                    <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                      <div>
                        <p className="text-2xl font-bold tabular-nums text-[#17312b]">{formatTime(segment.departure)}</p>
                        <p className="text-sm font-semibold text-[#40534b]">{segment.from}</p>
                        <p className="mt-0.5 text-xs text-[#66766e]">{formatDateTime(segment.departure)}</p>
                      </div>
                      <div className="flex flex-col items-center text-[#52645b]">
                        <Plane className="h-4 w-4" />
                        <div className="mt-1 h-px w-14 bg-[#202b28]/20 sm:w-20" />
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold tabular-nums text-[#17312b]">{formatTime(segment.arrival)}</p>
                        <p className="text-sm font-semibold text-[#40534b]">{segment.to}</p>
                        <p className="mt-0.5 text-xs text-[#66766e]">{formatDateTime(segment.arrival)}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2 border-t border-[#202b28]/8 pt-3 text-xs text-[#52645b]">
                      <Luggage className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {segment.baggage?.length ? segment.baggage.join(" · ") : "Confirm baggage allowance with airline before booking"}
                      </span>
                    </div>
                  </div>

                  {layover !== undefined && (
                    <div className="flex items-center gap-2 rounded-xl bg-[#f3f0e7] px-4 py-2.5 text-xs font-semibold text-[#40534b]">
                      <Clock3 className="h-3.5 w-3.5 text-[#66766e]" />
                      Layover in {segment.to} · {layover < 60 ? `${layover}m` : `${Math.floor(layover / 60)}h ${layover % 60}m`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl bg-[#f1efe8] px-4 py-3 text-xs leading-5 text-[#40534b]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#245940]" />
            <span>
              Fare shown ({priceLabel}) is a live search snapshot. Add this flight to <strong>My Journey</strong> to keep your trip budget and schedule synced.
            </span>
          </div>
        </div>

        {/* Sticky footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#202b28]/10 bg-[#faf9f6] px-6 py-4 sm:px-7">
          <div>
            <p className="font-display text-2xl leading-none tabular-nums text-[#17312b]">{priceLabel}</p>
            <p className="mt-1 text-xs text-[#52645b]">Estimated total · {adults} traveller{adults === 1 ? "" : "s"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={fareSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-4 text-sm font-semibold text-[#17312b] hover:border-[#17312b]"
            >
              Check fare <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              disabled={alreadyAdded}
              onClick={onAddToJourney}
              className={`inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-sm font-semibold transition-colors ${
                alreadyAdded
                  ? "bg-[#e6f0e8] text-[#245940]"
                  : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
              }`}
            >
              {alreadyAdded ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {alreadyAdded ? "In My Journey" : "Add to My Journey"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
