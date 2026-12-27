import { ChevronRight } from "lucide-react";
import { Link } from "wouter";
import {
  hasActiveAffiliateLinks,
  type FlightPartnerId,
  type FlightPartnerOption,
  type StayPartnerId,
  type StayPartnerOption,
} from "@/lib/bookingPartners";

function PartnerLogo({ id }: { id: StayPartnerId | FlightPartnerId }) {
  switch (id) {
    case "skyscanner":
      return (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0770e3] text-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
            <path d="M5 17a7 7 0 0 1 14 0" />
            <path d="M8.5 17a3.5 3.5 0 0 1 7 0" />
            <path d="M12 5v2.2" />
            <path d="M6.4 7.6 7.9 9.1" />
            <path d="M17.6 7.6 16.1 9.1" />
          </svg>
        </span>
      );
    case "google_flights":
      return (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#17312b]/12 bg-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4c-.2 1.2-.9 2.2-2 2.9v2.4h3.2c1.9-1.7 3-4.3 3-7.2Z" />
            <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.4c-.9.6-2 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2H3v2.5C4.6 19.8 8 22 12 22Z" />
            <path fill="#FBBC05" d="M6.3 14a5.9 5.9 0 0 1 0-4V7.5H3a9.9 9.9 0 0 0 0 9l3.3-2.5Z" />
            <path fill="#EA4335" d="M12 5.8c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.8 14.7 2 12 2 8 2 4.6 4.2 3 7.5l3.3 2.5C7.1 7.6 9.4 5.8 12 5.8Z" />
          </svg>
        </span>
      );
    case "makemytrip":
      return (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eb2226] text-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 17V7l4.5 6L13 7v10" />
            <path d="M15.5 7h5M18 7v10" />
          </svg>
        </span>
      );
    case "tripcom":
      return (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#287dfa] text-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 4 3 11l7.2 2.8L13 21l8-17Z" />
            <path d="M10.2 13.8 21 4" />
          </svg>
        </span>
      );
    case "kayak":
      return (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#ff690f] text-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 5v14" />
            <path d="M17 5 8.5 12 17 19" />
          </svg>
        </span>
      );
    case "booking":
      return (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#003580] text-white">
          <span className="font-sans text-[17px] font-extrabold tracking-tight leading-none">
            B<span className="text-[#00a8e8]">.</span>
          </span>
        </span>
      );
    case "agoda":
      return (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#17312b]/12 bg-white">
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <circle cx="8" cy="14" r="2.2" fill="#e12d39" />
            <circle cx="13.5" cy="14" r="2.2" fill="#f7941d" />
            <circle cx="18.5" cy="14" r="1.9" fill="#39b54a" />
            <circle cx="10.8" cy="9" r="2" fill="#2e3192" />
            <circle cx="16.2" cy="9" r="1.8" fill="#00aeef" />
          </svg>
        </span>
      );
    case "expedia":
      return (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#191e3b] text-[#fddb32]">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4.5 17.5 19 6.5" />
            <path d="M12.5 5.5 19.5 6l-1 6.8" />
            <path d="M5 10.5 9.5 12" />
          </svg>
        </span>
      );
    default:
      return (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#17312b] text-xs font-bold text-[#faf9f6]">
          TF
        </span>
      );
  }
}

/**
 * Clean, full-width structured booking partner comparison rows for stays.
 * Uses recognizable brand marks, clear complete subtitles, and zero truncation.
 */
export function StayPartnerButtons({
  partners,
  hideInternal = false,
  verifiedRateLabel,
}: {
  partners: StayPartnerOption[];
  compact?: boolean;
  hideInternal?: boolean;
  verifiedRateLabel?: string;
}) {
  const visible = hideInternal ? partners.filter(p => !p.isInternal) : partners;
  const affiliateActive = hasActiveAffiliateLinks();

  return (
    <div className="space-y-2.5">
      <div className="divide-y divide-[#17312b]/10 overflow-hidden rounded-2xl border border-[#17312b]/12 bg-white">
        {verifiedRateLabel && (
          <div className="flex items-center justify-between gap-3 bg-[#f2f5f1] px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <PartnerLogo id="tripsforge" />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#17312b]">TripsForge rate</p>
                <p className="text-[12px] text-[#355a47]">Current available room snapshot</p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[15px] font-bold tabular-nums text-[#17312b]">{verifiedRateLabel}</p>
              <p className="text-[11px] font-medium text-[#245940]">Verified</p>
            </div>
          </div>
        )}

        {visible.map(partner => {
          const inner = (
            <>
              <div className="flex min-w-0 items-center gap-3">
                <PartnerLogo id={partner.id} />
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#17312b]">{partner.name}</p>
                  <p className="text-[12px] text-[#52645b]">{partner.tagline}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-[#17312b]">
                <span>Check rate</span>
                <ChevronRight className="h-4 w-4 text-[#66766e] transition group-hover:translate-x-0.5 group-hover:text-[#17312b]" />
              </div>
            </>
          );

          const rowClass =
            "group flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#f6f4ee]";

          if (partner.isInternal) {
            return (
              <Link key={partner.id} href={partner.href} className={rowClass}>
                {inner}
              </Link>
            );
          }

          return (
            <a
              key={partner.id}
              href={partner.href}
              target="_blank"
              rel={partner.isAffiliateActive ? "sponsored noopener noreferrer" : "noopener noreferrer"}
              className={rowClass}
            >
              {inner}
            </a>
          );
        })}
      </div>

      {affiliateActive && (
        <p className="text-[12px] text-[#66766e]">
          TripsForge may earn a commission on completed bookings at no extra cost to you.
        </p>
      )}
    </div>
  );
}

/**
 * Clean, balanced, full-width flight booking partner comparison rows.
 * Eliminates cramped 2-column truncation and orphan 5th slots on mobile.
 */
export function FlightPartnerButtons({
  partners,
}: {
  partners: FlightPartnerOption[];
  compact?: boolean;
}) {
  const affiliateActive = partners.some(p => p.isAffiliateActive);

  return (
    <div className="space-y-2.5">
      <div className="divide-y divide-[#17312b]/10 overflow-hidden rounded-2xl border border-[#17312b]/12 bg-white">
        {partners.map(partner => (
          <a
            key={partner.id}
            href={partner.href}
            target="_blank"
            rel={partner.isAffiliateActive ? "sponsored noopener noreferrer" : "noopener noreferrer"}
            aria-label={`Check live fare on ${partner.name}`}
            className="group flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#f6f4ee]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <PartnerLogo id={partner.id} />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[#17312b]">{partner.name}</p>
                <p className="text-[12px] text-[#52645b]">{partner.tagline}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-[#17312b]">
              <span>Compare fare</span>
              <ChevronRight className="h-4 w-4 text-[#66766e] transition group-hover:translate-x-0.5 group-hover:text-[#17312b]" />
            </div>
          </a>
        ))}
      </div>

      {affiliateActive && (
        <p className="text-[12px] text-[#66766e]">
          TripsForge may earn a commission on completed bookings at no extra cost to you.
        </p>
      )}
    </div>
  );
}
