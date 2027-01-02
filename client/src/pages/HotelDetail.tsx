import { useEffect, useMemo, useState } from "react";
import { Link, useRoute } from "wouter";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  MapPin,
  Phone,
  X,
} from "lucide-react";
import { DirectCheckoutModal } from "@/components/hotel/DirectCheckoutModal";
import {
  getRateKey,
  PriceComparisonTable,
} from "@/components/hotel/PriceComparisonTable";
import { ReviewsSection } from "@/components/hotel/ReviewsSection";
import {
  diffNights,
  formatDistanceMeters,
  formatMoney,
  formatRelativeTime,
  formatStayDate,
  type HotelRate,
  type HotelReview,
  type VerifiedHotelBundle,
} from "@/components/hotel/types";

const ANCHOR_TABS = [
  { id: "prices", label: "Prices" },
  { id: "rooms", label: "Rooms" },
  { id: "location", label: "Location & transit" },
  { id: "amenities", label: "Amenities" },
  { id: "reviews", label: "Reviews" },
  { id: "policies", label: "Policies" },
] as const;

const PROVIDER_LABELS: Record<HotelRate["provider"], string> = {
  nuitee: "TripsForge Direct",
  travelpayouts: "Hotellook",
  agoda: "Agoda",
  booking: "Booking.com",
  expedia: "Expedia",
};

function getInitialSearchDates() {
  const params = new URLSearchParams(window.location.search);
  const start = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 2 * 24 * 60 * 60 * 1000);
  return {
    checkIn: params.get("checkIn") || start.toISOString().slice(0, 10),
    checkOut: params.get("checkOut") || end.toISOString().slice(0, 10),
    guests: Math.min(16, Math.max(1, Number(params.get("guests") || 2) || 2)),
    currency: (params.get("currency") || "INR").toUpperCase().slice(0, 3),
  };
}

function readSavedSlugs(): string[] {
  try {
    const raw = window.localStorage.getItem("tripsforge:saved-hotels");
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === "string") : [];
  } catch {
    return [];
  }
}

export default function HotelDetail() {
  const [, params] = useRoute<{ slug: string }>("/hotels/:slug");
  const slug = params?.slug || "";

  const [query, setQuery] = useState(getInitialSearchDates);
  const [bundle, setBundle] = useState<VerifiedHotelBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [breakfastOnly, setBreakfastOnly] = useState(false);
  const [includeTaxes, setIncludeTaxes] = useState(true);
  const [selectedRateKey, setSelectedRateKey] = useState<string | null>(null);
  const [selectedRate, setSelectedRate] = useState<HotelRate | null>(null);
  const [activeAnchor, setActiveAnchor] = useState<string>("prices");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  // Lightbox state
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    setSaved(readSavedSlugs().includes(slug));
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    setNotFound(false);

    const qs = new URLSearchParams({
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      guests: String(query.guests),
      currency: query.currency,
    });

    fetch(`/api/hotels/${encodeURIComponent(slug)}?${qs.toString()}`)
      .then(async (res) => {
        if (res.status === 404) {
          if (active) setNotFound(true);
          return null;
        }
        if (!res.ok) {
          const text = await res.json().catch(() => ({ error: "Failed to load hotel" }));
          throw new Error((text as { error?: string }).error || "Failed to load hotel");
        }
        return (await res.json()) as VerifiedHotelBundle;
      })
      .then((data) => {
        if (active && data) {
          setBundle(data);
          if (data.rates.length > 0) {
            setSelectedRate(data.rates[0]);
            setSelectedRateKey(getRateKey(data.rates[0], 0));
          } else {
            setSelectedRate(null);
            setSelectedRateKey(null);
          }
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load hotel");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, query.checkIn, query.checkOut, query.guests, query.currency]);

  // Inject page title + Schema.org Hotel JSON-LD
  useEffect(() => {
    if (!bundle) return;
    const { hotel } = bundle;
    const prevTitle = document.title;
    document.title = `${hotel.name}, ${hotel.city} | TripsForge`;

    const jsonLd: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "Hotel",
      name: hotel.name,
      url: `${window.location.origin}/hotels/${hotel.slug}`,
      address: {
        "@type": "PostalAddress",
        streetAddress: hotel.address || undefined,
        addressLocality: hotel.city,
        addressCountry: hotel.country,
      },
      telephone: hotel.phone || undefined,
      checkinTime: hotel.checkInTime || undefined,
      checkoutTime: hotel.checkOutTime || undefined,
      image: hotel.photos.map((p) => p.url),
    };

    if (hotel.ratingValue !== null && hotel.ratingCount !== null && hotel.ratingCount > 0) {
      jsonLd.aggregateRating = {
        "@type": "AggregateRating",
        ratingValue: hotel.ratingValue,
        reviewCount: hotel.ratingCount,
      };
    }

    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "tripsforge-hotel-jsonld";
    script.textContent = JSON.stringify(jsonLd);
    document.getElementById("tripsforge-hotel-jsonld")?.remove();
    document.head.appendChild(script);

    return () => {
      document.title = prevTitle;
      document.getElementById("tripsforge-hotel-jsonld")?.remove();
    };
  }, [bundle]);

  // Keyboard controls for Lightbox
  useEffect(() => {
    if (lightboxIdx === null || !bundle || bundle.hotel.photos.length === 0) return;
    const total = bundle.hotel.photos.length;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      if (e.key === "ArrowRight") setLightboxIdx((i) => (i === null ? 0 : (i + 1) % total));
      if (e.key === "ArrowLeft")
        setLightboxIdx((i) => (i === null ? 0 : (i - 1 + total) % total));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIdx, bundle]);

  const toggleSave = () => {
    const existing = readSavedSlugs();
    const next = existing.includes(slug)
      ? existing.filter((s) => s !== slug)
      : [...existing, slug];
    try {
      window.localStorage.setItem("tripsforge:saved-hotels", JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
    setSaved(next.includes(slug));
  };

  const handleReviewAdded = (review: HotelReview) => {
    setBundle((prev) =>
      prev ? { ...prev, reviews: [review, ...prev.reviews] } : prev
    );
  };

  const nights = diffNights(query.checkIn, query.checkOut);
  const nuiteeRooms = useMemo(
    () => (bundle ? bundle.rates.filter((r) => r.provider === "nuitee") : []),
    [bundle]
  );

  if (loading) {
    return (
      <main className="min-h-screen bg-white" style={{ fontFamily: "var(--font-inter)" }}>
        <div className="border-b border-[#e4e2da] bg-[#f6f5f0]">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
            <div className="h-5 w-32 animate-pulse bg-[#e4e2da]" />
            <div className="h-8 w-24 animate-pulse bg-[#e4e2da]" />
          </div>
        </div>
        <div className="mx-auto max-w-6xl animate-pulse space-y-6 px-4 py-6 sm:px-6">
          <div className="h-[340px] w-full rounded-xl bg-[#f6f5f0] sm:h-[400px]" />
          <div className="h-9 w-2/3 bg-[#f6f5f0]" />
          <div className="h-4 w-1/2 bg-[#f6f5f0]" />
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="h-64 bg-[#f6f5f0] lg:col-span-8" />
            <div className="h-64 rounded-xl border border-[#e4e2da] bg-white lg:col-span-4" />
          </div>
        </div>
      </main>
    );
  }

  if (notFound) {
    return (
      <main
        className="flex min-h-screen items-center justify-center bg-white px-5 py-16"
        style={{ fontFamily: "var(--font-inter)" }}
      >
        <div className="max-w-md text-center">
          <h1
            className="text-3xl font-semibold text-[#171d1b]"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            Hotel not found
          </h1>
          <p className="mt-2 text-sm text-[#5c6662]">
            This property isn&apos;t in the TripsForge verified catalog yet.
          </p>
          <Link
            href="/hotels"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-[#163a31] px-5 text-sm font-semibold text-white transition hover:bg-[#0f2922]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Browse hotels
          </Link>
        </div>
      </main>
    );
  }

  if (error || !bundle) {
    return (
      <main
        className="flex min-h-screen items-center justify-center bg-white px-5 py-16"
        style={{ fontFamily: "var(--font-inter)" }}
      >
        <div className="max-w-md text-center">
          <h1
            className="text-3xl font-semibold text-[#171d1b]"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            Unable to load stay details
          </h1>
          <p className="mt-2 text-sm text-[#5c6662]">{error || "Please try again shortly."}</p>
          <button
            type="button"
            onClick={() => setQuery((q) => ({ ...q }))}
            className="mt-6 inline-flex h-10 items-center rounded-lg bg-[#163a31] px-5 text-sm font-semibold text-white transition hover:bg-[#0f2922]"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  const { hotel, rates, partnerLinks, outboundReviewLinks, reviews, providerStatus } = bundle;
  const photos = hotel.photos;
  const summaryRate = selectedRate || rates[0] || null;
  const summaryTotal = summaryRate
    ? includeTaxes || summaryRate.basePrice === null
      ? summaryRate.totalPrice
      : summaryRate.basePrice
    : null;
  const summaryPerNight = summaryTotal !== null ? Math.round(summaryTotal / nights) : null;
  const mapsUrl =
    hotel.latitude !== null && hotel.longitude !== null
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${hotel.latitude},${hotel.longitude}`
        )}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${hotel.name} ${hotel.address || ""} ${hotel.city} ${hotel.country}`
        )}`;

  const lastCheckedRel = formatRelativeTime(bundle.lastUpdatedAt) || "just now";
  const formatProviderLabel = (status: string) => {
    if (status === "ok" || status === "cached") return `verified ${lastCheckedRel}`;
    if (status === "empty") return "no rates returned";
    if (status === "blocked_robots") return "robots.txt respected";
    if (status === "error") return "temporarily unavailable";
    return "not configured";
  };

  const hasRefundableRate = rates.some((r) => r.refundable === true);

  return (
    <div
      className="min-h-screen bg-white pb-24 text-[#171d1b] lg:pb-16"
      style={{ fontFamily: "var(--font-inter)" }}
    >
      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[#e4e2da] bg-[#f6f5f0]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="flex shrink-0 items-center gap-2">
              <img
                src="/assets/tripsforge-logo-192.png"
                alt="TripsForge"
                className="h-7 w-7 rounded object-contain"
              />
              <span
                className="text-lg font-semibold leading-none tracking-tight text-[#171d1b]"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                TripsForge
              </span>
            </Link>

            <nav
              aria-label="Breadcrumb"
              className="hidden min-w-0 items-center gap-1.5 text-xs text-[#5c6662] sm:flex"
            >
              <span className="text-[#e4e2da]">/</span>
              <Link href="/hotels" className="shrink-0 hover:text-[#171d1b] hover:underline">
                {hotel.city}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#5c6662]/70" />
              <span className="truncate font-medium text-[#171d1b]">{hotel.name}</span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <select
              aria-label="Currency"
              value={query.currency}
              onChange={(e) => setQuery((q) => ({ ...q, currency: e.target.value }))}
              className="h-8 rounded-lg border border-[#e4e2da] bg-white px-2 text-xs font-medium text-[#171d1b] focus:border-[#163a31] focus:outline-none"
            >
              <option value="INR">INR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
              <option value="AED">AED</option>
            </select>

            <button
              type="button"
              onClick={toggleSave}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
                saved
                  ? "border-[#163a31] bg-[#ebf1ee] text-[#1d4d40]"
                  : "border-[#e4e2da] bg-white text-[#171d1b] hover:border-[#163a31]"
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${saved ? "fill-current" : ""}`}
                strokeWidth={1.75}
              />
              <span className="hidden sm:inline">{saved ? "Saved" : "Save"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Full-Width Bento Photo Gallery */}
        {photos.length > 0 ? (
          <section aria-label="Property photos" className="pt-5">
            <div className="relative grid grid-cols-1 gap-1.5 overflow-hidden rounded-xl border border-[#e4e2da] sm:h-[400px] sm:grid-cols-12">
              <button
                type="button"
                onClick={() => setLightboxIdx(0)}
                className={`group relative overflow-hidden bg-[#f6f5f0] focus:outline-none ${
                  photos.length > 1 ? "sm:col-span-8" : "sm:col-span-12"
                }`}
              >
                <img
                  src={photos[0].url}
                  alt={photos[0].caption || hotel.name}
                  className="h-64 w-full object-cover transition duration-500 group-hover:scale-[1.02] sm:h-full"
                />
              </button>

              {photos.length > 1 ? (
                <div className="grid grid-cols-2 gap-1.5 sm:col-span-4 sm:grid-cols-1 sm:grid-rows-2">
                  {photos.slice(1, 3).map((photo, idx) => (
                    <button
                      key={`${photo.url}-${idx}`}
                      type="button"
                      onClick={() => setLightboxIdx(idx + 1)}
                      className="group relative overflow-hidden bg-[#f6f5f0] focus:outline-none"
                    >
                      <img
                        src={photo.url}
                        alt={photo.caption || `${hotel.name} photo ${idx + 2}`}
                        className="h-32 w-full object-cover transition duration-500 group-hover:scale-[1.03] sm:h-full"
                      />
                    </button>
                  ))}
                  {photos.length === 2 ? (
                    <div className="hidden bg-[#f6f5f0] sm:block" aria-hidden="true" />
                  ) : null}
                </div>
              ) : null}

              {/* Quiet counter button */}
              <button
                type="button"
                onClick={() => setLightboxIdx(0)}
                className="absolute bottom-3 right-3 rounded-lg bg-[#171d1b]/80 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-[#171d1b] tabular-nums"
              >
                1 / {photos.length}
              </button>
            </div>
          </section>
        ) : null}

        {/* Property Title & Quick-Facts Bar (flat, bottom hairline) */}
        <section className="border-b border-[#e4e2da] pb-6 pt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h1
                className="text-3xl font-semibold leading-tight tracking-tight text-[#171d1b] sm:text-[2.4rem]"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                {hotel.name}
              </h1>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#5c6662] sm:text-sm">
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#171d1b] hover:underline"
                >
                  <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{hotel.address || `${hotel.city}, ${hotel.country}`}</span>
                </a>

                {hotel.ratingValue !== null ? (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span className="inline-flex items-center rounded bg-[#163a31] px-1.5 py-0.5 text-xs font-semibold text-white">
                      {hotel.ratingValue.toFixed(1)}
                    </span>
                    {hotel.ratingCount !== null ? (
                      <span>{hotel.ratingCount.toLocaleString()} reviews</span>
                    ) : null}
                  </span>
                ) : null}

                {hotel.checkInTime || hotel.checkOutTime ? (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    {hotel.checkInTime ? `In ${hotel.checkInTime}` : ""}
                    {hotel.checkInTime && hotel.checkOutTime ? " · " : ""}
                    {hotel.checkOutTime ? `Out ${hotel.checkOutTime}` : ""}
                  </span>
                ) : null}

                {hotel.phone ? (
                  <a
                    href={`tel:${hotel.phone}`}
                    className="inline-flex items-center gap-1 tabular-nums hover:text-[#171d1b] hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    {hotel.phone}
                  </a>
                ) : null}

                {hotel.officialWebsiteUrl ? (
                  <a
                    href={hotel.officialWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#163a31] hover:underline"
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    Official site
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        {/* Sticky Section Anchor Nav */}
        <nav
          aria-label="Section navigation"
          className="sticky top-14 z-30 -mx-4 flex gap-6 overflow-x-auto border-b border-[#e4e2da] bg-white/95 px-4 backdrop-blur-sm sm:-mx-6 sm:px-6"
        >
          {ANCHOR_TABS.map((tab) => (
            <a
              key={tab.id}
              href={`#${tab.id}`}
              onClick={() => setActiveAnchor(tab.id)}
              className={`-mb-px shrink-0 border-b-2 py-3 text-xs font-semibold transition sm:text-sm ${
                activeAnchor === tab.id
                  ? "border-[#163a31] text-[#171d1b]"
                  : "border-transparent text-[#5c6662] hover:text-[#171d1b]"
              }`}
            >
              {tab.label}
            </a>
          ))}
        </nav>

        {/* 2-Column Editorial Body */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left reading column */}
          <div className="lg:col-span-8">
            {/* 1. Compare live prices */}
            <PriceComparisonTable
              rates={rates}
              partnerLinks={partnerLinks}
              officialSiteOffer={bundle.officialSiteOffer}
              checkIn={query.checkIn}
              checkOut={query.checkOut}
              guests={query.guests}
              currency={query.currency}
              breakfastOnly={breakfastOnly}
              includeTaxes={includeTaxes}
              selectedRateKey={selectedRateKey}
              onChangeDates={(nextIn, nextOut) =>
                setQuery((q) => ({ ...q, checkIn: nextIn, checkOut: nextOut }))
              }
              onChangeGuests={(nextGuests) =>
                setQuery((q) => ({ ...q, guests: nextGuests }))
              }
              onToggleBreakfast={() => setBreakfastOnly((v) => !v)}
              onToggleTaxes={() => setIncludeTaxes((v) => !v)}
              onSelectRate={(rate, key) => {
                setSelectedRate(rate);
                setSelectedRateKey(key);
              }}
              onBookDirect={() => setCheckoutOpen(true)}
            />

            {/* 2. Room options */}
            <section
              id="rooms"
              aria-labelledby="rooms-heading"
              className="scroll-mt-32 border-b border-[#e4e2da] py-8"
            >
              <h2 id="rooms-heading" className="text-xl font-semibold tracking-tight text-[#171d1b]">
                Room options
              </h2>
              {nuiteeRooms.length > 0 ? (
                <div className="mt-4 divide-y divide-[#e4e2da]">
                  {nuiteeRooms.map((room, idx) => {
                    const key = getRateKey(room, idx);
                    const isSelected = selectedRateKey === key;
                    const priceValue =
                      includeTaxes || room.basePrice === null ? room.totalPrice : room.basePrice;
                    return (
                      <div
                        key={key}
                        className={`flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between ${
                          isSelected ? "bg-[#ebf1ee]/30 px-2 -mx-2" : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[#171d1b]">{room.roomName}</h3>
                          <p className="mt-1 text-xs text-[#5c6662] tabular-nums">
                            {room.boardBasis || "Room only"}
                            {" · "}
                            {room.refundable === true
                              ? "Free cancellation"
                              : room.refundable === false
                                ? "Non-refundable"
                                : "Cancellation per booking site"}
                            {` · Up to ${room.guests} ${room.guests === 1 ? "guest" : "guests"}`}
                          </p>
                          {room.basePrice !== null && room.taxesAndFees !== null ? (
                            <p className="mt-0.5 text-[11px] text-[#5c6662] tabular-nums">
                              Base {formatMoney(room.basePrice, room.currency)} +{" "}
                              {formatMoney(room.taxesAndFees, room.currency)} taxes &amp; fees
                            </p>
                          ) : null}
                        </div>

                        <div className="flex items-center justify-between gap-4 sm:justify-end">
                          <div className="text-right tabular-nums">
                            <p className="text-base font-semibold text-[#171d1b]">
                              {formatMoney(priceValue, room.currency)}
                            </p>
                            <p className="text-[11px] text-[#5c6662]">
                              {formatMoney(Math.round(priceValue / nights), room.currency)}/night
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRate(room);
                              setSelectedRateKey(key);
                            }}
                            className={`h-9 shrink-0 rounded-lg px-3.5 text-xs font-semibold transition ${
                              isSelected
                                ? "bg-[#163a31] text-white"
                                : "border border-[#e4e2da] bg-white text-[#171d1b] hover:border-[#163a31]"
                            }`}
                          >
                            {isSelected ? "Selected" : "Select"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-sm text-[#5c6662]">
                  Room-level inventory is not currently returned for these dates. Check live room
                  availability via the partner links above.
                </p>
              )}
            </section>

            {/* 3. Location & nearby transit */}
            <section
              id="location"
              aria-labelledby="location-heading"
              className="scroll-mt-32 border-b border-[#e4e2da] py-8"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2
                  id="location-heading"
                  className="text-xl font-semibold tracking-tight text-[#171d1b]"
                >
                  Location &amp; nearby transit
                </h2>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#163a31] hover:underline"
                >
                  Open in Google Maps
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </a>
              </div>

              <p className="mt-2.5 text-sm text-[#171d1b]">
                {hotel.address || `${hotel.city}, ${hotel.country}`}
              </p>
              {hotel.latitude !== null && hotel.longitude !== null ? (
                <p className="mt-1 text-xs text-[#5c6662] tabular-nums">
                  Coordinates: {hotel.latitude.toFixed(5)}, {hotel.longitude.toFixed(5)}
                </p>
              ) : null}

              {hotel.nearbyPlaces.length > 0 ? (
                <ul className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3 border-t border-[#e4e2da] pt-4 text-sm sm:grid-cols-2">
                  {hotel.nearbyPlaces.map((place, idx) => {
                    const dist = formatDistanceMeters(place.distanceMeters);
                    return (
                      <li
                        key={`${place.name}-${idx}`}
                        className="flex items-baseline justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-[#171d1b]">{place.name}</span>
                          {place.category ? (
                            <span className="ml-2 text-xs text-[#5c6662]">{place.category}</span>
                          ) : null}
                        </div>
                        {dist ? (
                          <span className="shrink-0 text-xs font-medium text-[#5c6662] tabular-nums">
                            {dist}
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </section>

            {/* 4. Amenities (plain-text checklist, zero pill soup) */}
            {hotel.amenities.length > 0 ? (
              <section
                id="amenities"
                aria-labelledby="amenities-heading"
                className="scroll-mt-32 border-b border-[#e4e2da] py-8"
              >
                <h2
                  id="amenities-heading"
                  className="text-xl font-semibold tracking-tight text-[#171d1b]"
                >
                  Amenities
                </h2>
                <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2.5 text-sm text-[#171d1b] sm:grid-cols-2 md:grid-cols-3">
                  {hotel.amenities.map((amenity) => (
                    <li key={amenity} className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[#1d4d40]" strokeWidth={1.75} />
                      <span>{amenity}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <section
                id="amenities"
                aria-labelledby="amenities-heading"
                className="scroll-mt-32 border-b border-[#e4e2da] py-8"
              >
                <h2
                  id="amenities-heading"
                  className="text-xl font-semibold tracking-tight text-[#171d1b]"
                >
                  Amenities
                </h2>
                <p className="mt-2 text-sm text-[#5c6662]">
                  Verified amenity details haven&apos;t been published for this property yet.
                </p>
              </section>
            )}

            {/* 5. Reviews */}
            <ReviewsSection
              hotelSlug={hotel.slug}
              hotelName={hotel.name}
              reviews={reviews}
              outboundReviewLinks={outboundReviewLinks}
              ratingValue={hotel.ratingValue}
              ratingCount={hotel.ratingCount}
              onReviewAdded={handleReviewAdded}
            />

            {/* 6. Policies & practical stay facts */}
            <section
              id="policies"
              aria-labelledby="policies-heading"
              className="scroll-mt-32 py-8"
            >
              <h2
                id="policies-heading"
                className="text-xl font-semibold tracking-tight text-[#171d1b]"
              >
                Policies &amp; practical facts
              </h2>
              <dl className="mt-4 divide-y divide-[#e4e2da] text-sm">
                {hotel.checkInTime ? (
                  <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                    <dt className="text-[#5c6662]">Check-in</dt>
                    <dd className="font-medium tabular-nums text-[#171d1b] sm:col-span-2">
                      From {hotel.checkInTime}
                    </dd>
                  </div>
                ) : null}
                {hotel.checkOutTime ? (
                  <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                    <dt className="text-[#5c6662]">Check-out</dt>
                    <dd className="font-medium tabular-nums text-[#171d1b] sm:col-span-2">
                      Until {hotel.checkOutTime}
                    </dd>
                  </div>
                ) : null}
                <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                  <dt className="text-[#5c6662]">Cancellation</dt>
                  <dd className="text-[#171d1b] sm:col-span-2">
                    {hasRefundableRate
                      ? "Refundable options available on selected rooms. Verify final deadline at booking site checkout."
                      : "Cancellation terms vary by room rate and booking site."}
                  </dd>
                </div>
                {hotel.phone ? (
                  <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                    <dt className="text-[#5c6662]">Property phone</dt>
                    <dd className="font-medium tabular-nums text-[#171d1b] sm:col-span-2">
                      <a href={`tel:${hotel.phone}`} className="hover:underline">
                        {hotel.phone}
                      </a>
                    </dd>
                  </div>
                ) : null}
                {hotel.officialWebsiteUrl ? (
                  <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3">
                    <dt className="text-[#5c6662]">Official website</dt>
                    <dd className="sm:col-span-2">
                      <a
                        href={hotel.officialWebsiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#163a31] hover:underline"
                      >
                        {hotel.officialWebsiteUrl.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>
            </section>
          </div>

          {/* Right sticky booking summary panel (the single bordered card) */}
          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-28">
              <div className="rounded-xl border border-[#e4e2da] bg-white p-5">
                {summaryPerNight !== null && summaryTotal !== null && summaryRate ? (
                  <div className="border-b border-[#e4e2da] pb-4 tabular-nums">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-bold text-[#171d1b]">
                        {formatMoney(summaryPerNight, summaryRate.currency)}
                      </span>
                      <span className="text-xs text-[#5c6662]">/ night</span>
                    </div>
                    <p className="mt-1 text-xs text-[#5c6662]">
                      {formatMoney(summaryTotal, summaryRate.currency)} total · {nights}{" "}
                      {nights === 1 ? "night" : "nights"} · {query.guests}{" "}
                      {query.guests === 1 ? "guest" : "guests"}
                    </p>
                  </div>
                ) : (
                  <div className="border-b border-[#e4e2da] pb-4">
                    <p className="text-base font-semibold text-[#171d1b]">Check live availability</p>
                    <p className="mt-1 text-xs text-[#5c6662] tabular-nums">
                      {formatStayDate(query.checkIn)} – {formatStayDate(query.checkOut)} · {nights}{" "}
                      {nights === 1 ? "night" : "nights"} · {query.guests}{" "}
                      {query.guests === 1 ? "guest" : "guests"}
                    </p>
                  </div>
                )}

                {summaryRate ? (
                  <dl className="space-y-2.5 py-4 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#5c6662]">Room</dt>
                      <dd className="text-right font-medium text-[#171d1b]">
                        {summaryRate.roomName}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#5c6662]">Booking site</dt>
                      <dd className="font-medium text-[#171d1b]">
                        {PROVIDER_LABELS[summaryRate.provider]}
                      </dd>
                    </div>
                    {summaryRate.boardBasis ? (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#5c6662]">Board</dt>
                        <dd className="font-medium text-[#171d1b]">{summaryRate.boardBasis}</dd>
                      </div>
                    ) : null}
                    {summaryRate.refundable !== null ? (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#5c6662]">Cancellation</dt>
                        <dd
                          className={`font-medium ${
                            summaryRate.refundable ? "text-[#1d4d40]" : "text-[#5c6662]"
                          }`}
                        >
                          {summaryRate.refundable ? "Free cancellation" : "Non-refundable"}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                ) : (
                  <div className="py-4 text-xs text-[#5c6662]">
                    No verified rate is available right now. Compare live availability on Agoda,
                    Booking.com, or Expedia.
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setCheckoutOpen(true)}
                  className="flex h-11 w-full items-center justify-center rounded-lg bg-[#163a31] px-4 text-sm font-semibold text-white transition hover:bg-[#0f2922]"
                >
                  Book on TripsForge
                </button>
              </div>

              {/* Quiet 3-line data-freshness footnote */}
              <div className="mt-3 space-y-0.5 px-1 text-[11px] leading-relaxed text-[#5c6662] tabular-nums">
                <p>Nuitée: {formatProviderLabel(providerStatus.nuitee)}</p>
                <p>Travelpayouts: {formatProviderLabel(providerStatus.travelpayouts)}</p>
                <p>Official site: {formatProviderLabel(providerStatus.officialSite)}</p>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile Sticky Bottom Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e4e2da] bg-white px-4 py-3 lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="min-w-0 tabular-nums">
            {summaryPerNight !== null && summaryRate ? (
              <>
                <p className="text-base font-bold leading-none text-[#171d1b]">
                  {formatMoney(summaryPerNight, summaryRate.currency)}
                  <span className="ml-1 text-xs font-normal text-[#5c6662]">/ night</span>
                </p>
                <p className="mt-1 truncate text-[11px] text-[#5c6662]">
                  {summaryRate.roomName} · {PROVIDER_LABELS[summaryRate.provider]}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-[#171d1b]">Check live rates</p>
                <p className="text-[11px] text-[#5c6662]">
                  {nights} {nights === 1 ? "night" : "nights"} · {query.guests}{" "}
                  {query.guests === 1 ? "guest" : "guests"}
                </p>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCheckoutOpen(true)}
            className="h-10 shrink-0 rounded-lg bg-[#163a31] px-5 text-sm font-semibold text-white transition hover:bg-[#0f2922]"
          >
            Book
          </button>
        </div>
      </div>

      {/* Fullscreen Photo Lightbox */}
      {lightboxIdx !== null && photos[lightboxIdx] ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#171d1b]/95 text-white"
          role="dialog"
          aria-modal="true"
          aria-label="Photo gallery"
        >
          <div className="flex items-center justify-between px-4 py-3 sm:px-6">
            <span className="text-xs font-medium tabular-nums text-white/80">
              {lightboxIdx + 1} / {photos.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close gallery"
              className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="relative flex flex-1 items-center justify-center px-4 pb-8">
            {photos.length > 1 ? (
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() =>
                  setLightboxIdx((lightboxIdx - 1 + photos.length) % photos.length)
                }
                className="absolute left-3 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20 sm:left-6"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : null}
            <img
              src={photos[lightboxIdx].url}
              alt={photos[lightboxIdx].caption || hotel.name}
              className="max-h-[78vh] max-w-full rounded-lg object-contain"
            />
            {photos.length > 1 ? (
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => setLightboxIdx((lightboxIdx + 1) % photos.length)}
                className="absolute right-3 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20 sm:right-6"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            ) : null}
          </div>
          {photos[lightboxIdx].caption ? (
            <p className="pb-5 text-center text-xs text-white/75">
              {photos[lightboxIdx].caption}
            </p>
          ) : null}
        </div>
      ) : null}

      <DirectCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        hotelId={hotel.id}
        hotelName={hotel.name}
        checkIn={query.checkIn}
        checkOut={query.checkOut}
        guests={query.guests}
        selectedRoomName={summaryRate?.roomName || null}
        partnerLinks={partnerLinks}
      />
    </div>
  );
}
