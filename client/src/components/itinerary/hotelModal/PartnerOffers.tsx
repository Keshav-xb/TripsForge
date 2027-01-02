import { Check } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import { PlatformLogo } from "./PlatformLogo";
import type { ModalPartnerOption } from "./types";

type PartnerOffersProps = {
  nights: number;
  guests: number;
  roomTitle: string;
  boardLabel: string;
  refundable: boolean;
  cancelDate: string;
  pricePerNight: number | null;
  totalPrice: number | null;
  currency: string;
  partners: ModalPartnerOption[];
  selectedPartnerId: string | null;
  highlighted: boolean;
  onSelectPartner: (partner: ModalPartnerOption) => void;
};

/**
 * Room summary card + uniform selectable partner deal cards.
 * ZERO redirect arrows anywhere. Never hardcodes Booking.com as owning Nuitée rates.
 */
export function PartnerOffers({
  nights,
  guests,
  roomTitle,
  boardLabel,
  refundable,
  cancelDate,
  pricePerNight,
  totalPrice,
  currency,
  partners,
  selectedPartnerId,
  highlighted,
  onSelectPartner,
}: PartnerOffersProps) {
  return (
    <section
      id="partner-deals"
      className={`scroll-mt-28 border-b border-[#e4e2da] py-6 transition-colors duration-500 ${
        highlighted ? "bg-[#ebf1ee]/55 -mx-4 px-4 sm:-mx-6 sm:px-6" : ""
      }`}
    >
      {/* Header + search summary chip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold tracking-tight text-[#171d1b]">
          Compare Prices &amp; Book
        </h3>
        <span className="inline-flex h-7 items-center rounded-full border border-[#e4e2da] bg-[#f6f5f0] px-3 text-xs font-semibold tabular-nums text-[#171d1b]">
          {nights} {nights === 1 ? "night" : "nights"} · {guests}{" "}
          {guests === 1 ? "guest" : "guests"}
        </span>
      </div>

      {/* Featured room option summary card */}
      {(roomTitle || boardLabel || (pricePerNight !== null && totalPrice !== null)) ? (
        <div className="mt-4 rounded-xl border border-[#e4e2da] bg-[#f6f5f0]/70 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c6662]">
                Lowest available room rate
              </p>
              <p className="mt-1 text-sm font-semibold text-[#171d1b]">
                {roomTitle || "Standard room"}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {boardLabel ? (
                  <span className="inline-flex items-center rounded-md bg-white px-2.5 py-1 text-xs font-medium text-[#171d1b] border border-[#e4e2da]">
                    {boardLabel}
                  </span>
                ) : null}
                {refundable ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#ebf1ee] px-2.5 py-1 text-xs font-medium text-[#1d4d40]">
                    <Check className="h-3.5 w-3.5" strokeWidth={2} />
                    Free cancellation{cancelDate ? ` until ${cancelDate}` : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-md bg-white px-2.5 py-1 text-xs font-medium text-[#5c6662] border border-[#e4e2da]">
                    Cancellation terms vary
                  </span>
                )}
              </div>
            </div>

            {pricePerNight !== null && totalPrice !== null ? (
              <div className="shrink-0 tabular-nums sm:text-right">
                <p className="text-xl font-bold leading-none text-[#171d1b]">
                  {formatCurrency(pricePerNight, currency)}
                  <span className="ml-1 text-xs font-medium text-[#5c6662]">/ night</span>
                </p>
                <p className="mt-1 text-xs text-[#5c6662]">
                  {formatCurrency(totalPrice, currency)} total stay
                </p>
                <p className="mt-0.5 text-[11px] text-[#5c6662]">
                  Lowest available rate via live check
                </p>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Uniform selectable partner deal cards */}
      <div className="mt-4 space-y-2.5">
        {partners.map((partner) => {
          const isSelected = selectedPartnerId === partner.id;
          const hasPartnerPrice =
            partner.pricePerNight !== null && partner.totalPrice !== null;

          return (
            <div
              key={partner.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectPartner(partner)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectPartner(partner);
                }
              }}
              aria-pressed={isSelected}
              className={`flex cursor-pointer flex-col gap-3 rounded-xl border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                isSelected
                  ? "border-[#163a31] bg-[#ebf1ee]/45 ring-1 ring-[#163a31]"
                  : "border-[#e4e2da] bg-white hover:border-[#163a31]/45"
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <PlatformLogo platform={partner.logoId} size="md" />
                  {partner.isLowestVerified ? (
                    <span className="rounded bg-[#163a31] px-2 py-0.5 text-[11px] font-semibold text-white">
                      Best price
                    </span>
                  ) : null}
                  {isSelected ? (
                    <span className="rounded bg-[#ebf1ee] px-2 py-0.5 text-[11px] font-semibold text-[#1d4d40]">
                      Selected
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 text-xs leading-snug text-[#5c6662]">
                  {partner.provenance}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:shrink-0 sm:justify-end">
                <div className="tabular-nums sm:text-right">
                  {hasPartnerPrice ? (
                    <>
                      <p className="text-base font-bold leading-none text-[#171d1b]">
                        {formatCurrency(partner.pricePerNight!, partner.currency)}
                        <span className="ml-1 text-[11px] font-medium text-[#5c6662]">/ night</span>
                      </p>
                      <p className="mt-1 text-[11px] text-[#5c6662]">
                        {formatCurrency(partner.totalPrice!, partner.currency)} total
                      </p>
                    </>
                  ) : (
                    <p className="text-xs font-semibold text-[#5c6662]">Check live rate</p>
                  )}
                </div>

                <a
                  href={partner.href}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPartner(partner);
                  }}
                  className={`inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg px-4 text-xs font-semibold transition ${
                    isSelected || partner.isLowestVerified
                      ? "bg-[#163a31] text-white hover:bg-[#0f2922]"
                      : "border border-[#e4e2da] bg-white text-[#171d1b] hover:border-[#163a31] hover:text-[#163a31]"
                  }`}
                >
                  {partner.ctaLabel}
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
