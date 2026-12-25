import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import type { TimelineDisruptionInput, TimelineItemInput } from "@/lib/journeyHealth";
import { userFacingError } from "@/lib/userFacingError";

const categories = [
  ["delay", "Delay"],
  ["cancellation", "Cancellation"],
  ["missed_connection", "Missed connection"],
  ["traveller_late", "Traveller running late"],
  ["service_change", "Service change"],
  ["access_issue", "Accessibility issue"],
  ["other", "Other disruption"],
] as const;

const impactLabels: Record<string, string> = {
  timing_conflict: "Timing conflict",
  missed_connection_risk: "Possible missed connection",
  booking_status_unknown: "Booking status unverified",
  activity_at_risk: "Activity at risk",
  accommodation_at_risk: "Check-in timing at risk",
  manual_review: "Needs manual review",
};

function FieldSelect({ label, value, options, onChange, placeholder }: {
  label: string;
  value: string;
  options: Array<[string, string]>;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const selected = options.find(([key]) => key === value)?.[1] ?? placeholder ?? "Choose";

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return <div ref={containerRef} className="relative min-w-0">
    <span className="mb-2 block text-xs font-semibold uppercase tracking-[.12em] text-[#52645b]">{label}</span>
    <button
      type="button"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={listboxId}
      onClick={() => setOpen(current => !current)}
      className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-[#202b28]/25 bg-transparent py-2 text-left text-base text-[#202b28] transition-colors focus:border-[#17312b] focus:outline-none"
    >
      <span className={value ? "truncate" : "truncate text-[#66766e]"}>{selected}</span>
      <span aria-hidden="true" className="shrink-0 text-lg text-[#52645b]">{open ? "−" : "+"}</span>
    </button>
    {open && <div id={listboxId} role="listbox" aria-label={label} className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto border border-[#202b28]/18 bg-[#fdfcf9] shadow-[0_12px_28px_rgba(32,43,40,.12)]">
      {placeholder && <button type="button" role="option" aria-selected={!value} onClick={() => { onChange(""); setOpen(false); }} className={`block min-h-11 w-full border-b border-[#202b28]/10 px-4 py-3 text-left text-sm hover:bg-[#efeee8] ${!value ? "font-semibold text-[#17312b]" : "text-[#52645b]"}`}>{placeholder}</button>}
      {options.map(([key, text]) => <button type="button" role="option" aria-selected={key === value} key={key} onClick={() => { onChange(key); setOpen(false); }} className={`block min-h-11 w-full border-b border-[#202b28]/10 px-4 py-3 text-left text-sm last:border-0 hover:bg-[#efeee8] ${key === value ? "font-semibold text-[#17312b]" : "text-[#202b28]"}`}>{text}</button>)}
    </div>}
  </div>;
}

type Props = {
  tripId: string;
  items: TimelineItemInput[];
  itemsLoadFailed?: boolean;
  selectedItemId?: string;
  onSelectItemId?: (id: string) => void;
  disruptions: TimelineDisruptionInput[];
  disruptionsLoading?: boolean;
  disruptionsError?: boolean;
  onRetryDisruptions?: () => void;
  onUpdateDisruptionStatus?: (disruptionId: string, status: "reported" | "resolved" | "dismissed") => Promise<void>;
  updatingDisruptionId?: string | null;
};

export default function WayfinderPanel({
  tripId,
  items,
  itemsLoadFailed = false,
  selectedItemId,
  onSelectItemId,
  disruptions,
  disruptionsLoading = false,
  disruptionsError = false,
  onRetryDisruptions,
  onUpdateDisruptionStatus,
  updatingDisruptionId = null,
}: Props) {
  const [category, setCategory] = useState<(typeof categories)[number][0]>("delay");
  const [summary, setSummary] = useState("");
  const [delayMinutesInput, setDelayMinutesInput] = useState("");
  const [internalItemId, setInternalItemId] = useState("");
  const [reportFilter, setReportFilter] = useState<"open" | "all">("open");

  const relatedItemId = selectedItemId !== undefined ? selectedItemId : internalItemId;
  const setRelatedItemId = onSelectItemId ?? setInternalItemId;

  const isClosed = (status?: string | null) => status === "resolved" || status === "dismissed";
  const openCount = disruptions.filter(item => !isClosed(item.status)).length;
  const visibleDisruptions = reportFilter === "open"
    ? disruptions.filter(item => !isClosed(item.status))
    : disruptions;

  const utils = trpc.useUtils();
  const report = trpc.wayfinder.reportDisruption.useMutation({
    onSuccess: async () => {
      setSummary("");
      setDelayMinutesInput("");
      await utils.wayfinder.listDisruptions.invalidate({ tripId });
      toast.success("Report saved.");
    },
    onError: error => toast.error(userFacingError(error, "The report could not be saved. Please try again.")),
  });

  const itemOptions: Array<[string, string]> = items.map(item => [item.id, item.title]);
  const reportOptions: Array<[string, string]> = categories.map(([key, label]) => [key, label]);
  const showDelayField = category !== "cancellation";

  return <section id="wayfinder-report-section" className="scroll-mt-24 py-7" aria-labelledby="wayfinder-report-heading">
    <h2 id="wayfinder-report-heading" className="font-display text-2xl tracking-[-.03em]">Report a disruption</h2>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-[#52645b]">Tell us what changed and we’ll check it against your saved itinerary. Reports are traveller-submitted and not live provider alerts.</p>

    <form className="mt-7 grid gap-x-8 gap-y-6 sm:grid-cols-2" onSubmit={event => {
      event.preventDefault();
      if (summary.trim().length < 3) return;
      const parsedDelay = delayMinutesInput.trim() ? Number(delayMinutesInput) : undefined;
      const details = showDelayField && parsedDelay && Number.isInteger(parsedDelay) && parsedDelay >= 1 && parsedDelay <= 10_080
        ? { delayMinutes: parsedDelay }
        : {};
      report.mutate({ tripId, category, summary: summary.trim(), relatedItemId: relatedItemId || undefined, details });
    }}>
      <FieldSelect label="What happened?" value={category} options={reportOptions} onChange={value => setCategory(value as typeof category)} />
      <FieldSelect label="Affected itinerary item" value={relatedItemId} options={itemOptions} onChange={setRelatedItemId} placeholder="Entire trip / not sure" />
      {showDelayField && <label className="grid gap-2 sm:col-span-2 sm:max-w-xs">
        <span className="text-xs font-semibold uppercase tracking-[.12em] text-[#52645b]">Estimated delay (minutes, optional)</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={10080}
          step={1}
          value={delayMinutesInput}
          onChange={event => setDelayMinutesInput(event.target.value)}
          placeholder="e.g. 90"
          className="h-12 w-full border-b border-[#202b28]/25 bg-transparent px-0 text-base text-[#202b28] outline-none placeholder:text-[#8f9d95] focus:border-[#17312b]"
        />
      </label>}
      <label className="grid gap-2 sm:col-span-2">
        <span className="text-xs font-semibold uppercase tracking-[.12em] text-[#52645b]">Describe the change</span>
        <textarea value={summary} onChange={event => setSummary(event.target.value)} maxLength={500} minLength={3} required rows={3} placeholder="For example: the 10:30 train has been delayed by 90 minutes." className="w-full resize-y border-b border-[#202b28]/25 bg-transparent px-0 py-3 text-base text-[#202b28] outline-none placeholder:text-[#8f9d95] focus:border-[#17312b]" />
      </label>
      <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#66766e]">Reports are saved as unverified until confirmed with a provider.</p>
        <button type="submit" disabled={report.isPending || summary.trim().length < 3} className="min-h-11 w-full rounded-md bg-[#17312b] px-6 py-3 text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#21423a] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto">{report.isPending ? "Saving report…" : "Submit report"}</button>
      </div>
    </form>

    {itemsLoadFailed && <p role="status" className="mt-4 text-sm text-[#9f3a2b]">Itinerary items could not be loaded. You can still report a trip-wide disruption.</p>}

    <div className="mt-10 border-t border-[#202b28]/14">
      <div className="flex flex-wrap items-center justify-between gap-4 py-4">
        <h3 className="font-display text-xl">Reported changes</h3>
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-md border border-[#202b28]/14 bg-[#fdfcf9] p-0.5" role="tablist" aria-label="Filter reports">
            <button
              type="button"
              role="tab"
              aria-selected={reportFilter === "open"}
              onClick={() => setReportFilter("open")}
              className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${reportFilter === "open" ? "bg-[#17312b] text-[#faf9f6]" : "text-[#52645b] hover:text-[#202b28]"}`}
            >
              Open ({openCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reportFilter === "all"}
              onClick={() => setReportFilter("all")}
              className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${reportFilter === "all" ? "bg-[#17312b] text-[#faf9f6]" : "text-[#52645b] hover:text-[#202b28]"}`}
            >
              All ({disruptions.length})
            </button>
          </div>
        </div>
      </div>
      {disruptionsLoading && <p className="border-t border-[#202b28]/10 py-4 text-sm text-[#52645b]">Loading reports…</p>}
      {disruptionsError && <div role="alert" className="border-t border-[#9f3a2b]/25 py-4">
        <p className="text-sm font-semibold text-[#9f3a2b]">Reports are temporarily unavailable.</p>
        <p className="mt-1 text-sm text-[#9f3a2b]">We couldn’t load your saved disruption history right now.</p>
        {onRetryDisruptions && <button type="button" onClick={onRetryDisruptions} className="mt-3 text-sm font-semibold underline underline-offset-4">Try again</button>}
      </div>}
      {!disruptionsLoading && !disruptionsError && visibleDisruptions.length === 0 && <p className="border-t border-[#202b28]/10 py-5 text-sm text-[#52645b]">
        {reportFilter === "open" && disruptions.length > 0
          ? "All reported disruptions have been resolved or dismissed. Switch to All to review history."
          : "No disruptions have been reported for this trip yet."}
      </p>}
      {visibleDisruptions.map(item => {
        const closed = isClosed(item.status);
        const isUpdating = updatingDisruptionId === item.id;
        return <article key={item.id} className="border-t border-[#202b28]/10 py-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className={`font-semibold ${closed ? "text-[#52645b]" : "text-[#202b28]"}`}>{item.summary}</h4>
              {closed && (
                <span className="inline-flex items-center rounded border border-[#202b28]/14 bg-[#efeee8] px-2 py-0.5 text-[11px] font-semibold capitalize text-[#52645b]">
                  {item.status}
                </span>
              )}
            </div>
            <span className="text-xs font-medium text-[#52645b]">{categories.find(([key]) => key === item.category)?.[1] ?? item.category}</span>
          </div>
          <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[#66766e]">Reported {new Date(item.reported_at).toLocaleString()} · Unverified traveller report</p>
            {onUpdateDisruptionStatus && (
              closed ? (
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void onUpdateDisruptionStatus(item.id, "reported")}
                  className="shrink-0 self-start text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 transition-colors hover:decoration-[#17312b] disabled:opacity-45 sm:self-auto"
                >
                  Reopen
                </button>
              ) : (
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void onUpdateDisruptionStatus(item.id, "resolved")}
                    className="text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 transition-colors hover:decoration-[#17312b] disabled:opacity-45"
                  >
                    Mark resolved
                  </button>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void onUpdateDisruptionStatus(item.id, "dismissed")}
                    className="text-xs font-medium text-[#52645b] transition-colors hover:text-[#202b28] disabled:opacity-45"
                  >
                    Dismiss
                  </button>
                </div>
              )
            )}
          </div>
          {item.trip_disruption_impacts?.map(impact => <div key={impact.id} className="mt-4 border-l-2 border-[#65766d] pl-4">
            <p className="text-sm font-semibold text-[#17312b]">{impactLabels[impact.impact_type] ?? impact.impact_type.replaceAll("_", " ")}</p>
            <p className="mt-1 text-sm leading-6 text-[#52645b]">{impact.explanation}</p>
            <p className="mt-1 text-xs text-[#66766e]">Confidence: {impact.confidence}</p>
          </div>)}
        </article>;
      })}
    </div>
  </section>;
}

