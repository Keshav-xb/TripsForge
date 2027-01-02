import { ArrowLeft, CalendarDays, Compass, MapPin, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import GlobalExperiences from "@/components/GlobalExperiences";
import { MapView, type MapMarker } from "@/components/Map";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { setPageSEO } from "@/lib/seo";
import { EXPLORE_DESTINATIONS } from "@/lib/tripData";
import { userFacingError } from "@/lib/userFacingError";

type Place = {
  id: string;
  name: string;
  category: string;
  address: string;
  location: { lat: number; lng: number };
  source: string;
};

type NearbyResponse = {
  result?: { data?: { json?: { provider?: string; retrievedAt?: string; places?: Place[] } } };
  error?: { json?: { message?: string } };
};

function formatCategoryLabel(raw: string): string {
  const cleaned = raw.replace(/_/g, " ").trim();
  if (!cleaned) return "Point of interest";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export default function DestinationDetail() {
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const name = params.get("name")?.trim() ?? "Selected destination";
  const lat = Number(params.get("lat"));
  const lng = Number(params.get("lng"));
  const valid =
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  const matchedDestination = useMemo(() => {
    const target = name.toLowerCase();
    return (
      EXPLORE_DESTINATIONS.find(d => d.name.toLowerCase() === target) ??
      EXPLORE_DESTINATIONS.find(d => target.includes(d.name.toLowerCase())) ??
      null
    );
  }, [name]);

  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setPageSEO({
      title: `${name} Travel Guide | TripsForge`,
      description:
        matchedDestination?.description ||
        `Explore ${name}, discover nearby landmarks, browse stays, and plan your trip with TripsForge.`,
      path: "/destination",
      indexable: false,
    });
  }, [name, matchedDestination]);

  const loadNearby = useCallback(async () => {
    if (!valid) return;
    setLoading(true);
    setError("");
    try {
      const input = encodeURIComponent(
        JSON.stringify({ json: { lat, lng, category: "attraction", radius: 5000 } }),
      );
      const response = await fetch(`/api/trpc/places.nearby?input=${input}`);
      if (!response.ok) throw new Error(`Nearby places request failed (${response.status})`);
      const payload = (await response.json()) as NearbyResponse;
      if (payload.error) {
        throw new Error(payload.error.json?.message ?? "Nearby places are unavailable");
      }
      setPlaces(payload.result?.data?.json?.places ?? []);
    } catch (err) {
      setError(userFacingError(err, "Nearby places are temporarily unavailable. Please try again."));
    } finally {
      setLoading(false);
    }
  }, [valid, lat, lng]);

  useEffect(() => {
    void loadNearby();
  }, [loadNearby]);

  const markers = useMemo<MapMarker[]>(
    () => [
      {
        id: "destination",
        label: name,
        position: { lat, lng },
        description: matchedDestination?.region || "Destination center",
      },
      ...places.map(place => ({
        id: place.id,
        label: place.name,
        position: place.location,
        description: formatCategoryLabel(place.category),
      })),
    ],
    [name, lat, lng, places, matchedDestination?.region],
  );

  if (!valid) {
    return (
      <div className="min-h-screen bg-[#f6f5f0] text-[#171d1b]">
        <SiteHeader />
        <main className="mx-auto max-w-3xl px-5 py-20">
          <h1 className="font-display text-4xl tracking-tight">Destination not found</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#5c6662]">
            Return to Explore and choose a destination to view its full guide and map.
          </p>
          <button
            type="button"
            onClick={() => setLocation("/explore")}
            className="mt-6 inline-flex min-h-[44px] items-center rounded-lg bg-[#163a31] px-5 text-sm font-semibold text-white transition hover:bg-[#0f2922]"
          >
            Back to Explore
          </button>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const heroImage = matchedDestination?.image || "/assets/hero-explore.jpg";
  const regionLabel = matchedDestination?.region || "";
  const categoryLabel = matchedDestination?.category || "";
  const bestTimeLabel = matchedDestination?.bestTime || "";
  const introCopy =
    matchedDestination?.description ||
    "Explore the neighborhood, browse places of interest nearby, and build a custom itinerary for your dates.";

  const plannerHref = `/journey?destination=${encodeURIComponent(name)}&destinationLat=${lat}&destinationLng=${lng}`;
  const staysHref = `/hotels?destination=${encodeURIComponent(
    regionLabel ? `${name}, ${regionLabel}` : name,
  )}`;
  const flightsHref = `/flights?destination=${encodeURIComponent(
    regionLabel ? `${name}, ${regionLabel}` : name,
  )}`;

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#171d1b]">
      <SiteHeader />

      <main>
        {/* Full-bleed editorial destination hero */}
        <section className="relative isolate min-h-[380px] overflow-hidden bg-[#163a31] text-white sm:min-h-[470px]">
          <img
            src={heroImage}
            alt={`${name}${regionLabel ? `, ${regionLabel}` : ""}`}
            className="absolute inset-0 -z-20 h-full w-full object-cover"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0d1c18]/90 via-[#0d1c18]/45 to-[#0d1c18]/20" />

          <div className="mx-auto flex min-h-[380px] max-w-[1280px] flex-col justify-between px-5 pb-10 pt-6 sm:min-h-[470px] sm:px-8 sm:pb-12 lg:px-10">
            <button
              type="button"
              onClick={() => setLocation("/explore")}
              className="inline-flex min-h-[40px] w-fit items-center gap-1.5 text-sm font-medium text-white/90 transition hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
              <span>All destinations</span>
            </button>

            <div className="max-w-2xl">
              {(regionLabel || categoryLabel) && (
                <p className="text-[13px] font-medium tracking-[0.02em] text-white/85">
                  {[regionLabel, categoryLabel].filter(Boolean).join(" · ")}
                </p>
              )}
              <h1 className="mt-2 font-display text-[clamp(2.5rem,7vw,4.5rem)] leading-[0.98] tracking-[-0.035em] text-white">
                {name}
              </h1>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/90 sm:text-[17px]">
                {introCopy}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Link
                  href={plannerHref}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-[#163a31] transition hover:bg-[#ebf1ee]"
                >
                  Plan a trip to {name}
                </Link>
                <Link
                  href={staysHref}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-white/35 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
                >
                  Browse stays
                </Link>
                <Link
                  href={flightsHref}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-white/35 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
                >
                  Check flights
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Clean key-facts summary strip */}
        <section className="border-b border-[#e4e2da] bg-white">
          <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-5 px-5 py-5 sm:px-8 lg:grid-cols-4 lg:px-10">
            <div>
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#5c6662]">
                <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>Best time to visit</span>
              </p>
              <p className="mt-1 text-[16px] font-semibold text-[#171d1b]">
                {bestTimeLabel || "Year-round"}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#5c6662]">
                <Compass className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>Focus</span>
              </p>
              <p className="mt-1 text-[16px] font-semibold text-[#171d1b]">
                {categoryLabel || "City & culture"}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#5c6662]">
                <MapPin className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>Region</span>
              </p>
              <p className="mt-1 text-[16px] font-semibold text-[#171d1b]">
                {regionLabel || "Worldwide"}
              </p>
            </div>
            <div className="flex items-center lg:justify-end">
              <a
                href="#destination-map"
                className="inline-flex min-h-[42px] items-center rounded-lg border border-[#e4e2da] bg-[#f6f5f0] px-4 text-[13px] font-semibold text-[#163a31] transition hover:bg-[#ebf1ee]"
              >
                Explore map &amp; nearby
              </a>
            </div>
          </div>
        </section>

        {/* Curated places & experiences browser */}
        <GlobalExperiences destination={name} lat={lat} lng={lng} />

        {/* Map & Nearby Attractions split */}
        <section
          id="destination-map"
          className="scroll-mt-24 border-t border-[#e4e2da] bg-white px-5 py-12 sm:px-8 lg:px-10 lg:py-16"
        >
          <div className="mx-auto max-w-[1280px]">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl tracking-[-0.025em] text-[#171d1b] sm:text-4xl">
                  Map &amp; places nearby
                </h2>
                <p className="mt-1.5 max-w-xl text-[14.5px] leading-relaxed text-[#5c6662]">
                  Mapped landmarks and points of interest within roughly 5 km of central {name}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadNearby()}
                disabled={loading}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#e4e2da] bg-[#f6f5f0] px-4 text-[13.5px] font-semibold text-[#171d1b] transition hover:bg-[#ebf1ee] disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} strokeWidth={1.7} />
                <span>Refresh places</span>
              </button>
            </div>

            <div className="grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
              <div className="overflow-hidden rounded-2xl border border-[#e4e2da] bg-[#f6f5f0]">
                <MapView
                  initialCenter={{ lat, lng }}
                  initialZoom={13}
                  markers={markers}
                  className="h-[360px] sm:h-[520px]"
                />
                <div className="flex items-center justify-between border-t border-[#e4e2da] bg-white px-4 py-2.5 text-[12px] text-[#5c6662]">
                  <span>{name}</span>
                  <span>Map data © OpenStreetMap</span>
                </div>
              </div>

              <aside className="flex flex-col">
                <div className="flex items-baseline justify-between border-b border-[#e4e2da] pb-3">
                  <h3 className="text-[15px] font-semibold text-[#171d1b]">Nearby landmarks</h3>
                  {places.length > 0 && (
                    <span className="text-[12.5px] text-[#5c6662] tabular-nums">
                      {places.length} found
                    </span>
                  )}
                </div>

                {loading && (
                  <p className="py-6 text-[13.5px] text-[#5c6662]">Loading nearby landmarks...</p>
                )}

                {error && (
                  <p
                    role="alert"
                    className="mt-4 rounded-xl border border-[#e4e2da] bg-[#fdf1ed] p-3.5 text-[13px] text-[#7f2814]"
                  >
                    {error}
                  </p>
                )}

                {!loading && !error && places.length === 0 && (
                  <p className="mt-4 rounded-xl border border-[#e4e2da] bg-[#f6f5f0] p-4 text-[13.5px] leading-relaxed text-[#5c6662]">
                    No mapped landmarks were returned for this radius right now. Try refreshing or zoom around the map.
                  </p>
                )}

                {!loading && places.length > 0 && (
                  <ul className="max-h-[460px] divide-y divide-[#e4e2da] overflow-y-auto pr-1">
                    {places.map((place, idx) => (
                      <li key={place.id} className="flex items-start gap-3 py-3.5">
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ebf1ee] text-[11px] font-bold text-[#1d4d40] tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-semibold leading-snug text-[#171d1b]">
                            {place.name}
                          </p>
                          <p className="mt-0.5 text-[12.5px] text-[#5c6662]">
                            {place.address || formatCategoryLabel(place.category)}
                          </p>
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                              `${place.location.lat},${place.location.lng}`,
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-block text-[12px] font-semibold text-[#163a31] underline-offset-2 hover:underline"
                          >
                            View on map
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </aside>
            </div>
          </div>
        </section>

        {/* Quiet editorial bottom CTA */}
        <section className="px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-6 rounded-2xl bg-[#163a31] px-6 py-8 text-white sm:px-10 sm:py-10 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl tracking-[-0.025em] sm:text-4xl">
                Ready to plan {name}?
              </h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-white/80">
                Set your travel dates, compare flights and stays, and build a realistic day-by-day schedule.
              </p>
            </div>
            <Link
              href={plannerHref}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-full bg-white px-7 text-sm font-semibold text-[#163a31] transition hover:bg-[#ebf1ee]"
            >
              Open in Journey Studio
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
