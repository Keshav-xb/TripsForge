import { ArrowUpRight, Check } from "lucide-react";
import {
  diffNights,
  formatMoney,
  formatRelativeTime,
  hasBreakfastIncluded,
  type HotelRate,
  type OfficialSiteOffer,
  type PartnerLink,
} from "./types";

type PriceComparisonTableProps = {
  rates: HotelRate[];
  partnerLinks: PartnerLink[];
  officialSiteOffer?: OfficialSiteOffer | null;
  checkIn: string;
  checkOut: string;
  guests: number;
  currency: string;
  breakfastOnly: boolean;
  includeTaxes: boolean;
  selectedRateKey: string | null;
  onChangeDates: (nextCheckIn: string, nextCheckOut: string) => void;
  onChangeGuests: (nextGuests: number) => void;
  onToggleBreakfast: () => void;
  onToggleTaxes: () => void;
  onSelectRate: (rate: HotelRate, key: string) => void;
  onBookDirect: () => void;
};

const PROVIDER_LABELS: Record<HotelRate["provider"], string> = {
  nuitee: "Nuitée Connect",
  travelpayouts: "Hotellook",
  agoda: "Agoda",
  booking: "Booking.com",
  expedia: "Expedia",
};

export function getRateKey(rate: HotelRate, idx: number): string {
  return `${rate.provider}::${rate.roomName}::${rate.totalPrice}::${idx}`;
}

export function PriceComparisonTable({
  rates,
  partnerLinks,
  officialSiteOffer,
  checkIn,
  checkOut,
  guests,
  currency,
  breakfastOnly,
  includeTaxes,
  selectedRateKey,
  onChangeDates,
  onChangeGuests,
  onToggleBreakfast,
  onToggleTaxes,
  onSelectRate,
  onBookDirect,
}: PriceComparisonTableProps) {
  const nights = diffNights(checkIn, checkOut);
  const filteredRates = breakfastOnly
    ? rates.filter((r) => hasBreakfastIncluded(r.boardBasis))
    : rates;
  const lowestVerified = filteredRates.length > 0 ? filteredRates[0] : null;
  const hasAnyBreakfast = rates.some((r) => hasBreakfastIncluded(r.boardBasis));

  const displayAmount = (rate: HotelRate) => {
    if (includeTaxes || rate.basePrice === null) return rate.totalPrice;
    return rate.basePrice;
  };

  return (
    <section
      id="prices"
      aria-labelledby="prices-heading"
      className="scroll-mt-32 border-b border-[#e4e2da] py-8"
      style={{ fontFamily: "var(--font-inter)" }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="prices-heading" className="text-xl font-semibold tracking-tight text-[#171d1b]">
          Compare live prices
        </h2>
        <span className="text-xs text-[#5c6662] tabular-nums">
          {nights} {nights === 1 ? "night" : "nights"} · {guests}{" "}
          {guests === 1 ? "guest" : "guests"}
        </span>
      </div>

      {/* Inline compact controls */}
      <div className="mt-4 flex flex-wrap items-end gap-3 border-b border-[#e4e2da] pb-5">
        <label className="text-xs font-medium text-[#5c6662]">
          Check-in
          <input
            type="date"
            value={checkIn}
            onChange={(e) => {
              const nextIn = e.target.value;
              if (!nextIn) return;
              const nextOut = nextIn >= checkOut
                ? new Date(Date.parse(`${nextIn}T12:00:00Z`) + 2 * 86_400_000)
                    .toISOString()
                    .slice(0, 10)
                : checkOut;
              onChangeDates(nextIn, nextOut);
            }}
            className="mt-1 block h-9 rounded-lg border border-[#e4e2da] bg-white px-2.5 text-xs font-medium text-[#171d1b] tabular-nums focus:border-[#163a31] focus:outline-none"
          />
        </label>

        <label className="text-xs font-medium text-[#5c6662]">
          Check-out
          <input
            type="date"
            min={checkIn}
            value={checkOut}
            onChange={(e) => {
              if (e.target.value && e.target.value > checkIn) {
                onChangeDates(checkIn, e.target.value);
              }
            }}
            className="mt-1 block h-9 rounded-lg border border-[#e4e2da] bg-white px-2.5 text-xs font-medium text-[#171d1b] tabular-nums focus:border-[#163a31] focus:outline-none"
          />
        </label>

        <label className="text-xs font-medium text-[#5c6662]">
          Guests
          <input
            type="number"
            min={1}
            max={16}
            value={guests}
            onChange={(e) =>
              onChangeGuests(Math.min(16, Math.max(1, Number(e.target.value) || 1)))
            }
            className="mt-1 block h-9 w-20 rounded-lg border border-[#e4e2da] bg-white px-2.5 text-xs font-medium text-[#171d1b] tabular-nums focus:border-[#163a31] focus:outline-none"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          {hasAnyBreakfast ? (
            <button
              type="button"
              onClick={onToggleBreakfast}
              className={`h-9 rounded-full border px-3.5 text-xs font-medium transition ${
                breakfastOnly
                  ? "border-[#163a31] bg-[#ebf1ee] text-[#1d4d40]"
                  : "border-[#e4e2da] bg-white text-[#5c6662] hover:border-[#163a31]/50 hover:text-[#171d1b]"
              }`}
            >
              Breakfast included
            </button>
          ) : null}

          <button
            type="button"
            onClick={onToggleTaxes}
            className={`h-9 rounded-full border px-3.5 text-xs font-medium transition ${
              includeTaxes
                ? "border-[#163a31] bg-[#ebf1ee] text-[#1d4d40]"
                : "border-[#e4e2da] bg-white text-[#5c6662] hover:border-[#163a31]/50 hover:text-[#171d1b]"
            }`}
          >
            {includeTaxes ? "Taxes included" : "Before taxes"}
          </button>
        </div>
      </div>

      {/* Mobile stacked flat ledger rows (zero horizontal clipping) */}
      <div className="divide-y divide-[#e4e2da] sm:hidden">
        <div className="flex flex-col gap-3 bg-[#f6f5f0]/60 px-2 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <img
                src="/assets/tripsforge-logo-192.png"
                alt="TripsForge"
                className="h-6 w-6 shrink-0 rounded object-contain"
              />
              <div>
                <p className="text-sm font-semibold text-[#171d1b]">TripsForge Direct</p>
                <span className="mt-0.5 inline-block bg-[#ebf1ee] px-1.5 py-0.5 text-[10px] font-medium text-[#1d4d40]">
                  Early access
                </span>
              </div>
            </div>
            {lowestVerified ? (
              <div className="text-right tabular-nums">
                <p className="text-base font-semibold text-[#171d1b]">
                  {formatMoney(displayAmount(lowestVerified), lowestVerified.currency || currency)}
                </p>
                <p className="text-[11px] text-[#5c6662]">
                  {formatMoney(Math.round(displayAmount(lowestVerified) / nights), lowestVerified.currency || currency)}/night
                </p>
              </div>
            ) : null}
          </div>
          {lowestVerified ? (
            <p className="text-xs text-[#5c6662]">
              <span className="font-medium text-[#171d1b]">{lowestVerified.roomName}</span>
              {" · "}
              {lowestVerified.boardBasis || "Room only"}
              {lowestVerified.refundable === true ? " · Free cancellation" : ""}
            </p>
          ) : null}
          <button
            type="button"
            onClick={onBookDirect}
            className="h-9 w-full rounded-lg bg-[#163a31] text-xs font-semibold text-white transition hover:bg-[#0f2922]"
          >
            Book on TripsForge
          </button>
        </div>

        {filteredRates.map((rate, idx) => {
          const key = getRateKey(rate, idx);
          const isSelected = selectedRateKey === key;
          const updatedText = formatRelativeTime(rate.fetchedAt);
          const redirectHref = rate.deepLinkUrl
            ? `/api/affiliate/redirect?url=${encodeURIComponent(rate.deepLinkUrl)}&provider=${encodeURIComponent(rate.provider)}&quotedTotal=${encodeURIComponent(String(rate.totalPrice))}&currency=${encodeURIComponent(rate.currency)}`
            : null;
          return (
            <div
              key={`mob-${key}`}
              onClick={() => onSelectRate(rate, key)}
              className={`space-y-2 py-4 ${isSelected ? "bg-[#ebf1ee]/35 px-2 -mx-2" : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#171d1b]">
                    {PROVIDER_LABELS[rate.provider]}
                  </p>
                  {updatedText ? (
                    <p className="text-[11px] text-[#5c6662] tabular-nums">
                      Verified {updatedText}
                    </p>
                  ) : null}
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p className="text-base font-semibold text-[#171d1b]">
                    {formatMoney(displayAmount(rate), rate.currency)}
                  </p>
                  <p className="text-[11px] text-[#5c6662]">
                    {includeTaxes && rate.taxesAndFees !== null
                      ? `Incl. ${formatMoney(rate.taxesAndFees, rate.currency)} tax`
                      : `${formatMoney(Math.round(displayAmount(rate) / nights), rate.currency)}/night`}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 text-xs text-[#5c6662]">
                  <span className="font-medium text-[#171d1b]">{rate.roomName}</span>
                  {rate.boardBasis ? ` · ${rate.boardBasis}` : ""}
                  {rate.refundable === true ? " · Free cancellation" : ""}
                </p>
                {redirectHref ? (
                  <a
                    href={redirectHref}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#e4e2da] bg-white px-3 text-xs font-semibold text-[#171d1b]"
                  >
                    View deal
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRate(rate, key);
                      onBookDirect();
                    }}
                    className="h-8 shrink-0 rounded-lg border border-[#e4e2da] bg-white px-3 text-xs font-semibold text-[#171d1b]"
                  >
                    Select
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Horizontal Ledger Table (no nested rounded boxes) */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[540px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#e4e2da] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c6662]">
              <th className="py-3 pr-4">Booking site</th>
              <th className="py-3 pr-4">Room / board / cancellation</th>
              <th className="py-3 pr-4 text-right">
                {includeTaxes ? "Total" : "Base rate"}
              </th>
              <th className="py-3 text-right">Action</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#e4e2da]">
            {/* TripsForge Direct row */}
            <tr className="bg-[#f6f5f0]/60">
              <td className="py-4 pr-4 align-middle">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/tripsforge-logo-192.png"
                    alt="TripsForge"
                    className="h-6 w-6 shrink-0 rounded object-contain"
                  />
                  <div>
                    <div className="font-semibold text-[#171d1b]">TripsForge Direct</div>
                    <span className="mt-0.5 inline-block bg-[#ebf1ee] px-1.5 py-0.5 text-[11px] font-medium text-[#1d4d40]">
                      Early access
                    </span>
                  </div>
                </div>
              </td>
              <td className="py-4 pr-4 align-middle text-xs leading-relaxed text-[#5c6662]">
                {lowestVerified ? (
                  <>
                    <div className="font-medium text-[#171d1b]">{lowestVerified.roomName}</div>
                    <div>
                      {lowestVerified.boardBasis || "Room only"}
                      {lowestVerified.refundable === true
                        ? " · Free cancellation"
                        : lowestVerified.refundable === false
                          ? " · Non-refundable"
                          : ""}
                    </div>
                  </>
                ) : (
                  <span>Reserve directly with TripsForge when direct checkout opens</span>
                )}
              </td>
              <td className="py-4 pr-4 text-right align-middle tabular-nums">
                {lowestVerified ? (
                  <>
                    <div className="text-base font-semibold text-[#171d1b]">
                      {formatMoney(
                        displayAmount(lowestVerified),
                        lowestVerified.currency || currency
                      )}
                    </div>
                    <div className="text-[11px] text-[#5c6662]">
                      {formatMoney(
                        Math.round(displayAmount(lowestVerified) / nights),
                        lowestVerified.currency || currency
                      )}
                      /night
                    </div>
                  </>
                ) : (
                  <span className="text-xs text-[#5c6662]">—</span>
                )}
              </td>
              <td className="py-4 text-right align-middle">
                <button
                  type="button"
                  onClick={onBookDirect}
                  className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg bg-[#163a31] px-4 text-xs font-semibold text-white transition hover:bg-[#0f2922]"
                >
                  Book on TripsForge
                </button>
              </td>
            </tr>

            {/* Live verified rates */}
            {filteredRates.map((rate, idx) => {
              const key = getRateKey(rate, idx);
              const isSelected = selectedRateKey === key;
              const updatedText = formatRelativeTime(rate.fetchedAt);
              const redirectHref = rate.deepLinkUrl
                ? `/api/affiliate/redirect?url=${encodeURIComponent(rate.deepLinkUrl)}&provider=${encodeURIComponent(rate.provider)}&quotedTotal=${encodeURIComponent(String(rate.totalPrice))}&currency=${encodeURIComponent(rate.currency)}`
                : null;

              return (
                <tr
                  key={key}
                  onClick={() => onSelectRate(rate, key)}
                  className={`cursor-pointer transition ${
                    isSelected ? "bg-[#ebf1ee]/40" : "hover:bg-[#f6f5f0]/50"
                  }`}
                >
                  <td className="py-4 pr-4 align-middle">
                    <div className="font-medium text-[#171d1b]">
                      {PROVIDER_LABELS[rate.provider]}
                    </div>
                    {updatedText ? (
                      <div className="text-[11px] text-[#5c6662] tabular-nums">
                        Verified {updatedText}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-4 pr-4 align-middle text-xs leading-relaxed text-[#5c6662]">
                    <div className="font-medium text-[#171d1b]">{rate.roomName}</div>
                    <div className="flex flex-wrap items-center gap-x-2">
                      {rate.boardBasis ? <span>{rate.boardBasis}</span> : null}
                      {rate.refundable === true ? (
                        <span className="inline-flex items-center gap-0.5 font-medium text-[#1d4d40]">
                          <Check className="h-3 w-3" strokeWidth={2} />
                          Free cancellation
                        </span>
                      ) : rate.refundable === false ? (
                        <span>Non-refundable</span>
                      ) : null}
                    </div>
                  </td>
                  <td className="py-4 pr-4 text-right align-middle tabular-nums">
                    <div className="text-base font-semibold text-[#171d1b]">
                      {formatMoney(displayAmount(rate), rate.currency)}
                    </div>
                    <div className="text-[11px] text-[#5c6662]">
                      {includeTaxes && rate.taxesAndFees !== null
                        ? `Incl. ${formatMoney(rate.taxesAndFees, rate.currency)} tax`
                        : `${formatMoney(Math.round(displayAmount(rate) / nights), rate.currency)}/night`}
                    </div>
                  </td>
                  <td className="py-4 text-right align-middle">
                    {redirectHref ? (
                      <a
                        href={redirectHref}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-[#e4e2da] bg-white px-3.5 text-xs font-semibold text-[#171d1b] transition hover:border-[#163a31] hover:text-[#163a31]"
                      >
                        View deal
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectRate(rate, key);
                          onBookDirect();
                        }}
                        className="inline-flex h-9 items-center whitespace-nowrap rounded-lg border border-[#e4e2da] bg-white px-3.5 text-xs font-semibold text-[#171d1b] transition hover:border-[#163a31] hover:text-[#163a31]"
                      >
                        Select
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Official hotel website published JSON-LD Offer / priceRange (only when real data exists) */}
      {officialSiteOffer &&
      (officialSiteOffer.offerPrice !== null || officialSiteOffer.priceRange) ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#e4e2da] pt-4 text-sm">
          <div>
            <p className="font-semibold text-[#171d1b]">Official hotel website</p>
            <p className="text-xs text-[#5c6662]">Published reference rate from property markup</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-semibold tabular-nums text-[#171d1b]">
              {officialSiteOffer.offerPrice !== null
                ? formatMoney(
                    officialSiteOffer.offerPrice,
                    officialSiteOffer.offerCurrency || currency
                  )
                : officialSiteOffer.priceRange}
            </span>
            {officialSiteOffer.offerUrl ? (
              <a
                href={officialSiteOffer.offerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e4e2da] bg-white px-3 text-xs font-semibold text-[#171d1b] transition hover:border-[#163a31] hover:text-[#163a31]"
              >
                Visit site
                <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Honest unavailable state + partner fallback links */}
      {filteredRates.length === 0 ? (
        <div className="mt-5 border-l-2 border-[#c46f2d] bg-[#f6f5f0] px-4 py-3 text-sm text-[#5c6662]">
          <span className="font-medium text-[#171d1b]">
            {breakfastOnly && rates.length > 0
              ? "No breakfast-included rates returned for these dates."
              : "Live room rates aren't available from our direct feeds right now."}
          </span>{" "}
          {breakfastOnly && rates.length > 0 ? (
            <button
              type="button"
              onClick={onToggleBreakfast}
              className="font-medium text-[#163a31] underline underline-offset-2"
            >
              Show all rates
            </button>
          ) : (
            <span>We never display estimated prices — check live availability on a booking site below.</span>
          )}
        </div>
      ) : null}

      {partnerLinks.length > 0 ? (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs text-[#5c6662]">Check live prices on:</span>
          {partnerLinks.map((partner) => (
            <a
              key={partner.provider}
              href={partner.redirectUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e4e2da] bg-white px-3 text-xs font-medium text-[#171d1b] transition hover:border-[#163a31] hover:bg-[#ebf1ee] hover:text-[#1d4d40]"
            >
              {partner.label}
              <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
            </a>
          ))}
        </div>
      ) : null}
    </section>
  );
}
