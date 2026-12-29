import { ArrowUpRight, CheckCircle2, Info } from "lucide-react";
import { formatMoney, type HotelRate, type PartnerLink } from "./types";

type PriceComparisonTableProps = {
  rates: HotelRate[];
  partnerLinks: PartnerLink[];
  currency: string;
  onBookDirect: () => void;
};

const PROVIDER_LABELS: Record<HotelRate["provider"], string> = {
  nuitee: "TripsForge Direct",
  travelpayouts: "Hotellook",
  agoda: "Agoda",
  booking: "Booking.com",
  expedia: "Expedia",
};

export function PriceComparisonTable({
  rates,
  partnerLinks,
  currency,
  onBookDirect,
}: PriceComparisonTableProps) {
  const lowestVerified = rates.length > 0 ? rates[0] : null;

  return (
    <section
      aria-labelledby="price-comparison-heading"
      className="rounded-2xl border p-5 sm:p-6"
      style={{
        backgroundColor: "var(--tf-surface)",
        borderColor: "var(--tf-border)",
        fontFamily: "var(--font-inter)",
      }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="price-comparison-heading" className="text-lg font-semibold text-[#171d1b]">
          Compare live rates
        </h2>
        <span className="text-xs text-[#5c6662]">Verified provider feeds only</span>
      </div>

      {/* TripsForge Direct row */}
      <div
        className="mt-4 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
        style={{
          backgroundColor: "var(--tf-sage)",
          borderColor: "var(--tf-border)",
        }}
      >
        <div className="flex items-center gap-3">
          <img
            src="/assets/tripsforge-logo-192.png"
            alt="TripsForge"
            className="h-8 w-8 rounded-lg object-contain"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-[#171d1b]">TripsForge Direct</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#1d4d40]">
                Early access
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#5c6662]">
              {lowestVerified
                ? `${lowestVerified.roomName}${lowestVerified.boardBasis ? ` · ${lowestVerified.boardBasis}` : ""}`
                : "Reserve directly with TripsForge soon"}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 sm:justify-end">
          {lowestVerified ? (
            <div className="text-right tabular-nums">
              <div className="text-lg font-semibold text-[#171d1b]">
                {formatMoney(lowestVerified.totalPrice, lowestVerified.currency || currency)}
              </div>
              {lowestVerified.taxesAndFees !== null ? (
                <div className="text-[11px] text-[#5c6662]">
                  Incl. {formatMoney(lowestVerified.taxesAndFees, lowestVerified.currency || currency)} taxes
                </div>
              ) : null}
            </div>
          ) : null}
          <button
            type="button"
            onClick={onBookDirect}
            className="shrink-0 rounded-xl px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0f2922]"
            style={{ backgroundColor: "var(--tf-hotel-forest)" }}
          >
            Book on TripsForge
          </button>
        </div>
      </div>

      {/* Live rate rows OR honest unavailable state */}
      {rates.length > 0 ? (
        <div className="mt-4 divide-y rounded-xl border" style={{ borderColor: "var(--tf-border)" }}>
          {rates.map((rate, idx) => (
            <div
              key={`${rate.provider}-${rate.roomName}-${idx}`}
              className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              style={{ borderColor: "var(--tf-border)" }}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-[#171d1b]">
                    {PROVIDER_LABELS[rate.provider]}
                  </span>
                  {rate.refundable === true ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ebf1ee] px-2 py-0.5 text-[11px] font-medium text-[#1d4d40]">
                      <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                      Refundable
                    </span>
                  ) : rate.refundable === false ? (
                    <span className="rounded-full bg-[#f6f5f0] px-2 py-0.5 text-[11px] font-medium text-[#5c6662]">
                      Non-refundable
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 truncate text-xs text-[#5c6662]">
                  {rate.roomName}
                  {rate.boardBasis ? ` · ${rate.boardBasis}` : ""}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="text-right tabular-nums">
                  <div className="text-base font-semibold text-[#171d1b]">
                    {formatMoney(rate.totalPrice, rate.currency)}
                  </div>
                  <div className="text-[11px] text-[#5c6662]">
                    {rate.basePrice !== null && rate.taxesAndFees !== null
                      ? `${formatMoney(rate.basePrice, rate.currency)} + ${formatMoney(rate.taxesAndFees, rate.currency)} tax`
                      : "Total stay price"}
                  </div>
                </div>
                {rate.deepLinkUrl ? (
                  <a
                    href={`/api/affiliate/redirect?url=${encodeURIComponent(rate.deepLinkUrl)}&provider=${encodeURIComponent(rate.provider)}&quotedTotal=${encodeURIComponent(String(rate.totalPrice))}&currency=${encodeURIComponent(rate.currency)}`}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border px-3 py-2 text-xs font-medium text-[#171d1b] transition-colors hover:bg-[#f6f5f0]"
                    style={{ borderColor: "var(--tf-border)" }}
                  >
                    View deal
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </a>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          className="mt-4 flex items-start gap-3 rounded-xl border p-4 text-sm text-[#5c6662]"
          style={{ backgroundColor: "var(--tf-bg)", borderColor: "var(--tf-border)" }}
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#c46f2d]" strokeWidth={1.75} />
          <div>
            <p className="font-medium text-[#171d1b]">Live room rates are unavailable right now</p>
            <p className="mt-1 text-xs leading-relaxed">
              We never display estimated or placeholder prices. Check live availability directly on our partner sites below.
            </p>
          </div>
        </div>
      )}

      {/* Partner outbound links */}
      {partnerLinks.length > 0 ? (
        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-[#5c6662]">Check live prices on partner sites</p>
          <div className="flex flex-wrap gap-2">
            {partnerLinks.map((partner) => (
              <a
                key={partner.provider}
                href={partner.redirectUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex items-center gap-1.5 rounded-xl border bg-white px-3.5 py-2 text-sm font-medium text-[#171d1b] transition-colors hover:bg-[#ebf1ee] hover:text-[#1d4d40]"
                style={{ borderColor: "var(--tf-border)" }}
              >
                {partner.label}
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </a>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
