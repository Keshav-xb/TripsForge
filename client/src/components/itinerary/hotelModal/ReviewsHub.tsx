import { useMemo, useState } from "react";
import { Loader2, ThumbsDown, ThumbsUp } from "lucide-react";
import { PlatformLogo, mapSourceToLogoId } from "./PlatformLogo";
import {
  buildGoogleTranslateUrl,
  detectReviewLanguage,
  formatScoreLabel,
  getScoreColorClasses,
  type HotelSentiment,
  type LiveGuestReview,
} from "./types";

type LanguageFilter = "en" | "all";
type SortOption = "relevant" | "newest" | "highest" | "lowest";

const INITIAL_DISPLAY_COUNT = 10;
const DISPLAY_STEP = 10;

function formatReviewDate(raw: string | null): string {
  if (!raw?.trim()) return "";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.trim();
  return parsed.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function buildPlatformSearchUrl(
  platform: "google" | "tripadvisor" | "booking",
  hotelName: string,
  cityName: string,
): string {
  const query = encodeURIComponent(`${hotelName} ${cityName} reviews`.trim());
  if (platform === "google") return `https://www.google.com/search?q=${query}`;
  if (platform === "tripadvisor") return `https://www.tripadvisor.com/Search?q=${query}`;
  return `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${hotelName} ${cityName}`.trim())}`;
}

export function ReviewsHub({
  hotelName,
  cityName,
  reviewScore,
  reviewCount,
  reviews,
  totalLoaded,
  hasMoreOnServer,
  isLoading,
  isLoadingMore,
  sentiment,
  onLoadMoreFromServer,
}: {
  hotelName: string;
  cityName: string;
  reviewScore?: number | null;
  reviewCount?: number | null;
  reviews: LiveGuestReview[];
  totalLoaded: number;
  hasMoreOnServer: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  sentiment: HotelSentiment | null;
  onLoadMoreFromServer: () => void;
}) {
  const [langFilter, setLangFilter] = useState<LanguageFilter>("en");
  const [sortBy, setSortBy] = useState<SortOption>("relevant");
  const [travelerFilter, setTravelerFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_DISPLAY_COUNT);

  // Classify language for every review once
  const enrichedReviews = useMemo(
    () =>
      reviews.map(r => ({
        review: r,
        lang: detectReviewLanguage(r),
        logoId: mapSourceToLogoId(r.source),
      })),
    [reviews],
  );

  const hasEnglishReviews = useMemo(
    () => enrichedReviews.some(item => item.lang.isEnglish),
    [enrichedReviews],
  );

  // Effective language filter: default to English only if English reviews exist
  const effectiveLang: LanguageFilter = hasEnglishReviews ? langFilter : "all";

  // Extract unique traveler types & real platforms present in fetched reviews
  const travelerTypes = useMemo(() => {
    const set = new Set<string>();
    for (const item of enrichedReviews) {
      if (item.review.travelerType?.trim()) set.add(item.review.travelerType.trim());
    }
    return Array.from(set).sort();
  }, [enrichedReviews]);

  const realPlatforms = useMemo(() => {
    const map = new Map<string, { key: string; label: string; logoId: ReturnType<typeof mapSourceToLogoId> }>();
    for (const item of enrichedReviews) {
      const raw = item.review.source?.trim();
      if (!raw) continue;
      const key = raw.toLowerCase();
      if (!map.has(key)) {
        map.set(key, { key, label: raw, logoId: item.logoId });
      }
    }
    return Array.from(map.values());
  }, [enrichedReviews]);

  const filteredAndSorted = useMemo(() => {
    const filtered = enrichedReviews.filter(item => {
      if (effectiveLang === "en" && !item.lang.isEnglish) return false;
      if (
        travelerFilter !== "all" &&
        (item.review.travelerType || "").toLowerCase() !== travelerFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        platformFilter !== "all" &&
        (item.review.source || "").toLowerCase() !== platformFilter.toLowerCase()
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      // Always keep English reviews ahead when viewing all languages in "relevant" mode
      if (sortBy === "relevant") {
        if (a.lang.isEnglish !== b.lang.isEnglish) return a.lang.isEnglish ? -1 : 1;
        const aRich = (a.review.pros?.length || 0) + (a.review.cons?.length || 0) + (a.review.body?.length || 0);
        const bRich = (b.review.pros?.length || 0) + (b.review.cons?.length || 0) + (b.review.body?.length || 0);
        return bRich - aRich;
      }
      if (sortBy === "newest") {
        const ta = a.review.date ? new Date(a.review.date).getTime() : 0;
        const tb = b.review.date ? new Date(b.review.date).getTime() : 0;
        return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
      }
      if (sortBy === "highest") {
        return (b.review.score ?? -1) - (a.review.score ?? -1);
      }
      return (a.review.score ?? 11) - (b.review.score ?? 11);
    });

    return sorted;
  }, [enrichedReviews, effectiveLang, travelerFilter, platformFilter, sortBy]);

  const displayed = filteredAndSorted.slice(0, visibleCount);
  const canShowMoreLocal = visibleCount < filteredAndSorted.length;
  const scoreLabel = formatScoreLabel(reviewScore);

  const handleShowMore = () => {
    if (canShowMoreLocal) {
      setVisibleCount(c => c + DISPLAY_STEP);
    } else if (hasMoreOnServer) {
      onLoadMoreFromServer();
      setVisibleCount(c => c + DISPLAY_STEP);
    }
  };

  const englishCount = useMemo(
    () => enrichedReviews.filter(i => i.lang.isEnglish).length,
    [enrichedReviews],
  );

  return (
    <section id="section-reviews" className="scroll-mt-28 py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#171d1b]">
            Guest reviews
          </h2>
          {totalLoaded > 0 && (
            <p className="mt-0.5 text-[12.5px] text-[#5c6662] tabular-nums">
              Showing {displayed.length} of {filteredAndSorted.length} matching ({totalLoaded} loaded
              {typeof reviewCount === "number" && reviewCount > totalLoaded
                ? ` · ${reviewCount.toLocaleString()} total`
                : ""}
              )
            </p>
          )}
        </div>

        {typeof reviewScore === "number" && reviewScore > 0 && (
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex h-10 min-w-[44px] items-center justify-center rounded-lg px-2 text-[16px] font-bold tabular-nums ${getScoreColorClasses(
                reviewScore,
              )}`}
            >
              {reviewScore.toFixed(1)}
            </span>
            <div>
              {scoreLabel && (
                <p className="text-[14px] font-semibold leading-tight text-[#171d1b]">
                  {scoreLabel}
                </p>
              )}
              {typeof reviewCount === "number" && reviewCount > 0 && (
                <p className="text-[12px] text-[#5c6662] tabular-nums">
                  {reviewCount.toLocaleString()} reviews
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Category sub-scores & pros/cons summary (only when returned by API) */}
      {sentiment && (sentiment.categories.length > 0 || sentiment.pros.length > 0 || sentiment.cons.length > 0) && (
        <div className="mt-5 rounded-xl border border-[#e4e2da] bg-[#f6f5f0] p-4">
          {sentiment.categories.length > 0 && (
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {sentiment.categories.slice(0, 8).map(cat => {
                const pct = Math.max(0, Math.min(100, (cat.score / 10) * 100));
                return (
                  <div key={cat.name}>
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="font-medium text-[#171d1b]">{cat.name}</span>
                      <span className="font-semibold text-[#171d1b] tabular-nums">
                        {cat.score.toFixed(1)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#e4e2da]">
                      <div
                        className="h-full rounded-full bg-[#163a31]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {(sentiment.pros.length > 0 || sentiment.cons.length > 0) && (
            <div
              className={`grid gap-4 sm:grid-cols-2 ${
                sentiment.categories.length > 0 ? "mt-4 border-t border-[#e4e2da] pt-4" : ""
              }`}
            >
              {sentiment.pros.length > 0 && (
                <div>
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1d4d40]">
                    <ThumbsUp className="h-3.5 w-3.5" strokeWidth={1.8} />
                    <span>Guests liked</span>
                  </p>
                  <ul className="mt-1.5 space-y-1 text-[12.5px] leading-snug text-[#2b3330]">
                    {sentiment.pros.slice(0, 4).map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}
              {sentiment.cons.length > 0 && (
                <div>
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#7f2814]">
                    <ThumbsDown className="h-3.5 w-3.5" strokeWidth={1.8} />
                    <span>Could improve</span>
                  </p>
                  <ul className="mt-1.5 space-y-1 text-[12.5px] leading-snug text-[#2b3330]">
                    {sentiment.cons.slice(0, 4).map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Filter & sort controls */}
      {totalLoaded > 0 && (
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {hasEnglishReviews && (
                <button
                  type="button"
                  onClick={() => {
                    setLangFilter("en");
                    setVisibleCount(INITIAL_DISPLAY_COUNT);
                  }}
                  className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-4 text-[13px] font-medium transition-colors ${
                    effectiveLang === "en"
                      ? "border-[#163a31] bg-[#163a31] text-white"
                      : "border-[#e4e2da] bg-white text-[#171d1b] hover:bg-[#f6f5f0]"
                  }`}
                >
                  English ({englishCount})
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setLangFilter("all");
                  setVisibleCount(INITIAL_DISPLAY_COUNT);
                }}
                className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-4 text-[13px] font-medium transition-colors ${
                  effectiveLang === "all"
                    ? "border-[#163a31] bg-[#163a31] text-white"
                    : "border-[#e4e2da] bg-white text-[#171d1b] hover:bg-[#f6f5f0]"
                }`}
              >
                All languages ({totalLoaded})
              </button>
            </div>

            <label className="shrink-0">
              <span className="sr-only">Sort reviews</span>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as SortOption)}
                className="min-h-[44px] rounded-lg border border-[#e4e2da] bg-white px-3 text-[13px] font-medium text-[#171d1b] focus:border-[#163a31] focus:outline-none"
              >
                <option value="relevant">Most relevant</option>
                <option value="newest">Newest</option>
                <option value="highest">Highest rated</option>
                <option value="lowest">Lowest rated</option>
              </select>
            </label>
          </div>

          {/* Platform filter strip (only real platforms present in data) */}
          {realPlatforms.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => {
                  setPlatformFilter("all");
                  setVisibleCount(INITIAL_DISPLAY_COUNT);
                }}
                className={`inline-flex min-h-[40px] shrink-0 items-center rounded-full border px-3.5 text-[12.5px] font-medium transition-colors ${
                  platformFilter === "all"
                    ? "border-[#163a31] bg-[#ebf1ee] text-[#1d4d40]"
                    : "border-[#e4e2da] bg-white text-[#5c6662] hover:text-[#171d1b]"
                }`}
              >
                All sources
              </button>
              {realPlatforms.map(p => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    setPlatformFilter(p.key);
                    setVisibleCount(INITIAL_DISPLAY_COUNT);
                  }}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-medium transition-colors ${
                    platformFilter === p.key
                      ? "border-[#163a31] bg-[#ebf1ee] text-[#1d4d40]"
                      : "border-[#e4e2da] bg-white text-[#5c6662] hover:text-[#171d1b]"
                  }`}
                >
                  {p.logoId && <PlatformLogo platform={p.logoId} size="sm" />}
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Traveler type chips */}
          {travelerTypes.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => {
                  setTravelerFilter("all");
                  setVisibleCount(INITIAL_DISPLAY_COUNT);
                }}
                className={`inline-flex min-h-[38px] shrink-0 items-center rounded-lg border px-3 text-[12.5px] font-medium transition-colors ${
                  travelerFilter === "all"
                    ? "border-[#171d1b] bg-[#171d1b] text-white"
                    : "border-[#e4e2da] bg-white text-[#5c6662] hover:text-[#171d1b]"
                }`}
              >
                All travelers
              </button>
              {travelerTypes.map(type => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setTravelerFilter(type);
                    setVisibleCount(INITIAL_DISPLAY_COUNT);
                  }}
                  className={`inline-flex min-h-[38px] shrink-0 items-center rounded-lg border px-3 text-[12.5px] font-medium transition-colors ${
                    travelerFilter === type
                      ? "border-[#171d1b] bg-[#171d1b] text-white"
                      : "border-[#e4e2da] bg-white text-[#5c6662] hover:text-[#171d1b]"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Review list */}
      <div className="mt-5">
        {isLoading && totalLoaded === 0 ? (
          <div className="flex items-center gap-2 py-8 text-[13.5px] text-[#5c6662]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading guest reviews...</span>
          </div>
        ) : displayed.length === 0 ? (
          <div className="rounded-xl border border-[#e4e2da] bg-[#f6f5f0] p-5 text-[13.5px] text-[#5c6662]">
            No individual reviews were returned for the current filters.
          </div>
        ) : (
          <div className="divide-y divide-[#e4e2da] border-y border-[#e4e2da]">
            {displayed.map(({ review, lang, logoId }) => {
              const dateText = formatReviewDate(review.date);
              const metaParts = [review.travelerType, review.country, dateText].filter(Boolean);
              const fullTextForTranslate = [review.headline, review.pros, review.cons, review.body]
                .filter(Boolean)
                .join("\n");
              const hasSplitProsCons = Boolean(review.pros || review.cons);

              return (
                <article key={review.id} className="py-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#171d1b]">
                        {review.authorName || "Verified guest"}
                      </p>
                      {metaParts.length > 0 && (
                        <p className="mt-0.5 text-[12px] text-[#5c6662]">
                          {metaParts.join(" · ")}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {review.score !== null && (
                        <span
                          className={`inline-flex h-8 min-w-[36px] items-center justify-center rounded-md px-2 text-[13px] font-bold tabular-nums ${getScoreColorClasses(
                            review.score,
                          )}`}
                        >
                          {review.score.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Mandatory source badge & optional language tag */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e4e2da] bg-[#f6f5f0] px-2.5 py-0.5 text-[11.5px] font-medium text-[#2b3330]">
                      {review.source && logoId ? (
                        <>
                          <PlatformLogo platform={logoId} size="sm" />
                          <span>{review.source}</span>
                        </>
                      ) : (
                        <span>{review.source || "Verified Guest Review"}</span>
                      )}
                    </span>

                    {!lang.isEnglish && (
                      <>
                        <span className="inline-flex items-center rounded-full border border-[#e4e2da] bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-[#5c6662]">
                          {lang.label}
                        </span>
                        {fullTextForTranslate && (
                          <a
                            href={buildGoogleTranslateUrl(fullTextForTranslate)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[12px] font-semibold text-[#163a31] underline-offset-2 hover:underline"
                          >
                            Translate
                          </a>
                        )}
                      </>
                    )}
                  </div>

                  {review.headline && (
                    <h3 className="mt-3 text-[14.5px] font-semibold text-[#171d1b]">
                      {review.headline}
                    </h3>
                  )}

                  {hasSplitProsCons ? (
                    <div className="mt-2.5 space-y-2 text-[13.5px] leading-relaxed text-[#2b3330]">
                      {review.pros && (
                        <div className="flex items-start gap-2">
                          <ThumbsUp
                            className="mt-1 h-3.5 w-3.5 shrink-0 text-[#1d4d40]"
                            strokeWidth={1.8}
                          />
                          <div>
                            <span className="font-semibold text-[#171d1b]">Liked: </span>
                            <span>{review.pros}</span>
                          </div>
                        </div>
                      )}
                      {review.cons && (
                        <div className="flex items-start gap-2">
                          <ThumbsDown
                            className="mt-1 h-3.5 w-3.5 shrink-0 text-[#7f2814]"
                            strokeWidth={1.8}
                          />
                          <div>
                            <span className="font-semibold text-[#171d1b]">Could improve: </span>
                            <span>{review.cons}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : review.body ? (
                    <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#2b3330]">
                      {review.body}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination button */}
      {(canShowMoreLocal || hasMoreOnServer) && (
        <div className="mt-5">
          <button
            type="button"
            disabled={isLoadingMore}
            onClick={handleShowMore}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#163a31] bg-white px-5 text-[13.5px] font-semibold text-[#163a31] transition-colors hover:bg-[#ebf1ee] disabled:opacity-60 sm:w-auto"
          >
            {isLoadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {isLoadingMore
                ? "Loading more reviews..."
                : "Show more reviews"}
            </span>
          </button>
        </div>
      )}

      {/* Read more guest reviews on external platforms (ZERO redirect arrows) */}
      <div className="mt-7 pt-5 border-t border-[#e4e2da]">
        <p className="text-[12.5px] font-medium text-[#5c6662]">
          Read more guest reviews on
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {(
            [
              { id: "google", label: "Google Reviews" },
              { id: "tripadvisor", label: "TripAdvisor" },
              { id: "booking", label: "Booking.com" },
            ] as const
          ).map(item => (
            <a
              key={item.id}
              href={buildPlatformSearchUrl(item.id, hotelName, cityName)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#e4e2da] bg-white px-4 text-[13px] font-medium text-[#171d1b] transition-colors hover:border-[#163a31] hover:bg-[#f6f5f0]"
            >
              <PlatformLogo platform={item.id} size="sm" />
              <span>{item.label}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
