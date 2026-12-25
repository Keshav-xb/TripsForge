import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

const categories = [
  ["delay", "Delay"],
  ["cancellation", "Cancellation"],
  ["missed_connection", "Missed connection"],
  ["traveller_late", "Traveller running late"],
  ["service_change", "Service change"],
  ["access_issue", "Accessibility issue"],
  ["other", "Other disruption"],
] as const;

function FieldSelect({ label, value, options, onChange, placeholder }: {
  label: string;
  value: string;
  options: Array<[string, string]>;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find(([key]) => key === value)?.[1] ?? placeholder ?? "Choose";
  return <div className="relative min-w-0">
    <span className="mb-2 block text-sm text-[#54716a]">{label}</span>
    <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(current => !current)} className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-[#123a35]/30 bg-transparent py-2 text-left text-base text-[#123a35] focus:border-[#e6651b] focus:outline-none">
      <span className={value ? "" : "text-[#87958e]"}>{selected}</span>
      <span aria-hidden="true" className="text-lg">{open ? "−" : "+"}</span>
    </button>
    {open && <div role="listbox" aria-label={label} className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto border border-[#123a35]/20 bg-[#fffdf8] shadow-[0_12px_28px_rgba(18,58,53,.14)]">
      {options.map(([key, text]) => <button type="button" role="option" aria-selected={key === value} key={key} onClick={() => { onChange(key); setOpen(false); }} className={`block min-h-12 w-full border-b border-[#123a35]/10 px-4 py-3 text-left text-sm last:border-0 hover:bg-[#f0eee5] ${key === value ? "font-semibold text-[#a84c1b]" : "text-[#123a35]"}`}>{text}</button>)}
    </div>}
  </div>;
}

export default function WayfinderPanel({ tripId }: { tripId: string }) {
  const [category, setCategory] = useState<(typeof categories)[number][0]>("delay");
  const [summary, setSummary] = useState("");
  const [relatedItemId, setRelatedItemId] = useState("");
  const [items, setItems] = useState<Array<{ id: string; title: string; item_type: string }>>([]);
  const [itemsError, setItemsError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase.from("trip_items").select("id,title,item_type")
      .eq("trip_id", tripId).order("sort_order", { ascending: true })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setItemsError(error.message);
        else { setItems(data ?? []); setItemsError(null); }
      });
    return () => { active = false; };
  }, [tripId]);

  const utils = trpc.useUtils();
  const reports = trpc.wayfinder.listDisruptions.useQuery({ tripId }, { retry: false });
  const report = trpc.wayfinder.reportDisruption.useMutation({
    onSuccess: async () => {
      setSummary("");
      await utils.wayfinder.listDisruptions.invalidate({ tripId });
      toast.success("Report saved.");
    },
    onError: error => toast.error(error.message || "The report could not be saved. Try again."),
  });

  const itemOptions: Array<[string, string]> = items.map(item => [item.id, item.title]);
  const reportOptions: Array<[string, string]> = categories.map(([key, label]) => [key, label]);

  return <section className="mt-8 border-t border-[#123a35]/15 pt-7" aria-labelledby="wayfinder-report-heading">
    <h2 id="wayfinder-report-heading" className="font-display text-2xl tracking-[-.03em]">Report a disruption</h2>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-[#667e76]">Tell us what changed. We’ll compare it with the saved itinerary. Reports are traveller-submitted, not live provider alerts.</p>

    <form className="mt-7 grid gap-x-8 gap-y-6 sm:grid-cols-2" onSubmit={event => {
      event.preventDefault();
      if (summary.trim().length < 3) return;
      report.mutate({ tripId, category, summary: summary.trim(), relatedItemId: relatedItemId || undefined });
    }}>
      <FieldSelect label="What happened?" value={category} options={reportOptions} onChange={value => setCategory(value as typeof category)} />
      <FieldSelect label="Which itinerary item is affected?" value={relatedItemId} options={itemOptions} onChange={setRelatedItemId} placeholder="Entire trip / not sure" />
      <label className="grid gap-2 sm:col-span-2">
        <span className="text-sm text-[#54716a]">Describe the change</span>
        <textarea value={summary} onChange={event => setSummary(event.target.value)} maxLength={500} minLength={3} required rows={3} placeholder="For example: the 10:30 train has been cancelled." className="w-full resize-y border-b border-[#123a35]/30 bg-transparent px-0 py-3 text-base text-[#123a35] outline-none placeholder:text-[#9aa9a3] focus:border-[#e6651b]" />
      </label>
      <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#71857e]">Only submit information you have reason to believe is accurate.</p>
        <button type="submit" disabled={report.isPending || summary.trim().length < 3} className="min-h-12 w-full bg-[#123a35] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1d5149] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto">{report.isPending ? "Saving report…" : "Submit report"}</button>
      </div>
    </form>

    {itemsError && <p role="status" className="mt-3 text-sm text-[#a34d32]">Itinerary items could not be loaded. You can still report a trip-wide disruption.</p>}

    <div className="mt-10 border-t border-[#123a35]/15">
      <div className="flex items-baseline justify-between gap-4 py-4">
        <h3 className="font-display text-xl">Reported changes</h3>
        <span className="text-xs text-[#71857e]">{reports.data?.length ?? 0} reports</span>
      </div>
      {reports.isLoading && <p className="border-t border-[#123a35]/10 py-4 text-sm text-[#71857e]">Loading reports…</p>}
      {reports.isError && <div role="alert" className="border-t border-[#a34d32]/30 py-4"><p className="text-sm font-semibold text-[#8f402b]">Reports are temporarily unavailable.</p><p className="mt-1 text-sm text-[#8f402b]">The server response could not be read. No report history is being shown until the connection is fixed.</p><button type="button" onClick={() => void reports.refetch()} className="mt-3 text-sm font-semibold underline underline-offset-4">Try again</button></div>}
      {reports.data?.length === 0 && <p className="border-t border-[#123a35]/10 py-4 text-sm text-[#71857e]">No disruptions have been reported for this trip.</p>}
      {reports.data?.map(item => <article key={item.id} className="border-t border-[#123a35]/10 py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-semibold text-[#123a35]">{item.summary}</h4>
          <span className="text-xs text-[#71857e]">{categories.find(([key]) => key === item.category)?.[1] ?? item.category}</span>
        </div>
        <p className="mt-1 text-xs text-[#71857e]">Reported {new Date(item.reported_at).toLocaleString()} · Traveller-submitted</p>
        {item.trip_disruption_impacts?.map((impact: { id: string; impact_type: string; explanation: string; confidence: string }) => <div key={impact.id} className="mt-4 border-l-2 border-[#e6651b] pl-4">
          <p className="text-sm font-semibold text-[#355752]">{impact.impact_type.replaceAll("_", " ")}</p>
          <p className="mt-1 text-sm leading-6 text-[#667e76]">{impact.explanation}</p>
          <p className="mt-1 text-xs text-[#8a9992]">Assessment: {impact.confidence}</p>
        </div>)}
      </article>)}
    </div>
  </section>;
}
