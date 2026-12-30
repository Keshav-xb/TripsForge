import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  MapPin,
  Minus,
  Plus,
  Search,
  Star,
} from "lucide-react";
import { useLocation } from "wouter";
import SiteHeader from "@/components/SiteHeader";
import LocationSearch from "@/components/LocationSearch";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import SiteFooter from "@/components/SiteFooter";
import {
  HotelDetailModal,
  type HotelDetailOffer,
} from "@/components/itinerary/HotelDetailModal";
import { VerifiedStaysSection } from "@/components/hotel/VerifiedStaysSection";
import { setPageSEO } from "@/lib/seo";
import {
  addLocalDays,
  detectBrowserCountryCode,
  diffLocalDays,
  isValidLocalIsoDate,
  localDateString,
} from "@/lib/localDate";
import {
  cleanRoomName,
  formatBoardLabel,
  formatGuestScoreLabel,
  sanitizeDisplayAddress,
} from "@/lib/bookingPartners";

type HotelOffer = HotelDetailOffer & {
  address: string;
  image: string;
  currency: string;
  roomName: string;
  boardType: string;
  refundable: boolean;
};

type HotelSearchResponse = {
  status: string;
  hotels: HotelOffer[];
  bookingMode?: "sandbox" | "live";
  retrievedAt?: string;
  checkin?: string;
  checkout?: string;
  currency?: string;
};

const FEATURED_STAY_CITIES = [
  { city: "Tokyo", full: "Tokyo, Japan", countryCode: "JP", vibe: "Design hotels & quiet ryokans", image: "/assets/dest-tokyo.jpg" },
  { city: "Paris", full: "Paris, France", countryCode: "FR", vibe: "Boutique stays along the Seine", image: "/assets/dest-paris.jpg" },
  { city: "Bali", full: "Bali, Indonesia", countryCode: "ID", vibe: "Jungle villas & coastal retreats", image: "/assets/dest-bali.jpg" },
  { city: "Udaipur", full: "Udaipur, India", countryCode: "IN", vibe: "Lakeside havelis & heritage palaces", image: "/assets/dest-udaipur.jpg" },
  { city: "Goa", full: "Goa, India", countryCode: "IN", vibe: "Beach bungalows & slow resorts", image: "/assets/goa-coast.jpg" },
  { city: "Dubai", full: "Dubai, United Arab Emirates", countryCode: "AE", vibe: "Desert resorts & skyline suites", image: "/assets/dest-dubai.jpg" },
];

const countryCodes: Record<string, string> = {
  india: "IN", "united states": "US", usa: "US", "united kingdom": "GB", uk: "GB",
  "united arab emirates": "AE", uae: "AE", france: "FR", italy: "IT", spain: "ES",
  portugal: "PT", netherlands: "NL", belgium: "BE", austria: "AT", greece: "GR",
  ireland: "IE", "czech republic": "CZ", czechia: "CZ", poland: "PL", hungary: "HU",
  croatia: "HR", sweden: "SE", norway: "NO", denmark: "DK", finland: "FI", iceland: "IS",
  switzerland: "CH", germany: "DE", turkey: "TR", turkiye: "TR", "türkiye": "TR",
  thailand: "TH", japan: "JP", singapore: "SG", indonesia: "ID", vietnam: "VN",
  malaysia: "MY", philippines: "PH", "south korea": "KR", korea: "KR", china: "CN",
  "hong kong": "HK", taiwan: "TW", cambodia: "KH", laos: "LA", oman: "OM", qatar: "QA",
  "saudi arabia": "SA", jordan: "JO", israel: "IL", egypt: "EG", morocco: "MA",
  kenya: "KE", tanzania: "TZ", mauritius: "MU", seychelles: "SC", "south africa": "ZA",
  australia: "AU", "new zealand": "NZ", fiji: "FJ", canada: "CA", mexico: "MX",
  brazil: "BR", argentina: "AR", chile: "CL", peru: "PE", colombia: "CO",
  "costa rica": "CR", nepal: "NP", bhutan: "BT", "sri lanka": "LK", maldives: "MV",
  bangladesh: "BD",
};

const getPlaceParts = (place: string) => place.split(/[·,]/).map(part => part.trim()).filter(Boolean);
const getCityName = (place: string) => getPlaceParts(place)[0] ?? place.trim();
const getCountryCode = (place: string) => {
  const parts = getPlaceParts(place).map(part => part.toLowerCase());
  return countryCodes[parts[parts.length - 1] ?? ""] ?? "";
};

function StayDateField({
  label,
  value,
  min,
  onChange,
}: {
  label: string;
  value: string;
  min?: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(value + "T12:00:00") : undefined;
  const minimum = min ? new Date(min + "T00:00:00") : undefined;
  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-xs font-semibold text-[#52645b]">{label}</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-12 w-full items-center gap-2 border-b border-[#123a35]/20 text-left hover:border-[#17312b]"
          >
            <CalendarDays className="h-4 w-4 shrink-0 text-[#52645b]" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#17312b]">
              {selected
                ? selected.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                : "Choose date"}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="z-[1400] w-[min(21rem,calc(100vw-2rem))] rounded-xl border-[#123a35]/10 bg-[#fffdf8] p-2 shadow-xl"
        >
          <Calendar
            mode="single"
            selected={selected}
            onSelect={date => {
              if (date) {
                onChange(localDateString(date));
                setOpen(false);
              }
            }}
            disabled={date => Boolean(minimum && date < minimum)}
            initialFocus
            className="mx-auto [--cell-size:2.35rem]"
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

export default function Hotels() {
  useEffect(
    () =>
      setPageSEO({
        title: "Hotels & Stays | TripsForge",
        description: "Explore hotels, boutique stays, guest ratings, facilities, and live rates across top cities.",
        path: "/hotels",
        indexable: false,
      }),
    [],
  );

  const [, navigate] = useLocation();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const today = useMemo(() => localDateString(), []);
  const guestNationality = useMemo(() => detectBrowserCountryCode("IN"), []);
  const [cityName, setCityName] = useState(params.get("destination") ?? "");
  const [countryCode, setCountryCode] = useState(params.get("countryCode") ?? "");
  const [checkin, setCheckin] = useState(params.get("checkin") ?? addLocalDays(today, 14));
  const [checkout, setCheckout] = useState(params.get("checkout") ?? addLocalDays(today, 16));
  const [adults, setAdults] = useState(Number(params.get("adults") ?? 2));
  const [children, setChildren] = useState(Number(params.get("children") ?? 0));
  const [currency, setCurrency] = useState(params.get("currency") ?? "INR");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<HotelSearchResponse | null>(null);
  const [sort, setSort] = useState("recommended");
  const [imageFailures, setImageFailures] = useState<string[]>([]);
  const [selectedHotel, setSelectedHotel] = useState<HotelOffer | null>(null);

  const nights = Math.max(1, diffLocalDays(checkin, checkout));
  const displayCity = getCityName(cityName);

  const orderedHotels = useMemo(() => {
    const items = [...(result?.hotels ?? [])];
    if (sort === "price-low") items.sort((a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
    if (sort === "price-high") items.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    if (sort === "rating") items.sort((a, b) => (b.reviewScore ?? b.rating ?? 0) - (a.reviewScore ?? a.rating ?? 0));
    return items;
  }, [result, sort]);

  const resolveCountryCode = async (query: string) => {
    try {
      const url = new URLSearchParams({ input: JSON.stringify({ json: { query } }) });
      const response = await fetch(`/api/trpc/location.resolve?${url.toString()}`);
      if (!response.ok) return "";
      const payload = (await response.json()) as { result?: { data?: { json?: { countryCode?: string } } } };
      return String(payload.result?.data?.json?.countryCode ?? "").toUpperCase();
    } catch {
      return "";
    }
  };

  const runSearch = async (targetCity: string, targetCountryCode: string) => {
    setError("");
    setResult(null);
    setImageFailures([]);
    setLoading(true);
    try {
      if (!isValidLocalIsoDate(checkin) || !isValidLocalIsoDate(checkout) || checkout <= checkin) {
        throw new Error("INVALID_HOTEL_DATES");
      }
      const resolvedCityName = getCityName(targetCity);
      let resolvedCountryCode = getCountryCode(targetCity) || targetCountryCode;
      if (!resolvedCountryCode && resolvedCityName.length >= 2) {
        resolvedCountryCode = await resolveCountryCode(targetCity);
      }
      if (!resolvedCountryCode) {
        throw new Error("Choose a destination from the location suggestions so we can identify its country.");
      }
      const query = new URLSearchParams({
        input: JSON.stringify({
          json: {
            cityName: resolvedCityName,
            countryCode: resolvedCountryCode,
            checkin,
            checkout,
            adults,
            children,
            currency,
            guestNationality,
          },
        }),
      });
      const response = await fetch(`/api/trpc/hotels.search?${query.toString()}`);
      const body = await response.json();
      const data = body.result?.data?.json as HotelSearchResponse | undefined;
      if (!response.ok || !data) {
        throw new Error(body.error?.json?.message ?? "Hotel search could not be completed.");
      }
      setCountryCode(resolvedCountryCode);
      setResult(data);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Hotel search could not be completed.";
      setError(
        message === "HOTEL_PROVIDER_NOT_CONFIGURED"
          ? "Hotel search is temporarily unavailable."
          : message === "HOTEL_PROVIDER_AUTH_FAILED"
            ? "Hotel pricing is temporarily unavailable. Please try again shortly."
            : message === "INVALID_HOTEL_DATES"
              ? "Choose valid check-in and check-out dates (check-out must be after check-in)."
              : message.startsWith("Choose a destination")
                ? message
                : "Could not load hotel rates right now. Please try again in a moment.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialDestination = params.get("destination")?.trim();
    if (!initialDestination || initialDestination.length < 2) return;
    void runSearch(initialDestination, params.get("countryCode") ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    await runSearch(cityName, countryCode);
  };

  const pickFeaturedCity = (item: (typeof FEATURED_STAY_CITIES)[number]) => {
    setCityName(item.full);
    setCountryCode(item.countryCode);
    document.getElementById("hotel-search-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
    void runSearch(item.full, item.countryCode);
  };

  const continuePlanning = () => {
    const query = new URLSearchParams({
      destination: cityName,
      startDate: checkin,
      endDate: checkout,
      adults: String(adults),
      currency,
    });
    navigate(`/planner?${query.toString()}`);
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17312b]">
      <SiteHeader />

      {/* Full-bleed editorial photograph hero */}
      <section className="relative isolate min-h-[300px] overflow-hidden sm:min-h-[380px]">
        <img
          src="/assets/hero-hotels.jpg"
          alt="Sunlit stone boutique hotel terrace overlooking a calm turquoise bay"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111917]/82 via-[#111917]/38 to-[#111917]/18"
        />

        <div className="mx-auto flex min-h-[300px] max-w-6xl flex-col justify-end px-5 pb-14 pt-12 text-[#faf9f6] sm:min-h-[380px] sm:px-8 sm:pb-16 lg:px-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h1 className="font-display text-[2.5rem] leading-[1.03] tracking-[-.04em] sm:text-5xl lg:text-6xl">
                {displayCity ? `Explore ${displayCity} hotels` : "Stays worth waking up for."}
              </h1>
              <p className="mt-3 max-w-xl text-[15px] leading-7 text-white/85 sm:text-base">
                Browse rooms, guest scores, and facilities — then compare prices across booking partners in one tap.
              </p>
            </div>
            <p className="text-sm text-white/80">
              {nights} night{nights === 1 ? "" : "s"} · {adults + children} guest{adults + children === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8 lg:px-10">
        {/* Compact, refined search bar */}
        <form
          id="hotel-search-form"
          onSubmit={search}
          className="relative z-10 -mt-7 rounded-2xl border border-[#17312b]/12 bg-white p-4 shadow-[0_18px_46px_rgba(17,25,23,0.1)] sm:p-6"
        >
          <div className="grid min-w-0 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
            <div className="sm:col-span-2 lg:col-span-4">
              <LocationSearch
                label="Destination"
                value={cityName}
                placeholder="Search city or country"
                onChange={value => {
                  setCityName(value);
                  setResult(null);
                }}
                onSelect={place => {
                  setCityName(place.label);
                  setCountryCode(getCountryCode(place.label));
                  setResult(null);
                }}
                required
                minLength={2}
              />
            </div>

            <div className="grid min-w-0 grid-cols-2 gap-4 sm:col-span-2 lg:col-span-4">
              <StayDateField
                label="Check in"
                value={checkin}
                min={today}
                onChange={value => {
                  setCheckin(value);
                  if (checkout <= value) setCheckout(addLocalDays(value, 1));
                }}
              />
              <StayDateField
                label="Check out"
                value={checkout}
                min={addLocalDays(checkin, 1)}
                onChange={setCheckout}
              />
            </div>

            <div className="grid min-w-0 grid-cols-2 gap-4 sm:col-span-2 lg:col-span-4">
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[#52645b]">Adults</span>
                <div className="flex h-12 items-center justify-between border-b border-[#123a35]/20">
                  <button type="button" aria-label="Remove adult" onClick={() => setAdults(v => Math.max(1, v - 1))} className="grid h-8 w-8 place-items-center text-[#718078] hover:text-[#17312b]">
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-semibold tabular-nums">{adults}</span>
                  <button type="button" aria-label="Add adult" onClick={() => setAdults(v => Math.min(9, v + 1))} className="grid h-8 w-8 place-items-center text-[#52645b] hover:text-[#17312b]">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[#52645b]">Children</span>
                <div className="flex h-12 items-center justify-between border-b border-[#123a35]/20">
                  <button type="button" aria-label="Remove child" onClick={() => setChildren(v => Math.max(0, v - 1))} className="grid h-8 w-8 place-items-center text-[#718078] hover:text-[#17312b]">
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-semibold tabular-nums">{children}</span>
                  <button type="button" aria-label="Add child" onClick={() => setChildren(v => Math.min(6, v + 1))} className="grid h-8 w-8 place-items-center text-[#52645b] hover:text-[#17312b]">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col items-stretch gap-4 border-t border-[#17312b]/10 pt-5 sm:flex-row sm:items-end">
            <div className="grid w-full gap-1.5 sm:w-40">
              <span className="text-xs font-semibold text-[#52645b]">Currency</span>
              <TripsForgePicker
                title="Currency"
                ariaLabel="Currency"
                value={currency}
                options={[
                  { value: "INR", label: "INR · ₹" },
                  { value: "USD", label: "USD · $" },
                  { value: "EUR", label: "EUR · €" },
                  { value: "GBP", label: "GBP · £" },
                  { value: "AED", label: "AED" },
                ]}
                onChange={setCurrency}
                className="flex h-12 w-full items-center justify-between gap-2 border-b border-[#123a35]/20 bg-transparent px-1 text-sm font-semibold text-[#17312b] outline-none hover:border-[#17312b]"
              />
            </div>

            <button
              disabled={loading}
              className="inline-flex h-12 min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f] disabled:opacity-60 sm:flex-1"
            >
              <Search className="h-4 w-4" />
              {loading ? `Searching ${displayCity || "hotels"}…` : "Search stays"}
            </button>
          </div>
        </form>

        {error && (
          <p role="alert" className="mt-6 border-l-2 border-[#a8381d] bg-[#fdf1ed] px-5 py-3.5 text-sm text-[#7f2814]">
            {error}
          </p>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="mt-12" aria-busy="true">
            <p className="mb-6 font-display text-2xl text-[#17312b]">
              Finding available stays in {displayCity || "your city"}…
            </p>
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map(item => (
                <div key={item} className="space-y-3">
                  <div className="aspect-[4/3] animate-pulse bg-[#e8e5dc]" />
                  <div className="h-5 w-3/4 animate-pulse bg-[#e8e5dc]" />
                  <div className="h-4 w-1/2 animate-pulse bg-[#efeee8]" />
                  <div className="h-6 w-1/3 animate-pulse bg-[#e8e5dc]" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Hotel results */}
        {result && !loading && (
          <section className="mt-12">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#17312b]/15 pb-4">
              <div>
                <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b] sm:text-4xl">
                  {result.hotels.length
                    ? `${result.hotels.length} stays in ${displayCity}`
                    : `No stays available in ${displayCity}`}
                </h2>
                <p className="mt-1 text-sm text-[#52645b]">
                  {checkin} to {checkout} · {nights} night{nights === 1 ? "" : "s"} · {adults + children} guest{adults + children === 1 ? "" : "s"}
                </p>
              </div>

              {result.hotels.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ["recommended", "Recommended"],
                      ["price-low", "Lowest price"],
                      ["rating", "Top rated"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSort(id)}
                      className={`inline-flex h-9 items-center rounded-full px-4 text-xs font-semibold transition ${
                        sort === id
                          ? "bg-[#17312b] text-[#faf9f6]"
                          : "border border-[#17312b]/16 text-[#52645b] hover:text-[#17312b]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {result.hotels.length === 0 ? (
              <p className="border-b border-[#17312b]/12 pb-10 text-sm text-[#52645b]">
                No available rates were returned for these dates. Try shifting check-in by a few days or exploring another city below.
              </p>
            ) : (
              <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                {orderedHotels.map((hotel, index) => {
                  const cleanedRoom = cleanRoomName(hotel.roomName);
                  const boardLabel = formatBoardLabel(hotel.boardType);
                  const cleanAddr = sanitizeDisplayAddress(hotel.address);
                  const perNight = hotel.price ? Math.round(hotel.price / nights) : null;
                  const score = hotel.reviewScore && hotel.reviewScore > 5 ? hotel.reviewScore : null;
                  const scoreWord = formatGuestScoreLabel(score);
                  const stars = hotel.rating && hotel.rating >= 1 && hotel.rating <= 5 ? Math.round(hotel.rating) : 0;
                  const showPhoto = Boolean(hotel.image && !imageFailures.includes(hotel.hotelId));

                  return (
                    <article
                      key={hotel.hotelId || hotel.name + index}
                      onClick={() => setSelectedHotel(hotel)}
                      className="group flex cursor-pointer flex-col"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-[#e8e4da]">
                        {showPhoto ? (
                          <img
                            src={hotel.image}
                            alt={hotel.name}
                            loading={index < 6 ? "eager" : "lazy"}
                            onError={() => setImageFailures(items => [...items, hotel.hotelId])}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="grid h-full place-items-center text-[#819087]">
                            <BedDouble className="h-9 w-9" />
                          </div>
                        )}
                        {score && (
                          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#111917]/85 px-2.5 py-1 text-xs font-semibold text-white">
                            <span className="tabular-nums">{score.toFixed(1)}</span>
                            {scoreWord && <span className="font-normal opacity-85">{scoreWord}</span>}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col border-b border-[#17312b]/12 pb-5 pt-4">
                        {stars > 0 && (
                          <span className="mb-1 inline-flex items-center gap-0.5 text-[#a96d2d]">
                            {Array.from({ length: stars }).map((_, idx) => (
                              <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                            ))}
                          </span>
                        )}

                        <h3 className="font-display text-[22px] leading-snug tracking-[-.02em] text-[#17312b] group-hover:underline group-hover:underline-offset-4">
                          {hotel.name}
                        </h3>

                        {cleanAddr && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-[#52645b]">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#66766e]" />
                            <span className="line-clamp-1">{cleanAddr}</span>
                          </p>
                        )}

                        {cleanedRoom.title && (
                          <p className="mt-2 line-clamp-1 text-sm text-[#314a44]">{cleanedRoom.title}</p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-[#52645b]">
                          {boardLabel && <span>{boardLabel}</span>}
                          {hotel.refundable && (
                            <span className="inline-flex items-center gap-1 font-medium text-[#245940]">
                              <Check className="h-3.5 w-3.5" /> Free cancellation
                            </span>
                          )}
                        </div>

                        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                          <div>
                            {hotel.price && perNight ? (
                              <>
                                <p className="font-display text-2xl leading-none tabular-nums text-[#17312b]">
                                  {new Intl.NumberFormat(undefined, {
                                    style: "currency",
                                    currency: hotel.currency,
                                    maximumFractionDigits: 0,
                                  }).format(perNight)}
                                  <span className="ml-1 font-sans text-xs font-medium text-[#65766e]">/ night</span>
                                </p>
                                <p className="mt-1 text-xs tabular-nums text-[#65766e]">
                                  {new Intl.NumberFormat(undefined, {
                                    style: "currency",
                                    currency: hotel.currency,
                                    maximumFractionDigits: 0,
                                  }).format(hotel.price)}{" "}
                                  total
                                </p>
                              </>
                            ) : (
                              <p className="text-sm font-semibold text-[#17312b]">Check rates</p>
                            )}
                          </div>

                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 group-hover:decoration-[#17312b]">
                            View stay <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <VerifiedStaysSection
          checkIn={checkin}
          checkOut={checkout}
          guests={adults}
          currency={currency}
        />

        {/* Featured city stays discovery */}
        <section className="mt-16">
          <div className="mb-7 border-b border-[#17312b]/12 pb-4">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
              Explore hotels by city
            </h2>
            <p className="mt-1 text-sm text-[#52645b]">
              Select a destination to load live room rates, guest scores, and facilities.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURED_STAY_CITIES.map(item => (
              <button
                key={item.city}
                type="button"
                onClick={() => pickFeaturedCity(item)}
                className="group flex flex-col overflow-hidden text-left"
              >
                <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#e7e4dc]">
                  <img
                    src={item.image}
                    alt={`${item.city} hotels`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex items-baseline justify-between gap-3 py-3">
                  <div>
                    <h3 className="font-display text-xl text-[#17312b] group-hover:underline group-hover:underline-offset-4">
                      Explore {item.city} hotels
                    </h3>
                    <p className="mt-0.5 text-sm text-[#52645b]">{item.vibe}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#52645b] transition group-hover:translate-x-1 group-hover:text-[#17312b]" />
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-16 flex flex-col gap-4 border-t border-[#17312b]/15 pt-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl text-[#17312b]">Pair your stay with a full itinerary.</h2>
            <p className="mt-1 text-sm text-[#52645b]">
              Carry your destination, dates, and travellers directly into Journey Studio.
            </p>
          </div>
          <button
            type="button"
            onClick={continuePlanning}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f]"
          >
            Continue planning <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      </main>

      {selectedHotel && (
        <HotelDetailModal
          hotel={selectedHotel}
          cityName={displayCity}
          fullDestination={cityName}
          startDate={checkin}
          endDate={checkout}
          nights={nights}
          adults={adults}
          currency={currency}
          bookingMode={result?.bookingMode}
          onClose={() => setSelectedHotel(null)}
        />
      )}

      <SiteFooter />
    </div>
  );
}
