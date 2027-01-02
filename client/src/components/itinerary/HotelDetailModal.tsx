import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Star, X } from "lucide-react";
import {
  buildStayPartnerOptions,
  cleanRoomName,
  formatBoardLabel,
  sanitizeDisplayAddress,
} from "@/lib/bookingPartners";
import type { GeoPoint } from "@/lib/placeIntelligence";
import { AboutSection } from "./hotelModal/AboutSection";
import { HotelGallery } from "./hotelModal/HotelGallery";
import { LocationSection } from "./hotelModal/LocationSection";
import { PartnerOffers } from "./hotelModal/PartnerOffers";
import { mapSourceToLogoId } from "./hotelModal/PlatformLogo";
import { PoliciesSection } from "./hotelModal/PoliciesSection";
import { ReviewsHub } from "./hotelModal/ReviewsHub";
import { RoomAndAmenities } from "./hotelModal/RoomAndAmenities";
import { StickyBookingBar } from "./hotelModal/StickyBookingBar";
import {
  formatCancelDate,
  formatScoreLabel,
  getScoreColorClasses,
  type HotelFullDetails,
  type HotelImageItem,
  type HotelSentiment,
  type LiveGuestReview,
  type ModalPartnerOption,
} from "./hotelModal/types";

export type HotelDetailOffer = {
  hotelId: string;
  name: string;
  address?: string;
  city?: string;
  country?: string;
  description?: string;
  importantInfo?: string;
  image?: string;
  images?: string[];
  amenities?: string[];
  checkInTime?: string;
  checkInUntil?: string;
  checkOutTime?: string;
  cancellationDeadline?: string;
  phone?: string;
  propertyType?: string;
  chain?: string;
  location?: GeoPoint;
  rating?: number | null;
  reviewScore?: number | null;
  reviewCount?: number | null;
  price?: number | null;
  currency?: string;
  roomName?: string;
  boardType?: string;
  refundable?: boolean;
  offerId?: string;
};

type AnchorTab = {
  id: string;
  label: string;
  targetId: string;
};

const ANCHOR_TABS: AnchorTab[] = [
  { id: "overview", label: "Overview", targetId: "section-overview" },
  { id: "deals", label: "Deals", targetId: "partner-deals" },
  { id: "amenities", label: "Amenities", targetId: "section-amenities" },
  { id: "location", label: "Location", targetId: "section-location" },
  { id: "reviews", label: "Reviews", targetId: "section-reviews" },
];

export function HotelDetailModal({
  hotel,
  cityName,
  fullDestination,
  startDate,
  endDate,
  nights,
  adults,
  currency,
  onOpenDirections,
  onClose,
}: {
  hotel: HotelDetailOffer;
  cityName: string;
  fullDestination: string;
  startDate: string;
  endDate: string;
  nights: number;
  adults: number;
  currency: string;
  bookingMode?: "sandbox" | "live";
  onOpenDirections?: (hotel: HotelDetailOffer) => void;
  onClose: () => void;
}) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<string>("deals");
  const [dealsHighlighted, setDealsHighlighted] = useState(false);

  const [details, setDetails] = useState<HotelFullDetails | null>(null);
  const [reviews, setReviews] = useState<LiveGuestReview[]>([]);
  const [totalLoaded, setTotalLoaded] = useState(0);
  const [hasMoreReviews, setHasMoreReviews] = useState(false);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [sentiment, setSentiment] = useState<HotelSentiment | null>(null);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsLoadingMore, setReviewsLoadingMore] = useState(false);

  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);

  // Lock background scroll and allow Escape to close
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  // Fetch full hotel details (photos with captions, un-truncated HTML description, policies, nearby places, sentiment)
  useEffect(() => {
    if (!hotel.hotelId) return;
    let active = true;
    setDetails(null);
    const inputParam = encodeURIComponent(
      JSON.stringify({ json: { hotelId: hotel.hotelId } }),
    );
    fetch(`/api/trpc/hotels.details?input=${inputParam}`)
      .then(res => (res.ok ? res.json() : null))
      .then((payload: { result?: { data?: { json?: { details?: HotelFullDetails | null } } } } | null) => {
        if (!active) return;
        const data = payload?.result?.data?.json?.details ?? null;
        if (data) setDetails(data);
      })
      .catch(() => {
        // Keep initial search snapshot cleanly if details request fails
      });
    return () => {
      active = false;
    };
  }, [hotel.hotelId]);

  // Fetch large initial batch of guest reviews (English-first + real pagination + sentiment)
  useEffect(() => {
    if (!hotel.hotelId) return;
    let active = true;
    setReviewsLoading(true);
    setReviews([]);
    setTotalLoaded(0);
    setHasMoreReviews(false);
    setNextOffset(null);
    setSentiment(null);
    setSelectedPartnerId(null);

    const inputParam = encodeURIComponent(
      JSON.stringify({
        json: {
          hotelId: hotel.hotelId,
          limit: 80,
          offset: 0,
          getSentiment: true,
        },
      }),
    );

    fetch(`/api/trpc/hotels.reviews?input=${inputParam}`)
      .then(res => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            result?: {
              data?: {
                json?: {
                  reviews?: LiveGuestReview[];
                  totalLoaded?: number;
                  hasMore?: boolean;
                  nextOffset?: number | null;
                  sentiment?: HotelSentiment | null;
                };
              };
            };
          } | null,
        ) => {
          if (!active) return;
          const json = payload?.result?.data?.json;
          if (json && Array.isArray(json.reviews)) {
            setReviews(json.reviews);
            setTotalLoaded(json.totalLoaded ?? json.reviews.length);
            setHasMoreReviews(Boolean(json.hasMore));
            setNextOffset(typeof json.nextOffset === "number" ? json.nextOffset : null);
            if (json.sentiment) setSentiment(json.sentiment);
          }
        },
      )
      .catch(() => {
        // Keep empty state cleanly if reviews endpoint times out
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hotel.hotelId]);

  const handleLoadMoreReviews = useCallback(() => {
    if (!hotel.hotelId || !hasMoreReviews || reviewsLoadingMore || nextOffset === null) return;
    setReviewsLoadingMore(true);

    const inputParam = encodeURIComponent(
      JSON.stringify({
        json: {
          hotelId: hotel.hotelId,
          limit: 80,
          offset: nextOffset,
          getSentiment: false,
        },
      }),
    );

    fetch(`/api/trpc/hotels.reviews?input=${inputParam}`)
      .then(res => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            result?: {
              data?: {
                json?: {
                  reviews?: LiveGuestReview[];
                  hasMore?: boolean;
                  nextOffset?: number | null;
                };
              };
            };
          } | null,
        ) => {
          const json = payload?.result?.data?.json;
          if (json && Array.isArray(json.reviews) && json.reviews.length > 0) {
            setReviews(prev => {
              const seen = new Set(prev.map(r => r.id));
              const appended = json.reviews!.filter(r => !seen.has(r.id));
              const merged = [...prev, ...appended];
              setTotalLoaded(merged.length);
              return merged;
            });
            setHasMoreReviews(Boolean(json.hasMore));
            setNextOffset(typeof json.nextOffset === "number" ? json.nextOffset : null);
          } else {
            setHasMoreReviews(false);
            setNextOffset(null);
          }
        },
      )
      .catch(() => {
        setHasMoreReviews(false);
      })
      .finally(() => {
        setReviewsLoadingMore(false);
      });
  }, [hotel.hotelId, hasMoreReviews, reviewsLoadingMore, nextOffset]);

  // Merge details payload with initial hotel snapshot cleanly (zero fabricated fallbacks)
  const effectiveCity = details?.city || hotel.city || cityName || fullDestination;
  const effectiveCountry = details?.country || hotel.country;
  const effectiveAddress = sanitizeDisplayAddress(details?.address || hotel.address);
  const effectiveNeighborhood = details?.neighborhood || undefined;
  const effectiveLocation = details?.location || hotel.location;
  const effectiveStarsRaw = details?.stars ?? hotel.rating ?? null;
  const effectiveStars =
    typeof effectiveStarsRaw === "number" && effectiveStarsRaw >= 1 && effectiveStarsRaw <= 5
      ? Math.round(effectiveStarsRaw)
      : 0;
  const effectiveReviewScoreRaw = details?.reviewScore ?? hotel.reviewScore ?? null;
  const effectiveReviewScore =
    typeof effectiveReviewScoreRaw === "number" && effectiveReviewScoreRaw > 0
      ? effectiveReviewScoreRaw
      : null;
  const effectiveReviewCount = details?.reviewCount ?? hotel.reviewCount ?? null;
  const effectiveSentiment = sentiment ?? details?.sentiment ?? null;

  const galleryImages: HotelImageItem[] = useMemo(() => {
    if (details?.images && details.images.length > 0) return details.images;
    const rawList =
      hotel.images && hotel.images.length > 0
        ? hotel.images
        : hotel.image
          ? [hotel.image]
          : [];
    return rawList.filter(Boolean).map(url => ({ url, caption: null }));
  }, [details?.images, hotel.images, hotel.image]);

  const effectiveAmenities = useMemo(() => {
    if (details?.amenities && details.amenities.length > 0) return details.amenities;
    return hotel.amenities || [];
  }, [details?.amenities, hotel.amenities]);

  const safeNights = Math.max(1, nights);
  const effectiveCurrency = hotel.currency || currency || "INR";
  const nightlyPrice =
    typeof hotel.price === "number" && Number.isFinite(hotel.price) && hotel.price > 0
      ? hotel.price
      : null;
  const totalStayPrice = nightlyPrice !== null ? nightlyPrice * safeNights : null;

  const roomInfo = cleanRoomName(hotel.roomName);
  const roomTitle = roomInfo.title;
  const boardLabel = formatBoardLabel(hotel.boardType);
  const cancelDate = formatCancelDate(hotel.cancellationDeadline);

  // Build partner options strictly excluding TripsForge (direct booking isn't live yet)
  const partnerOptions: ModalPartnerOption[] = useMemo(() => {
    const rawPartners = buildStayPartnerOptions({
      hotelName: hotel.name,
      cityName: effectiveCity,
      fullDestination: fullDestination || effectiveCity,
      startDate,
      endDate,
      adults,
      nights: safeNights,
    }).filter(p => p.id !== "tripsforge");

    const list: ModalPartnerOption[] = rawPartners.map(partner => {
      const logoId =
        mapSourceToLogoId(partner.name) ||
        (partner.id === "booking" || partner.id === "agoda" || partner.id === "expedia"
          ? partner.id
          : "booking");

      // Never fabricate partner-specific prices when not supplied by that partner's own API
      return {
        id: partner.id,
        name: partner.name,
        href: partner.href,
        logoId,
        pricePerNight: null,
        totalPrice: null,
        currency: effectiveCurrency,
        provenance: "Compare live availability & taxes on booking site",
        isLowestVerified: false,
        ctaLabel: "Check Rate",
      };
    });

    return list;
  }, [
    hotel.name,
    effectiveCity,
    fullDestination,
    startDate,
    endDate,
    adults,
    effectiveCurrency,
    safeNights,
  ]);

  const selectedPartner = useMemo(
    () => partnerOptions.find(p => p.id === selectedPartnerId) ?? null,
    [partnerOptions, selectedPartnerId],
  );

  const lowestPartnerNightly = useMemo(() => {
    const priced = partnerOptions
      .map(p => p.pricePerNight)
      .filter((v): v is number => typeof v === "number" && v > 0);
    if (priced.length > 0) return Math.min(...priced);
    return nightlyPrice;
  }, [partnerOptions, nightlyPrice]);

  const lowestPartnerTotal = useMemo(() => {
    const priced = partnerOptions
      .map(p => p.totalPrice)
      .filter((v): v is number => typeof v === "number" && v > 0);
    if (priced.length > 0) return Math.min(...priced);
    return totalStayPrice;
  }, [partnerOptions, totalStayPrice]);

  const scrollToSection = useCallback((targetId: string, tabId?: string) => {
    if (tabId) setActiveTab(tabId);
    const container = scrollContainerRef.current;
    const el = document.getElementById(targetId);
    if (!container || !el) return;
    const top = el.offsetTop - 96;
    container.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, []);

  const handleCompareDeals = useCallback(() => {
    scrollToSection("partner-deals", "deals");
    setDealsHighlighted(true);
    window.setTimeout(() => setDealsHighlighted(false), 1200);
  }, [scrollToSection]);

  const scoreLabel = formatScoreLabel(effectiveReviewScore);
  const addressLine = [effectiveAddress, effectiveNeighborhood, effectiveCity]
    .filter((v, i, arr): v is string => Boolean(v && v.trim()) && arr.indexOf(v) === i)
    .join(", ");

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={hotel.name}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#171d1b]/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[100dvh] w-full max-w-4xl flex-col overflow-hidden bg-white shadow-2xl sm:max-h-[92vh] sm:rounded-2xl sm:border sm:border-[#e4e2da]">
        {/* Sticky modal header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#e4e2da] bg-[#f6f5f0]/95 px-4 py-2.5 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/assets/tripsforge-logo-192.png"
              alt="TripsForge"
              className="h-7 w-7 shrink-0 rounded-md object-contain"
            />
            <div className="min-w-0 truncate text-[13px] text-[#5c6662]">
              <span className="font-semibold text-[#171d1b]">TripsForge</span>
              {effectiveCity ? (
                <>
                  <span className="mx-1.5 text-[#b5b2a8]">/</span>
                  <span>{effectiveCity}</span>
                </>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close hotel details"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#e4e2da] bg-white text-[#171d1b] transition-colors hover:bg-[#ebf1ee]"
          >
            <X className="h-5 w-5" strokeWidth={1.8} />
          </button>
        </header>

        {/* Scrollable body */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto overflow-x-hidden bg-white"
        >
          {/* Swipeable photo gallery */}
          <HotelGallery hotelName={hotel.name} images={galleryImages} />

          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            {/* Property identity & quick facts */}
            <div className="border-b border-[#e4e2da] py-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {effectiveStars > 0 && (
                      <span
                        className="inline-flex items-center gap-0.5 rounded-md bg-[#f6f5f0] px-2 py-0.5 text-[#c46f2d]"
                        aria-label={`${effectiveStars}-star property`}
                      >
                        {Array.from({ length: effectiveStars }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </span>
                    )}
                    {details?.propertyType || hotel.propertyType ? (
                      <span className="text-[12px] font-medium text-[#5c6662]">
                        {details?.propertyType || hotel.propertyType}
                      </span>
                    ) : null}
                  </div>

                  <h1 className="mt-2 text-[22px] font-bold leading-tight tracking-[-0.02em] text-[#171d1b] sm:text-[26px]">
                    {hotel.name}
                  </h1>

                  {addressLine && (
                    <p className="mt-1.5 text-[13.5px] leading-snug text-[#5c6662]">
                      {addressLine}
                    </p>
                  )}
                </div>

                {effectiveReviewScore !== null && (
                  <button
                    type="button"
                    onClick={() => scrollToSection("section-reviews", "reviews")}
                    className="flex shrink-0 items-center gap-2.5 rounded-xl border border-[#e4e2da] bg-[#f6f5f0] px-3 py-2 text-left transition-colors hover:bg-[#ebf1ee]"
                  >
                    <span
                      className={`inline-flex h-9 min-w-[40px] items-center justify-center rounded-lg px-1.5 text-[15px] font-bold tabular-nums ${getScoreColorClasses(
                        effectiveReviewScore,
                      )}`}
                    >
                      {effectiveReviewScore.toFixed(1)}
                    </span>
                    <div>
                      {scoreLabel && (
                        <p className="text-[13px] font-semibold leading-tight text-[#171d1b]">
                          {scoreLabel}
                        </p>
                      )}
                      {typeof effectiveReviewCount === "number" && effectiveReviewCount > 0 && (
                        <p className="text-[11.5px] text-[#5c6662] tabular-nums">
                          {effectiveReviewCount.toLocaleString()} reviews
                        </p>
                      )}
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* Sticky horizontal anchor tabs */}
            <nav
              aria-label="Hotel sections"
              className="sticky top-0 z-10 -mx-4 flex gap-1 overflow-x-auto border-b border-[#e4e2da] bg-white/95 px-4 backdrop-blur-sm [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
            >
              {ANCHOR_TABS.map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => scrollToSection(tab.targetId, tab.id)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center border-b-2 px-3.5 text-[13.5px] font-semibold transition-colors ${
                    activeTab === tab.id
                      ? "border-[#163a31] text-[#163a31]"
                      : "border-transparent text-[#5c6662] hover:text-[#171d1b]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            {/* Partner booking comparison (#partner-deals) */}
            <PartnerOffers
              nights={safeNights}
              guests={adults}
              roomTitle={roomTitle}
              boardLabel={boardLabel}
              refundable={Boolean(hotel.refundable)}
              cancelDate={cancelDate}
              pricePerNight={nightlyPrice}
              totalPrice={totalStayPrice}
              currency={effectiveCurrency}
              partners={partnerOptions}
              selectedPartnerId={selectedPartnerId}
              highlighted={dealsHighlighted}
              onSelectPartner={partner => setSelectedPartnerId(partner.id)}
            />

            {/* About this stay (#section-overview) */}
            <AboutSection descriptionHtml={details?.descriptionHtml || hotel.description} />

            {/* Amenities & facilities (#section-amenities) */}
            <RoomAndAmenities amenities={effectiveAmenities} />

            {/* Policies & stay details (#section-policies) */}
            <PoliciesSection
              checkInTime={details?.checkInTime || hotel.checkInTime}
              checkInUntil={details?.checkInUntil || hotel.checkInUntil}
              checkOutTime={details?.checkOutTime || hotel.checkOutTime}
              refundable={hotel.refundable}
              cancellationDeadline={hotel.cancellationDeadline}
              boardLabel={boardLabel}
              phone={details?.phone || hotel.phone}
              email={details?.email}
              policies={details?.policies || []}
              importantInfoHtml={details?.importantInfoHtml || hotel.importantInfo}
            />

            {/* Location & nearby (#section-location) */}
            <LocationSection
              hotelName={hotel.name}
              address={effectiveAddress}
              neighborhood={effectiveNeighborhood}
              cityName={effectiveCity}
              country={effectiveCountry}
              location={effectiveLocation}
              nearbyPlaces={details?.nearbyPlaces || []}
              onOpenDirections={onOpenDirections ? () => onOpenDirections(hotel) : undefined}
            />

            {/* Guest reviews hub (#section-reviews) */}
            <ReviewsHub
              hotelName={hotel.name}
              cityName={effectiveCity}
              reviewScore={effectiveReviewScore}
              reviewCount={effectiveReviewCount}
              reviews={reviews}
              totalLoaded={totalLoaded}
              hasMoreOnServer={hasMoreReviews}
              isLoading={reviewsLoading}
              isLoadingMore={reviewsLoadingMore}
              sentiment={effectiveSentiment}
              onLoadMoreFromServer={handleLoadMoreReviews}
            />

            {/* Extra breathing room so StickyBookingBar never overlaps bottom links */}
            <div className="h-6" aria-hidden="true" />
          </div>
        </div>

        {/* Smart sticky bottom bar */}
        <StickyBookingBar
          lowestNightlyPrice={lowestPartnerNightly}
          lowestTotalPrice={lowestPartnerTotal}
          currency={effectiveCurrency}
          nights={safeNights}
          selectedPartner={selectedPartner}
          onCompareDeals={handleCompareDeals}
        />
      </div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(modalContent, document.body);
}
