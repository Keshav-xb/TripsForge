import { ArrowRight, Route } from "lucide-react";
import type { OptimizedDay } from "@/lib/itineraryOptimizer";
import type { DayPlan } from "@/lib/tripData";

export function OptimizationPreview({
  before,
  result,
  onApply,
  onDismiss,
}: {
  before: DayPlan;
  result: OptimizedDay;
  onApply: () => void;
  onDismiss: () => void;
}) {
  return (
    <section className="mb-5 overflow-hidden rounded-[1.35rem] border border-[#202b28]/14 bg-[#fff7e8] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#52645b]">
            <Route className="h-4 w-4" />
            <p className="atlas-label">Route suggestion</p>
          </div>
          <h4 className="mt-2 font-display text-2xl tracking-[-.04em]">
            A smoother route is ready.
          </h4>
          <p className="mt-1 text-sm leading-6 text-[#657b74]">
            {result.movedActivities} stop
            {result.movedActivities === 1 ? "" : "s"} reordered
            {result.distanceSavedKm
              ? ` · about ${result.distanceSavedKm} km less movement`
              : ""}
            .
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-full px-2 py-1 text-xs font-bold text-[#6b7f78] hover:text-[#123a35]"
        >
          Close
        </button>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl bg-white/65 p-3">
          <p className="atlas-label text-[#8b6b4e]">Current order</p>
          <ol className="mt-2 grid gap-1.5 text-sm text-[#5c716b]">
            {before.activities.map((activity, index) => (
              <li
                key={`${activity.id}-current-${index}`}
                className="line-through decoration-[#17312b]/35"
              >
                {index + 1}. {activity.title}
              </li>
            ))}
          </ol>
        </div>
        <div className="rounded-xl bg-[#123a35] p-3 text-white">
          <p className="atlas-label text-[#cfe0d7]">Suggested order</p>
          <ol className="mt-2 grid gap-1.5 text-sm text-[#e6eee8]">
            {result.day.activities.map((activity, index) => (
              <li key={`${activity.id}-suggested-${index}`}>
                {index + 1}. {activity.title}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="mt-4 grid gap-2 text-sm text-[#5d756d]">
        {result.reasons.map(reason => (
          <p key={reason} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#17312b]" />
            {reason}
          </p>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-full px-4 py-2.5 text-sm font-bold text-[#5b756e]"
        >
          Keep current
        </button>
        <button
          type="button"
          onClick={onApply}
          className="inline-flex items-center gap-2 rounded-full bg-[#123a35] px-4 py-2.5 text-sm font-bold text-white"
        >
          Apply optimized day <ArrowRight className="h-4 w-4 text-[#cfe0d7]" />
        </button>
      </div>
    </section>
  );
}
