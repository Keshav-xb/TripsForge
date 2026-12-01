import { useEffect } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ArrowRight, BusFront, CarFront, Plane, TrainFront, CalendarDays, MapPin, ShieldCheck } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";

const params = new URLSearchParams(window.location.search);
const origin = params.get("origin") ?? "";
const destination = params.get("destination") ?? "";
const travelDate = params.get("travelDate") ?? "";
const dateLabel = travelDate ? new Date(travelDate + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "Date not selected";
const routeQuery = (extra: Record<string, string> = {}) => {
  const query = new URLSearchParams(params);
  for (const [key, value] of Object.entries(extra)) query.set(key, value);
  return query.toString();
};

const transportOptions = [
  { id: "flights", title: "Flights", subtitle: "Air travel", description: "Explore flight options for longer distances and international journeys.", icon: Plane, href: () => `/flights?${routeQuery({ departureDate: travelDate })}`, detail: "Airlines · Flight segments" },
  { id: "trains", title: "Trains", subtitle: "Rail journeys", description: "Check published train timetables and route details where data is available.", icon: TrainFront, href: () => `/transport/train?${routeQuery()}`, detail: "Rail timetables · Train services" },
  { id: "taxis", title: "Taxis & cars", subtitle: "Road travel", description: "View a road route and estimated driving distance between your selected places.", icon: CarFront, href: () => `/transport/car?${routeQuery()}`, detail: "Road route · Driving estimate" },
  { id: "buses", title: "Buses", subtitle: "Bus journeys", description: "Search supported public bus timetable feeds for your route.", icon: BusFront, href: () => `/transport/bus?${routeQuery()}`, detail: "Public timetables · Supported networks" },
];

export default function TransportOptions() {
  const [, navigate] = useLocation();
  useEffect(() => setPageSEO({ title: "Choose Transport | TripsForge", description: "Choose flights, trains, taxis or buses for your TripsForge journey.", path: "/transport", indexable: false }), []);

  return <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
    <SiteHeader />
    <main className="mx-auto max-w-5xl px-5 py-9 sm:py-14">
      <button type="button" onClick={() => navigate("/planner")} className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-[#637e76] transition hover:text-[#123a35]"><ArrowLeft className="h-4 w-4"/> Back to Journey Studio</button>
      <header className="max-w-2xl">
        <p className="inline-flex items-center gap-2 rounded-full bg-[#e9eee7] px-3 py-2 text-[10px] font-black uppercase tracking-[.16em] text-[#45645b]"><MapPin className="h-3.5 w-3.5"/> Transportation</p>
        <h1 className="mt-4 font-display text-4xl tracking-tight sm:text-5xl">How would you like to travel?</h1>
        <p className="mt-3 text-sm leading-6 text-[#637e76] sm:text-base">Choose a transport type to search options for your journey.</p>
      </header>
      <section aria-label="Selected journey" className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-[#123a35]/10 bg-white px-4 py-4 shadow-sm sm:px-5">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#87958f]">Your route</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-extrabold text-[#123a35]"><span>{origin || "Origin not set"}</span><ArrowRight className="h-3.5 w-3.5 text-[#e6651b]"/><span>{destination || "Destination not set"}</span></p>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-[#f3f5ef] px-3 py-2 text-xs font-semibold text-[#45645b]"><CalendarDays className="h-4 w-4"/>{dateLabel}</div>
      </section>
      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        {transportOptions.map((option, index) => {
          const Icon = option.icon;
          return <button key={option.id} type="button" onClick={() => navigate(option.href())} className="group relative flex min-h-[210px] flex-col overflow-hidden rounded-[24px] border border-[#123a35]/10 bg-white p-5 text-left shadow-[0_10px_34px_rgba(18,58,53,.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#123a35]/25 hover:shadow-[0_18px_42px_rgba(18,58,53,.09)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e6651b] focus-visible:ring-offset-2 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#f1f4ed] text-[#31584e] transition group-hover:bg-[#123a35] group-hover:text-white"><Icon className="h-6 w-6"/></span>
              <span className="grid h-9 w-9 place-items-center rounded-full border border-[#123a35]/10 text-[#87958f] transition group-hover:border-[#e6651b]/40 group-hover:text-[#e6651b]"><ArrowRight className="h-4 w-4"/></span>
            </div>
            <div className="mt-5">
              <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#e6651b]">{option.subtitle}</p>
              <h2 className="mt-1 font-display text-2xl">{option.title}</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-[#71857e]">{option.description}</p>
            </div>
            <div className="mt-auto pt-5 text-[11px] font-semibold text-[#87958f]">{option.detail}</div>
          </button>;
        })}
      </section>
      <p className="mt-5 flex items-start gap-2 rounded-xl border border-[#dce5dc] bg-[#fdfcf8] px-4 py-3 text-xs leading-5 text-[#71857e]"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#45645b]"/> Search results depend on each provider and supported data source. Choosing a transport type does not imply live availability, a fare quote or ticket booking.</p>
    </main>
    <SiteFooter />
  </div>;
}
