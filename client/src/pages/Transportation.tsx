import { useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bus, CarFront, CheckCircle2, ClipboardList, Plane, Plus, TrainFront, Trash2, Route, CircleAlert } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import TransportDatePicker from "@/components/TransportDatePicker";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";
import { useTrip } from "@/contexts/TripContext";
import { prioritizeTransportLegs, type TransportLeg, type TransportMode } from "@/lib/transportLegs";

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
  if (typeof option?.fareAmount === "number" && Number.isFinite(option.fareAmount) && option.fareAmount > 0) {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: option.fareCurrency || "INR", maximumFractionDigits: option.fareCurrency === "INR" ? 0 : 2 }).format(option.fareAmount);
  }
  if (option?.priceLabel && !/fare not supplied|price not supplied|unknown fare/i.test(option.priceLabel)) return option.priceLabel;
  return "Fare not provided";
}

function dateLabel(value: string) {
  if (!value) return "Date not selected";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return value;
  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day), 12).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function timeLabel(value?: string, travelDate?: string) {
  if (!value) return "Not provided";
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (iso) {
    const [, year, month, day, hourText, minute] = iso;
    const hour = Number(hourText);
    const clock = `${hour % 12 || 12}:${minute} ${hour >= 12 ? "PM" : "AM"}`;
    if (!travelDate || travelDate.slice(0, 10) === `${year}-${month}-${day}`) return clock;
    const date = new Date(Number(year), Number(month) - 1, Number(day), 12).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
    return `${date} · ${clock}`;
  }
  const clock = value.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (clock) {
    const hour = Number(clock[1]);
    return `${hour % 12 || 12}:${clock[2]} ${hour >= 12 ? "PM" : "AM"}`;
  }
  return value;
}

export default function Transportation() {
  const [, navigate] = useLocation();
  const { trip, transportJourney, updateTrip, removeTransportOption, moveTransportOption, updateTransportDate } = useTrip();
  const legs = useMemo(() => [...(transportJourney?.transportLegs ?? [])].sort((a, b) => (a.priority ?? 9999) - (b.priority ?? 9999)), [transportJourney?.transportLegs]);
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

  const pricedCount = legs.filter(leg => typeof leg.selectedOption?.fareAmount === "number" && leg.selectedOption.fareAmount > 0).length;

  const attachToItinerary = () => {
    if (!transportJourney || legs.length === 0) return;
    const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/[.,]/g, "");
    const mismatch = normalize(trip.plan.startLocation) !== normalize(transportJourney.origin)
      || normalize(trip.plan.destination) !== normalize(transportJourney.destination)
      || Boolean(trip.plan.startDate && transportJourney.travelDate && trip.plan.startDate !== transportJourney.travelDate);
    const currentRoute = (trip.plan.startLocation || "Origin not set") + " → " + (trip.plan.destination || "Destination not set");
    const transportRoute = transportJourney.origin + " → " + transportJourney.destination;
    const prompt = mismatch
      ? "This transport journey (" + transportRoute + ", " + (transportJourney.travelDate || "date not set") + ") does not match the currently open itinerary (" + currentRoute + ", " + (trip.plan.startDate || "date not set") + "). Attach these segments to the open itinerary anyway? The saved trip will not sync until you save it."
      : "Attach " + legs.length + " transport segment(s) to the currently open itinerary? The saved trip will not sync until you save it.";
    if (!window.confirm(prompt)) return;
    const existing = trip.transportLegs ?? [];
    const keys = new Set(existing.map(leg => leg.selectedOption?.key).filter(Boolean));
    const additions = legs.filter(leg => leg.selectedOption && !keys.has(leg.selectedOption.key));
    updateTrip({ ...trip, transportLegs: prioritizeTransportLegs([...existing, ...additions]) });
    window.alert(additions.length + " transport segment(s) attached to the current itinerary. Save the itinerary to persist the change.");
  };

  return <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
    <SiteHeader />
    <main className="mx-auto max-w-4xl px-5 py-8 sm:py-12">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => navigate("/transport")} className="inline-flex items-center gap-2 text-sm font-semibold text-[#526a61] hover:text-[#123a35]"><ArrowLeft className="h-4 w-4" /> Transport search</button>
        <button type="button" onClick={() => navigate("/transport")} className="inline-flex items-center gap-2 rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1b4a42]"><Plus className="h-4 w-4" /> Add segment</button>
      </div>
      <header className="border-b border-[#123a35]/15 pb-7">
        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-[#526a61]"><ClipboardList className="h-4 w-4" /> Transportation</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div><h1 className="font-display text-4xl tracking-tight sm:text-5xl">My Journey</h1><p className="mt-3 max-w-xl text-sm leading-6 text-[#526a61]">Your selected transport, arranged in the order you plan to travel.</p></div>
          {legs.length > 0 && <div className="text-sm font-semibold text-[#526a61]"><span className="text-[#123a35]">{legs.length}</span> {legs.length === 1 ? "segment" : "segments"} <span className="mx-1 text-[#a3aea6]">·</span> <span className="text-[#123a35]">{pricedCount}/{legs.length}</span> fares provided</div>}
        </div>
      </header>
      {transportJourney && <section className="mt-5 rounded-2xl border border-[#123a35]/10 bg-white px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#687d73]">Separate transport workspace</p>
        <p className="mt-2 text-base font-extrabold">{transportJourney.origin} <ArrowRight className="inline h-4 w-4 text-[#d96b2b]" /> {transportJourney.destination}</p>
        <p className="mt-1 text-xs text-[#526a61]">{transportJourney.travelDate || "Date not selected"} · This workspace is separate from your open saved itinerary.</p>
      </section>}
      {legs.length === 0 ? <section className="border-b border-[#123a35]/15 px-6 py-14 text-center sm:px-10">
        <Route className="mx-auto h-8 w-8 text-[#45645b]" strokeWidth={1.7} />
        <h2 className="mt-5 font-display text-2xl">Your journey starts here</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#526a61]">Search flights, trains, buses or road transfers. Add the options you want and they will appear here in travel order.</p>
        <button type="button" onClick={() => navigate("/transport")} className="mt-6 rounded-xl bg-[#123a35] px-6 py-3 font-bold text-white">Find transport</button>
      </section> : <>
        <section aria-label="Journey route summary" className="py-5">
          <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#687d73]">Your route</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-extrabold sm:text-base"><span>{legs[0]?.origin || "Origin not set"}</span><ArrowRight className="h-4 w-4 text-[#d96b2b]" /><span>{legs[legs.length - 1]?.destination || "Destination not set"}</span></div>
          <p className="mt-2 text-xs font-semibold text-[#526a61]">Review each segment below. Fares remain separate when currencies differ.</p>
        </section>
        <section aria-label="Selected journey segments" className="border-t border-[#123a35]/15">
          {legs.map((leg, index) => {
            const meta = modeMeta[leg.mode] ?? modeMeta.other;
            const Icon = meta.icon;
            const priority = index + 1;
            const note = connectionNotes.get(leg.id);
            const hasTime = Boolean(leg.selectedOption?.departureTime || leg.selectedOption?.arrivalTime);
            return <article key={leg.id} className="border-b border-[#123a35]/15 py-7 sm:py-8">
              <div className="grid grid-cols-[32px_minmax(0,1fr)] gap-3 sm:grid-cols-[44px_minmax(0,1fr)] sm:gap-5">
                <div className="flex flex-col items-center"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#123a35] text-xs font-bold tabular-nums text-white sm:h-9 sm:w-9">{String(priority).padStart(2, "0")}</span>{index < legs.length - 1 && <span className="mt-3 min-h-8 flex-1 border-l border-dashed border-[#8da198]" />}</div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.14em] text-[#526a61]"><Icon className="h-4 w-4" strokeWidth={1.8} /> {meta.singular}</span><span className="text-[10px] text-[#9aaca2]">·</span><span className="text-[10px] font-semibold text-[#526a61]">{dateLabel(leg.travelDate)}</span></div>
                      <h2 className="mt-2 text-xl font-extrabold leading-snug tracking-[-.02em] sm:text-2xl">{leg.origin || "Origin"} <ArrowRight className="inline h-4 w-4 text-[#d96b2b]" /> {leg.destination || "Destination"}</h2>
                      <p className="mt-1.5 text-sm font-medium text-[#526a61]">{leg.selectedOption?.label ?? modeLabel(leg.mode)}</p>
                      <div className="mt-3"><TransportDatePicker value={leg.travelDate} min={undefined} label="Travel date" compact onChange={date => updateTransportDate(leg.id, date)} /></div>
                    </div>
                    <div className="shrink-0 text-left sm:text-right"><p className="text-lg font-extrabold tabular-nums text-[#123a35]">{fareLabel(leg)}</p><p className="mt-1 text-[11px] font-medium text-[#687d73]">{leg.selectedOption?.fareAmount ? "Selected fare" : "Price not confirmed"}</p></div>
                  </div>
                  {hasTime && <div className="mt-5 grid grid-cols-2 gap-3 border-y border-[#d3dbd2] py-3.5"><div><p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#687d73]">Departure</p><p className="mt-1 text-base font-bold tabular-nums text-[#123a35]">{timeLabel(leg.selectedOption?.departureTime, leg.travelDate)}</p></div><div className="text-right"><p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#687d73]">Arrival</p><p className="mt-1 text-base font-bold tabular-nums text-[#123a35]">{timeLabel(leg.selectedOption?.arrivalTime, leg.travelDate)}</p></div></div>}
                  {leg.selectedOption?.details?.length ? <ul className="mt-4 space-y-1.5 text-sm leading-6 text-[#526a61]">{leg.selectedOption.details.map((detail, detailIndex) => <li key={detailIndex}>{detail}</li>)}</ul> : null}
                  {note && <p className="mt-4 flex items-start gap-2 border-l-2 border-[#d96b2b] bg-[#fff3e5] px-3 py-3 text-sm leading-5 text-[#774c27]"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{note}</p>}
                  {!note && index > 0 && <p className="mt-3 text-xs font-medium text-[#687d73]">Confirm connection time and terminal or station transfer before travel.</p>}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#d3dbd2] pt-3">
                    <div className="flex items-center gap-1.5"><button type="button" onClick={() => moveTransportOption(leg.id, -1)} disabled={priority === 1} aria-label={`Move segment ${priority} earlier`} className="grid h-9 w-9 place-items-center border border-[#cbd5cc] bg-white text-[#31584e] hover:border-[#123a35] disabled:opacity-35"><ArrowUp className="h-4 w-4" /></button><button type="button" onClick={() => moveTransportOption(leg.id, 1)} disabled={priority === legs.length} aria-label={`Move segment ${priority} later`} className="grid h-9 w-9 place-items-center border border-[#cbd5cc] bg-white text-[#31584e] hover:border-[#123a35] disabled:opacity-35"><ArrowDown className="h-4 w-4" /></button><span className="ml-2 text-xs font-semibold text-[#526a61]">Change order</span></div>
                    <button type="button" onClick={() => removeTransportOption(leg.id)} className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-bold text-[#8d4938] hover:bg-[#fbe9e3]"><Trash2 className="h-3.5 w-3.5" /> Remove segment</button>
                  </div>
                </div>
              </div>
            </article>;
          })}
        </section>
        <div className="mt-6 rounded-2xl border border-[#123a35]/12 bg-white p-5">
          <p className="text-sm leading-6 text-[#526a61]">Your transport selections are saved separately in this browser. They have not been added to your current itinerary.</p>
          <button type="button" onClick={attachToItinerary} className="mt-4 w-full rounded-xl bg-[#123a35] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#1b4a42]">Attach to current itinerary</button>
          <p className="mt-2 text-xs leading-5 text-[#71857e]">If the route or date differs, TripsForge will ask you to confirm before merging. Then save the itinerary to persist it.</p>
        </div>
        <div className="mt-4 border-t border-[#123a35]/15 py-4 text-sm leading-6 text-[#526a61]"><CheckCircle2 className="mr-2 inline h-4 w-4 text-[#45645b]" /> These selections do not book or reserve transport. Confirm schedules, fares and connections with the provider.</div>
      </>}
    </main>
    <SiteFooter />
  </div>;
}
