import { useMemo, useState, type FormEvent } from "react";
import { ArrowUpRight, PenLine, Star, X } from "lucide-react";
import type { HotelReview, OutboundReviewLink } from "./types";

type ReviewsSectionProps = {
  hotelSlug: string;
  hotelName: string;
  reviews: HotelReview[];
  outboundReviewLinks: OutboundReviewLink[];
  ratingValue: number | null;
  ratingCount: number | null;
  onReviewAdded: (review: HotelReview) => void;
};

type PlatformFilter = "all" | "google" | "tripadvisor" | "booking" | "tripsforge";

const SOURCE_LABELS: Record<HotelReview["sourcePlatform"], string> = {
  tripsforge: "TripsForge",
  google: "Google",
  tripadvisor: "TripAdvisor",
  booking: "Booking.com",
};

const FILTER_TABS: Array<{ id: PlatformFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "google", label: "Google" },
  { id: "tripadvisor", label: "TripAdvisor" },
  { id: "booking", label: "Booking" },
  { id: "tripsforge", label: "TripsForge" },
];

export function ReviewsSection({
  hotelSlug,
  hotelName,
  reviews,
  outboundReviewLinks,
  ratingValue,
  ratingCount,
  onReviewAdded,
}: ReviewsSectionProps) {
  const [filter, setFilter] = useState<PlatformFilter>("all");
  const [visibleCount, setVisibleCount] = useState(5);
  const [modalOpen, setModalOpen] = useState(false);

  // Write a review form state
  const [authorName, setAuthorName] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [travelerType, setTravelerType] = useState("Couple");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const countsByPlatform = useMemo(() => {
    const counts: Record<PlatformFilter, number> = {
      all: reviews.length,
      google: 0,
      tripadvisor: 0,
      booking: 0,
      tripsforge: 0,
    };
    for (const r of reviews) counts[r.sourcePlatform] += 1;
    return counts;
  }, [reviews]);

  const avgByPlatform = useMemo(() => {
    const totals: Partial<Record<HotelReview["sourcePlatform"], { sum: number; n: number }>> = {};
    for (const r of reviews) {
      const prev = totals[r.sourcePlatform] ?? { sum: 0, n: 0 };
      totals[r.sourcePlatform] = { sum: prev.sum + r.rating, n: prev.n + 1 };
    }
    return totals;
  }, [reviews]);

  const filteredReviews = useMemo(
    () => (filter === "all" ? reviews : reviews.filter((r) => r.sourcePlatform === filter)),
    [reviews, filter]
  );

  const visibleReviews = filteredReviews.slice(0, visibleCount);
  const hasMore = filteredReviews.length > visibleCount;

  const contextualLink =
    filter === "all"
      ? outboundReviewLinks[0]
      : outboundReviewLinks.find((l) => l.platform === filter);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/hotels/${encodeURIComponent(hotelSlug)}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName: authorName.trim(),
          rating,
          title: title.trim() || null,
          body: body.trim(),
          travelerType,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        review?: HotelReview;
      };
      if (!res.ok || !json.ok || !json.review) {
        setSubmitError(json.error || "Unable to publish your review right now.");
      } else {
        onReviewAdded(json.review);
        setFilter("all");
        setAuthorName("");
        setRating(5);
        setTitle("");
        setBody("");
        setModalOpen(false);
      }
    } catch {
      setSubmitError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      aria-labelledby="reviews-heading"
      className="scroll-mt-32 border-b border-[#e4e2da] py-8"
      style={{ fontFamily: "var(--font-inter)" }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="reviews-heading" className="text-xl font-semibold tracking-tight text-[#171d1b]">
            Guest reviews
          </h2>
          {ratingValue !== null ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm tabular-nums">
              <span className="inline-flex items-center rounded bg-[#163a31] px-2 py-0.5 text-xs font-semibold text-white">
                {ratingValue.toFixed(1)}
              </span>
              {ratingCount !== null ? (
                <span className="text-[#5c6662]">
                  {ratingCount.toLocaleString()} total ratings
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e4e2da] bg-white px-3.5 text-xs font-semibold text-[#171d1b] transition hover:border-[#163a31] hover:text-[#163a31]"
        >
          <PenLine className="h-3.5 w-3.5" strokeWidth={1.75} />
          Write a review
        </button>
      </div>

      {/* Compact multi-platform score strip (only shown if stored reviews exist) */}
      {Object.keys(avgByPlatform).length > 0 ? (
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-y border-[#e4e2da] py-3 text-xs tabular-nums">
          {(["google", "tripadvisor", "booking", "tripsforge"] as const).map((platform) => {
            const stat = avgByPlatform[platform];
            if (!stat) return null;
            return (
              <div key={platform} className="flex items-center gap-1.5">
                <span className="font-medium text-[#5c6662]">{SOURCE_LABELS[platform]}</span>
                <span className="font-semibold text-[#171d1b]">
                  {(stat.sum / stat.n).toFixed(1)} / 5
                </span>
                <span className="text-[#5c6662]">({stat.n})</span>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Flat underline platform filter tabs */}
      <div className="mt-5 flex flex-nowrap gap-5 overflow-x-auto border-b border-[#e4e2da]">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilter(tab.id);
                setVisibleCount(5);
              }}
              className={`-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 text-xs font-semibold transition ${
                active
                  ? "border-[#163a31] text-[#171d1b]"
                  : "border-transparent text-[#5c6662] hover:text-[#171d1b]"
              }`}
            >
              {tab.label}
              <span className="ml-1.5 tabular-nums opacity-70">{countsByPlatform[tab.id]}</span>
            </button>
          );
        })}
      </div>

      {/* Hairline-separated review rows */}
      {visibleReviews.length > 0 ? (
        <div className="divide-y divide-[#e4e2da]">
          {visibleReviews.map((review) => (
            <article key={review.id} className="py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="text-sm font-semibold text-[#171d1b]">{review.authorName}</span>
                  <span className="bg-[#ebf1ee] px-1.5 py-0.5 text-[11px] font-medium text-[#1d4d40]">
                    {SOURCE_LABELS[review.sourcePlatform]}
                  </span>
                  {review.travelerType ? (
                    <span className="text-[#5c6662]">{review.travelerType}</span>
                  ) : null}
                  {review.publishedAt ? (
                    <span className="text-[#5c6662] tabular-nums">
                      ·{" "}
                      {new Date(review.publishedAt).toLocaleDateString("en-US", {
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  ) : null}
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-[#171d1b]">
                  <Star className="h-3.5 w-3.5 fill-[#163a31] text-[#163a31]" strokeWidth={1.5} />
                  {review.rating}.0
                </span>
              </div>

              {review.title ? (
                <h3 className="mt-2 text-sm font-semibold text-[#171d1b]">{review.title}</h3>
              ) : null}
              <p className="mt-1 text-sm leading-relaxed text-[#5c6662]">{review.body}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="py-6 text-sm text-[#5c6662]">
          {filter === "all"
            ? "No reviews stored on TripsForge yet for this stay."
            : `No ${SOURCE_LABELS[filter]} reviews stored yet.`}
        </p>
      )}

      {/* Load more + contextual outbound link */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        {hasMore ? (
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 5)}
            className="h-9 rounded-lg border border-[#e4e2da] bg-white px-4 text-xs font-semibold text-[#171d1b] transition hover:border-[#163a31]"
          >
            Load more reviews ({filteredReviews.length - visibleCount} remaining)
          </button>
        ) : (
          <div />
        )}

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {contextualLink ? (
            <a
              href={contextualLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#163a31] hover:underline"
            >
              View more on {contextualLink.label}
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </a>
          ) : null}
          {filter === "all"
            ? outboundReviewLinks.slice(1).map((link) => (
                <a
                  key={link.platform}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#5c6662] hover:text-[#171d1b] hover:underline"
                >
                  {link.label}
                  <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
                </a>
              ))
            : null}
        </div>
      </div>

      {/* Write a review modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171d1b]/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="write-review-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-md rounded-xl border border-[#e4e2da] bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close review modal"
              className="absolute right-4 top-4 rounded-full p-2 text-[#5c6662] transition hover:bg-[#f6f5f0] hover:text-[#171d1b]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>

            <h3 id="write-review-title" className="pr-8 text-lg font-semibold text-[#171d1b]">
              Write a review
            </h3>
            <p className="mt-1 text-xs text-[#5c6662]">{hotelName}</p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <span className="block text-xs font-medium text-[#5c6662]">Rating</span>
                <div className="mt-1.5 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`Rate ${star} out of 5`}
                      onClick={() => setRating(star)}
                      className="rounded p-1 transition hover:bg-[#f6f5f0]"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= rating
                            ? "fill-[#163a31] text-[#163a31]"
                            : "text-[#e4e2da]"
                        }`}
                        strokeWidth={1.5}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-semibold tabular-nums text-[#171d1b]">
                    {rating} / 5
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-[#5c6662]">
                  Your name
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g. Rohan Sharma"
                    className="mt-1 block h-10 w-full rounded-lg border border-[#e4e2da] bg-white px-3 text-sm text-[#171d1b] focus:border-[#163a31] focus:outline-none"
                  />
                </label>

                <label className="block text-xs font-medium text-[#5c6662]">
                  Trip type
                  <select
                    value={travelerType}
                    onChange={(e) => setTravelerType(e.target.value)}
                    className="mt-1 block h-10 w-full rounded-lg border border-[#e4e2da] bg-white px-3 text-sm text-[#171d1b] focus:border-[#163a31] focus:outline-none"
                  >
                    <option value="Couple">Couple</option>
                    <option value="Family">Family</option>
                    <option value="Solo">Solo</option>
                    <option value="Business">Business</option>
                    <option value="Friends">Friends</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs font-medium text-[#5c6662]">
                Title (optional)
                <input
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short summary of your stay"
                  className="mt-1 block h-10 w-full rounded-lg border border-[#e4e2da] bg-white px-3 text-sm text-[#171d1b] focus:border-[#163a31] focus:outline-none"
                />
              </label>

              <label className="block text-xs font-medium text-[#5c6662]">
                Review
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Share what stood out about the rooms, location, or service."
                  className="mt-1 block w-full rounded-lg border border-[#e4e2da] bg-white px-3 py-2 text-sm text-[#171d1b] focus:border-[#163a31] focus:outline-none"
                />
              </label>

              {submitError ? <p className="text-xs text-[#9f3a2b]">{submitError}</p> : null}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-lg border border-[#e4e2da] bg-white px-4 text-sm font-medium text-[#5c6662] hover:text-[#171d1b]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 rounded-lg bg-[#163a31] px-5 text-sm font-semibold text-white transition hover:bg-[#0f2922] disabled:opacity-60"
                >
                  {submitting ? "Posting..." : "Post review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
