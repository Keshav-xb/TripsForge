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
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Users,
  X,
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
  { city: "Tokyo", country: "Japan", full: "Tokyo, Japan", countryCode: "JP", vibe: "Design hotels & quiet ryokans", image: "/assets/dest-tokyo.jpg" },
  { city: "Paris", country: "France", full: "Paris, France", countryCode: "FR", vibe: "Boutique stays along the Seine", image: "/assets/dest-paris.jpg" },
  { city: "Bali", country: "Indonesia", full: "Bali, Indonesia", countryCode: "ID", vibe: "Jungle villas & coastal retreats", image: "/assets/dest-bali.jpg" },
  { city: "Udaipur", country: "India", full: "Udaipur, India", countryCode: "IN", vibe: "Lakeside havelis & heritage palaces", image: "/assets/dest-udaipur.jpg" },
  { city: "Goa", country: "India", full: "Goa, India", countryCode: "IN", vibe: "Beach bungalows & slow resorts", image: "/assets/goa-coast.jpg" },
  { city: "Dubai", country: "UAE", full: "Dubai, United Arab Emirates", countryCode: "AE", vibe: "Desert resorts & skyline suites", image: "/assets/dest-dubai.jpg" },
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

function formatShortDate(iso: string) {
  if (!iso) return "Add date";
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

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
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-full min-h-[56px] w-full flex-col justify-center rounded-xl px-3.5 py-2 text-left transition hover:bg-[#f6f5f0]"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c6662]">
            {label}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold tabular-nums text-[#171d1b]">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#5c6662]" strokeWidth={1.6} />
            {formatShortDate(value)}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="z-[1400] w-[min(21rem,calc(100vw-2rem))] rounded-2xl border border-[#e4e2da] bg-white p-2 shadow-xl"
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
  );
}

function GuestsPopover({
  adults,
  childrenCount,
  onChangeAdults,
  onChangeChildren,
}: {
  adults: number;
  childrenCount: number;
  onChangeAdults: (value: number) => void;
  onChangeChildren: (value: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const total = adults + childrenCount;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-full min-h-[56px] w-full flex-col justify-center rounded-xl px-3.5 py-2 text-left transition hover:bg-[#f6f5f0]"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c6662]">
            Guests
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold tabular-nums text-[#171d1b]">
            <Users className="h-3.5 w-3.5 shrink-0 text-[#5c6662]" strokeWidth={1.6} />
            {total} {total === 1 ? "guest" : "guests"}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="z-[1400] w-72 rounded-2xl border border-[#e4e2da] bg-white p-4 shadow-xl"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-[#171d1b]">Adults</p>
              <p className="text-xs text-[#5c6662]">Ages 13+</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Remove adult"
                disabled={adults <= 1}
                onClick={() => onChangeAdults(Math.max(1, adults - 1))}
                className="grid h-8 w-8 place-items-center rounded-full border border-[#e4e2da] text-[#171d1b] transition hover:bg-[#f6f5f0] disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-5 text-center text-sm font-semibold tabular-nums">{adults}</span>
              <button
                type="button"
                aria-label="Add adult"
                disabled={adults >= 9}
                onClick={() => onChangeAdults(Math.min(9, adults + 1))}
                className="grid h-8 w-8 place-items-center rounded-full border border-[#e4e2da] text-[#171d1b] transition hover:bg-[#f6f5f0] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#e4e2da] pt-4">
            <div>
              <p className="text-sm font-semibold text-[#171d1b]">Children</p>
              <p className="text-xs text-[#5c6662]">Ages 0–12</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Remove child"
                disabled={childrenCount <= 0}
                onClick={() => onChangeChildren(Math.max(0, childrenCount - 1))}
                className="grid h-8 w-8 place-items-center rounded-full border border-[#e4e2da] text-[#171d1b] transition hover:bg-[#f6f5f0] disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-5 text-center text-sm font-semibold tabular-nums">{childrenCount}</span>
              <button
                type="button"
                aria-label="Add child"
                disabled={childrenCount >= 6}
                onClick={() => onChangeChildren(Math.min(6, childrenCount + 1))}
                className="grid h-8 w-8 place-items-center rounded-full border border-[#e4e2da] text-[#171d1b] transition hover:bg-[#f6f5f0] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-full rounded-xl bg-[#163a31] py-2 text-xs font-semibold text-white transition hover:bg-[#0f2922]"
          >
            Done
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function hasBreakfast(boardType?: string) {
  if (!boardType) return false;
  const lower = boardType.toLowerCase();
  return lower.includes("breakfast") || lower.includes("bb") || lower.includes("half") || lower.includes("all");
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
  const [filterRefundable, setFilterRefundable] = useState(false);
  const [filterBreakfast, setFilterBreakfast] = useState(false);
  const [filterFourPlusStars, setFilterFourPlusStars] = useState(false);
  const [filterHighScore, setFilterHighScore] = useState(false);
  const [imageFailures, setImageFailures] = useState<string[]>([]);
  const [selectedHotel, setSelectedHotel] = useState<HotelOffer | null>(null);

  const nights = Math.max(1, diffLocalDays(checkin, checkout));
  const displayCity = getCityName(cityName);

  const activeFilterCount =
    (filterRefundable ? 1 : 0) +
    (filterBreakfast ? 1 : 0) +
    (filterFourPlusStars ? 1 : 0) +
    (filterHighScore ? 1 : 0);

  const filterCounts = useMemo(() => {
    const list = result?.hotels ?? [];
    return {
      refundable: list.filter(h => h.refundable).length,
      breakfast: list.filter(h => hasBreakfast(h.boardType)).length,
      fourPlus: list.filter(h => h.rating && h.rating >= 4).length,
      highScore: list.filter(h => h.reviewScore && h.reviewScore >= 8).length,
    };
  }, [result]);

  const orderedHotels = useMemo(() => {
    let items = [...(result?.hotels ?? [])];
    if (filterRefundable) items = items.filter(h => h.refundable);
    if (filterBreakfast) items = items.filter(h => hasBreakfast(h.boardType));
    if (filterFourPlusStars) items = items.filter(h => h.rating && h.rating >= 4);
    if (filterHighScore) items = items.filter(h => h.reviewScore && h.reviewScore >= 8);

    if (sort === "price-low") items.sort((a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
    if (sort === "price-high") items.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    if (sort === "rating") items.sort((a, b) => (b.reviewScore ?? b.rating ?? 0) - (a.reviewScore ?? a.rating ?? 0));
    return items;
  }, [result, sort, filterRefundable, filterBreakfast, filterFourPlusStars, filterHighScore]);

  const clearFilters = () => {
    setFilterRefundable(false);
    setFilterBreakfast(false);
    setFilterFourPlusStars(false);
    setFilterHighScore(false);
  };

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
    clearFilters();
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
    <div className="min-h-screen bg-[#f6f5f0] text-[#171d1b]">
      <SiteHeader />

      {/* Editorial Hero */}
      <section className="relative isolate min-h-[300px] overflow-hidden sm:min-h-[360px]">
        <img
          src="/assets/hero-hotels.jpg"
          alt="Boutique hotel terrace overlooking a calm bay"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111917]/80 via-[#111917]/38 to-[#111917]/15"
        />

        <div className="mx-auto flex min-h-[300px] max-w-6xl flex-col justify-end px-5 pb-16 pt-12 text-[#faf9f6] sm:min-h-[360px] sm:px-8 sm:pb-20 lg:px-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h1
                className="text-4xl font-semibold leading-[1.06] tracking-[-0.02em] sm:text-5xl lg:text-[3.4rem]"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                {displayCity ? `Stays in ${displayCity}` : "Find your next stay"}
              </h1>
              <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-white/85">
                Compare real rooms, guest ratings, cancellation policies, and partner prices in one place.
              </p>
            </div>
            <p className="text-sm font-medium tabular-nums text-white/85">
              {nights} {nights === 1 ? "night" : "nights"} · {adults + children} {adults + children === 1 ? "guest" : "guests"}
            </p>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8 lg:px-10">
        {/* Unified Horizontal Search Bar */}
        <form
          id="hotel-search-form"
          onSubmit={search}
          className="relative z-20 -mt-9 rounded-2xl border border-[#e4e2da] bg-white p-2 shadow-[0_14px_40px_rgba(23,29,27,0.1)]"
        >
          <div className="grid grid-cols-1 gap-1 lg:grid-cols-12 lg:items-center lg:gap-0">
            <div className="rounded-xl px-3 py-1.5 lg:col-span-4 lg:border-r lg:border-[#e4e2da]">
              <LocationSearch
                label="Where"
                value={cityName}
                placeholder="City, region, or country"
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

            <div className="grid grid-cols-2 lg:col-span-3 lg:border-r lg:border-[#e4e2da]">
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

            <div className="grid grid-cols-2 items-center lg:col-span-3 lg:border-r lg:border-[#e4e2da]">
              <GuestsPopover
                adults={adults}
                childrenCount={children}
                onChangeAdults={setAdults}
                onChangeChildren={setChildren}
              />
              <div className="flex flex-col justify-center rounded-xl px-3.5 py-2 hover:bg-[#f6f5f0]">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c6662]">
                  Currency
                </span>
                <TripsForgePicker
                  title="Currency"
                  ariaLabel="Currency"
                  value={currency}
                  options={[
                    { value: "INR", label: "INR ₹" },
                    { value: "USD", label: "USD $" },
                    { value: "EUR", label: "EUR €" },
                    { value: "GBP", label: "GBP £" },
                    { value: "AED", label: "AED" },
                  ]}
                  onChange={setCurrency}
                  className="mt-0.5 flex h-6 w-full items-center justify-between gap-1 bg-transparent p-0 text-sm font-semibold text-[#171d1b] outline-none"
                />
              </div>
            </div>

            <div className="p-1.5 lg:col-span-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#163a31] px-5 text-sm font-semibold text-white transition hover:bg-[#0f2922] disabled:opacity-60"
              >
                <Search className="h-4 w-4" strokeWidth={1.75} />
                {loading ? "Searching…" : "Search"}
              </button>
            </div>
          </div>
        </form>

        {/* Quiet Value Props Strip */}
        <section className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-[#e4e2da] bg-white px-4 py-3">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#1d4d40]" strokeWidth={1.6} />
            <div className="text-xs leading-snug">
              <p className="font-semibold text-[#171d1b]">No placeholder prices</p>
              <p className="text-[#5c6662]">Live room rates and partner totals only</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-[#e4e2da] bg-white px-4 py-3">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#1d4d40]" strokeWidth={1.6} />
            <div className="text-xs leading-snug">
              <p className="font-semibold text-[#171d1b]">Compare in one click</p>
              <p className="text-[#5c6662]">Check Agoda, Booking.com &amp; Expedia side by side</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-[#e4e2da] bg-white px-4 py-3">
            <CalendarDays className="h-4 w-4 shrink-0 text-[#1d4d40]" strokeWidth={1.6} />
            <div className="text-xs leading-snug">
              <p className="font-semibold text-[#171d1b]">Synced with your trip</p>
              <p className="text-[#5c6662]">Carry dates and guests into Journey Studio</p>
            </div>
          </div>
        </section>

        {error && (
          <p role="alert" className="mt-6 rounded-xl border border-[#9f3a2b]/25 bg-[#fdf1ed] px-5 py-3.5 text-sm text-[#7f2814]">
            {error}
          </p>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="mt-10" aria-busy="true">
            <p className="mb-5 text-lg font-semibold text-[#171d1b]">
              Checking live availability in {displayCity || "your destination"}…
            </p>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map(item => (
                <div key={item} className="overflow-hidden rounded-2xl border border-[#e4e2da] bg-white">
                  <div className="aspect-[4/3] animate-pulse bg-[#e8e5dc]" />
                  <div className="space-y-3 p-4">
                    <div className="h-5 w-3/4 animate-pulse rounded bg-[#e8e5dc]" />
                    <div className="h-3.5 w-1/2 animate-pulse rounded bg-[#efeee8]" />
                    <div className="h-7 w-1/3 animate-pulse rounded bg-[#e8e5dc]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search Results */}
        {result && !loading && (
          <section className="mt-10">
            <div className="mb-5 flex flex-col gap-4 border-b border-[#e4e2da] pb-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2
                  className="text-2xl font-semibold tracking-tight text-[#171d1b] sm:text-3xl"
                  style={{ fontFamily: "var(--font-playfair)" }}
                >
                  {orderedHotels.length
                    ? `${orderedHotels.length} ${orderedHotels.length === 1 ? "stay" : "stays"} in ${displayCity}`
                    : `No matching stays in ${displayCity}`}
                </h2>
                <p className="mt-1 text-sm tabular-nums text-[#5c6662]">
                  {formatShortDate(checkin)} – {formatShortDate(checkout)} · {nights} {nights === 1 ? "night" : "nights"} · {adults + children} {adults + children === 1 ? "guest" : "guests"}
                </p>
              </div>

              {result.hotels.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ["recommended", "Recommended"],
                      ["price-low", "Lowest price"],
                      ["rating", "Top rated"],
                      ["price-high", "Highest price"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSort(id)}
                      className={`inline-flex h-9 items-center rounded-full px-3.5 text-xs font-semibold transition ${
                        sort === id
                          ? "bg-[#163a31] text-white"
                          : "border border-[#e4e2da] bg-white text-[#5c6662] hover:border-[#163a31]/40 hover:text-[#171d1b]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Filter Chips */}
            {result.hotels.length > 0 && (
              <div className="mb-6 flex flex-wrap items-center gap-2">
                <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5c6662]">
                  <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.6} />
                  Filters
                </span>

                <button
                  type="button"
                  onClick={() => setFilterRefundable(v => !v)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${
                    filterRefundable
                      ? "border-[#163a31] bg-[#ebf1ee] text-[#1d4d40]"
                      : "border-[#e4e2da] bg-white text-[#5c6662] hover:border-[#163a31]/40"
                  }`}
                >
                  Free cancellation
                  <span className="tabular-nums opacity-70">{filterCounts.refundable}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFilterBreakfast(v => !v)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${
                    filterBreakfast
                      ? "border-[#163a31] bg-[#ebf1ee] text-[#1d4d40]"
                      : "border-[#e4e2da] bg-white text-[#5c6662] hover:border-[#163a31]/40"
                  }`}
                >
                  Breakfast included
                  <span className="tabular-nums opacity-70">{filterCounts.breakfast}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFilterFourPlusStars(v => !v)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${
                    filterFourPlusStars
                      ? "border-[#163a31] bg-[#ebf1ee] text-[#1d4d40]"
                      : "border-[#e4e2da] bg-white text-[#5c6662] hover:border-[#163a31]/40"
                  }`}
                >
                  4+ stars
                  <span className="tabular-nums opacity-70">{filterCounts.fourPlus}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFilterHighScore(v => !v)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${
                    filterHighScore
                      ? "border-[#163a31] bg-[#ebf1ee] text-[#1d4d40]"
                      : "border-[#e4e2da] bg-white text-[#5c6662] hover:border-[#163a31]/40"
                  }`}
                >
                  Rated 8.0+
                  <span className="tabular-nums opacity-70">{filterCounts.highScore}</span>
                </button>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex h-8 items-center gap-1 px-2 text-xs font-semibold text-[#1d4d40] hover:underline"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear ({activeFilterCount})
                  </button>
                )}
              </div>
            )}

            {orderedHotels.length === 0 ? (
              <div className="rounded-2xl border border-[#e4e2da] bg-white p-8 text-center">
                <p className="text-sm font-medium text-[#171d1b]">
                  {activeFilterCount > 0
                    ? "No hotels match all selected filters."
                    : "No available rates were returned for these dates."}
                </p>
                <p className="mt-1 text-xs text-[#5c6662]">
                  {activeFilterCount > 0
                    ? "Try clearing a filter to see all available properties."
                    : "Try shifting check-in by a few days or exploring a featured city below."}
                </p>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 inline-flex items-center rounded-xl bg-[#163a31] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f2922]"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#e4e2da] bg-white transition-all hover:-translate-y-0.5 hover:border-[#163a31]/30 hover:shadow-[0_12px_30px_rgba(23,29,27,0.08)]"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-[#ebe9e1]">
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
                            <BedDouble className="h-9 w-9" strokeWidth={1.5} />
                          </div>
                        )}
                        {score && (
                          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#171d1b]/90 px-2.5 py-1 text-xs font-semibold text-white">
                            <span className="tabular-nums">{score.toFixed(1)}</span>
                            {scoreWord && <span className="font-normal opacity-85">{scoreWord}</span>}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex min-h-[18px] items-center gap-0.5 text-[#c46f2d]">
                          {stars > 0 &&
                            Array.from({ length: stars }).map((_, idx) => (
                              <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                            ))}
                        </div>

                        <h3
                          className="mt-1 line-clamp-1 text-lg font-semibold leading-snug text-[#171d1b] group-hover:text-[#163a31]"
                          style={{ fontFamily: "var(--font-playfair)" }}
                        >
                          {hotel.name}
                        </h3>

                        {cleanAddr && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-[#5c6662]">
                            <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                            <span className="line-clamp-1">{cleanAddr}</span>
                          </p>
                        )}

                        {cleanedRoom.title && (
                          <p className="mt-2 line-clamp-1 text-xs font-medium text-[#314a44]">
                            {cleanedRoom.title}
                          </p>
                        )}

                        {/* Fixed-height badge row for vertical card alignment */}
                        <div className="mt-2.5 flex min-h-[26px] flex-wrap items-center gap-1.5">
                          {hotel.refundable && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#ebf1ee] px-2.5 py-0.5 text-[11px] font-medium text-[#1d4d40]">
                              <Check className="h-3 w-3" strokeWidth={2} />
                              Free cancel
                            </span>
                          )}
                          {boardLabel && (
                            <span className="inline-flex items-center rounded-full border border-[#e4e2da] bg-[#f6f5f0] px-2.5 py-0.5 text-[11px] font-medium text-[#5c6662]">
                              {boardLabel}
                            </span>
                          )}
                        </div>

                        <div className="mt-auto flex items-end justify-between gap-3 border-t border-[#e4e2da] pt-3.5" style={{ marginTop: "0.9rem" }}>
                          <div>
                            {hotel.price && perNight ? (
                              <>
                                <p className="text-xl font-bold leading-none tabular-nums text-[#171d1b]">
                                  {new Intl.NumberFormat(undefined, {
                                    style: "currency",
                                    currency: hotel.currency,
                                    maximumFractionDigits: 0,
                                  }).format(perNight)}
                                  <span className="ml-1 text-xs font-medium text-[#5c6662]">/ night</span>
                                </p>
                                <p className="mt-1 text-[11px] tabular-nums text-[#5c6662]">
                                  {new Intl.NumberFormat(undefined, {
                                    style: "currency",
                                    currency: hotel.currency,
                                    maximumFractionDigits: 0,
                                  }).format(hotel.price)}{" "}
                                  total · {nights}n
                                </p>
                              </>
                            ) : (
                              <p className="text-sm font-semibold text-[#171d1b]">Check rates</p>
                            )}
                          </div>

                          <span className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-[#163a31] px-3.5 text-xs font-semibold text-white transition group-hover:bg-[#0f2922]">
                            View deal
                            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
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

        {/* Verified stays from Hotel Engine (auto-hides if empty) */}
        <VerifiedStaysSection
          checkIn={checkin}
          checkOut={checkout}
          guests={adults}
          currency={currency}
        />

        {/* Editorial Featured City Cards */}
        <section className="mt-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2 border-b border-[#e4e2da] pb-4">
            <div>
              <h2
                className="text-2xl font-semibold tracking-tight text-[#171d1b] sm:text-3xl"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                Explore hotels by city
              </h2>
              <p className="mt-1 text-sm text-[#5c6662]">
                Tap any destination to load live room rates, guest scores, and cancellation options.
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURED_STAY_CITIES.map(item => (
              <button
                key={item.city}
                type="button"
                onClick={() => pickFeaturedCity(item)}
                className="group relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#e4e2da] bg-[#e7e4dc] text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg"
              >
                <img
                  src={item.image}
                  alt={`${item.city} hotels`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#111917]/85 via-[#111917]/25 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 text-white">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/80">
                      {item.country}
                    </p>
                    <h3
                      className="mt-0.5 text-2xl font-semibold leading-tight"
                      style={{ fontFamily: "var(--font-playfair)" }}
                    >
                      {item.city}
                    </h3>
                    <p className="mt-1 text-xs text-white/85">{item.vibe}</p>
                  </div>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/95 text-[#163a31] transition group-hover:translate-x-0.5 group-hover:bg-white">
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Bottom Journey Studio CTA Card */}
        <section className="mt-14 flex flex-col gap-5 rounded-2xl border border-[#e4e2da] bg-white p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="flex items-start gap-4">
            <img
              src="/assets/tripsforge-logo-192.png"
              alt="TripsForge"
              className="h-10 w-10 shrink-0 rounded-xl object-contain"
            />
            <div>
              <h2
                className="text-2xl font-semibold text-[#171d1b]"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                Pair your stay with a full itinerary
              </h2>
              <p className="mt-1 text-sm text-[#5c6662]">
                Carry your destination, dates, and guests directly into Journey Studio.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={continuePlanning}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#163a31] px-6 text-sm font-semibold text-white transition hover:bg-[#0f2922]"
          >
            Continue planning
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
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
