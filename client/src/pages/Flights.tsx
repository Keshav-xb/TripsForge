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
    tag: "Culture & food",
    note: "Direct & 1-stop connections daily",
    image: "/assets/dest-tokyo.jpg",
  },
  {
    from: "Mumbai, India",
    fromCode: "BOM",
    to: "Dubai, United Arab Emirates",
    toCode: "DXB",
    tag: "Short haul",
    note: "Under 4 hours nonstop",
    image: "/assets/dest-dubai.jpg",
  },
  {
    from: "Delhi, India",
    fromCode: "DEL",
    to: "Paris, France",
    toCode: "CDG",
    tag: "Long haul",
    note: "Morning & evening departures",
    image: "/assets/dest-paris.jpg",
  },
  {
    from: "Mumbai, India",
    fromCode: "BOM",
    to: "Bali, Indonesia",
    toCode: "DPS",
    tag: "Island escape",
    note: "Popular year-round getaway",
    image: "/assets/dest-bali.jpg",
  },
  {
    from: "Delhi, India",
    fromCode: "DEL",
    to: "Goa, India",
    toCode: "GOI",
    tag: "Weekend trip",
    note: "Frequent nonstop flights",
    image: "/assets/goa-coast.jpg",
  },
  {
    from: "Delhi, India",
    fromCode: "DEL",
    to: "Udaipur, India",
    toCode: "UDR",
    tag: "Heritage",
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

export default function Flights() {
  const { transportJourney, selectTransportJourney, addTransportOption } = useTrip();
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
        description: "Compare flight schedules, stops, baggage, and partner booking fares for your TripsForge trip.",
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

  const handleAddOffer = (offer: FlightOfferView) => {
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
      <section className="relative isolate min-h-[300px] overflow-hidden sm:min-h-[380px]">
        <img
          src="/assets/hero-flights.jpg"
          alt="View from an airplane window over sunlit clouds and coastline"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111917]/82 via-[#111917]/40 to-[#111917]/20"
        />

        <div className="mx-auto flex min-h-[300px] max-w-6xl flex-col justify-end px-5 pb-14 pt-12 text-[#faf9f6] sm:min-h-[380px] sm:px-8 sm:pb-16 lg:px-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h1 className="font-display text-[2.5rem] leading-[1.03] tracking-[-.04em] sm:text-5xl lg:text-6xl">
                {headingCity ? `Flights to ${headingCity}` : "Flights, clearly compared."}
              </h1>
              <p className="mt-3 max-w-xl text-[15px] leading-7 text-white/85 sm:text-base">
                Check schedules, stops, and baggage, then book your exact route directly with trusted flight partners.
              </p>
            </div>

            {transportJourney && (
              <Link
                href="/transportation"
                className="inline-flex h-10 shrink-0 items-center gap-2 self-start border-b border-white/60 pb-1 text-sm font-semibold text-white transition hover:border-white sm:self-auto"
              >
                My Journey ({transportJourney.transportLegs.length})
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8 lg:px-10">
        {/* Clean open search band */}
        <form
          id="flight-search-form"
          onSubmit={search}
          className="relative z-10 -mt-8 border border-[#17312b]/12 bg-[#fffdf8] p-5 shadow-[0_14px_40px_rgba(23,49,43,0.08)] sm:p-7"
        >
          <div className="grid min-w-0 gap-x-6 gap-y-5 md:grid-cols-2 lg:grid-cols-[1fr_auto_1fr]">
            <LocationSearch
              label="From"
              suggestionType="departure"
              required
              minLength={2}
              value={origin}
              onChange={setOrigin}
              onSelect={location => setOrigin(location.label)}
              placeholder="Departure city or airport"
            />

            <button
              type="button"
              onClick={swapRoute}
              aria-label="Swap departure and destination"
              className="mx-auto hidden h-10 w-10 place-items-center self-end rounded-full border border-[#17312b]/18 bg-[#faf9f6] text-[#17312b] transition duration-300 hover:rotate-180 hover:border-[#17312b] lg:mb-1 lg:grid"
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

          <div className="mt-5 grid min-w-0 gap-x-6 gap-y-5 border-t border-[#17312b]/10 pt-5 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
            <TransportDatePicker value={departureDate} min={today} onChange={setDepartureDate} />
            <DepartureTimeWindow value={timeWindow} onChange={setTimeWindow} />
            <div className="grid grid-cols-2 gap-4">
              <label className="grid gap-2 text-xs font-semibold text-[#52645b]">
                <span className="flex items-center gap-1.5">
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
                  className="h-12 border-b border-[#123a35]/20 bg-transparent px-1 text-sm font-semibold text-[#17312b] outline-none focus:border-[#17312b]"
                />
              </label>

              <div className="grid gap-2 text-xs font-semibold text-[#52645b]">
                <span>Currency</span>
                <TripsForgePicker
                  title="Currency"
                  ariaLabel="Currency"
                  value={currency}
                  options={currencies.map(code => ({ value: code, label: code }))}
                  onChange={setCurrency}
                  className="flex h-12 w-full items-center justify-between gap-2 border-b border-[#123a35]/20 bg-transparent px-1 text-sm font-semibold text-[#17312b] outline-none hover:border-[#17312b]"
                />
              </div>
            </div>

            <button
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f] disabled:opacity-60"
            >
              <Search className="h-4 w-4" />
              {loading ? "Searching flights…" : "Search flights"}
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 border-l-2 border-[#a8381d] bg-[#fdf1ed] px-4 py-3 text-sm text-[#7f2814]"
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
          <section className="mx-auto mt-12 max-w-5xl space-y-8">
            {/* Compare & book across partner logos immediately */}
            {routePartners.length > 0 && (
              <div className="border-y border-[#17312b]/12 py-6">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl text-[#17312b]">
                    Book {result.originCode || origin.split(",")[0]} → {result.destinationCode || destination.split(",")[0]} directly
                  </h2>
                  <span className="text-sm text-[#52645b]">
                    {departureDate} · {adults === "" ? 1 : adults} traveller{adults === 1 ? "" : "s"}
                  </span>
                </div>
                <FlightPartnerButtons partners={routePartners} />
              </div>
            )}

            {result.status === "provider_not_configured" && (
              <p className="border-l-2 border-[#b77b3b] bg-[#fbf5ec] px-5 py-4 text-sm text-[#764b19]">
                Live schedule results are temporarily unavailable. Use any partner button above to check live fares and book directly.
              </p>
            )}

            {result.status === "no_offers" && (
              <div className="border-b border-[#17312b]/12 pb-8">
                <h3 className="font-display text-2xl text-[#17312b]">
                  No direct fares returned for this date
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#52645b]">
                  Try an adjacent departure date below or check flexible fares with the booking partners above.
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
                        className="rounded-full border border-[#17312b]/20 bg-[#fffdf8] px-5 py-2.5 text-sm font-semibold text-[#17312b] transition hover:border-[#17312b] disabled:opacity-40"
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
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#17312b]/15 pb-4">
                  <div>
                    <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
                      {result.originCode} → {result.destinationCode}
                    </h2>
                    <p className="mt-1 text-sm text-[#52645b]">
                      {sortedOffers.length} flight{sortedOffers.length === 1 ? "" : "s"} · Select any flight for schedule details &amp; booking links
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
                            : "border border-[#17312b]/16 bg-transparent text-[#52645b] hover:text-[#17312b]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {sortedOffers.length === 0 && (
                  <p className="text-sm text-[#764b19]">
                    No flights depart in this time window. Choose All day above to see all schedules.
                  </p>
                )}

                <div className="divide-y divide-[#17312b]/12 border-b border-[#17312b]/12">
                  {sortedOffers.map((offer, index) => {
                    const stops = Math.max(0, offer.segments.length - 1);
                    const first = offer.segments[0];
                    const last = offer.segments[offer.segments.length - 1];
                    const journeyKey = `flight:${departureDate}:${offer.id}`;
                    const alreadyAdded = (transportJourney?.transportLegs ?? []).some(
                      leg => leg.selectedOption?.key === journeyKey,
                    );
                    const price = offer.priceDisplay?.displayAmount
                      ? formatPrice(offer.priceDisplay.displayAmount, offer.priceDisplay.displayCurrency)
                      : formatPrice(offer.amount, offer.currency);
                    const total = durationMinutes(offer);

                    return (
                      <article
                        key={offer.id}
                        onClick={() => setSelectedOffer(offer)}
                        className="group cursor-pointer py-6 transition-colors hover:bg-[#f4f1ea]/60 sm:px-3"
                      >
                        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                              <span className="font-semibold text-[#17312b]">
                                {first?.carrier || "Airline"}
                                {first?.flightNumber ? ` ${first.flightNumber}` : ""}
                              </span>
                              <span className="text-[#66766e]">·</span>
                              <span className="text-[#52645b]">
                                {stops === 0 ? "Nonstop" : `${stops} stop${stops > 1 ? "s" : ""}`}
                              </span>
                              {index === 0 && (
                                <span className="text-xs font-semibold text-[#245940]">
                                  {sort === "recommended" ? "Recommended" : sort === "cheapest" ? "Lowest fare" : "Fastest"}
                                </span>
                              )}
                            </div>

                            <div className="grid max-w-lg grid-cols-[auto_1fr_auto] items-center gap-4">
                              <div>
                                <p className="text-2xl font-semibold tabular-nums text-[#17312b]">
                                  {formatTimeShort(first?.departure ?? "")}
                                </p>
                                <p className="text-xs font-medium text-[#52645b]">{first?.from}</p>
                              </div>

                              <div className="flex flex-col items-center">
                                <span className="text-xs text-[#52645b]">{formatDuration(total) || "—"}</span>
                                <div className="my-1.5 flex w-full items-center gap-1.5">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#17312b]" />
                                  <span className="h-px flex-1 bg-[#17312b]/25 transition-colors group-hover:bg-[#17312b]/60" />
                                  <span className="h-1.5 w-1.5 rounded-full border border-[#17312b]" />
                                </div>
                              </div>

                              <div className="text-right">
                                <p className="text-2xl font-semibold tabular-nums text-[#17312b]">
                                  {formatTimeShort(last?.arrival ?? "")}
                                </p>
                                <p className="text-xs font-medium text-[#52645b]">{last?.to}</p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-4 text-xs text-[#52645b]">
                              <span className="inline-flex items-center gap-1.5">
                                <Clock3 className="h-3.5 w-3.5" />
                                {formatDuration(total) || "N/A"}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <Luggage className="h-3.5 w-3.5" />
                                {first?.baggage?.length ? first.baggage[0] : "Confirm baggage"}
                              </span>
                            </div>

                            {offer.connectionNote && (
                              <p className="text-xs font-medium text-[#7c4a18]">{offer.connectionNote}</p>
                            )}
                          </div>

                          <div className="flex flex-row items-center justify-between gap-4 border-t border-[#17312b]/8 pt-4 md:flex-col md:items-end md:border-0 md:pt-0">
                            <div className="md:text-right">
                              <p className="font-display text-3xl leading-none tabular-nums text-[#17312b]">
                                {price}
                              </p>
                              <p className="mt-1 text-xs text-[#66766e]">
                                {adults === "" ? 1 : adults} traveller{adults === 1 ? "" : "s"}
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
                                disabled={alreadyAdded}
                                onClick={event => {
                                  event.stopPropagation();
                                  handleAddOffer(offer);
                                }}
                                aria-label={alreadyAdded ? "Saved to journey" : "Save flight to journey"}
                                className={`grid h-10 w-10 place-items-center rounded-full border transition ${
                                  alreadyAdded
                                    ? "border-[#245940]/30 bg-[#e6f0e8] text-[#245940]"
                                    : "border-[#17312b]/20 text-[#17312b] hover:border-[#17312b]"
                                }`}
                              >
                                {alreadyAdded ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <p className="text-xs leading-5 text-[#66766e]">
                  Fares reflect live search snapshots and may update at partner checkout.
                </p>
              </>
            )}
          </section>
        )}

        {/* Popular routes discovery (shown before search & always browsable below) */}
        <section className="mt-16">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#17312b]/12 pb-4">
            <div>
              <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">
                Popular routes right now
              </h2>
              <p className="mt-1 text-sm text-[#52645b]">
                Tap any route to compare schedules and partner fares immediately.
              </p>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {POPULAR_ROUTES.map(route => (
              <button
                key={`${route.fromCode}-${route.toCode}`}
                type="button"
                onClick={() => pickPopularRoute(route)}
                className="group flex flex-col overflow-hidden text-left"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#e7e4dc]">
                  <img
                    src={route.image}
                    alt={`${route.to.split(",")[0]} destination view`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex items-baseline justify-between gap-3 border-b border-[#17312b]/12 py-3.5">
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
          alreadyAdded={(transportJourney?.transportLegs ?? []).some(
            leg => leg.selectedOption?.key === `flight:${departureDate}:${selectedOffer.id}`,
          )}
          onAddToJourney={() => handleAddOffer(selectedOffer)}
          onClose={() => setSelectedOffer(null)}
        />
      )}

      <SiteFooter />
    </div>
  );
}
