import { ArrowUpRight, Bus, ExternalLink, Plane, Train } from "lucide-react";
import { Link } from "wouter";
import { formatCleanPlaceLabel } from "@/lib/destinationFormat";
import {
  buildIntercityLinks,
  getOutsideTransportRecommendations,
} from "@/lib/transportHandoff";
import type { TransportLeg } from "@/lib/transportLegs";

/**
 * Editorial, open-canvas intercity transport section — clean hairline rows
 * instead of cramped mini-cards, plus direct official carrier picks.
 */
export function TransportPartnersSection({
  legs,
  startLocation,
  destinationTitle,
  startDate,
  isSaved,
  formatMoney,
}: {
  legs: TransportLeg[];
  startLocation?: string;
  destinationTitle: string;
  startDate?: string;
  isSaved: boolean;
  formatMoney: (amount: number) => string;
}) {
  const cleanOrigin = formatCleanPlaceLabel(startLocation ?? "");
  const cleanDest = formatCleanPlaceLabel(destinationTitle);
  const hasSavedLegs = legs.length > 0;
  const hasFallbackRoute =
    Boolean(cleanOrigin) &&
    cleanOrigin.toLowerCase() !== cleanDest.toLowerCase();

  if (!hasSavedLegs && !hasFallbackRoute) return null;

  const primaryOrigin = hasSavedLegs ? formatCleanPlaceLabel(legs[0].origin) : cleanOrigin;
  const primaryDest = hasSavedLegs ? formatCleanPlaceLabel(legs[0].destination) : cleanDest;
  const outsidePicks = getOutsideTransportRecommendations({
    origin: primaryOrigin,
    destination: primaryDest,
  });

  const renderPartnerRows = (partners: ReturnType<typeof buildIntercityLinks>) => (
    <div className="divide-y divide-[#202b28]/10 border-y border-[#202b28]/10">
      {partners.map(partner => (
        <a
          key={partner.id}
          href={partner.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex flex-col gap-3 py-4 transition-colors hover:bg-[#f3f1ea]/70 sm:flex-row sm:items-center sm:justify-between sm:px-2"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: partner.accent }}
                aria-hidden="true"
              />
              <span className="font-display text-xl tracking-[-.02em] text-[#17312b]">
                {partner.name}
              </span>
              <span className="text-xs font-medium text-[#52645b]">
                {partner.bestFor}
              </span>
            </div>
            <p className="mt-1 text-sm leading-6 text-[#52645b]">{partner.description}</p>
          </div>
          <span className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-full bg-[#17312b] px-4 text-xs font-semibold text-[#faf9f6] transition-colors group-hover:bg-[#24483f] sm:self-center">
            Check fares <ExternalLink className="h-3 w-3" />
          </span>
        </a>
      ))}
    </div>
  );

  return (
    <section className="space-y-6 rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-6 sm:p-7">
      {/* Route visual header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display text-2xl tracking-[-.03em] text-[#17312b] sm:text-3xl">
            {hasSavedLegs ? "Your transport & tickets" : `Getting to ${cleanDest}`}
          </h3>
          {!hasSavedLegs && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-sm font-semibold text-[#202b28]">
              <span>{cleanOrigin}</span>
              <span className="flex items-center gap-1.5 text-[#52645b]" aria-hidden="true">
                <span className="h-px w-6 bg-[#202b28]/25" />
                <Train className="h-3.5 w-3.5" />
                <Bus className="h-3.5 w-3.5" />
                <Plane className="h-3.5 w-3.5" />
                <span className="h-px w-6 bg-[#202b28]/25" />
              </span>
              <span>{cleanDest}</span>
              {startDate && <span className="text-xs font-normal text-[#66766e]">· {startDate}</span>}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          {hasSavedLegs && isSaved && (
            <span className="rounded-full bg-[#e7efe9] px-2.5 py-1 text-[11px] font-semibold text-[#2f5d47]">
              Saved
            </span>
          )}
          <Link
            href="/transportation"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 hover:decoration-[#17312b]"
          >
            Compare routes <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Primary booking partner list rows */}
      {hasSavedLegs ? (
        <div className="space-y-6">
          {legs.map(leg => {
            const cleanLegOrigin = formatCleanPlaceLabel(leg.origin);
            const cleanLegDest = formatCleanPlaceLabel(leg.destination);
            const partners = buildIntercityLinks({
              origin: cleanLegOrigin,
              destination: cleanLegDest,
              travelDate: leg.travelDate,
              mode: leg.mode,
            });
            return (
              <div key={leg.id} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#17312b]">
                      {cleanLegOrigin} → {cleanLegDest}
                    </p>
                    <p className="mt-0.5 text-xs capitalize text-[#66766e]">
                      {leg.mode} · {leg.travelDate || "Date not set"}
                    </p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums text-[#17312b]">
                    {leg.unitCost > 0 ? formatMoney(leg.unitCost) : "Fare not entered"}
                  </p>
                </div>
                {partners.length > 0 && renderPartnerRows(partners)}
              </div>
            );
          })}
        </div>
      ) : (
        renderPartnerRows(
          buildIntercityLinks({
            origin: cleanOrigin,
            destination: cleanDest,
            travelDate: startDate,
          }),
        )
      )}

      {/* Official carriers & direct tools */}
      {outsidePicks.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-[#17312b]">Book direct or compare passes</h4>
          <p className="mt-0.5 text-xs text-[#66766e]">
            Official carrier apps and independent tools worth checking before you buy.
          </p>
          <div className="mt-3 divide-y divide-[#202b28]/10">
            {outsidePicks.map(pick => (
              <a
                key={pick.id}
                href={pick.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-4 py-3 transition-colors hover:bg-[#f3f1ea]/70 sm:px-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-sm font-semibold text-[#17312b]">{pick.name}</span>
                    <span className="text-xs text-[#66766e]">{pick.tag}</span>
                  </div>
                  <p className="mt-0.5 text-xs leading-5 text-[#52645b]">{pick.description}</p>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[#52645b] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#17312b]" />
              </a>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-[#66766e]">
        Links open official & partner sites in a new tab. Live fares, seat availability, and refund rules are shown there.
      </p>
    </section>
  );
}
