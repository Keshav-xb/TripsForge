import { useEffect, useState } from "react";
import { Link, useRoute } from "wouter";
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Globe,
  MapPin,
  Phone,
  Star,
} from "lucide-react";
import { DirectCheckoutModal } from "@/components/hotel/DirectCheckoutModal";
import { PriceComparisonTable } from "@/components/hotel/PriceComparisonTable";
import { ReviewsSection } from "@/components/hotel/ReviewsSection";
import type { VerifiedHotelBundle } from "@/components/hotel/types";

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

export default function HotelDetail() {
  const [, params] = useRoute<{ slug: string }>("/hotels/:slug");
  const slug = params?.slug || "";

  const [query, setQuery] = useState(getInitialSearchDates);
  const [bundle, setBundle] = useState<VerifiedHotelBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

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
        if (active && data) setBundle(data);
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

  if (loading) {
    return (
      <main
        className="min-h-screen px-4 py-10 sm:px-6 lg:px-8"
        style={{ backgroundColor: "var(--tf-bg)", fontFamily: "var(--font-inter)" }}
      >
        <div className="mx-auto max-w-5xl animate-pulse space-y-6">
          <div className="h-5 w-32 rounded bg-[#e4e2da]" />
          <div className="h-10 w-2/3 rounded bg-[#e4e2da]" />
          <div className="h-72 w-full rounded-2xl bg-[#e4e2da]" />
          <div className="h-52 w-full rounded-2xl bg-[#e4e2da]" />
        </div>
      </main>
    );
  }

  if (notFound) {
    return (
      <main
        className="flex min-h-[75vh] items-center justify-center px-5 py-16"
        style={{ backgroundColor: "var(--tf-bg)", fontFamily: "var(--font-inter)" }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-8 text-center"
          style={{ backgroundColor: "var(--tf-surface)", borderColor: "var(--tf-border)" }}
        >
          <h1
            className="text-2xl font-semibold text-[#171d1b]"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            Hotel not found
          </h1>
          <p className="mt-2 text-sm text-[#5c6662]">
            This property isn&apos;t in the TripsForge verified catalog yet.
          </p>
          <Link
            href="/hotels"
            className="mt-6 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white"
            style={{ backgroundColor: "var(--tf-hotel-forest)" }}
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
        className="flex min-h-[75vh] items-center justify-center px-5 py-16"
        style={{ backgroundColor: "var(--tf-bg)", fontFamily: "var(--font-inter)" }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-8 text-center"
          style={{ backgroundColor: "var(--tf-surface)", borderColor: "var(--tf-border)" }}
        >
          <h1
            className="text-2xl font-semibold text-[#171d1b]"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            Unable to load stay details
          </h1>
          <p className="mt-2 text-sm text-[#5c6662]">{error || "Please try again shortly."}</p>
          <button
            type="button"
            onClick={() => setQuery((q) => ({ ...q }))}
            className="mt-6 inline-flex items-center rounded-xl px-4 py-2.5 text-sm font-medium text-white"
            style={{ backgroundColor: "var(--tf-hotel-forest)" }}
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  const { hotel, rates, partnerLinks, outboundReviewLinks, reviews } = bundle;

  return (
    <main
      className="min-h-screen px-4 py-8 sm:px-6 lg:px-8"
      style={{
        backgroundColor: "var(--tf-bg)",
        color: "var(--tf-hotel-ink)",
        fontFamily: "var(--font-inter)",
      }}
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Top bar with real TripsForge logo */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4" style={{ borderColor: "var(--tf-border)" }}>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <img
              src="/assets/tripsforge-logo-192.png"
              alt="TripsForge"
              className="h-8 w-8 rounded-lg object-contain"
            />
            <span className="text-base font-semibold tracking-tight text-[#171d1b]">TripsForge</span>
          </Link>
          <Link
            href="/hotels"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5c6662] transition-colors hover:text-[#171d1b]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Back to stays
          </Link>
        </header>

        {/* Title & Key Info */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#5c6662]">
              {hotel.city}, {hotel.country}
            </p>
            <h1
              className="mt-1.5 text-3xl font-semibold leading-tight text-[#171d1b] sm:text-4xl"
              style={{ fontFamily: "var(--font-playfair)" }}
            >
              {hotel.name}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#5c6662]">
              {hotel.address ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  {hotel.address}
                </span>
              ) : null}
              {hotel.ratingValue !== null ? (
                <span className="inline-flex items-center gap-1 font-medium text-[#171d1b] tabular-nums">
                  <Star className="h-4 w-4 fill-[#c46f2d] text-[#c46f2d]" strokeWidth={1.5} />
                  {hotel.ratingValue.toFixed(1)}
                  {hotel.ratingCount !== null ? (
                    <span className="font-normal text-[#5c6662]">
                      ({hotel.ratingCount.toLocaleString()})
                    </span>
                  ) : null}
                </span>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCheckoutOpen(true)}
            className="shrink-0 rounded-xl px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0f2922]"
            style={{ backgroundColor: "var(--tf-hotel-forest)" }}
          >
            Book on TripsForge
          </button>
        </section>

        {/* Verified Photos Only */}
        {hotel.photos.length > 0 ? (
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="overflow-hidden rounded-2xl border sm:col-span-2" style={{ borderColor: "var(--tf-border)" }}>
              <img
                src={hotel.photos[0].url}
                alt={hotel.photos[0].caption || hotel.name}
                className="h-72 w-full object-cover sm:h-80"
              />
            </div>
            {hotel.photos.length > 1 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
                {hotel.photos.slice(1, 3).map((photo, idx) => (
                  <div
                    key={`${photo.url}-${idx}`}
                    className="overflow-hidden rounded-2xl border"
                    style={{ borderColor: "var(--tf-border)" }}
                  >
                    <img
                      src={photo.url}
                      alt={photo.caption || `${hotel.name} photo ${idx + 2}`}
                      className="h-36 w-full object-cover sm:h-[9.6rem]"
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Date & Guests Bar */}
        <section
          className="grid grid-cols-1 gap-3 rounded-2xl border p-4 sm:grid-cols-4"
          style={{ backgroundColor: "var(--tf-surface)", borderColor: "var(--tf-border)" }}
        >
          <label className="block text-xs font-medium text-[#5c6662]">
            Check-in
            <input
              type="date"
              value={query.checkIn}
              onChange={(e) => setQuery((q) => ({ ...q, checkIn: e.target.value }))}
              className="mt-1 w-full rounded-xl border bg-white px-3 py-2 text-sm text-[#171d1b] tabular-nums"
              style={{ borderColor: "var(--tf-border)" }}
            />
          </label>
          <label className="block text-xs font-medium text-[#5c6662]">
            Check-out
            <input
              type="date"
              value={query.checkOut}
              onChange={(e) => setQuery((q) => ({ ...q, checkOut: e.target.value }))}
              className="mt-1 w-full rounded-xl border bg-white px-3 py-2 text-sm text-[#171d1b] tabular-nums"
              style={{ borderColor: "var(--tf-border)" }}
            />
          </label>
          <label className="block text-xs font-medium text-[#5c6662]">
            Guests
            <input
              type="number"
              min={1}
              max={16}
              value={query.guests}
              onChange={(e) =>
                setQuery((q) => ({
                  ...q,
                  guests: Math.min(16, Math.max(1, Number(e.target.value) || 1)),
                }))
              }
              className="mt-1 w-full rounded-xl border bg-white px-3 py-2 text-sm text-[#171d1b] tabular-nums"
              style={{ borderColor: "var(--tf-border)" }}
            />
          </label>
          <div className="flex flex-col justify-end text-xs text-[#5c6662]">
            <span className="tabular-nums">
              Updated{" "}
              {new Date(bundle.lastUpdatedAt).toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        </section>

        {/* Price Comparison */}
        <PriceComparisonTable
          rates={rates}
          partnerLinks={partnerLinks}
          currency={query.currency}
          onBookDirect={() => setCheckoutOpen(true)}
        />

        {/* Property Facts & Amenities */}
        <section
          className="grid grid-cols-1 gap-4 rounded-2xl border p-5 sm:grid-cols-2 sm:p-6"
          style={{ backgroundColor: "var(--tf-surface)", borderColor: "var(--tf-border)" }}
        >
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-[#171d1b]">Property details</h2>
            <dl className="space-y-2.5 text-sm">
              {hotel.checkInTime || hotel.checkOutTime ? (
                <div className="flex items-start gap-2.5 text-[#5c6662]">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <dd className="tabular-nums">
                    {hotel.checkInTime ? `Check-in: ${hotel.checkInTime}` : ""}
                    {hotel.checkInTime && hotel.checkOutTime ? " · " : ""}
                    {hotel.checkOutTime ? `Check-out: ${hotel.checkOutTime}` : ""}
                  </dd>
                </div>
              ) : null}
              {hotel.phone ? (
                <div className="flex items-center gap-2.5 text-[#5c6662]">
                  <Phone className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <dd className="tabular-nums">{hotel.phone}</dd>
                </div>
              ) : null}
              {hotel.officialWebsiteUrl ? (
                <div className="flex items-center gap-2.5">
                  <Globe className="h-4 w-4 shrink-0 text-[#5c6662]" strokeWidth={1.5} />
                  <a
                    href={hotel.officialWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#1d4d40] underline-offset-4 hover:underline"
                  >
                    Official hotel website
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </a>
                </div>
              ) : null}
            </dl>
          </div>

          {hotel.amenities.length > 0 ? (
            <div>
              <h2 className="text-lg font-semibold text-[#171d1b]">Amenities</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {hotel.amenities.map((amenity) => (
                  <span
                    key={amenity}
                    className="rounded-full px-3 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--tf-bg)",
                      color: "var(--tf-hotel-ink)",
                      border: "1px solid var(--tf-border)",
                    }}
                  >
                    {amenity}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* Reviews */}
        <ReviewsSection
          reviews={reviews}
          outboundReviewLinks={outboundReviewLinks}
          ratingValue={hotel.ratingValue}
          ratingCount={hotel.ratingCount}
        />
      </div>

      <DirectCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        hotelId={hotel.id}
        hotelName={hotel.name}
        checkIn={query.checkIn}
        checkOut={query.checkOut}
        guests={query.guests}
        partnerLinks={partnerLinks}
      />
    </main>
  );
}
