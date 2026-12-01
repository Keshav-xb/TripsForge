import { useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bus, CarFront, CheckCircle2, ClipboardList, Plane, Plus, TrainFront, Trash2, Route } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import TransportDatePicker from "@/components/TransportDatePicker";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";
import { useTrip } from "@/contexts/TripContext";
import type { TransportLeg, TransportMode } from "@/lib/transportLegs";

const modeMeta: Record<TransportMode, { title: string; singular: string; icon: typeof Plane; order: number }> = {
  flight: { title: "Flights", singular: "Flight", icon: Plane, order: 1 },
  train: { title: "Trains", singular: "Train", icon: TrainFront, order: 2 },
  bus: { title: "Buses", singular: "Bus", icon: Bus, order: 3 },
  car: { title: "Taxis & cars", singular: "Road transfer", icon: CarFront, order: 4 },
  ferry: { title: "Ferries", singular: "Ferry", icon: Route, order: 5 },
  other: { title: "Other transport", singular: "Transport", icon: Route, order: 6 },
  unverified: { title: "Other transport", singular: "Transport", icon: Route, order: 7 },
};

function modeLabel(mode: TransportMode) {
  return modeMeta[mode]?.singular ?? "Transport";
}

function fareLabel(leg: TransportLeg) {
  const option = leg.selectedOption;
  if (option?.priceLabel) return option.priceLabel;
  if (typeof option?.fareAmount === "number" && option.fareAmount > 0) {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: option.fareCurrency || "INR", maximumFractionDigits: 0 }).format(option.fareAmount);
  }
  return "Fare not supplied";
}

export default function Transportation() {
  const [, navigate] = useLocation();
  const { trip, removeTransportOption, moveTransportOption, updateTransportDate } = useTrip();
  const legs = useMemo(() => [...(trip.transportLegs ?? [])].sort((a, b) => (a.priority ?? 9999) - (b.priority ?? 9999)), [trip.transportLegs]);
  const groups = useMemo(() => {
    const modes = (Object.keys(modeMeta) as TransportMode[])
      .filter(mode => legs.some(leg => leg.mode === mode))
      .sort((a, b) => Math.min(...legs.filter(leg => leg.mode === a).map(leg => leg.priority ?? 9999)) - Math.min(...legs.filter(leg => leg.mode === b).map(leg => leg.priority ?? 9999)));
    return modes.map(mode => ({
      mode,
      legs: legs
        .filter(leg => leg.mode === mode)
        .sort((a, b) => (a.priority ?? 9999) - (b.priority ?? 9999)),
    }));
  }, [legs]);

  useEffect(() => setPageSEO({ title: "My Journey | TripsForge", description: "Build and organize your selected transportation segments.", path: "/transportation", indexable: false }), []);

  const connectionNotes = useMemo(() => {
    const notes = new Map<string, string>();
    legs.forEach((leg, index) => {
      if (index === 0) return;
      const previous = legs[index - 1];
      const normalizePlace = (value: string) => value.split(",")[0].trim().toLocaleLowerCase().replace(/[.,]/g, "");
      const from = normalizePlace(previous.destination);
      const to = normalizePlace(leg.origin);
      if (from && to && from !== to) notes.set(leg.id, `Check the connection: the previous segment ends at ${previous.destination}, but this one starts at ${leg.origin}.`);
    });
    return notes;
  }, [legs]);

  return <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
    <SiteHeader />
    <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
      <button type="button" onClick={() => navigate("/transport")} className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-[#637e76] hover:text-[#123a35]"><ArrowLeft className="h-4 w-4" /> Transport search</button>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-[#637e76]"><ClipboardList className="h-4 w-4" /> Your selected segments</p><h1 className="mt-3 font-display text-4xl tracking-tight sm:text-5xl">My Journey</h1><p className="mt-3 max-w-xl text-sm leading-6 text-[#637e76]">Build your route one transport option at a time. Your priority numbers show the order you plan to travel.</p></div>
        <button type="button" onClick={() => navigate("/transport")} className="inline-flex items-center gap-2 rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1b4a42]"><Plus className="h-4 w-4" /> Add another segment</button>
      </header>

      {legs.length === 0 ? <section className="mt-8 rounded-[28px] border border-[#123a35]/10 bg-[#fffdf8] px-6 py-12 text-center sm:px-10">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#edf2ec] text-[#45645b]"><Route className="h-7 w-7" /></span>
        <h2 className="mt-5 font-display text-2xl">Your journey starts here</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#71857e]">Search flights, trains, buses or road transfers. When you find an option you want, choose “Add to My Journey” on its result card.</p>
        <button type="button" onClick={() => navigate("/transport")} className="mt-6 rounded-xl bg-[#123a35] px-6 py-3 font-bold text-white">Find transport</button>
      </section> : <>
        <section className="mt-7 rounded-2xl border border-[#123a35]/10 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#87958f]">Journey sequence</p><p className="mt-1 text-sm font-extrabold">{legs.length} {legs.length === 1 ? "segment" : "segments"} · order set by you</p></div><span className="rounded-full bg-[#e8eee7] px-3 py-1.5 text-xs font-bold text-[#31584e]">Priority order</span></div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {legs.map((leg, index) => <div key={leg.id} className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#f3f5ef] px-3 py-2 text-xs font-bold text-[#31584e]"><span className="grid h-5 w-5 place-items-center rounded-full bg-[#123a35] text-[10px] text-white">{index + 1}</span><span className="max-w-[120px] truncate">{leg.origin || "Origin"} → {leg.destination || "Destination"}</span></span>
              {index < legs.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-[#e6651b]" />}
            </div>)}
          </div>
        </section>

        <div className="mt-8 space-y-8">
          {groups.map(group => {
            const meta = modeMeta[group.mode];
            const Icon = meta.icon;
            return <section key={group.mode} aria-label={meta.title}>
              <div className="mb-3 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e9eee7] text-[#31584e]"><Icon className="h-5 w-5" /></span><div><h2 className="font-display text-2xl">{meta.title}</h2><p className="text-xs text-[#71857e]">{group.legs.length} selected {group.legs.length === 1 ? "option" : "options"}</p></div></div></div>
              <div className="space-y-3">
                {group.legs.map(leg => {
                  const priority = legs.findIndex(item => item.id === leg.id) + 1;
                  const note = connectionNotes.get(leg.id);
                  return <article key={leg.id} className="overflow-hidden rounded-2xl border border-[#123a35]/10 bg-[#fffdf8] shadow-[0_6px_24px_rgba(18,58,53,.04)]">
                    <div className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#123a35] px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white">Priority {priority}</span></div><h3 className="mt-3 text-lg font-extrabold">{leg.origin} <ArrowRight className="inline h-4 w-4 text-[#e6651b]" /> {leg.destination}</h3><p className="mt-1 text-xs text-[#71857e]">{leg.selectedOption?.label ?? modeLabel(leg.mode)}</p><div className="mt-2"><TransportDatePicker value={leg.travelDate} min={undefined} label="Travel date" compact onChange={date => updateTransportDate(leg.id, date)} /></div></div>
                        <div className="text-right"><p className="text-base font-black">{fareLabel(leg)}</p><p className="mt-1 text-[10px] text-[#87958f]">Selected fare</p></div>
                      </div>
                      {(leg.selectedOption?.departureTime || leg.selectedOption?.arrivalTime) && <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#f3f5ef] p-3"><div><p className="text-[10px] font-bold uppercase text-[#87958f]">Departure</p><p className="mt-1 text-sm font-bold">{leg.selectedOption.departureTime ?? "Not supplied"}</p></div><div className="text-right"><p className="text-[10px] font-bold uppercase text-[#87958f]">Arrival</p><p className="mt-1 text-sm font-bold">{leg.selectedOption.arrivalTime ?? "Not supplied"}</p></div></div>}
                      {leg.selectedOption?.details?.length ? <ul className="mt-3 space-y-1 text-xs leading-5 text-[#71857e]">{leg.selectedOption.details.map((detail, index) => <li key={index}>{detail}</li>)}</ul> : null}
                      {note && <p className="mt-3 rounded-xl border border-[#e9cda9] bg-[#fff6e9] p-3 text-xs leading-5 text-[#85551f]">{note}</p>}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#123a35]/10 bg-[#f8f8f2] px-4 py-3">
                      <div className="flex items-center gap-1"><button type="button" onClick={() => moveTransportOption(leg.id, -1)} disabled={priority === 1} aria-label={`Move priority ${priority} up`} className="grid h-9 w-9 place-items-center rounded-lg border border-[#123a35]/10 bg-white text-[#45645b] disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button><button type="button" onClick={() => moveTransportOption(leg.id, 1)} disabled={priority === legs.length} aria-label={`Move priority ${priority} down`} className="grid h-9 w-9 place-items-center rounded-lg border border-[#123a35]/10 bg-white text-[#45645b] disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button><span className="ml-2 text-[11px] font-semibold text-[#71857e]">Reorder journey</span></div>
                      <button type="button" onClick={() => removeTransportOption(leg.id)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-[#9a4e3b] hover:bg-[#fbe9e3]"><Trash2 className="h-3.5 w-3.5" /> Remove</button>
                    </div>
                  </article>;
                })}
              </div>
            </section>;
          })}
        </div>
        <div className="mt-8 rounded-2xl border border-[#123a35]/10 bg-white p-4 text-xs leading-5 text-[#71857e]"><CheckCircle2 className="mr-2 inline h-4 w-4 text-[#45645b]" /> Your selections are saved in this browser's TripsForge trip draft. Adding an option does not book or reserve it. Confirm schedules, prices and connections with the provider before travel.</div>
      </>}
    </main>
    <SiteFooter />
  </div>;
}
