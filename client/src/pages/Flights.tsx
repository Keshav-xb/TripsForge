import { useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { setPageSEO } from "@/lib/seo";
import {
  AlertCircle,
  ArrowLeftRight,
  Check,
  Clock3,
  Luggage,
  Plane,
  Plus,
  Search,
  SlidersHorizontal,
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
import SiteHeader from "@/components/SiteHeader";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import { useTrip } from "@/contexts/TripContext";
import SiteFooter from "@/components/SiteFooter";
import LocationSearch from "@/components/LocationSearch";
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
        title: "Flight Search | TripsForge",
        description: "Search and compare live flight options for your TripsForge journey.",
        path: "/flights",
        indexable: false,
      }),
    [],
  );

  const [origin, setOrigin] = useState(queryParams.get("origin") ?? "");
  const [destination, setDestination] = useState(queryParams.get("destination") ?? "");
  const [departureDate, setDepartureDate] = useState(queryParams.get("departureDate") ?? "");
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

  const swapRoute = () => {
    setOrigin(destination);
    setDestination(origin);
  };

  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setResult(null);
    if (!isValidLocalIsoDate(departureDate) || departureDate < today) {
      setError("Choose a valid departure date that is today or later.");
      return;
    }
    setLoading(true);
    try {
      const input = { origin, destination, departureDate, adults: adults === "" ? 1 : adults, currency };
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

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#202b28]">
      <SiteHeader />

      {/* Premium dark-forest hero band */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0e2722] via-[#17312b] to-[#20453c] text-[#faf9f6]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#6da38b]/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-[#d7b57c]/12 blur-3xl"
        />

        <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-5 pb-16 pt-10 sm:px-8 sm:pb-20 sm:pt-14 lg:flex-row lg:items-end lg:justify-between lg:px-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-medium text-white/90 backdrop-blur-sm">
              <Plane className="h-3.5 w-3.5" />
              Live flight comparison
            </div>
            <h1 className="mt-4 font-display text-[2.5rem] leading-[1.06] tracking-[-.04em] sm:text-5xl lg:text-6xl">
              Find the cleanest route to your next city.
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-7 text-white/80 sm:text-base">
              Compare live schedules, stops, and baggage in one calm view — then save your pick straight to My Journey.
            </p>
            {transportJourney && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/12 px-3.5 py-1 text-xs font-semibold text-white">
                {transportJourney.origin} → {transportJourney.destination}
                {transportJourney.travelDate ? ` · ${transportJourney.travelDate}` : ""}
              </p>
            )}
          </div>

          <Link
            href="/transportation"
            className="inline-flex h-11 shrink-0 items-center gap-2 self-start rounded-full border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 lg:self-auto"
          >
            My Journey
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs tabular-nums">
              {transportJourney?.transportLegs.length ?? 0}
            </span>
          </Link>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl px-5 pb-20 sm:px-8 lg:px-10">
        {/* Elevated floating search card */}
        <form
          onSubmit={search}
          className="relative z-10 -mt-10 rounded-3xl border border-[#202b28]/10 bg-[#fffdf8] p-5 shadow-[0_24px_60px_rgba(14,39,34,0.12)] sm:p-7"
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
              className="mx-auto hidden h-10 w-10 place-items-center self-end rounded-full border border-[#202b28]/15 bg-[#f4f2ec] text-[#17312b] transition duration-300 hover:rotate-180 hover:border-[#17312b] lg:mb-1 lg:grid"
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

          <div className="mt-5 grid min-w-0 gap-x-6 gap-y-5 border-t border-[#202b28]/10 pt-5 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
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
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6] shadow-md transition duration-200 hover:-translate-y-0.5 hover:bg-[#23483f] disabled:translate-y-0 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Plane className="h-4 w-4 animate-bounce" /> Searching…
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" /> Search flights
                </>
              )}
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}
        </form>

        {/* Animated loading state */}
        {loading && (
          <div className="mx-auto mt-10 max-w-4xl space-y-4" aria-busy="true">
            {[1, 2, 3].map(item => (
              <div
                key={item}
                className="rounded-2xl border border-[#202b28]/10 bg-[#fffdf8] p-6 shadow-sm"
              >
                <div className="flex justify-between gap-4">
                  <div className="h-5 w-40 animate-pulse rounded bg-[#e8e5dc]" />
                  <div className="h-7 w-28 animate-pulse rounded bg-[#e8e5dc]" />
                </div>
                <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                  <div className="h-8 w-24 animate-pulse rounded bg-[#efeee8]" />
                  <Plane className="h-4 w-4 animate-pulse text-[#52645b]" />
                  <div className="ml-auto h-8 w-24 animate-pulse rounded bg-[#efeee8]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Search Results */}
        {result && !loading && (
          <section className="mx-auto mt-10 max-w-4xl space-y-6">
            {result.status === "provider_not_configured" && (
              <p className="rounded-2xl border border-[#ead9c8] bg-[#fff8ef] px-5 py-4 text-sm text-[#8b542d]">
                Flight search is temporarily unavailable. Please try again shortly.
              </p>
            )}

            {result.status === "no_offers" && (
              <div className="rounded-3xl border border-[#202b28]/10 bg-[#fffdf8] p-6 sm:p-8">
                <h3 className="font-display text-2xl text-[#17312b]">
                  No verified flights found for this date
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#52645b]">
                  Try a nearby departure date or a major nearby airport.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:max-w-sm">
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
                          setError("");
                        }}
                        className="rounded-2xl border border-[#202b28]/14 bg-[#faf9f6] px-4 py-3 text-left transition hover:border-[#17312b] disabled:opacity-40"
                      >
                        <span className="block text-sm font-semibold text-[#17312b]">{label}</span>
                        <span className="mt-0.5 block text-xs text-[#66766e]">
                          {new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(date)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {result.status === "offers_found" && (
              <>
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#202b28]/12 pb-5">
                  <div>
                    <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b] sm:text-4xl">
                      {result.originCode} <span className="text-[#66766e]">→</span> {result.destinationCode}
                    </h2>
                    <p className="mt-1 text-sm text-[#52645b]">
                      {sortedOffers.length} flight{sortedOffers.length === 1 ? "" : "s"} in your selected window · Tap any card for full details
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
                            : "border border-[#202b28]/14 bg-[#fffdf8] text-[#52645b] hover:text-[#17312b]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {sortedOffers.length === 0 && (
                  <div className="rounded-2xl border border-[#ead9c8] bg-[#fff8ef] px-5 py-4 text-sm text-[#85551f]">
                    No flights depart in this time window. Choose All day or widen your departure window above.
                  </div>
                )}

                <div className="space-y-4">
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
                    const isTop = index === 0;

                    return (
                      <article
                        key={offer.id}
                        onClick={() => setSelectedOffer(offer)}
                        className="group cursor-pointer rounded-3xl border border-[#202b28]/10 bg-[#fffdf8] p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#17312b]/35 hover:shadow-[0_18px_40px_rgba(23,49,43,0.09)] sm:p-6"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {isTop && (
                              <span className="rounded-full bg-[#17312b] px-3 py-1 text-xs font-semibold text-[#faf9f6]">
                                {sort === "recommended" ? "Best match" : sort === "cheapest" ? "Lowest fare" : "Fastest"}
                              </span>
                            )}
                            <span className="rounded-full bg-[#eef0ea] px-3 py-1 text-xs font-semibold text-[#34463f]">
                              {stops === 0 ? "Nonstop" : `${stops} stop${stops > 1 ? "s" : ""}`}
                            </span>
                            <span className="text-sm font-semibold text-[#17312b]">
                              {first?.carrier || "Airline"}
                              {first?.flightNumber ? ` · ${first.flightNumber}` : ""}
                            </span>
                          </div>

                          <div className="text-right">
                            <p className="font-display text-3xl leading-none tabular-nums text-[#17312b]">
                              {price}
                            </p>
                            <p className="mt-1 text-xs text-[#66766e]">
                              {adults === "" ? 1 : adults} traveller{adults === 1 ? "" : "s"}
                            </p>
                          </div>
                        </div>

                        {/* Clean animated flight arc */}
                        <div className="mt-5 grid grid-cols-[auto_1fr_auto] items-center gap-4 border-y border-[#202b28]/8 py-4">
                          <div>
                            <p className="text-2xl font-bold tabular-nums text-[#17312b]">
                              {formatTimeShort(first?.departure ?? "")}
                            </p>
                            <p className="text-xs font-semibold text-[#52645b]">{first?.from}</p>
                          </div>

                          <div className="flex flex-col items-center">
                            <span className="text-xs font-semibold text-[#52645b]">
                              {formatDuration(total) || "Duration N/A"}
                            </span>
                            <div className="relative my-2 flex w-full items-center">
                              <span className="h-2 w-2 rounded-full bg-[#17312b]" />
                              <span className="h-px flex-1 border-t border-dashed border-[#17312b]/35 transition-colors group-hover:border-[#17312b]/70" />
                              <Plane className="mx-1 h-4 w-4 text-[#17312b] transition-transform duration-300 group-hover:translate-x-1" />
                              <span className="h-px flex-1 border-t border-dashed border-[#17312b]/35 transition-colors group-hover:border-[#17312b]/70" />
                              <span className="h-2 w-2 rounded-full border-2 border-[#17312b] bg-[#fffdf8]" />
                            </div>
                            <span className="text-[11px] text-[#66766e]">
                              {stops === 0 ? "Direct flight" : `${stops} connection${stops > 1 ? "s" : ""}`}
                            </span>
                          </div>

                          <div className="text-right">
                            <p className="text-2xl font-bold tabular-nums text-[#17312b]">
                              {formatTimeShort(last?.arrival ?? "")}
                            </p>
                            <p className="text-xs font-semibold text-[#52645b]">{last?.to}</p>
                          </div>
                        </div>

                        {offer.connectionNote && (
                          <p className="mt-3 rounded-xl bg-[#fff6e9] px-3.5 py-2 text-xs font-medium text-[#7c4a18]">
                            {offer.connectionNote}
                          </p>
                        )}

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-4 text-xs text-[#52645b]">
                            <span className="inline-flex items-center gap-1.5">
                              <Clock3 className="h-3.5 w-3.5" />
                              {formatDuration(total) || "N/A"}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Luggage className="h-3.5 w-3.5" />
                              {first?.baggage?.length ? first.baggage[0] : "Check baggage"}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={event => {
                                event.stopPropagation();
                                setSelectedOffer(offer);
                              }}
                              className="inline-flex h-9 items-center rounded-full border border-[#202b28]/16 bg-[#faf9f6] px-4 text-xs font-semibold text-[#17312b] transition hover:border-[#17312b]"
                            >
                              View details
                            </button>
                            <button
                              type="button"
                              disabled={alreadyAdded}
                              onClick={event => {
                                event.stopPropagation();
                                handleAddOffer(offer);
                              }}
                              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition ${
                                alreadyAdded
                                  ? "bg-[#e6f0e8] text-[#245940]"
                                  : "bg-[#17312b] text-[#faf9f6] hover:bg-[#23483f]"
                              }`}
                            >
                              {alreadyAdded ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                              {alreadyAdded ? "Added" : "Add to journey"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <p className="flex items-start gap-2 text-xs leading-5 text-[#66766e]">
                  <SlidersHorizontal className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Fares are live search snapshots and may change before purchase. Best match balances price, duration, and stops.
                </p>
              </>
            )}
          </section>
        )}

        <div className="mx-auto mt-14 max-w-4xl text-center">
          <p className="text-sm text-[#66766e]">Planning a complete trip instead?</p>
          <Link
            href="/planner"
            className="mt-3 inline-flex h-11 items-center rounded-full border border-[#17312b]/25 bg-[#fffdf8] px-6 text-sm font-semibold text-[#17312b] transition hover:border-[#17312b]"
          >
            Open Journey Studio
          </Link>
        </div>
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
