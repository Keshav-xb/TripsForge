import { ArrowRight, ExternalLink, Ticket } from "lucide-react";
import { Link } from "wouter";
import { formatCleanPlaceLabel } from "@/lib/destinationFormat";
import {
  buildIntercityLinks,
  getOutsideTransportRecommendations,
} from "@/lib/transportHandoff";
import type { TransportLeg } from "@/lib/transportLegs";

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

  const primaryOrigin = hasSavedLegs ? legs[0].origin : cleanOrigin;
  const primaryDest = hasSavedLegs ? legs[0].destination : cleanDest;
  const outsidePicks = getOutsideTransportRecommendations({
    origin: primaryOrigin,
    destination: primaryDest,
  });

  return (
    <section className="rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-display text-2xl tracking-[-.03em] text-[#17312b]">
            <Ticket className="h-5 w-5 text-[#17312b]" />
            {hasSavedLegs ? "Transport legs & tickets" : `Getting to ${cleanDest}`}
          </h3>
          {!hasSavedLegs && (
            <p className="mt-1 text-sm font-medium text-[#52645b]">
              {cleanOrigin} → {cleanDest}
              {startDate ? <span className="font-normal text-[#66766e]"> · {startDate}</span> : null}
            </p>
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
            className="text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 hover:decoration-[#17312b]"
          >
            Compare in app
          </Link>
        </div>
      </div>

      {/* Saved legs OR primary route partner cards */}
      {hasSavedLegs ? (
        <ol className="mt-5 space-y-5 divide-y divide-[#202b28]/10">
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
              <li key={leg.id} className="pt-5 first:pt-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#202b28]">
                      {cleanLegOrigin} → {cleanLegDest}
                    </p>
                    <p className="mt-0.5 text-xs capitalize text-[#66766e]">
                      {leg.mode} · {leg.travelDate || "Date not set"}
                    </p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums text-[#17312b]">
                    {leg.unitCost > 0 ? formatMoney(leg.unitCost) : "Not entered"}
                  </p>
                </div>

                {partners.length > 0 && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {partners.map(partner => (
                      <a
                        key={partner.id}
                        href={partner.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex flex-col rounded-xl border border-[#202b28]/12 bg-[#faf9f6] p-4 transition-colors hover:border-[#17312b] hover:bg-[#f3f1ea]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#17312b]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: partner.accent }}
                              aria-hidden="true"
                            />
                            {partner.name}
                          </span>
                          <span className="rounded-full bg-[#efeee8] px-2 py-0.5 text-[10px] font-semibold text-[#52645b]">
                            {partner.bestFor}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-medium text-[#52645b]">{partner.modes}</p>
                        <p className="mt-1.5 text-xs leading-5 text-[#66766e]">{partner.description}</p>
                        <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#17312b]">
                          Check tickets <ExternalLink className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {buildIntercityLinks({
            origin: cleanOrigin,
            destination: cleanDest,
            travelDate: startDate,
          }).map(partner => (
            <a
              key={partner.id}
              href={partner.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col rounded-xl border border-[#202b28]/12 bg-[#faf9f6] p-4 transition-colors hover:border-[#17312b] hover:bg-[#f3f1ea]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#17312b]">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: partner.accent }}
                    aria-hidden="true"
                  />
                  {partner.name}
                </span>
                <span className="rounded-full bg-[#efeee8] px-2 py-0.5 text-[10px] font-semibold text-[#52645b]">
                  {partner.bestFor}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#52645b]">{partner.modes}</p>
              <p className="mt-1.5 text-xs leading-5 text-[#66766e]">{partner.description}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#17312b]">
                Check tickets <ExternalLink className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </a>
          ))}
        </div>
      )}

      {/* Recommended outside / direct official booking picks */}
      {outsidePicks.length > 0 && (
        <div className="mt-6 border-t border-[#202b28]/10 pt-5">
          <p className="text-xs font-semibold text-[#17312b]">Also consider booking direct</p>
          <p className="mt-0.5 text-xs text-[#66766e]">
            Official carrier apps and independent tools worth checking before you buy.
          </p>
          <div className="mt-3 divide-y divide-[#202b28]/8 rounded-xl border border-[#202b28]/10 bg-[#faf9f6]">
            {outsidePicks.map(pick => (
              <a
                key={pick.id}
                href={pick.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start justify-between gap-3 px-4 py-3 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-[#f3f1ea]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#17312b]">{pick.name}</span>
                    <span className="rounded bg-[#efeee8] px-1.5 py-0.5 text-[10px] font-medium text-[#52645b]">
                      {pick.tag}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-5 text-[#66766e]">{pick.description}</p>
                </div>
                <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#52645b] transition-transform group-hover:translate-x-0.5 group-hover:text-[#17312b]" />
              </a>
            ))}
          </div>
        </div>
      )}

      <p className="mt-4 text-[11px] leading-5 text-[#66766e]">
        Opens official & partner booking sites in a new tab · live fares, seat availability, and refund rules are shown there.
      </p>
    </section>
  );
}
