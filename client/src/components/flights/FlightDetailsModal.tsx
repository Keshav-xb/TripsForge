import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Check, Clock3, Luggage, Plus, X } from "lucide-react";
import { FlightPartnerButtons } from "@/components/itinerary/BookingPartnerButtons";
import { buildFlightPartnerOptions } from "@/lib/bookingPartners";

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
 * Clean editorial flight detail sheet with top brand-logo booking partner buttons
 * pre-filled with the traveler's exact selected route, date, airline, and passengers.
 */
export function FlightDetailsModal({
  offer,
  priceLabel,
  originLabel,
  destinationLabel,
  departureDate,
  adults,
  currency,
  totalMinutes,
  alreadyAdded,
  onAddToJourney,
  onRemoveFromJourney,
  onClose,
}: {
  offer: FlightOfferView;
  priceLabel: string;
  originLabel: string;
  destinationLabel: string;
  departureDate: string;
  adults: number;
  currency?: string;
  totalMinutes: number;
  alreadyAdded: boolean;
  onAddToJourney: () => void;
  onRemoveFromJourney?: () => void;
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
  const fromCode = /^[A-Z]{3}$/i.test(first?.from ?? "") ? first.from : undefined;
  const toCode = /^[A-Z]{3}$/i.test(last?.to ?? "") ? last.to : undefined;

  const partners = buildFlightPartnerOptions({
    originCode: fromCode ?? (/^[A-Z]{3}$/i.test(originLabel) ? originLabel : undefined),
    destinationCode: toCode ?? (/^[A-Z]{3}$/i.test(destinationLabel) ? destinationLabel : undefined),
    originLabel,
    destinationLabel,
    departureDate,
    adults,
    airline: airlineName,
    currency: currency || offer.priceDisplay?.displayCurrency || offer.currency,
  });

  const modal = (
    <div
      className="fixed inset-0 z-[1550] flex items-end justify-center bg-[#14201c]/55 backdrop-blur-[3px] sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="flight-detail-title"
        onClick={event => event.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-[#faf9f6] shadow-2xl sm:rounded-2xl"
      >
        {/* Clean editorial header */}
        <div className="border-b border-[#17312b]/12 bg-[#fffdf8] px-6 pb-5 pt-5 sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#52645b]">
                {airlineName} · {stops === 0 ? "Nonstop" : `${stops} stop${stops > 1 ? "s" : ""}`}
              </p>
              <h3 id="flight-detail-title" className="mt-1 font-display text-3xl tracking-[-.03em] text-[#17312b]">
                {first?.from || originLabel} <span className="mx-1 text-[#82918a]">→</span> {last?.to || destinationLabel}
              </h3>
              <p className="mt-1 text-sm text-[#52645b]">
                {formatDuration(totalMinutes)} total · {adults} traveller{adults === 1 ? "" : "s"} · {departureDate}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close flight details"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#17312b]/15 text-[#17312b] transition hover:bg-[#f2efe8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body: booking partners FIRST, then segment timeline */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 sm:px-7">
          {/* Direct booking partner logos */}
          <section className="space-y-3 border-b border-[#17312b]/12 pb-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-display text-xl text-[#17312b]">Compare &amp; book this flight</h4>
              <span className="text-sm font-semibold tabular-nums text-[#17312b]">{priceLabel}</span>
            </div>
            <p className="text-sm text-[#52645b]">
              Opens your selected route, date, and traveller count directly on the partner site.
            </p>
            <FlightPartnerButtons partners={partners} />
          </section>

          {offer.connectionNote && (
            <div className="border-l-2 border-[#b77b3b] bg-[#fbf5ec] px-4 py-3 text-sm leading-6 text-[#6f4418]">
              {offer.connectionNote}
            </div>
          )}

          {/* Clean open timeline */}
          <section className="space-y-4">
            <h4 className="font-display text-xl text-[#17312b]">Flight schedule</h4>
            <div className="divide-y divide-[#17312b]/10 border-y border-[#17312b]/10">
              {offer.segments.map((segment, index) => {
                const layover = index < offer.segments.length - 1 ? layoverMinutes(offer.segments, index) : undefined;
                return (
                  <div key={`${segment.from}-${segment.to}-${index}`} className="py-5">
                    <div className="flex items-center justify-between gap-2 text-sm text-[#52645b]">
                      <span className="font-semibold text-[#17312b]">
                        {segment.carrier}{segment.flightNumber ? ` · ${segment.flightNumber}` : ""}
                      </span>
                      {segment.duration && <span>{formatDuration(segment.duration)}</span>}
                    </div>

                    <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                      <div>
                        <p className="text-2xl font-semibold tabular-nums text-[#17312b]">{formatTime(segment.departure)}</p>
                        <p className="text-sm font-semibold text-[#314a44]">{segment.from}</p>
                        <p className="mt-0.5 text-xs text-[#66766e]">{formatDateTime(segment.departure)}</p>
                      </div>
                      <div className="flex items-center gap-2 text-[#66766e]" aria-hidden="true">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#17312b]" />
                        <span className="h-px w-12 bg-[#17312b]/25 sm:w-20" />
                        <span className="h-1.5 w-1.5 rounded-full border border-[#17312b]" />
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-semibold tabular-nums text-[#17312b]">{formatTime(segment.arrival)}</p>
                        <p className="text-sm font-semibold text-[#314a44]">{segment.to}</p>
                        <p className="mt-0.5 text-xs text-[#66766e]">{formatDateTime(segment.arrival)}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-xs text-[#52645b]">
                      <Luggage className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {segment.baggage?.length
                          ? segment.baggage.join(" · ")
                          : "Check baggage allowance before checkout"}
                      </span>
                    </div>

                    {layover !== undefined && (
                      <div className="mt-4 inline-flex items-center gap-2 bg-[#f2efe8] px-3 py-1.5 text-xs font-medium text-[#314a44]">
                        <Clock3 className="h-3.5 w-3.5 text-[#52645b]" />
                        Layover in {segment.to} · {layover < 60 ? `${layover}m` : `${Math.floor(layover / 60)}h ${layover % 60}m`}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <p className="text-xs leading-5 text-[#66766e]">
            Fares are live snapshots and may update at checkout. Save this flight to keep your trip budget and arrival schedule synced.
          </p>
        </div>

        {/* Sticky footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#17312b]/12 bg-[#fffdf8] px-6 py-4 sm:px-7">
          <div>
            <p className="font-display text-2xl leading-none tabular-nums text-[#17312b]">{priceLabel}</p>
            <p className="mt-1 text-xs text-[#52645b]">
              Estimated total · {adults} traveller{adults === 1 ? "" : "s"}
            </p>
          </div>
          <button
            type="button"
            onClick={alreadyAdded && onRemoveFromJourney ? onRemoveFromJourney : onAddToJourney}
            className={`inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors ${
              alreadyAdded
                ? "border border-[#245940]/30 bg-[#e6f0e8] text-[#245940] hover:border-[#a8381d]/40 hover:bg-[#fdf1ed] hover:text-[#7f2814]"
                : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f]"
            }`}
          >
            {alreadyAdded ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {alreadyAdded ? "Saved · Tap to remove" : "Save to My Journey"}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
