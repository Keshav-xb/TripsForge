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

export default function WayfinderPanel({ tripId }: { tripId: string }) {
  const [category, setCategory] = useState<(typeof categories)[number][0]>("delay");
  const [summary, setSummary] = useState("");
  const [relatedItemId, setRelatedItemId] = useState("");
  const [items, setItems] = useState<Array<{ id: string; title: string; item_type: string }>>([]);
  useEffect(() => {
    let active = true;
    void supabase.from("trip_items").select("id,title,item_type").eq("trip_id", tripId).order("sort_order", { ascending: true })
      .then(({ data }) => { if (active) setItems(data ?? []); });
    return () => { active = false; };
  }, [tripId]);
  const utils = trpc.useUtils();
  const reports = trpc.wayfinder.listDisruptions.useQuery({ tripId });
  const report = trpc.wayfinder.reportDisruption.useMutation({
    onSuccess: async () => {
      setSummary("");
      await utils.wayfinder.listDisruptions.invalidate({ tripId });
      toast.success("Disruption report saved. Review the impact assessment below.");
    },
    onError: error => toast.error(error.message || "Could not save the report."),
  });

  return (
    <section className="mt-8 border-t border-[#123a35]/15 pt-7" aria-labelledby="wayfinder-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="atlas-label text-[#e6651b]">Wayfinder by TripsForge</p>
          <h2 id="wayfinder-heading" className="mt-1 font-display text-2xl tracking-[-.04em]">When plans change</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#667e76]">Record a disruption and review what may be affected in this itinerary. Reports are user-submitted, not live provider alerts.</p>
        </div>
      </div>
      <form className="mt-5 grid gap-3 rounded-2xl border border-[#123a35]/10 bg-[#fffdf8] p-4 sm:grid-cols-[160px_190px_1fr_auto]" onSubmit={event => {
        event.preventDefault();
        if (summary.trim().length < 3) return;
        report.mutate({ tripId, category, summary: summary.trim(), relatedItemId: relatedItemId || undefined });
      }}>
        <label className="grid gap-1 text-xs font-semibold text-[#54716a]">
          Disruption type
          <select value={category} onChange={event => setCategory(event.target.value as typeof category)} className="h-11 rounded-lg border border-[#123a35]/15 bg-white px-3 text-sm text-[#123a35]">
            {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-[#54716a]">
          Affected itinerary item\n          <select value={relatedItemId} onChange={event => setRelatedItemId(event.target.value)} className="h-11 rounded-lg border border-[#123a35]/15 bg-white px-3 text-sm text-[#123a35]">\n            <option value="">Select item (optional)</option>\n            {items.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}\n          </select>\n        </label>\n        <label className="grid gap-1 text-xs font-semibold text-[#54716a]">\n          What happened?
          <input value={summary} onChange={event => setSummary(event.target.value)} maxLength={500} minLength={3} required placeholder="e.g. Train service has been cancelled" className="h-11 rounded-lg border border-[#123a35]/15 bg-white px-3 text-sm text-[#123a35] placeholder:text-[#9aa9a3]" />
        </label>
        <button type="submit" disabled={report.isPending || summary.trim().length < 3} className="self-end rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
          {report.isPending ? "Saving…" : "Report disruption"}
        </button>
      </form>
      <div className="mt-4 grid gap-3">
        {reports.isLoading && <p className="text-sm text-[#71857e]">Loading trip reports…</p>}
        {reports.isError && <p className="text-sm text-[#a34d32]">Wayfinder reports are unavailable for this trip right now.</p>}
        {reports.data?.length === 0 && <p className="text-sm text-[#71857e]">No disruptions reported for this itinerary.</p>}
        {reports.data?.map(item => (
          <article key={item.id} className="rounded-xl border border-[#123a35]/10 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-[#123a35]">{item.summary}</p>
              <span className="rounded-full bg-[#f4f0e6] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#6b756c]">{item.category.replaceAll("_", " ")}</span>
            </div>
            <p className="mt-2 text-xs text-[#71857e]">Reported {new Date(item.reported_at).toLocaleString()} · User-submitted report</p>
            {item.trip_disruption_impacts?.map((impact: { id: string; impact_type: string; explanation: string; confidence: string }) => (
              <div key={impact.id} className="mt-3 border-l-2 border-[#e6651b] pl-3">
                <p className="text-sm font-semibold text-[#355752]">{impact.impact_type.replaceAll("_", " ")}</p>
                <p className="mt-1 text-sm leading-5 text-[#667e76]">{impact.explanation}</p>
                <p className="mt-1 text-[11px] text-[#8a9992]">Confidence: {impact.confidence}</p>
              </div>
            ))}
          </article>
        ))}
      </div>
    </section>
  );
}
