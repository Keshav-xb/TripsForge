import { ArrowUpRight, ExternalLink } from "lucide-react";
import { Link } from "wouter";
import {
  hasActiveAffiliateLinks,
  type StayPartnerOption,
} from "@/lib/bookingPartners";

/**
 * Clean brand-wordmark button row for comparing stays across TripsForge and
 * major booking platforms — no raw URLs or messy underlined text links.
 * Automatically activates commission tracking when VITE_* affiliate IDs are configured.
 */
export function StayPartnerButtons({
  partners,
  compact = false,
  hideInternal = false,
}: {
  partners: StayPartnerOption[];
  compact?: boolean;
  hideInternal?: boolean;
}) {
  const visible = hideInternal ? partners.filter(p => !p.isInternal) : partners;
  const affiliateActive = hasActiveAffiliateLinks();

  return (
    <div className="space-y-2.5">
      <div
        className={
          compact
            ? "flex flex-wrap items-center gap-2"
            : "grid grid-cols-2 gap-2.5 sm:grid-cols-4"
        }
      >
        {visible.map(partner => {
          const inner = (
            <>
              <span
                aria-hidden="true"
                className={`grid shrink-0 place-items-center rounded-lg font-bold leading-none ${
                  compact ? "h-6 w-6 text-[11px]" : "h-8 w-8 text-[13px]"
                } ${partner.brandBg} ${partner.brandText}`}
              >
                {partner.badgeText}
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className={`block truncate font-semibold text-[#17312b] ${compact ? "text-[13px]" : "text-[14px]"}`}>
                  {partner.name}
                </span>
                {!compact && (
                  <span className="block truncate text-[12px] text-[#52645b]">
                    {partner.tagline}
                  </span>
                )}
              </span>
              {partner.isInternal ? (
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#52645b]" />
              ) : (
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#66766e]" />
              )}
            </>
          );

          const className = compact
            ? "inline-flex h-10 items-center gap-2 rounded-full border border-[#202b28]/14 bg-[#fdfcf9] pl-2 pr-3.5 transition-colors hover:border-[#17312b]"
            : "flex min-h-[56px] items-center gap-3 rounded-xl border border-[#202b28]/12 bg-[#fdfcf9] px-3.5 py-2.5 transition-colors hover:border-[#17312b] hover:bg-[#f6f4ee]";

          if (partner.isInternal) {
            return (
              <Link key={partner.id} href={partner.href} className={className}>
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
              className={className}
            >
              {inner}
            </a>
          );
        })}
      </div>

      {affiliateActive && (
        <p className="text-[12px] text-[#66766e]">
          Partner link disclosure: TripsForge may earn a commission on completed bookings at no extra cost to you.
        </p>
      )}
    </div>
  );
}
