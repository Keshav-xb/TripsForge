import { useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { setPageSEO } from "@/lib/seo";
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Clock3,
  Luggage,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import TransportDatePicker from "@/components/TransportDatePicker";
import {
  DepartureTimeWindow,
  departureMatchesWindow,
  defaultDepartureWindow,
  type DepartureWindow,
} from "@/components/DepartureTimeWindow";
import {
  FlightDetailsModal,
  type FlightOfferView,
} from "@/components/flights/FlightDetailsModal";
import { FlightPartnerButtons } from "@/components/itinerary/BookingPartnerButtons";
import SiteHeader from "@/components/SiteHeader";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import { useTrip } from "@/contexts/TripContext";
import SiteFooter from "@/components/SiteFooter";
import LocationSearch from "@/components/LocationSearch";
import { buildFlightPartnerOptions } from "@/lib/bookingPartners";
import { addLocalDays, isValidLocalIsoDate, localDateString } from "@/lib/localDate";
import { userFacingError } from "@/lib/userFacingError";

type SearchResult = {
  status: string;
  environment?: "test" | "live" | "unknown";
  originCode?: string;
  destinationCode?: string;
  totalOffersReturned?: number;
  hasMoreOffers?: boolean;
  offers: FlightOfferView[];
  message?: string;
  displayCurrency?: string;
};

const POPULAR_ROUTES = [
  {
    from: "Delhi, India",
    fromCode: "DEL",
    to: "Tokyo, Japan",
    toCode: "NRT",
    note: "Direct & 1-stop daily flights",
    image: "/assets/dest-tokyo.jpg",
  },
  {
    from: "Mumbai, India",
    fromCode: "BOM",
    to: "Dubai, United Arab Emirates",
    toCode: "DXB",
    note: "Under 4 hours nonstop",
    image: "/assets/dest-dubai.jpg",
  },
  {
    from: "Delhi, India",
    fromCode: "DEL",
    to: "Paris, France",
    toCode: "CDG",
    note: "Morning & overnight departures",
    image: "/assets/dest-paris.jpg",
  },
  {
    from: "Mumbai, India",
    fromCode: "BOM",
    to: "Bali, Indonesia",
    toCode: "DPS",
    note: "Popular island escape",
    image: "/assets/dest-bali.jpg",
  },
  {
    from: "Delhi, India",
    fromCode: "DEL",
    to: "Goa, India",
    toCode: "GOI",
    note: "Frequent nonstop flights",
    image: "/assets/goa-coast.jpg",
  },
  {
    from: "Delhi, India",
    fromCode: "DEL",
    to: "Udaipur, India",
    toCode: "UDR",
    note: "Quick 1h 20m hop",
    image: "/assets/dest-udaipur.jpg",
  },
];

const currencies = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "CAD", "AUD"];
const formatPrice = (amount: string, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(amount));
type FlightSort = "recommended" | "cheapest" | "fastest";

const durationMinutes = (offer: FlightOfferView) =>
  offer.totalDurationMinutes ??
  offer.segments.reduce((sum, segment) => {
    const match = segment.duration?.match(/(?:(\d+)h)?\s*(?:(\d+)m)?/i);
    return sum + (match ? Number(match[1] || 0) * 60 + Number(match[2] || 0) : 0);
  }, 0);

const numericPrice = (offer: FlightOfferView) => Number(offer.priceDisplay?.displayAmount ?? offer.amount);

const formatTimeShort = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
};

const formatDateShort = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" }).format(date);
};

const dayDifference = (startIso: string, endIso: string) => {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const s = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  const e = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
  return Math.max(0, Math.round((e - s) / 86400000));
};

const formatDuration = (value?: string | number) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    const hours = Math.floor(value / 60);
    const minutes = value % 60;
    return [hours ? `${hours}h` : "", minutes ? `${minutes}m` : ""].filter(Boolean).join(" ") || "0m";
  }
  if (typeof value !== "string" || !value) return undefined;
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?$/);
  if (!match) return value;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  return [hours ? `${hours}h` : "", minutes ? `${minutes}m` : ""].filter(Boolean).join(" ") || "0m";
};

function carrierInitials(name?: string) {
  const words = (name ?? "Air").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return words[0].slice(0, 2).toUpperCase();
}

export default function Flights() {
  const { transportJourney, selectTransportJourney, addTransportOption, removeTransportOption } = useTrip();
  const searchString = useSearch();
  const queryParams = useMemo(() => new URLSearchParams(searchString), [searchString]);
  const today = localDateString();
  const journeyOrigin = queryParams.get("journeyOrigin") ?? "";
  const journeyDestination = queryParams.get("journeyDestination") ?? "";
  const journeyDate = queryParams.get("journeyDate") ?? "";

  useEffect(
    () =>
      setPageSEO({
        title: "Flights | TripsForge",
        description: "Compare flight schedules, stops, baggage, and live booking fares for your TripsForge trip.",
        path: "/flights",
        indexable: false,
      }),
    [],
  );

  const [origin, setOrigin] = useState(queryParams.get("origin") ?? "");
  const [destination, setDestination] = useState(queryParams.get("destination") ?? "");
  const [departureDate, setDepartureDate] = useState(queryParams.get("departureDate") ?? addLocalDays(today, 21));
  const [adults, setAdults] = useState<number | "">(
    Math.max(1, Math.min(9, Number(queryParams.get("adults")) || 1)),
  );
  const [currency, setCurrency] = useState(
    currencies.includes(queryParams.get("currency") ?? "") ? queryParams.get("currency")! : "INR",
  );
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<FlightSort>("recommended");
  const [timeWindow, setTimeWindow] = useState<DepartureWindow>(defaultDepartureWindow);
  const [selectedOffer, setSelectedOffer] = useState<FlightOfferView | null>(null);

  useEffect(() => {
    const nextOrigin = queryParams.get("origin");
    const nextDestination = queryParams.get("destination");
    const nextDepartureDate = queryParams.get("departureDate");
    const nextAdults = Number(queryParams.get("adults"));
    const nextCurrency = queryParams.get("currency");
    if (nextOrigin !== null) setOrigin(nextOrigin);
    if (nextDestination !== null) setDestination(nextDestination);
    if (nextDepartureDate !== null) setDepartureDate(nextDepartureDate);
    if (Number.isInteger(nextAdults) && nextAdults >= 1 && nextAdults <= 9) setAdults(nextAdults);
    if (nextCurrency && currencies.includes(nextCurrency)) setCurrency(nextCurrency);
  }, [queryParams]);

  useEffect(() => {
    if (journeyOrigin && journeyDestination) {
      selectTransportJourney(journeyOrigin, journeyDestination, journeyDate || departureDate, true);
    }
  }, [journeyOrigin, journeyDestination, journeyDate, departureDate, selectTransportJourney]);

  const sortedOffers = useMemo(() => {
    if (!result?.offers) return [];
    const offers = result.offers.filter(offer =>
      departureMatchesWindow(offer.segments[0]?.departure, timeWindow),
    );
    if (offers.length === 0) return [];
    if (sort === "cheapest") return [...offers].sort((a, b) => numericPrice(a) - numericPrice(b));
    if (sort === "fastest") return [...offers].sort((a, b) => durationMinutes(a) - durationMinutes(b));
    const prices = offers.map(numericPrice);
    const durations = offers.map(durationMinutes);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const minDuration = Math.min(...durations);
    const maxDuration = Math.max(...durations);
    const score = (offer: FlightOfferView) => {
      const priceScore = maxPrice === minPrice ? 0 : (numericPrice(offer) - minPrice) / (maxPrice - minPrice);
      const timeScore =
        maxDuration === minDuration ? 0 : (durationMinutes(offer) - minDuration) / (maxDuration - minDuration);
      return priceScore * 0.45 + timeScore * 0.45 + Math.max(0, offer.segments.length - 1) * 0.1;
    };
    return [...offers].sort((a, b) => score(a) - score(b));
  }, [result, sort, timeWindow]);

  const routePartners = useMemo(() => {
    if (!origin.trim() || !destination.trim()) return [];
    return buildFlightPartnerOptions({
      originCode: result?.originCode,
      destinationCode: result?.destinationCode,
      originLabel: origin,
      destinationLabel: destination,
      departureDate,
      adults: adults === "" ? 1 : adults,
      currency,
    });
  }, [result?.originCode, result?.destinationCode, origin, destination, departureDate, adults, currency]);

  const swapRoute = () => {
    setOrigin(destination);
    setDestination(origin);
  };

  const runSearch = async (fromVal: string, toVal: string, dateVal: string) => {
    setError("");
    setResult(null);
    if (!isValidLocalIsoDate(dateVal) || dateVal < today) {
      setError("Choose a valid departure date that is today or later.");
      return;
    }
    setLoading(true);
    try {
      const input = {
        origin: fromVal,
        destination: toVal,
        departureDate: dateVal,
        adults: adults === "" ? 1 : adults,
        currency,
      };
      const response = await fetch(
        `/api/trpc/flights.search?input=${encodeURIComponent(JSON.stringify({ json: input }))}`,
      );
      const body = await response.json();
      const data = body.result?.data?.json as SearchResult | undefined;
      if (!response.ok || !data) {
        throw new Error(body.error?.json?.message || "Flight search failed. Please try again.");
      }
      setResult(data);
    } catch (err) {
      setError(
        userFacingError(err, "Flight search could not be completed. Please check your details and try again."),
      );
    } finally {
      setLoading(false);
    }
  };

  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    await runSearch(origin, destination, departureDate);
  };

  const pickPopularRoute = (route: (typeof POPULAR_ROUTES)[number]) => {
    const targetDate = isValidLocalIsoDate(departureDate) && departureDate >= today
      ? departureDate
      : addLocalDays(today, 21);
    setOrigin(route.from);
    setDestination(route.to);
    setDepartureDate(targetDate);
    document.getElementById("flight-search-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
    void runSearch(route.from, route.to, targetDate);
  };

  const getSavedLeg = (offer: FlightOfferView) => {
    const journeyKey = `flight:${departureDate}:${offer.id}`;
    return (transportJourney?.transportLegs ?? []).find(leg => leg.selectedOption?.key === journeyKey);
  };

  const handleToggleOffer = (offer: FlightOfferView) => {
    const existingLeg = getSavedLeg(offer);
    if (existingLeg) {
      removeTransportOption(existingLeg.id);
      return;
    }
    const stops = Math.max(0, offer.segments.length - 1);
    const journeyKey = `flight:${departureDate}:${offer.id}`;
    const price = offer.priceDisplay?.displayAmount
      ? formatPrice(offer.priceDisplay.displayAmount, offer.priceDisplay.displayCurrency)
      : formatPrice(offer.amount, offer.currency);
    const total = durationMinutes(offer);
    addTransportOption({
      key: journeyKey,
      mode: "flight",
      origin,
      destination,
      travelDate: departureDate,
      label: offer.segments
        .map(segment => segment.carrier + (segment.flightNumber ? " " + segment.flightNumber : ""))
        .join(" · "),
      provider: "TripsForge Flights",
      details: [
        `${stops === 0 ? "Nonstop" : stops + " stop(s)"} · ${formatDuration(total) || "duration unavailable"}`,
        `Travellers: ${adults === "" ? 1 : adults}`,
        offer.connectionNote ?? "",
      ],
      departureTime: offer.segments[0]?.departure,
      arrivalTime: offer.segments[offer.segments.length - 1]?.arrival,
      fareAmount: Number(offer.priceDisplay?.displayAmount ?? offer.amount),
      fareCurrency: offer.priceDisplay?.displayCurrency ?? offer.currency,
      priceLabel: price,
      evidence: "live_offer",
    });
  };

  const headingCity = destination.split(",")[0]?.trim();

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17312b]">
      <SiteHeader />

      {/* Full-bleed editorial photograph hero */}
      <section className="relative isolate min-h-[260px] overflow-hidden sm:min-h-[340px]">
        <img
          src="/assets/hero-flights.jpg"
          alt="View from an airplane window over sunlit clouds and coastline"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111917]/82 via-[#111917]/40 to-[#111917]/20"
        />

        <div className="mx-auto flex min-h-[260px] max-w-6xl flex-col justify-end px-5 pb-12 pt-10 text-[#faf9f6] sm:min-h-[340px] sm:px-8 sm:pb-14 lg:px-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h1 className="font-display text-[2.3rem] leading-[1.04] tracking-[-.04em] sm:text-5xl lg:text-6xl">
                {headingCity ? `Flights to ${headingCity}` : "Compare flights clearly."}
              </h1>
              <p className="mt-2.5 max-w-xl text-sm leading-6 text-white/85 sm:text-base">
                Real schedules, stopovers, and baggage — save picks to your trip or compare fares across booking sites.
              </p>
            </div>

            {transportJourney && (
              <Link
                href="/transportation"
                className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-full border border-white/35 bg-white/12 px-4 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/22 sm:self-auto"
              >
                My Journey ({transportJourney.transportLegs.length})
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8 lg:px-10">
        {/* Compact, refined search bar */}
        <form
          id="flight-search-form"
          onSubmit={search}
          className="relative z-10 -mt-7 rounded-2xl border border-[#17312b]/12 bg-white p-4 shadow-[0_18px_46px_rgba(17,25,23,0.1)] sm:p-6"
        >
          <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-end">
            <LocationSearch
              label="From"
              suggestionType="departure"
              required
              minLength={2}
              value={origin}
              onChange={setOrigin}
              onSelect={location => setOrigin(location.label)}
              placeholder="City or airport"
            />

            <button
              type="button"
              onClick={swapRoute}
              aria-label="Swap departure and destination"
              className="mx-auto hidden h-10 w-10 place-items-center rounded-full border border-[#17312b]/15 bg-[#f7f5f0] text-[#17312b] transition duration-300 hover:rotate-180 hover:border-[#17312b] lg:mb-1 lg:grid"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>

            <LocationSearch
              label="To"
              suggestionType="destination"
              required
              minLength={2}
              value={destination}
              onChange={setDestination}
              onSelect={location => setDestination(location.label)}
              placeholder="Destination city or airport"
            />
          </div>

          <div className="mt-4 grid gap-4 border-t border-[#17312b]/10 pt-4 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.1fr_0.9fr_auto] lg:items-end">
            <TransportDatePicker value={departureDate} min={today} onChange={setDepartureDate} />
            <DepartureTimeWindow value={timeWindow} onChange={setTimeWindow} />

            <div className="grid grid-cols-2 gap-4">
              <label className="grid gap-1.5 text-xs font-semibold text-[#52645b]">
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> Adults
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="9"
                  step="1"
                  value={adults}
                  onChange={e => {
                    const value = e.target.value;
                    if (value === "") {
                      setAdults("");
                      return;
                    }
                    const parsed = Number(value);
                    if (Number.isInteger(parsed)) setAdults(Math.max(1, Math.min(9, parsed)));
                  }}
                  onBlur={() => {
                    if (adults === "") setAdults(1);
                  }}
                  aria-label="Number of adults"
                  className="h-12 border-b border-[#17312b]/20 bg-transparent px-1 text-sm font-semibold text-[#17312b] outline-none focus:border-[#17312b]"
                />
              </label>

              <div className="grid gap-1.5 text-xs font-semibold text-[#52645b]">
                <span>Currency</span>
                <TripsForgePicker
                  title="Currency"
                  ariaLabel="Currency"
                  value={currency}
                  options={currencies.map(code => ({ value: code, label: code }))}
                  onChange={setCurrency}
                  className="flex h-12 w-full items-center justify-between gap-2 border-b border-[#17312b]/20 bg-transparent px-1 text-sm font-semibold text-[#17312b] outline-none hover:border-[#17312b]"
                />
              </div>
            </div>

            <button
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#17312b] px-7 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f] disabled:opacity-60 lg:w-auto"
            >
              <Search className="h-4 w-4" />
              {loading ? "Searching…" : "Search flights"}
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-[#e7c4ad] bg-[#fdf1ed] px-4 py-3 text-sm text-[#7f2814]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}
        </form>

        {/* Smooth route-tracing loading state */}
        {loading && (
          <div className="mx-auto mt-12 max-w-3xl py-8 text-center" role="status" aria-live="polite">
            <svg viewBox="0 0 320 64" className="mx-auto h-16 w-64" aria-hidden="true">
              <path
                d="M24 44 Q160 -10 296 44"
                fill="none"
                stroke="#d6ddd5"
                strokeWidth="2"
                strokeDasharray="4 7"
              />
              <path
                d="M24 44 Q160 -10 296 44"
                fill="none"
                stroke="#17312b"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="flight-arc-progress"
              />
              <circle cx="24" cy="44" r="4.5" fill="#17312b" />
              <circle cx="296" cy="44" r="4.5" fill="#faf9f6" stroke="#17312b" strokeWidth="2" />
            </svg>
            <p className="mt-2 font-display text-2xl text-[#17312b]">Checking live flight schedules</p>
            <p className="mt-1 text-sm text-[#52645b]">
              {origin.split(",")[0]} to {destination.split(",")[0]} · {departureDate}
            </p>
            <style>{`.flight-arc-progress{stroke-dasharray:300;stroke-dashoffset:300;animation:flightArc 1.6s ease-in-out infinite}@keyframes flightArc{0%{stroke-dashoffset:300}55%,100%{stroke-dashoffset:0}}`}</style>
          </div>
        )}

        {/* Search Results */}
        {result && !loading && (
          <section className="mx-auto mt-10 max-w-4xl space-y-8">
            {/* Clean full-width partner logo comparison rows */}
            {routePartners.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl text-[#17312b]">
                    Compare {result.originCode || origin.split(",")[0]} → {result.destinationCode || destination.split(",")[0]} on booking sites
                  </h2>
                  <span className="text-xs font-medium text-[#52645b]">
                    {departureDate} · {adults === "" ? 1 : adults} traveller{adults === 1 ? "" : "s"}
                  </span>
                </div>
                <FlightPartnerButtons partners={routePartners} />
              </div>
            )}

            {result.status === "provider_not_configured" && (
              <p className="rounded-xl border-l-2 border-[#b77b3b] bg-[#fbf5ec] px-5 py-4 text-sm text-[#764b19]">
                Live schedule results are temporarily unavailable. Use any booking site above to check fares and book directly.
              </p>
            )}

            {result.status === "no_offers" && (
              <div className="rounded-2xl border border-[#17312b]/12 bg-white p-6">
                <h3 className="font-display text-2xl text-[#17312b]">No direct fares returned for this date</h3>
                <p className="mt-2 text-sm leading-6 text-[#52645b]">
                  Try an adjacent departure date below or check flexible fares on any booking site above.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  {([-1, 1] as const).map(offset => {
                    const value = addLocalDays(departureDate, offset);
                    const date = new Date(value + "T12:00:00");
                    const label = offset < 0 ? "Previous day" : "Next day";
                    return (
                      <button
                        key={offset}
                        type="button"
                        disabled={value < today}
                        onClick={() => {
                          setDepartureDate(value);
                          void runSearch(origin, destination, value);
                        }}
                        className="rounded-full border border-[#17312b]/20 bg-[#faf9f6] px-5 py-2.5 text-sm font-semibold text-[#17312b] transition hover:border-[#17312b] disabled:opacity-40"
                      >
                        {label} · {new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(date)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {result.status === "offers_found" && (
              <>
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#17312b]/12 pb-4">
                  <div>
                    <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
                      {result.originCode} → {result.destinationCode}
                    </h2>
                    <p className="mt-1 text-sm text-[#52645b]">
                      {sortedOffers.length} flight{sortedOffers.length === 1 ? "" : "s"} · Tap any flight for full schedule &amp; booking links
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        ["recommended", "Best"],
                        ["cheapest", "Cheapest"],
                        ["fastest", "Fastest"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSort(id)}
                        aria-pressed={sort === id}
                        className={`inline-flex h-9 items-center rounded-full px-4 text-xs font-semibold transition ${
                          sort === id
                            ? "bg-[#17312b] text-[#faf9f6]"
                            : "border border-[#17312b]/16 bg-white text-[#52645b] hover:text-[#17312b]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {sortedOffers.length === 0 && (
                  <p className="text-sm text-[#764b19]">
                    No flights depart in this time window. Choose Any time above to view all departures.
                  </p>
                )}

                <div className="space-y-4">
                  {sortedOffers.map((offer, index) => {
                    const stops = Math.max(0, offer.segments.length - 1);
                    const stopAirports = offer.segments.slice(0, -1).map(s => s.to).filter(Boolean);
                    const first = offer.segments[0];
                    const last = offer.segments[offer.segments.length - 1];
                    const savedLeg = getSavedLeg(offer);
                    const alreadyAdded = Boolean(savedLeg);
                    const price = offer.priceDisplay?.displayAmount
                      ? formatPrice(offer.priceDisplay.displayAmount, offer.priceDisplay.displayCurrency)
                      : formatPrice(offer.amount, offer.currency);
                    const total = durationMinutes(offer);
                    const nextDays = dayDifference(first?.departure ?? "", last?.arrival ?? "");
                    const depDate = formatDateShort(first?.departure ?? "");
                    const arrDate = formatDateShort(last?.arrival ?? "");

                    return (
                      <article
                        key={offer.id}
                        onClick={() => setSelectedOffer(offer)}
                        className="group cursor-pointer rounded-2xl border border-[#17312b]/12 bg-white p-5 transition hover:border-[#17312b]/35 hover:shadow-[0_12px_30px_rgba(23,49,43,0.07)] sm:p-6"
                      >
                        {/* Carrier header row */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#eef1ec] text-xs font-bold text-[#17312b]">
                              {carrierInitials(first?.carrier)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#17312b]">
                                {first?.carrier || "Airline"}
                                {first?.flightNumber ? ` · ${first.flightNumber}` : ""}
                                {offer.segments.length > 1 ? ` + ${offer.segments.length - 1} leg` : ""}
                              </p>
                              <p className="text-xs text-[#52645b]">
                                {stops === 0
                                  ? "Nonstop flight"
                                  : `${stops} stop${stops > 1 ? "s" : ""}${stopAirports.length ? ` via ${stopAirports.join(", ")}` : ""}`}
                              </p>
                            </div>
                          </div>

                          {index === 0 && (
                            <span className="rounded-full bg-[#e6f0e8] px-3 py-1 text-xs font-semibold text-[#245940]">
                              {sort === "recommended" ? "Recommended" : sort === "cheapest" ? "Lowest fare" : "Fastest"}
                            </span>
                          )}
                        </div>

                        {/* Times & dates timeline */}
                        <div className="mt-5 grid grid-cols-[auto_1fr_auto] items-center gap-4 border-y border-[#17312b]/8 py-4">
                          <div>
                            <p className="text-2xl font-bold leading-none tabular-nums text-[#17312b]">
                              {formatTimeShort(first?.departure ?? "")}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-[#314a44]">{first?.from}</p>
                            {depDate && <p className="mt-0.5 text-[11px] text-[#66766e]">{depDate}</p>}
                          </div>

                          <div className="flex flex-col items-center">
                            <span className="text-xs font-medium text-[#52645b]">
                              {formatDuration(total) || "—"}
                            </span>
                            <div className="my-2 flex w-full items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#17312b]" />
                              <span className="h-px flex-1 bg-[#17312b]/25" />
                              {stops > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[#b77b3b]" />}
                              {stops > 0 && <span className="h-px flex-1 bg-[#17312b]/25" />}
                              <span className="h-1.5 w-1.5 rounded-full border border-[#17312b]" />
                            </div>
                            <span className="text-[11px] text-[#66766e]">
                              {stops === 0 ? "Direct" : stopAirports.join(" · ") || `${stops} stop`}
                            </span>
                          </div>

                          <div className="text-right">
                            <p className="text-2xl font-bold leading-none tabular-nums text-[#17312b]">
                              {formatTimeShort(last?.arrival ?? "")}
                              {nextDays > 0 && (
                                <sup className="ml-0.5 text-[11px] font-bold text-[#a96d2d]">+{nextDays}</sup>
                              )}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-[#314a44]">{last?.to}</p>
                            {arrDate && <p className="mt-0.5 text-[11px] text-[#66766e]">{arrDate}</p>}
                          </div>
                        </div>

                        {/* Metadata badges */}
                        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#52645b]">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock3 className="h-3.5 w-3.5" />
                            Total {formatDuration(total) || "N/A"}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Luggage className="h-3.5 w-3.5" />
                            {first?.baggage?.length ? first.baggage.join(" · ") : "Confirm baggage on booking site"}
                          </span>
                        </div>

                        {offer.connectionNote && (
                          <p className="mt-3 rounded-xl bg-[#fbf5ec] px-3 py-2 text-xs font-medium text-[#764b19]">
                            {offer.connectionNote}
                          </p>
                        )}

                        {/* Price & actions footer — working toggle Add / Remove */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#17312b]/8 pt-4">
                          <div>
                            <p className="font-display text-3xl leading-none tabular-nums text-[#17312b]">{price}</p>
                            <p className="mt-1 text-xs text-[#66766e]">
                              Total for {adults === "" ? 1 : adults} traveller{adults === 1 ? "" : "s"}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={event => {
                                event.stopPropagation();
                                setSelectedOffer(offer);
                              }}
                              className="inline-flex h-10 items-center rounded-full bg-[#17312b] px-5 text-xs font-semibold text-[#faf9f6] transition hover:bg-[#23483f]"
                            >
                              Book &amp; details
                            </button>
                            <button
                              type="button"
                              onClick={event => {
                                event.stopPropagation();
                                handleToggleOffer(offer);
                              }}
                              aria-label={alreadyAdded ? "Remove flight from My Journey" : "Add flight to My Journey"}
                              title={alreadyAdded ? "Saved · Click to remove" : "Save to My Journey"}
                              className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition ${
                                alreadyAdded
                                  ? "border-[#245940]/30 bg-[#e6f0e8] text-[#245940] hover:border-[#a8381d]/40 hover:bg-[#fdf1ed] hover:text-[#7f2814]"
                                  : "border-[#17312b]/20 bg-white text-[#17312b] hover:border-[#17312b]"
                              }`}
                            >
                              {alreadyAdded ? (
                                <>
                                  <Check className="h-3.5 w-3.5 group-hover/btn:hidden" />
                                  <span>Saved</span>
                                  <Trash2 className="h-3 w-3 opacity-60" />
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Save</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <p className="text-xs leading-5 text-[#66766e]">
                  Fares reflect live search snapshots and may update at booking site checkout.
                </p>
              </>
            )}
          </section>
        )}

        {/* Popular routes discovery */}
        <section className="mt-16">
          <div className="mb-7 border-b border-[#17312b]/12 pb-4">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
              Popular routes right now
            </h2>
            <p className="mt-1 text-sm text-[#52645b]">
              Tap any route to load live schedules and booking fare links instantly.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {POPULAR_ROUTES.map(route => (
              <button
                key={`${route.fromCode}-${route.toCode}`}
                type="button"
                onClick={() => pickPopularRoute(route)}
                className="group flex flex-col overflow-hidden text-left"
              >
                <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#e7e4dc]">
                  <img
                    src={route.image}
                    alt={`${route.to.split(",")[0]} destination view`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex items-baseline justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl text-[#17312b] group-hover:underline group-hover:underline-offset-4">
                      {route.from.split(",")[0]} → {route.to.split(",")[0]}
                    </h3>
                    <p className="mt-0.5 text-sm text-[#52645b]">{route.note}</p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#52645b]">
                    {route.fromCode}–{route.toCode}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      {selectedOffer && (
        <FlightDetailsModal
          offer={selectedOffer}
          priceLabel={
            selectedOffer.priceDisplay?.displayAmount
              ? formatPrice(selectedOffer.priceDisplay.displayAmount, selectedOffer.priceDisplay.displayCurrency)
              : formatPrice(selectedOffer.amount, selectedOffer.currency)
          }
          originLabel={result?.originCode || origin}
          destinationLabel={result?.destinationCode || destination}
          departureDate={departureDate}
          adults={adults === "" ? 1 : adults}
          currency={currency}
          totalMinutes={durationMinutes(selectedOffer)}
          alreadyAdded={Boolean(getSavedLeg(selectedOffer))}
          onAddToJourney={() => handleToggleOffer(selectedOffer)}
          onRemoveFromJourney={() => handleToggleOffer(selectedOffer)}
          onClose={() => setSelectedOffer(null)}
        />
      )}

      <SiteFooter />
    </div>
  );
}
