import { useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { setPageSEO } from "@/lib/seo";
import { AlertCircle, ArrowLeftRight, Clock3, Luggage, SlidersHorizontal, Users, Plus, Check } from "lucide-react";
import TransportDatePicker from "@/components/TransportDatePicker";
import { DepartureTimeWindow, departureMatchesWindow, defaultDepartureWindow, type DepartureWindow } from "@/components/DepartureTimeWindow";
import SiteHeader from "@/components/SiteHeader";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import { useTrip } from "@/contexts/TripContext";
import SiteFooter from "@/components/SiteFooter";
import LocationSearch from "@/components/LocationSearch";
import { addLocalDays, isValidLocalIsoDate, localDateString } from "@/lib/localDate";
import { userFacingError } from "@/lib/userFacingError";

type FlightOffer = {
  id: string; amount: string; currency: string; owner: string; totalDurationMinutes?: number; connectionNote?: string;
  priceDisplay?: { originalAmount: string; originalCurrency: string; displayAmount?: string; displayCurrency: string; rateSource?: string; conversionStatus: string };
  segments: Array<{ from: string; to: string; departure: string; arrival: string; carrier: string; marketingCarrier?: string; flightNumber?: string; duration?: string; baggage?: string[] }>;
};
type SearchResult = { status: string; provider?: string; environment?: "test" | "live" | "unknown"; originCode?: string; destinationCode?: string; totalOffersReturned?: number; hasMoreOffers?: boolean; offers: FlightOffer[]; message?: string; displayCurrency?: string };

const currencies = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "CAD", "AUD"];
const formatPrice = (amount: string, currency: string) => new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(amount));
type FlightSort = "recommended" | "cheapest" | "fastest";
const durationMinutes = (offer: FlightOffer) => offer.totalDurationMinutes ?? offer.segments.reduce((sum, segment) => {
  const match = segment.duration?.match(/(?:(\d+)h)?\s*(?:(\d+)m)?/i);
  return sum + (match ? Number(match[1] || 0) * 60 + Number(match[2] || 0) : 0);
}, 0);
const numericPrice = (offer: FlightOffer) => Number(offer.priceDisplay?.displayAmount ?? offer.amount);
const layoverMinutes = (offer: FlightOffer, index: number) => {
  const arrival = new Date(offer.segments[index]?.arrival).getTime();
  const departure = new Date(offer.segments[index + 1]?.departure).getTime();
  return Number.isFinite(arrival) && Number.isFinite(departure) ? Math.max(0, Math.round((departure - arrival) / 60000)) : undefined;
};
const formatLayover = (minutes?: number) => minutes === undefined ? "Layover duration unavailable" : minutes < 60 ? `${minutes}m layover` : `${Math.floor(minutes / 60)}h ${minutes % 60}m layover`;
const dateTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(date);
};
const formatDuration = (value?: string | number) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    const hours = Math.floor(value / 60), minutes = value % 60;
    return [hours ? `${hours}h` : "", minutes ? `${minutes}m` : ""].filter(Boolean).join(" ") || "0m";
  }
  if (typeof value !== "string" || !value) return undefined;
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?$/);
  if (!match) return value;
  const hours = Number(match[1] || 0), minutes = Number(match[2] || 0);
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
  useEffect(() => setPageSEO({ title: "Flight Search | TripsForge", description: "Search flight options for your TripsForge journey.", path: "/flights", indexable: false }), []);
  const [origin, setOrigin] = useState(queryParams.get("origin") ?? "");
  const [destination, setDestination] = useState(queryParams.get("destination") ?? "");
  const [departureDate, setDepartureDate] = useState(queryParams.get("departureDate") ?? "");
  const [adults, setAdults] = useState<number | "">(Math.max(1, Math.min(9, Number(queryParams.get("adults")) || 1)));
  const [currency, setCurrency] = useState(currencies.includes(queryParams.get("currency") ?? "") ? queryParams.get("currency")! : "INR");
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
  useEffect(() => { if (journeyOrigin && journeyDestination) selectTransportJourney(journeyOrigin, journeyDestination, journeyDate || departureDate, true); }, [journeyOrigin, journeyDestination, journeyDate, departureDate, selectTransportJourney]);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<FlightSort>("recommended");
  const [timeWindow, setTimeWindow] = useState<DepartureWindow>(defaultDepartureWindow);
  const sortedOffers = useMemo(() => {
    if (!result?.offers) return [];
    const offers = result.offers.filter(offer => departureMatchesWindow(offer.segments[0]?.departure, timeWindow));
    if (offers.length === 0) return [];
    if (sort === "cheapest") return offers.sort((a, b) => numericPrice(a) - numericPrice(b));
    if (sort === "fastest") return offers.sort((a, b) => durationMinutes(a) - durationMinutes(b));
    const prices = offers.map(numericPrice), durations = offers.map(durationMinutes);
    const minPrice = Math.min(...prices), maxPrice = Math.max(...prices), minDuration = Math.min(...durations), maxDuration = Math.max(...durations);
    const score = (offer: FlightOffer) => {
      const priceScore = maxPrice === minPrice ? 0 : (numericPrice(offer) - minPrice) / (maxPrice - minPrice);
      const timeScore = maxDuration === minDuration ? 0 : (durationMinutes(offer) - minDuration) / (maxDuration - minDuration);
      return priceScore * 0.45 + timeScore * 0.45 + Math.max(0, offer.segments.length - 1) * 0.1;
    };
    return offers.sort((a, b) => score(a) - score(b));
  }, [result, sort, timeWindow]);
  const search = async (event: React.FormEvent) => {
    event.preventDefault(); setError(""); setResult(null);
    if (!isValidLocalIsoDate(departureDate) || departureDate < today) { setError("Choose a valid departure date that is today or later."); return; }
    setLoading(true);
    try {
      const input = { origin, destination, departureDate, adults: adults === "" ? 1 : adults, currency };
      const response = await fetch(`/api/trpc/flights.search?input=${encodeURIComponent(JSON.stringify({ json: input }))}`);
      const body = await response.json();
      const data = body.result?.data?.json as SearchResult | undefined;
      if (!response.ok || !data) throw new Error(body.error?.json?.message || "Flight search failed. Please try again.");
      setResult(data);
    } catch (err) { setError(userFacingError(err, "Flight search could not be completed. Please check your details and try again.")); }
    finally { setLoading(false); }
  };
  return <div className="min-h-screen bg-[#faf9f6] text-[#202b28]">
    <SiteHeader />
    <main className="mx-auto w-full max-w-5xl px-5 pb-16 pt-3 sm:px-8 sm:pt-8 lg:px-10">
      <div className="mb-5 flex flex-col items-start justify-between gap-4 pb-0 pt-0 sm:mb-7 sm:flex-row sm:items-end sm:gap-8">
        <div className="max-w-3xl">
          <h1 className="max-w-[18ch] font-display text-[2.55rem] leading-[1.08] tracking-[-.045em] sm:max-w-[20ch] sm:text-5xl sm:leading-[1.08] lg:text-6xl">Compare flights for your journey.</h1>
          <p className="mt-3 max-w-[38rem] text-base leading-[1.55] text-[#637e76] sm:mt-4 sm:text-lg sm:leading-[1.55]">Search live flight options by route and date. TripsForge compares journeys; booking takes place with the provider.</p>
          {transportJourney && <p className="mt-3 text-xs font-semibold text-[#526a61]">Journey: {transportJourney.origin} → {transportJourney.destination}{transportJourney.travelDate ? " · " + transportJourney.travelDate : ""}</p>}
        </div>
        <Link href="/transportation" className="inline-flex min-h-10 items-center gap-2 border-b border-[#123a35]/20 px-1 py-2 text-sm font-bold text-[#123a35] hover:border-[#17312b]">My Journey <span className="rounded-md bg-[#e9eee7] px-2 py-1 text-xs">{transportJourney?.transportLegs.length ?? 0}</span></Link>
      </div>      <form onSubmit={search} className="mx-auto max-w-5xl border-y border-[#123a35]/15 py-5 sm:py-7">
        <div className="grid min-w-0 gap-x-7 gap-y-5 sm:grid-cols-2">
          <LocationSearch label="From" suggestionType="departure" required minLength={2} value={origin} onChange={setOrigin} onSelect={location => setOrigin(location.label)} placeholder="Search departure city or airport" />
          <LocationSearch label="To" suggestionType="destination" required minLength={2} value={destination} onChange={setDestination} onSelect={location => setDestination(location.label)} placeholder="Search destination city or airport" />
          <TransportDatePicker value={departureDate} min={today} onChange={setDepartureDate} />
          <DepartureTimeWindow value={timeWindow} onChange={setTimeWindow} />
          <div className="grid min-w-0 grid-cols-2 gap-4">
            <label className="grid gap-2 text-sm font-bold"><span className="flex items-center gap-2"><Users className="h-4 w-4 text-[#52645b]" /> Adults</span><input type="number" inputMode="numeric" min="1" max="9" step="1" value={adults} onChange={e => { const value = e.target.value; if (value === "") { setAdults(""); return; } const parsed = Number(value); if (Number.isInteger(parsed)) setAdults(Math.max(1, Math.min(9, parsed))); }} onBlur={() => { if (adults === "") setAdults(1); }} aria-label="Number of adults" className="border-b border-[#123a35]/20 bg-transparent px-1 py-3.5 font-medium outline-none focus:border-[#17312b]" /></label>
            <div className="grid gap-2 text-sm font-bold">
              <span>Currency</span>
              <TripsForgePicker
                title="Currency"
                ariaLabel="Currency"
                value={currency}
                options={currencies.map(code => ({ value: code, label: code }))}
                onChange={setCurrency}
                className="flex h-12 w-full items-center justify-between gap-2 border-b border-[#123a35]/20 bg-transparent px-1 text-sm font-medium text-[#123a35] outline-none hover:border-[#17312b]"
              />
            </div>
          </div>
        </div>
        <button disabled={loading} className="mt-5 flex min-h-12 w-full items-center justify-center rounded-md bg-[#123a35] px-5 py-3 font-bold text-white transition hover:bg-[#1d514a] disabled:opacity-60 sm:w-auto sm:min-w-52">{loading ? "Searching available offers…" : "Search flights"}</button>
        {error && <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
      </form>
      {result && <section className="mx-auto mt-10 max-w-4xl space-y-7 sm:mt-12">
        {result.environment === "live" && <div className="border-y border-[#c9dfd1] py-3 text-sm leading-6 text-[#45645b]"><strong className="block text-[#123a35]">Live flight search results</strong><span>Prices and availability can change. TripsForge is for viewing and comparing flights. No booking has been made.</span></div>}
        {result.status === "provider_not_configured" && <p className="border-y border-[#ead9c8] py-3 text-sm text-[#8b542d]">Flight search is temporarily unavailable in this preview. Please try again later.</p>}
        {result.status === "no_offers" && <div className="border-y border-[#ead9c8] py-5 sm:py-6">
          <div className="flex items-start gap-3"><div><h3 className="text-lg font-extrabold text-[#123a35]">We couldn't build a verified flight journey for this date</h3><p className="mt-1 text-sm leading-6 text-[#637e76]">No complete flight option could be verified for this date. We don't display unverified flights or prices.</p></div></div>
          <div className="mt-4 border-l-2 border-[#e9cda9] pl-3 text-xs leading-5 text-[#71857e]"><strong className="block text-[#45645b]">What you can try</strong>Try another date or a nearby airport. Connections are shown only when both flight legs can be verified.</div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[.12em] text-[#87958f]">Try a nearby departure date</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([-1, 1] as const).map(offset => {
              const value = addLocalDays(departureDate, offset);
              const date = new Date(value + "T12:00:00");
              const label = offset < 0 ? "Previous day" : "Next day";
              return <button key={offset} type="button" disabled={value < today} onClick={() => { setDepartureDate(value); setError(""); }} className="border-b border-[#123a35]/15 px-2 py-3 text-sm font-bold text-[#123a35] transition hover:border-[#17312b] disabled:opacity-40">{label}<span className="mt-1 block text-xs font-medium text-[#87958f]">{new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(date)}</span></button>;
            })}
          </div>
          <p className="mt-3 text-xs text-[#87958f]">Change the date above, then tap Search flights to check again. You can also try a nearby airport or a different date.</p>
        </div>}
        {result.status === "offers_found" && <>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#123a35]/15 pb-5">
            <div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#52645b]">Your flight shortlist</p><h2 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">Compare your options</h2><p className="mt-1 text-sm text-[#71857e]">{result.originCode} <ArrowLeftRight className="mx-1 inline h-3 w-3" /> {result.destinationCode} · {sortedOffers.length} options in selected time window</p><p className="mt-2 text-xs leading-5 text-[#87958f]">Fares are a search snapshot. Confirm the final price and availability before purchase.</p>
            {destination.toLowerCase().includes("meghalaya") && result.destinationCode === "GAU" && <p className="mt-2 text-xs leading-5 text-[#637e76]">Meghalaya searches use Guwahati (GAU) as the practical regional gateway. Airport and ground-transfer details are shown in the flight itinerary.</p>}</div>
            <span className="rounded-full bg-[#e9eee7] px-3 py-1.5 text-xs font-bold text-[#45645b]">View only · No booking</span>
          </div>
          {sortedOffers.length === 0 && <div className="border-y border-[#ead9c8] py-4 text-sm leading-6 text-[#85551f]">No returned flight offers depart within the selected time window. Choose All day or widen the time range and search again.</div>}
          <div className="grid grid-cols-3 gap-0 border-y border-[#123a35]/15">
            {([{id:"recommended",label:"Best overall",hint:"Balanced"},{id:"cheapest",label:"Cheapest",hint:"Lowest price"},{id:"fastest",label:"Fastest",hint:"Shortest trip"}] as const).map(option => <button key={option.id} type="button" onClick={() => setSort(option.id)} aria-pressed={sort === option.id} className={`rounded-xl px-2 py-3 text-center transition ${sort === option.id ? "border-b-2 border-[#123a35] text-[#123a35]" : "border-b-2 border-transparent text-[#637e76] hover:text-[#123a35]"}`}><span className="block text-xs font-bold sm:text-sm">{option.label}</span><span className={`mt-1 block text-[10px] sm:text-xs ${sort === option.id ? "text-[#4b5b53]" : "text-[#87958f]"}`}>{option.hint}</span></button>)}
          </div>
          <div className="space-y-4">{sortedOffers.map((offer, index) => {
            const stops = Math.max(0, offer.segments.length - 1);
            const journeyKey = `flight:${departureDate}:${offer.id}`;
            const alreadyAdded = (transportJourney?.transportLegs ?? []).some(leg => leg.selectedOption?.key === journeyKey);
            const price = offer.priceDisplay?.displayAmount ? formatPrice(offer.priceDisplay.displayAmount, offer.priceDisplay.displayCurrency) : formatPrice(offer.amount, offer.currency);
            const total = durationMinutes(offer);
            const isTop = index === 0;
            return <article key={offer.id} className="border-b border-[#123a35]/15 py-5 sm:py-6">
              <div className="px-0 py-1">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">{isTop && <span className="rounded-full bg-[#fff0df] px-3 py-1 text-[11px] font-black uppercase tracking-wide text-[#a9571d]">{sort === "recommended" ? "Best overall" : sort === "cheapest" ? "Lowest price" : "Shortest journey"}</span>}<span className="rounded-full bg-[#e9eee7] px-3 py-1 text-[11px] font-bold text-[#45645b]">{stops === 0 ? "Nonstop" : `${stops} stop${stops > 1 ? "s" : ""}`}</span></div>
                    <h3 className="mt-3 text-lg font-extrabold text-[#123a35]">{offer.segments[0]?.carrier || "Airline details unavailable"}</h3>
                  </div>
                  <div className="text-right"><p className="text-2xl font-black tracking-tight text-[#123a35] sm:text-3xl">{price}</p><p className="mt-1 text-[11px] text-[#87958f]">Displayed fare</p></div>
                </div>
                {offer.connectionNote && <div className="mt-4 rounded-xl border border-[#e9cda9] bg-[#fff6e9] p-3 text-xs leading-5 text-[#85551f]"><strong className="block text-sm">{offer.connectionNote.startsWith("Alternative departure airport:") ? "Alternative departure airport" : "Suggested connection"}</strong>{offer.connectionNote}</div>}
                <div className="mt-5 grid grid-cols-2 gap-3 border-y border-[#dce3dc] py-4">
                  <div><p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#87958f]"><Clock3 className="h-3.5 w-3.5" /> Total journey</p><p className="mt-1 text-lg font-extrabold text-[#123a35]">{formatDuration(total) || "Not supplied"}</p></div>
                  <div><p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#87958f]"><Luggage className="h-3.5 w-3.5" /> Stops</p><p className="mt-1 text-lg font-extrabold text-[#123a35]">{stops === 0 ? "Direct" : stops}</p></div>
                </div>
                <div className="mt-5 space-y-0">{offer.segments.map((segment, segmentIndex) => <div key={segmentIndex}>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="min-w-0"><p className="text-lg font-extrabold text-[#123a35]">{dateTime(segment.departure).split(", ").slice(-1)[0]}</p><p className="truncate text-xs font-semibold text-[#637e76]">{segment.from}</p><p className="mt-1 text-[11px] text-[#87958f]">{dateTime(segment.departure)}</p></div>
                    <div className="flex min-w-[74px] flex-col items-center text-[#87958f]"><span className="text-[10px] font-bold">{formatDuration(segment.duration) || "Flight"}</span><div className="relative my-2 h-px w-full bg-[#cbd6ce]"></div><span className="text-[10px]">Flight {segment.flightNumber || ""}</span></div>
                    <div className="min-w-0 text-right"><p className="text-lg font-extrabold text-[#123a35]">{dateTime(segment.arrival).split(", ").slice(-1)[0]}</p><p className="truncate text-xs font-semibold text-[#637e76]">{segment.to}</p><p className="mt-1 text-[11px] text-[#87958f]">{dateTime(segment.arrival)}</p></div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#dce3dc] py-3 text-xs text-[#71857e]"><span className="font-semibold">{segment.carrier}{segment.flightNumber ? ` · ${segment.flightNumber}` : ""}</span>{segment.baggage?.length ? <span>{segment.baggage.join(" · ")}</span> : <span>Baggage details not supplied</span>}</div>
                  {segmentIndex < offer.segments.length - 1 && <div className="mb-3 flex items-center gap-2 rounded-lg bg-[#fff0df] px-3 py-2 text-xs font-semibold text-[#8b542d]"><Clock3 className="h-3.5 w-3.5" />Change in {segment.to} · {formatLayover(layoverMinutes(offer, segmentIndex))}</div>}
                </div>)}</div>
                {offer.priceDisplay?.conversionStatus === "converted" && <p className="mt-3 text-[11px] text-[#87958f]">Approximate currency conversion from {offer.amount} {offer.currency} · {offer.priceDisplay.rateSource}</p>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#123a35]/10 pt-4"><button type="button" disabled={alreadyAdded} onClick={() => addTransportOption({ key: journeyKey, mode: "flight", origin, destination, travelDate: departureDate, label: offer.segments.map(segment => segment.carrier + (segment.flightNumber ? " " + segment.flightNumber : "")).join(" · "), provider: result?.provider ?? "Flight search", details: [`${stops === 0 ? "Nonstop" : stops + " stop(s)"} · ${formatDuration(total) || "duration not supplied"}`, `Travellers: ${adults === "" ? 1 : adults}`, offer.connectionNote ?? ""], departureTime: offer.segments[0]?.departure, arrivalTime: offer.segments[offer.segments.length - 1]?.arrival, fareAmount: Number(offer.priceDisplay?.displayAmount ?? offer.amount), fareCurrency: offer.priceDisplay?.displayCurrency ?? offer.currency, priceLabel: price, evidence: "live_offer" })} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 text-xs font-bold transition ${alreadyAdded ? "bg-[#e8eee7] text-[#31584e]" : "bg-[#123a35] text-white hover:bg-[#1b4a42]"}`}>{alreadyAdded ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{alreadyAdded ? "Added to My Journey" : "Add to My Journey"}</button></div>
            </article>;
          })}</div>
          <p className="flex items-start gap-2 text-xs leading-5 text-[#87958f]"><SlidersHorizontal className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Best overall is a TripsForge ranking based on relative price, total journey time and number of stops among these results. It is not an airline recommendation.</p>
        </>}
      </section>}
      <div className="mx-auto mt-10 max-w-4xl text-center"><p className="text-sm text-[#71857e]">Planning a complete trip instead?</p><Link href="/planner" className="mt-2 inline-flex rounded-full border border-[#123a35]/20 px-5 py-2.5 text-sm font-bold hover:bg-white">Open Journey Studio</Link></div>
    </main>
    <SiteFooter />
  </div>;
}
