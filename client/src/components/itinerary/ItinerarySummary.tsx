import type { ReactNode } from "react";
import { Download, Heart, Share2, Sparkles, WalletCards } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/currency";
import type { Activity, ForgedTrip } from "@/lib/tripData";

export function Metric({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string;
  note?: string;
  icon: ReactNode;
}) {
  return (
    <div className="min-w-0 py-3">
      <div className="flex items-center gap-2 text-[#52645b]">
        {icon}
        <span className="atlas-label">{label}</span>
      </div>
      <p className="mt-2 font-display text-xl tracking-[-.04em] sm:text-2xl">{value}</p>
      {note && (
        <p className="mt-1 text-[11px] font-bold text-[#6a837c]">{note}</p>
      )}
    </div>
  );
}

export function ActionButton({
  icon,
  text,
  onClick,
}: {
  icon: ReactNode;
  text: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#123a35]/15 bg-[#fffdf8] px-3 py-2 text-xs font-bold text-[#355752] transition-colors hover:border-[#17312b] hover:text-[#17312b]"
    >
      {icon}
      {text}
    </button>
  );
}

export function BudgetSummary({ trip, budget }: { trip: ForgedTrip; budget: ForgedTrip["budget"] }) {
  const rows = [
    ["Transportation", budget.transportation, "#97b8b0"],
    ["Hotels", budget.hotels, "#456e66"],
    ["Food", budget.food, "#556b60"],
    ["Activities", budget.activities, "#9a6b2f"],
    ["Miscellaneous", budget.miscellaneous, "#b5c8c1"],
  ];
  return (
    <section className="mt-5 rounded-[1.5rem] border border-[#123a35]/10 bg-[#fffdf8] p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="atlas-label text-[#52645b]">Budget summary</p>
          <h3 className="mt-1 font-display text-2xl tracking-[-.04em]">
            Your spend, in view.
          </h3>
        </div>
        <WalletCards className="h-5 w-5 text-[#52645b]" />
      </div>
      <div className="mt-5 grid gap-3">
        {rows.map(([label, value, colour]) => (
          <div key={label as string}>
            <div className="flex justify-between text-xs font-bold text-[#54716a]">
              <span>{label}</span>
              <span>{formatCurrency(value as number, trip.plan.currency)}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#eff3ed]">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${budget.total > 0 ? ((value as number) / budget.total) * 100 : 0}%`,
                  backgroundColor: colour as string,
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 border-t border-[#123a35]/10 pt-4">
        <div className="flex items-end justify-between">
          <span className="text-sm font-bold">Total estimate</span>
          <span className="font-display text-2xl tracking-[-.04em]">
            {trip.budget.total > 0 ? formatCurrency(trip.budget.total, trip.plan.currency) : "Budget not set"}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] leading-4 text-[#66766e]">
          Indicative baseline only — not live hotel, restaurant, or ticket pricing.
        </p>
      </div>
    </section>
  );
}

export function TripSummary({
  trip,
  onShare,
  onSave,
  onExport,
  isSaving,
  isSharing,
  isSaved,
}: {
  trip: ForgedTrip;
  onShare: () => void;
  onSave: () => void;
  onExport: () => void;
  isSaving: boolean;
  isSharing: boolean;
  isSaved: boolean;
}) {
  return (
    <section className="mt-5 rounded-[1.5rem] bg-[#123a35] p-5 text-white">
      <div className="flex items-center justify-between">
        <p className="atlas-label text-[#cfe0d7]">Trip summary</p>
        <span className="h-2 w-2 rounded-full bg-[#8fa59a]" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 border-b border-white/20 pb-5 text-sm">
        <div>
          <p className="text-white/65">Activities</p>
          <p className="mt-1 font-display text-2xl">
            {(Array.isArray(trip.days) ? trip.days : []).reduce(
              (sum, day) => sum + (Array.isArray(day?.activities) ? day.activities.length : 0),
              0,
            )}
          </p>
        </div>
        <div>
          <p className="text-white/65">Trip style</p>
          <p className="mt-1 font-display text-2xl">{trip.plan.travelStyle}</p>
        </div>
        <div className="col-span-2">
          <p className="text-white/65">Interests</p>
          <p className="mt-1 text-sm font-bold">
            {trip.plan.interests.join(" · ")}
          </p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={isSharing}
          onClick={onShare}
          className="grid place-items-center gap-1 rounded-xl bg-white/12 px-2 py-3 text-xs font-bold transition-colors hover:bg-white/20 disabled:opacity-60"
        >
          <Share2 className="h-4 w-4" /> {isSharing ? "Sharing…" : "Share"}
        </button>
        <button
          type="button"
          disabled={isSaving}
          onClick={onSave}
          className="grid place-items-center gap-1 rounded-xl bg-white/12 px-2 py-3 text-xs font-bold transition-colors hover:bg-white/20 disabled:opacity-60"
        >
          <Heart className={`h-4 w-4 ${isSaved ? "fill-current text-[#cfe0d7]" : ""}`} />{" "}
          {isSaving ? "Saving…" : isSaved ? "Saved" : "Save"}
        </button>
        <button
          type="button"
          onClick={onExport}
          className="grid place-items-center gap-1 rounded-xl border border-white/20 bg-[#17312b] px-2 py-3 text-xs font-bold transition-colors hover:bg-[#21423a]"
        >
          <Download className="h-4 w-4 text-[#e9efe7]" /> Export
        </button>
      </div>
    </section>
  );
}

export function ReplaceDialog({
  target,
  onOpenChange,
  onReplace,
}: {
  target: Activity | null;
  onOpenChange: (open: boolean) => void;
  onReplace: () => void;
}) {
  return (
    <Dialog open={Boolean(target)} onOpenChange={onOpenChange}>
      <DialogContent className="border-[#123a35]/10 bg-[#fffdf8] text-[#123a35]">
        <DialogHeader>
          <p className="atlas-label text-[#52645b]">Route alternative</p>
          <DialogTitle className="font-display text-3xl tracking-[-.05em]">
            A nearby, better-fitting stop.
          </DialogTitle>
          <DialogDescription className="leading-6 text-[#668078]">
            Swap <strong className="text-[#123a35]">{target?.title}</strong> for
            a local alternative while keeping your day’s route coherent.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-2xl bg-[#f2eddf] p-4">
          <p className="text-sm font-bold">What will change?</p>
          <ul className="mt-2 grid gap-2 text-sm text-[#58736c]">
            <li>• A comparable experience near your existing route</li>
            <li>• An estimated cost about 15% lower</li>
            <li>• All other day moments stay in place</li>
          </ul>
        </div>
        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-full px-4 py-2.5 text-sm font-bold text-[#5b756e]"
          >
            Keep current stop
          </button>
          <button
            type="button"
            onClick={onReplace}
            className="inline-flex items-center gap-2 rounded-full bg-[#123a35] px-4 py-2.5 text-sm font-bold text-white"
          >
            Replace activity <Sparkles className="h-4 w-4 text-[#cfe0d7]" />
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
