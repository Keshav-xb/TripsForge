import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { ArrowLeft, ArrowRight, CalendarDays, ClipboardList, MapPin } from "lucide-react";
import { useTrip } from "@/contexts/TripContext";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import TransportDatePicker from "@/components/TransportDatePicker";
import { isValidLocalIsoDate, localDateString } from "@/lib/localDate";
import { setPageSEO } from "@/lib/seo";

const validFutureDate = (value: string) => isValidLocalIsoDate(value) && value >= localDateString();

const buildTransportOptions = (
  origin: string,
  destination: string,
  routeQuery: (extra?: Record<string, string>) => string,
) => [
  {
    id: "flights", title: "Flights", detail: "Air travel",
    image: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=900&q=85",
    alt: "Airplane wing above the clouds",
    href: (date: string) => `/flights?${routeQuery({ departureDate: date, travelDate: date, journeyOrigin: origin, journeyDestination: destination, journeyDate: date })}`,
  },
  {
    id: "trains", title: "Trains", detail: "Rail journeys",
    image: "https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=900&q=85",
    alt: "Passenger train travelling through the countryside",
    href: (date: string) => `/transport/train?${routeQuery({ travelDate: date, journeyOrigin: origin, journeyDestination: destination, journeyDate: date })}`,
  },
  {
    id: "road", title: "Taxis & cars", detail: "Driving and road transfers",
    image: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85",
    alt: "Car on a scenic road",
    href: (date: string) => `/transport/car?${routeQuery({ travelDate: date, journeyOrigin: origin, journeyDestination: destination, journeyDate: date })}`,
  },
  {
    id: "buses", title: "Buses", detail: "Public and scheduled bus routes",
    image: "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=900&q=85",
    alt: "Intercity bus at a station",
    href: (date: string) => `/transport/bus?${routeQuery({ travelDate: date, journeyOrigin: origin, journeyDestination: destination, journeyDate: date })}`,
  },
];

export default function TransportOptions() {
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const queryParams = useMemo(() => new URLSearchParams(searchString), [searchString]);
  const origin = queryParams.get("origin") ?? "";
  const destination = queryParams.get("destination") ?? "";
  const initialDate = queryParams.get("travelDate") ?? "";
  const { trip, transportJourney, selectTransportJourney } = useTrip();
  const selectedCount = transportJourney?.transportLegs.length ?? 0;
  const [departureDate, setDepartureDate] = useState(() => validFutureDate(initialDate) ? initialDate : validFutureDate(trip.plan.startDate) ? trip.plan.startDate : "");

  useEffect(() => {
    if (validFutureDate(initialDate)) setDepartureDate(initialDate);
  }, [initialDate]);

  const transportOptions = useMemo(() => {
    const routeQuery = (extra: Record<string, string> = {}) => {
      const query = new URLSearchParams(queryParams);
      for (const [key, value] of Object.entries(extra)) {
        if (value) query.set(key, value);
        else query.delete(key);
      }
      return query.toString();
    };
    return buildTransportOptions(origin, destination, routeQuery);
  }, [origin, destination, queryParams]);

  useEffect(() => setPageSEO({ title: "Choose Transport | TripsForge", description: "Choose a transport mode and set your real departure date.", path: "/transport", indexable: false }), []);
  useEffect(() => { if (origin && destination) selectTransportJourney(origin, destination, departureDate, true); }, [origin, destination, departureDate, selectTransportJourney]);

  const dateText = departureDate
    ? new Date(`${departureDate}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
    : "Choose departure date";

  return <div className="min-h-screen bg-[#faf9f6] text-[#202b28]">
    <SiteHeader />
    <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => navigate("/planner")} className="inline-flex items-center gap-2 text-sm font-semibold text-[#526a61] transition-colors hover:text-[#123a35]"><ArrowLeft className="h-4 w-4" /> Back to Journey Studio</button>
        <button type="button" onClick={() => navigate("/transportation")} className="inline-flex items-center gap-2 text-sm font-bold text-[#123a35]"><ClipboardList className="h-4 w-4" /> My Journey <span className="tabular-nums text-[#526a61]">{selectedCount}</span></button>
      </div>

      <header className="max-w-3xl">
        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-[#526a61]"><MapPin className="h-3.5 w-3.5" /> Transportation</p>
        <h1 className="mt-3 font-display text-4xl tracking-tight sm:text-5xl">Choose how you travel</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-[#526a61] sm:text-lg">Pick a way to get there. We’ll carry your journey details into the search.</p>
      </header>

      <section aria-label="Route and departure date" className="mt-8 flex flex-col gap-4 rounded-[26px] border border-[#123a35]/8 bg-white px-5 py-5 shadow-[0_10px_28px_-22px_rgba(18,58,53,.35)] sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#71857e]">Your route</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-extrabold leading-7 sm:text-lg"><span>{origin || "Origin not set"}</span><ArrowRight className="h-4 w-4 shrink-0 text-[#52645b]" /><span>{destination || "Destination not set"}</span></p>
        </div>
        <div className="flex shrink-0 items-center gap-3 rounded-full bg-[#f3f5ef] px-4 py-2.5">
          <CalendarDays className="h-4 w-4 shrink-0 text-[#45645b]" />
          <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-[.13em] text-[#71857e]">Departure</p><p className="text-xs font-bold text-[#31584e]">{dateText}</p></div>
          <TransportDatePicker value={departureDate} min={localDateString()} label="Departure date" compact onChange={value => setDepartureDate(validFutureDate(value) ? value : "")} />
        </div>
      </section>

      <section aria-label="Transport modes" className="mt-6 grid grid-cols-2 gap-x-5 gap-y-7 sm:gap-x-7 sm:gap-y-9">
        {transportOptions.map((option, index) => <button key={option.id} type="button" onClick={() => navigate(option.href(departureDate))} className="group min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65766d] focus-visible:ring-offset-4 focus-visible:ring-offset-[#f7f2e7]">
          <span className="relative block aspect-[1.45/1] overflow-hidden rounded-[24px] bg-[#d9ded7] sm:rounded-[30px]">
            <img src={option.image} alt={option.alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
            <span className="absolute inset-0 bg-gradient-to-t from-[#0b211d]/45 via-transparent to-transparent" />
            <span className="absolute bottom-3 left-3 text-[10px] font-semibold tracking-[.12em] text-white sm:bottom-4 sm:left-4">0{index + 1}</span>
            <span className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-[#fffdf8] text-[#123a35] shadow-sm transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:right-4 sm:top-4 sm:h-12 sm:w-12"><ArrowRight className="h-5 w-5" /></span>
          </span>
          <span className="mt-3 block font-display text-xl leading-tight tracking-[-.02em] sm:mt-4 sm:text-2xl">{option.title}</span>
          <span className="mt-1.5 block text-xs leading-5 text-[#526a61] sm:text-sm">{option.detail}</span>
        </button>)}
      </section>

      <p className="mt-8 max-w-2xl text-xs leading-5 text-[#687d73]">Schedules, fares and availability depend on the transport data returned for each route.</p>
    </main>
    <SiteFooter />
  </div>;
}
