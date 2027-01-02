import { formatCurrency } from "@/lib/currency";
import type { ModalPartnerOption } from "./types";

/**
 * Smart sticky bottom bar:
 * - Default (no partner selected): lowest verified nightly price + neutral "Compare Deals" button.
 * - Selected (after user explicitly selects a partner card): "Go to [Selected Partner]".
 * - Zero hardcoded Booking.com, zero redirect arrow icons.
 */
export function StickyBookingBar({
  lowestNightlyPrice,
  lowestTotalPrice,
  currency,
  nights,
  selectedPartner,
  onCompareDeals,
}: {
  lowestNightlyPrice: number | null;
  lowestTotalPrice: number | null;
  currency: string;
  nights: number;
  selectedPartner: ModalPartnerOption | null;
  onCompareDeals: () => void;
}) {
  const safeNights = Math.max(1, nights);
  const priceToShow =
    selectedPartner?.pricePerNight ?? lowestNightlyPrice;
  const totalToShow =
    selectedPartner?.totalPrice ??
    lowestTotalPrice ??
    (priceToShow !== null ? priceToShow * safeNights : null);

  return (
    <div
      className="sticky bottom-0 z-20 border-t border-[#e4e2da] bg-white/95 backdrop-blur-sm"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 pt-3 sm:px-6">
        <div className="min-w-0">
          {priceToShow !== null && priceToShow > 0 ? (
            <>
              <div className="flex items-baseline gap-1.5">
                {!selectedPartner && (
                  <span className="text-[12px] text-[#5c6662]">From</span>
                )}
                <span className="text-[18px] font-bold tracking-[-0.02em] text-[#171d1b] tabular-nums">
                  {formatCurrency(priceToShow, selectedPartner?.currency || currency)}
                </span>
                <span className="text-[12px] text-[#5c6662]">/ night</span>
              </div>
              {totalToShow !== null && (
                <p className="truncate text-[11.5px] text-[#5c6662] tabular-nums">
                  {formatCurrency(totalToShow, selectedPartner?.currency || currency)} total ·{" "}
                  {safeNights} {safeNights === 1 ? "night" : "nights"}
                  {selectedPartner ? ` · ${selectedPartner.name}` : ""}
                </p>
              )}
            </>
          ) : (
            <p className="text-[13px] font-medium text-[#171d1b]">
              Check live booking rates
            </p>
          )}
        </div>

        {selectedPartner ? (
          <a
            href={selectedPartner.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center rounded-lg bg-[#163a31] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#0f2922]"
          >
            Go to {selectedPartner.name}
          </a>
        ) : (
          <button
            type="button"
            onClick={onCompareDeals}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center rounded-lg bg-[#163a31] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#0f2922]"
          >
            Compare Deals
          </button>
        )}
      </div>
    </div>
  );
}
