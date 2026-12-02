import { useEffect } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Bus, CalendarDays, CarFront, ClipboardList, MapPin, Plane, TrainFront } from "lucide-react";
import { useTrip } from "@/contexts/TripContext";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";
const params = new URLSearchParams(window.location.search);
const origin = params.get("origin") ?? "";
const destination = params.get("destination") ?? "";
const travelDate = params.get("travelDate") ?? "";
const dateLabel = travelDate ? new Date(travelDate + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "Date not selected";
const routeQuery = (extra: Record<string, string> = {}) => { const query = new URLSearchParams(params); for (const [key, value] of Object.entries(extra)) query.set(key, value); return query.toString(); };
const transportOptions = [
 { id: "flights", title: "Flights", detail: "Air travel", icon: Plane, href: () => `/flights?${routeQuery({ departureDate: travelDate })}` },
 { id: "trains", title: "Trains", detail: "Rail services", icon: TrainFront, href: () => `/transport/train?${routeQuery()}` },
 { id: "buses", title: "Buses", detail: "Public and scheduled bus routes", icon: Bus, href: () => `/transport/bus?${routeQuery()}` },
 { id: "road", title: "Road", detail: "Driving directions and road estimates", icon: CarFront, href: () => `/transport/car?${routeQuery()}` },
];
export default function TransportOptions() {
 const [, navigate] = useLocation(); const { trip } = useTrip(); const selectedCount = trip.transportLegs?.length ?? 0;
 useEffect(() => setPageSEO({ title: "Choose Transport | TripsForge", description: "Choose transport for your TripsForge journey.", path: "/transport", indexable: false }), []);
 return <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]"><SiteHeader /><main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
 <div className="mb-8 flex flex-wrap items-center justify-between gap-3"><button type="button" onClick={() => navigate("/planner")} className="inline-flex items-center gap-2 text-sm font-semibold text-[#526a61] hover:text-[#123a35]"><ArrowLeft className="h-4 w-4" /> Journey Studio</button><button type="button" onClick={() => navigate("/transportation")} className="inline-flex items-center gap-2 text-sm font-bold text-[#123a35]"><ClipboardList className="h-4 w-4" /> My Journey <span className="tabular-nums text-[#526a61]">{selectedCount}</span></button></div>
 <header className="max-w-2xl"><p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-[#526a61]"><MapPin className="h-3.5 w-3.5" /> Transportation</p><h1 className="mt-3 font-display text-4xl tracking-tight sm:text-5xl">Choose how you travel</h1><p className="mt-3 max-w-xl text-sm leading-6 text-[#526a61]">Select a mode to search this route.</p></header>
 <section aria-label="Selected journey" className="mt-8 border-y border-[#123a35]/15 py-5"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#687d73]">Route</p><p className="mt-2 flex flex-wrap items-center gap-2 text-base font-extrabold"><span>{origin || "Origin not set"}</span><ArrowRight className="h-4 w-4 text-[#d96b2b]" /><span>{destination || "Destination not set"}</span></p><p className="mt-2 flex items-center gap-2 text-xs font-semibold text-[#526a61]"><CalendarDays className="h-4 w-4" /> {dateLabel}</p></section>
 <section aria-label="Transport modes" className="mt-2">{transportOptions.map((option,index)=>{const Icon=option.icon;return <button key={option.id} type="button" onClick={()=>navigate(option.href())} className="group flex w-full items-center gap-4 border-b border-[#123a35]/15 py-5 text-left transition-colors hover:border-[#d96b2b]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d96b2b]"><span className="w-7 text-xs tabular-nums text-[#687d73]">0{index+1}</span><Icon className="h-5 w-5 shrink-0 text-[#45645b] transition-colors group-hover:text-[#d96b2b]" strokeWidth={1.7}/><span className="min-w-0 flex-1"><span className="block font-display text-xl sm:text-2xl">{option.title}</span><span className="mt-1 block text-xs text-[#526a61]">{option.detail}</span></span><ArrowRight className="h-4 w-4 shrink-0 text-[#687d73] transition-transform group-hover:translate-x-1 group-hover:text-[#d96b2b]"/></button>})}</section>
 <p className="mt-6 text-xs leading-5 text-[#687d73]">Schedules, fares and availability depend on the transport data returned for each route.</p></main><SiteFooter /></div>;
}