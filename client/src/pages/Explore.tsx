import { ArrowRight, CalendarDays, Compass, MapPin } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import LocationSearch from "@/components/LocationSearch";
import { MapView, type MapMarker } from "@/components/Map";
import { setPageSEO } from "@/lib/seo";

type SelectedPlace = {
  label: string;
  lat: number;
  lng: number;
  placeId?: string;
};

type CuratedDestination = SelectedPlace & {
  city: string;
  country: string;
  image: string;
  bestSeason: string;
  idealDays: string;
  summary: string;
  highlights: string[];
  guideSlug?: string;
};

const TRENDING_DESTINATIONS: CuratedDestination[] = [
  {
    placeId: "featured:tokyo",
    city: "Tokyo",
    country: "Japan",
    label: "Tokyo, Japan",
    lat: 35.6762,
    lng: 139.6503,
    image: "/assets/dest-tokyo.jpg",
    bestSeason: "Mar–May & Oct–Nov",
    idealDays: "5–7 days",
    summary: "Quiet morning shrines, immaculate neighborhood rail lines, late-night ramen counters, and calm design hotels.",
    highlights: ["Asakusa & Yanaka", "Shibuya & Meiji Shrine", "Tsukiji Outer Market"],
    guideSlug: "tokyo-japan",
  },
  {
    placeId: "featured:paris",
    city: "Paris",
    country: "France",
    label: "Paris, France",
    lat: 48.8566,
    lng: 2.3522,
    image: "/assets/dest-paris.jpg",
    bestSeason: "Apr–Jun & Sep–Oct",
    idealDays: "4–5 days",
    summary: "Walkable Left Bank streets, golden-hour Seine crossings, neighborhood bakeries, and world-class museums.",
    highlights: ["Le Marais", "Saint-Germain", "Montmartre at sunrise"],
    guideSlug: "paris-france",
  },
  {
    placeId: "featured:bali",
    city: "Bali",
    country: "Indonesia",
    label: "Bali, Indonesia",
    lat: -8.4095,
    lng: 115.1889,
    image: "/assets/dest-bali.jpg",
    bestSeason: "May–Sep",
    idealDays: "5–7 days",
    summary: "Misty Ubud rice terraces, cliffside sunsets along Uluwatu, volcanic ridges, and restful open-air villas.",
    highlights: ["Ubud terraces", "Uluwatu cliffs", "Nusa Penida"],
  },
  {
    placeId: "featured:udaipur",
    city: "Udaipur",
    country: "India",
    label: "Udaipur, India",
    lat: 24.5854,
    lng: 73.7125,
    image: "/assets/dest-udaipur.jpg",
    bestSeason: "Oct–Mar",
    idealDays: "3–4 days",
    summary: "Warm sandstone palaces mirrored across Lake Pichola, quiet courtyard havelis, and rooftop sunset dining.",
    highlights: ["Lake Pichola", "City Palace", "Old city bazaars"],
    guideSlug: "udaipur-india",
  },
];

const MORE_ESCAPES: CuratedDestination[] = [
  {
    placeId: "featured:goa",
    city: "Goa",
    country: "India",
    label: "Goa, India",
    lat: 15.2993,
    lng: 74.124,
    image: "/assets/goa-coast.jpg",
    bestSeason: "Nov–Feb",
    idealDays: "4–5 days",
    summary: "Palm-fringed South Goa beaches, Portuguese-era lanes in Fontainhas, and coastal seafood shacks.",
    highlights: ["Fontainhas", "Palolem Beach", "Chapora Fort"],
  },
  {
    placeId: "featured:rishikesh",
    city: "Rishikesh",
    country: "India",
    label: "Rishikesh, India",
    lat: 30.0869,
    lng: 78.2676,
    image: "/assets/dest-rishikesh.jpg",
    bestSeason: "Sep–Nov & Feb–Apr",
    idealDays: "3–4 days",
    summary: "Emerald Ganges riverbanks beneath forested Himalayan foothills, calm morning cafés, and river walks.",
    highlights: ["Triveni Ghat", "Ram Jhula", "Foothill trails"],
    guideSlug: "rishikesh-india",
  },
  {
    placeId: "featured:srinagar",
    city: "Srinagar",
    country: "India",
    label: "Srinagar, India",
    lat: 34.0837,
    lng: 74.7973,
    image: "/assets/srinagar.jpg",
    bestSeason: "Apr–Oct",
    idealDays: "4–5 days",
    summary: "Misty mornings on Dal Lake, cedarwood houseboats, terraced Mughal gardens, and saffron markets.",
    highlights: ["Dal Lake", "Nishat Bagh", "Old Srinagar"],
  },
  {
    placeId: "featured:kerala",
    city: "Kerala",
    country: "India",
    label: "Alleppey, India",
    lat: 9.4981,
    lng: 76.3388,
    image: "/assets/kerala.jpg",
    bestSeason: "Oct–Mar",
    idealDays: "5–6 days",
    summary: "Slow backwater lagoons, tea-covered hills in Munnar, spice kitchens, and misty monsoons.",
    highlights: ["Backwaters", "Fort Kochi", "Munnar hills"],
  },
  {
    placeId: "featured:manali",
    city: "Manali",
    country: "India",
    label: "Manali, India",
    lat: 32.2432,
    lng: 77.1892,
    image: "/assets/manali.jpg",
    bestSeason: "Mar–Jun & Oct–Feb",
    idealDays: "4–5 days",
    summary: "Cedar forests, snow-rimmed valleys in Solang, riverside cafés in Old Manali, and crisp mountain air.",
    highlights: ["Old Manali", "Solang Valley", "Naggar Castle"],
  },
  {
    placeId: "featured:dubai",
    city: "Dubai",
    country: "UAE",
    label: "Dubai, United Arab Emirates",
    lat: 25.2048,
    lng: 55.2708,
    image: "/assets/dest-dubai.jpg",
    bestSeason: "Nov–Mar",
    idealDays: "4–5 days",
    summary: "Golden desert dunes meeting coastal architecture, heritage creeks in Al Fahidi, and global dining.",
    highlights: ["Al Fahidi", "Desert dunes", "Dubai Marina"],
  },
];

const ALL_CURATED = [...TRENDING_DESTINATIONS, ...MORE_ESCAPES];

export default function Explore() {
  useEffect(() => {
    setPageSEO({
      title: "Explore Destinations | TripsForge",
      description: "Discover curated cities, coastlines, mountains, and cultural escapes with practical trip notes, hotels, guides, and route planning.",
      path: "/explore",
    });
  }, []);

  const [searchValue, setSearchValue] = useState("");
  const [selectedPlace, setSelectedPlace] = useState<SelectedPlace | null>(null);
  const [mapError, setMapError] = useState(false);
  const [, setLocation] = useLocation();

  const markers = useMemo<MapMarker[]>(
    () =>
      selectedPlace
        ? [
            {
              id: selectedPlace.placeId ?? selectedPlace.label,
              label: selectedPlace.label,
              position: { lat: selectedPlace.lat, lng: selectedPlace.lng },
              description: "Selected destination",
            },
          ]
        : ALL_CURATED.map(place => ({
            id: place.placeId ?? place.label,
            label: place.city,
            position: { lat: place.lat, lng: place.lng },
            description: `${place.country} · Best ${place.bestSeason}`,
          })),
    [selectedPlace],
  );

  const handleMapError = useCallback(() => setMapError(true), []);

  const selectPlace = (place: SelectedPlace) => {
    setSelectedPlace(place);
    setSearchValue(place.label);
    setMapError(false);
    document.getElementById("explore-map-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const planDestination = (place: SelectedPlace) => {
    setLocation(
      `/journey?destination=${encodeURIComponent(place.label)}&destinationLat=${place.lat}&destinationLng=${place.lng}`,
    );
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17312b]">
      <SiteHeader />

      {/* Full-bleed editorial photograph hero */}
      <section className="relative isolate min-h-[340px] overflow-visible sm:min-h-[420px]">
        <img
          src="/assets/hero-explore.jpg"
          alt="Coastal village overlooking a calm turquoise bay in golden afternoon light"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111917]/84 via-[#111917]/40 to-[#111917]/20"
        />

        <div className="mx-auto flex min-h-[340px] max-w-[1280px] flex-col justify-end px-5 pb-12 pt-14 text-white sm:min-h-[420px] sm:px-8 sm:pb-14 lg:px-10">
          <h1 className="max-w-3xl font-display text-[2.6rem] leading-[1.02] tracking-[-.045em] sm:text-5xl lg:text-6xl">
            Where to next?
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-7 text-white/85 sm:text-base">
            Browse places worth traveling for — complete with best seasons, highlights, hotels, and city guides.
          </p>

          <div className="relative z-20 mt-7 max-w-2xl bg-[#fffdf8] p-4 text-[#17312b] shadow-[0_18px_46px_rgba(0,0,0,0.2)] sm:p-5">
            <LocationSearch
              variant="editorial"
              label="Search any city, island, or landmark"
              value={searchValue}
              placeholder="Try Tokyo, Lisbon, Udaipur, or Bali"
              onChange={value => {
                setSearchValue(value);
                setSelectedPlace(null);
              }}
              onSelect={selectPlace}
            />
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1280px] px-5 pb-24 pt-14 sm:px-8 lg:px-10">
        {/* Trending right now — featured large editorial grid */}
        <section>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#17312b]/14 pb-4">
            <div>
              <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b] sm:text-4xl">
                Trending destinations
              </h2>
              <p className="mt-1 text-sm text-[#52645b]">
                Places travellers are planning most right now, with guides and live hotel discovery ready.
              </p>
            </div>
            <Link
              href="/guides"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 hover:decoration-[#17312b]"
            >
              Browse city guides <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-x-8 gap-y-12 md:grid-cols-2">
            {TRENDING_DESTINATIONS.map(place => (
              <article key={place.placeId} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => planDestination(place)}
                  className="aspect-[16/10] w-full overflow-hidden bg-[#e7e4dc] text-left"
                >
                  <img
                    src={place.image}
                    alt={`${place.city}, ${place.country}`}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </button>

                <div className="flex flex-1 flex-col border-b border-[#17312b]/14 pb-6 pt-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-3xl tracking-[-.025em] text-[#17312b]">
                      {place.city}
                    </h3>
                    <span className="text-sm font-medium text-[#52645b]">{place.country}</span>
                  </div>

                  <p className="mt-2 text-sm leading-6 text-[#40534b]">{place.summary}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-medium text-[#52645b]">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" /> Best {place.bestSeason}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Compass className="h-3.5 w-3.5" /> Ideal {place.idealDays}
                    </span>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => planDestination(place)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#17312b] px-5 text-xs font-semibold text-[#faf9f6] transition hover:bg-[#23483f]"
                    >
                      Plan trip <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    {place.guideSlug && (
                      <Link
                        href={`/guides/${place.guideSlug}`}
                        className="inline-flex h-10 items-center rounded-full border border-[#17312b]/20 px-4 text-xs font-semibold text-[#17312b] transition hover:border-[#17312b]"
                      >
                        City guide
                      </Link>
                    )}
                    <Link
                      href={`/hotels?destination=${encodeURIComponent(place.label)}`}
                      className="inline-flex h-10 items-center px-2 text-xs font-semibold text-[#52645b] underline underline-offset-4 hover:text-[#17312b]"
                    >
                      Hotels
                    </Link>
                    <button
                      type="button"
                      onClick={() => selectPlace(place)}
                      className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#52645b] hover:text-[#17312b]"
                    >
                      <MapPin className="h-3.5 w-3.5" /> Map
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Coast, mountains & heritage escapes */}
        <section className="mt-20">
          <div className="mb-8 border-b border-[#17312b]/14 pb-4">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b] sm:text-4xl">
              Coasts, hills &amp; heritage
            </h2>
            <p className="mt-1 text-sm text-[#52645b]">
              Calm weekend breaks and longer scenic routes you can start building immediately.
            </p>
          </div>

          <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {MORE_ESCAPES.map(place => (
              <article key={place.placeId} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => planDestination(place)}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#e7e4dc] text-left"
                >
                  <img
                    src={place.image}
                    alt={`${place.city}, ${place.country}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </button>
                <div className="flex flex-1 flex-col border-b border-[#17312b]/12 pb-5 pt-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-2xl text-[#17312b]">{place.city}</h3>
                    <span className="text-xs font-medium text-[#52645b]">{place.country}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-[#52645b]">{place.summary}</p>
                  <p className="mt-2.5 text-xs text-[#66766e]">
                    Best {place.bestSeason} · {place.idealDays}
                  </p>
                  <div className="mt-auto flex items-center gap-4 pt-4 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => planDestination(place)}
                      className="text-[#17312b] underline underline-offset-4"
                    >
                      Plan trip
                    </button>
                    <Link
                      href={`/hotels?destination=${encodeURIComponent(place.label)}`}
                      className="text-[#52645b] hover:text-[#17312b]"
                    >
                      See hotels
                    </Link>
                    {place.guideSlug && (
                      <Link
                        href={`/guides/${place.guideSlug}`}
                        className="text-[#52645b] hover:text-[#17312b]"
                      >
                        Guide
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive destination map (cleanly populated with curated pins!) */}
        <section id="explore-map-section" className="mt-20 scroll-mt-24 border-t border-[#17312b]/14 pt-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
                {selectedPlace ? selectedPlace.label : "Explore on the map"}
              </h2>
              <p className="mt-1 text-sm text-[#52645b]">
                {selectedPlace
                  ? "Jump straight into destination details or start planning your route."
                  : "Browse featured cities across the globe or search any place above."}
              </p>
            </div>
            {selectedPlace && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setLocation(
                      `/destination?name=${encodeURIComponent(selectedPlace.label)}&lat=${selectedPlace.lat}&lng=${selectedPlace.lng}`,
                    )
                  }
                  className="inline-flex h-10 items-center rounded-full border border-[#17312b]/22 px-4 text-xs font-semibold text-[#17312b] hover:border-[#17312b]"
                >
                  Open place details
                </button>
                <button
                  type="button"
                  onClick={() => planDestination(selectedPlace)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#17312b] px-5 text-xs font-semibold text-[#faf9f6] hover:bg-[#23483f]"
                >
                  Plan this destination <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlace(null);
                    setSearchValue("");
                  }}
                  className="text-xs font-semibold text-[#52645b] underline underline-offset-4 hover:text-[#17312b]"
                >
                  Reset
                </button>
              </div>
            )}
          </div>

          {mapError ? (
            <div className="grid min-h-[360px] place-items-center border border-[#17312b]/12 bg-[#f4f1ea] px-6 text-center">
              <div>
                <p className="font-display text-2xl text-[#17312b]">Map preview unavailable</p>
                <p className="mt-1 text-sm text-[#52645b]">Use the curated destination cards above to keep planning.</p>
              </div>
            </div>
          ) : (
            <MapView
              initialCenter={selectedPlace ? { lat: selectedPlace.lat, lng: selectedPlace.lng } : { lat: 24, lng: 60 }}
              initialZoom={selectedPlace ? 10 : 3}
              markers={markers}
              onMapError={handleMapError}
              className="relative z-0 h-[380px] w-full overflow-hidden border border-[#17312b]/12 sm:h-[460px]"
            />
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
