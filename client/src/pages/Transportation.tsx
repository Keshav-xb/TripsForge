import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Plus, Trash2, AlertCircle } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import TransportDatePicker from "@/components/TransportDatePicker";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";
import { useTrip } from "@/contexts/TripContext";
import { prioritizeTransportLegs, type TransportLeg, type TransportMode } from "@/lib/transportLegs";

const modeNames: Record<TransportMode, string> = {
  flight: "Flight",
  train: "Train",
  bus: "Bus",
  car: "Road transfer",
  ferry: "Ferry",
  other: "Transport",
  unverified: "Transport",
};

function fareLabel(leg: TransportLeg) {
  const option = leg.selectedOption;
  if (typeof option?.fareAmount === "number" && Number.isFinite(option.fareAmount) && option.fareAmount > 0) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: option.fareCurrency || "INR",
      maximumFractionDigits: option.fareCurrency === "INR" ? 0 : 2,
    }).format(option.fareAmount);
  }
  if (option?.priceLabel && !/fare not supplied|price not supplied|unknown fare/i.test(option.priceLabel)) {
    return option.priceLabel;
  }
  return "Fare pending";
}

function formatClock(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (!Number.isNaN(date.getTime())) {
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
  }
  const clock = value.match(/^(\d{1,2}):(\d{2})/);
  if (clock) {
    const h = Number(clock[1]);
    return `${h % 12 || 12}:${clock[2]} ${h >= 12 ? "PM" : "AM"}`;
  }
  return value;
}

function formatShortDate(value?: string) {
  if (!value) return "";
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(date);
}

function shortCity(value?: string) {
  return (value ?? "").split(",")[0]?.trim() || value || "";
}

export default function Transportation() {
  const [, navigate] = useLocation();
  const { trip, transportJourney, updateTrip, removeTransportOption, moveTransportOption, updateTransportDate } = useTrip();
  const [statusMessage, setStatusMessage] = useState("");
  const legs = useMemo(
    () => [...(transportJourney?.transportLegs ?? [])].sort((a, b) => (a.priority ?? 9999) - (b.priority ?? 9999)),
    [transportJourney?.transportLegs],
  );

  useEffect(() => {
    setPageSEO({
      title: "My Journey | TripsForge",
      description: "Organize your selected flights, trains, buses, and transfers in travel order.",
      path: "/transportation",
      indexable: false,
    });
  }, []);

  const connectionNotes = useMemo(() => {
    const notes = new Map<string, string>();
    legs.forEach((leg, index) => {
      if (index === 0) return;
      const previous = legs[index - 1];
      const norm = (value: string) => value.split(",")[0].trim().toLocaleLowerCase().replace(/[.,]/g, "");
      const from = norm(previous.destination);
      const to = norm(leg.origin);
      if (from && to && from !== to) {
        notes.set(leg.id, `Previous leg ends in ${shortCity(previous.destination)}, next starts in ${shortCity(leg.origin)}.`);
      }
    });
    return notes;
  }, [legs]);

  const totalsByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    for (const leg of legs) {
      const amount = leg.selectedOption?.fareAmount;
      if (typeof amount === "number" && Number.isFinite(amount) && amount > 0) {
        const curr = leg.selectedOption?.fareCurrency || "INR";
        map.set(curr, (map.get(curr) ?? 0) + amount);
      }
    }
    return Array.from(map.entries());
  }, [legs]);

  const attachToItinerary = () => {
    if (!transportJourney || legs.length === 0) return;
    const existing = trip.transportLegs ?? [];
    const keys = new Set(existing.map(leg => leg.selectedOption?.key).filter(Boolean));
    const additions = legs.filter(leg => leg.selectedOption && !keys.has(leg.selectedOption.key));
    updateTrip({ ...trip, transportLegs: prioritizeTransportLegs([...existing, ...additions]) });
    setStatusMessage(
      additions.length > 0
        ? `Added ${additions.length} segment${additions.length === 1 ? "" : "s"} to your itinerary.`
        : "All segments are already attached to your itinerary.",
    );
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17312b]">
      <SiteHeader />

      <main className="mx-auto max-w-4xl px-5 pb-24 pt-7 sm:px-8 sm:pt-10">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/transport")}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#52645b] transition hover:text-[#17312b]"
          >
            <ArrowLeft className="h-4 w-4" /> Transport search
          </button>
          <button
            type="button"
            onClick={() => navigate("/flights")}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f]"
          >
            <Plus className="h-4 w-4" /> Add segment
          </button>
        </div>

        <header className="flex flex-wrap items-end justify-between gap-6 border-b border-[#17312b]/12 pb-8">
          <div>
            <h1 className="font-display text-4xl tracking-[-.04em] text-[#17312b] sm:text-5xl">
              My Journey
            </h1>
            <p className="mt-2 text-sm text-[#52645b]">
              {transportJourney
                ? `${shortCity(transportJourney.origin)} → ${shortCity(transportJourney.destination)}${transportJourney.travelDate ? ` · ${formatShortDate(transportJourney.travelDate)}` : ""}`
                : "Your saved flights, trains, buses, and transfers in travel order."}
            </p>
          </div>

          {totalsByCurrency.length > 0 && (
            <div className="text-left sm:text-right">
              <p className="text-xs font-medium text-[#52645b]">
                {legs.length} {legs.length === 1 ? "segment" : "segments"} total
              </p>
              <div className="mt-1 space-y-0.5">
                {totalsByCurrency.map(([curr, sum]) => (
                  <p key={curr} className="font-display text-3xl leading-none tabular-nums text-[#17312b]">
                    {new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: curr,
                      maximumFractionDigits: curr === "INR" ? 0 : 2,
                    }).format(sum)}
                  </p>
                ))}
              </div>
            </div>
          )}
        </header>

        {legs.length === 0 ? (
          <section className="py-16 text-center">
            <h2 className="font-display text-3xl text-[#17312b]">Nothing saved yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#52645b]">
              Search flights, trains, buses, or road transfers and tap <strong>Save</strong> to build your travel sequence here.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/flights")}
                className="inline-flex h-11 items-center rounded-full bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f]"
              >
                Search flights
              </button>
              <button
                type="button"
                onClick={() => navigate("/transport")}
                className="inline-flex h-11 items-center rounded-full border border-[#17312b]/20 bg-white px-6 text-sm font-semibold text-[#17312b] hover:border-[#17312b]"
              >
                All transport
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Sleek boarding-pass segment cards */}
            <section aria-label="Saved journey segments" className="mt-8 space-y-5">
              {legs.map((leg, index) => {
                const note = connectionNotes.get(leg.id);
                const hasTime = Boolean(leg.selectedOption?.departureTime || leg.selectedOption?.arrivalTime);
                const depDate = formatShortDate(leg.selectedOption?.departureTime || leg.travelDate);
                const arrDate = formatShortDate(leg.selectedOption?.arrivalTime || leg.travelDate);

                return (
                  <article
                    key={leg.id}
                    className="rounded-2xl border border-[#17312b]/12 bg-white p-5 shadow-[0_6px_24px_rgba(17,25,23,0.04)] sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#52645b]">
                          Leg {index + 1} · {modeNames[leg.mode] ?? "Transport"}
                        </p>
                        <h2 className="mt-1 font-display text-2xl leading-snug tracking-[-.02em] text-[#17312b] sm:text-3xl">
                          {shortCity(leg.origin)} <span className="mx-1 text-[#82918a]">→</span> {shortCity(leg.destination)}
                        </h2>
                        <p className="mt-1 text-sm font-medium text-[#314a44]">
                          {leg.selectedOption?.label ?? modeNames[leg.mode]}
                        </p>
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="font-display text-2xl leading-none tabular-nums text-[#17312b]">
                          {fareLabel(leg)}
                        </p>
                        <p className="mt-1 text-xs text-[#66766e]">
                          {leg.selectedOption?.fareAmount ? "Selected fare" : "Confirm fare"}
                        </p>
                      </div>
                    </div>

                    {hasTime && (
                      <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-y border-[#17312b]/8 py-4">
                        <div>
                          <p className="text-xl font-bold tabular-nums text-[#17312b]">
                            {formatClock(leg.selectedOption?.departureTime)}
                          </p>
                          <p className="mt-0.5 text-xs text-[#52645b]">{depDate}</p>
                        </div>
                        <div className="flex items-center gap-1.5" aria-hidden="true">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#17312b]" />
                          <span className="h-px w-12 bg-[#17312b]/25 sm:w-20" />
                          <span className="h-1.5 w-1.5 rounded-full border border-[#17312b]" />
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold tabular-nums text-[#17312b]">
                            {formatClock(leg.selectedOption?.arrivalTime)}
                          </p>
                          <p className="mt-0.5 text-xs text-[#52645b]">{arrDate}</p>
                        </div>
                      </div>
                    )}

                    {leg.selectedOption?.details?.filter(Boolean).length ? (
                      <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#52645b]">
                        {leg.selectedOption.details.filter(Boolean).map((detail, detailIndex) => (
                          <span key={detailIndex}>{detail}</span>
                        ))}
                      </div>
                    ) : null}

                    {note && (
                      <p className="mt-4 flex items-start gap-2 rounded-xl bg-[#fbf5ec] px-3.5 py-2.5 text-xs font-medium text-[#764b19]">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        {note}
                      </p>
                    )}

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#17312b]/8 pt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <TransportDatePicker
                          value={leg.travelDate}
                          min={undefined}
                          label="Date"
                          compact
                          onChange={date => updateTransportDate(leg.id, date)}
                        />
                        {legs.length > 1 && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveTransportOption(leg.id, -1)}
                              disabled={index === 0}
                              aria-label={`Move leg ${index + 1} earlier`}
                              className="grid h-9 w-9 place-items-center rounded-full border border-[#17312b]/15 text-[#17312b] hover:border-[#17312b] disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveTransportOption(leg.id, 1)}
                              disabled={index === legs.length - 1}
                              aria-label={`Move leg ${index + 1} later`}
                              className="grid h-9 w-9 place-items-center rounded-full border border-[#17312b]/15 text-[#17312b] hover:border-[#17312b] disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeTransportOption(leg.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[#8c311b] transition hover:bg-[#fdf1ed]"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Clean sync action bar */}
            <section className="mt-8 flex flex-col gap-4 rounded-2xl border border-[#17312b]/12 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <h3 className="font-display text-xl text-[#17312b]">Sync with your itinerary</h3>
                <p className="mt-1 text-sm text-[#52645b]">
                  Attach these saved segments straight into your open TripsForge trip.
                </p>
              </div>
              <button
                type="button"
                onClick={attachToItinerary}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f]"
              >
                Attach to itinerary <ArrowRight className="h-4 w-4" />
              </button>
            </section>

            {statusMessage && (
              <p role="status" className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#245940]">
                <Check className="h-4 w-4" /> {statusMessage}
              </p>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
