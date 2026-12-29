import { ArrowUpRight, Star } from "lucide-react";
import type { HotelReview, OutboundReviewLink } from "./types";

type ReviewsSectionProps = {
  reviews: HotelReview[];
  outboundReviewLinks: OutboundReviewLink[];
  ratingValue: number | null;
  ratingCount: number | null;
};

const SOURCE_LABELS: Record<HotelReview["sourcePlatform"], string> = {
  tripsforge: "TripsForge",
  google: "Google",
  tripadvisor: "TripAdvisor",
  booking: "Booking.com",
};

export function ReviewsSection({
  reviews,
  outboundReviewLinks,
  ratingValue,
  ratingCount,
}: ReviewsSectionProps) {
  return (
    <section
      aria-labelledby="reviews-heading"
      className="rounded-2xl border p-5 sm:p-6"
      style={{
        backgroundColor: "var(--tf-surface)",
        borderColor: "var(--tf-border)",
        fontFamily: "var(--font-inter)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="reviews-heading" className="text-lg font-semibold text-[#171d1b]">
            Guest reviews
          </h2>
          {ratingValue !== null ? (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[#5c6662] tabular-nums">
              <Star className="h-4 w-4 fill-[#c46f2d] text-[#c46f2d]" strokeWidth={1.5} />
              <span className="font-semibold text-[#171d1b]">{ratingValue.toFixed(1)}</span>
              {ratingCount !== null ? <span>({ratingCount.toLocaleString()} reviews)</span> : null}
            </p>
          ) : null}
        </div>
      </div>

      {reviews.length > 0 ? (
        <div className="mt-5 space-y-4">
          {reviews.map((review) => (
            <article
              key={review.id}
              className="rounded-xl border p-4"
              style={{ borderColor: "var(--tf-border)", backgroundColor: "var(--tf-bg)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[#171d1b]">{review.authorName}</p>
                  <p className="text-xs text-[#5c6662]">
                    {SOURCE_LABELS[review.sourcePlatform]}
                    {review.travelerType ? ` · ${review.travelerType}` : ""}
                    {review.publishedAt
                      ? ` · ${new Date(review.publishedAt).toLocaleDateString("en-US", {
                          month: "short",
                          year: "numeric",
                        })}`
                      : ""}
                  </p>
                </div>
                <span className="rounded-full bg-[#ebf1ee] px-2.5 py-1 text-xs font-semibold text-[#1d4d40] tabular-nums">
                  {review.rating}/5
                </span>
              </div>
              {review.title ? (
                <h3 className="mt-2.5 text-sm font-medium text-[#171d1b]">{review.title}</h3>
              ) : null}
              <p className="mt-1.5 text-sm leading-relaxed text-[#5c6662]">{review.body}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-[#5c6662]">
          No reviews stored on TripsForge yet for this property.
        </p>
      )}

      {outboundReviewLinks.length > 0 ? (
        <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--tf-border)" }}>
          <p className="mb-2.5 text-xs font-medium text-[#5c6662]">
            View more reviews on
          </p>
          <div className="flex flex-wrap gap-2">
            {outboundReviewLinks.map((link) => (
              <a
                key={link.platform}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl border bg-white px-3 py-1.5 text-xs font-medium text-[#171d1b] transition-colors hover:bg-[#f6f5f0]"
                style={{ borderColor: "var(--tf-border)" }}
              >
                {link.label}
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </a>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
