import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, Download, Heart, MapPin, Share2, WalletCards } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AttractionPlace } from "@/components/AttractionDiscovery";
import { trpc } from "@/lib/trpc";
import { formatCurrency } from "@/lib/currency";
import type { Activity, ForgedTrip } from "@/lib/tripData";

export function Metric({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="min-w-0 py-3">
      <p className="text-xs font-medium text-[#66766e]">{label}</p>
      <p className="mt-1 font-display text-2xl tracking-[-.035em] text-[#202b28] tabular-nums">{value}</p>
      {note && <p className="mt-0.5 text-xs text-[#66766e]">{note}</p>}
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
      className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#202b28]/16 bg-[#fdfcf9] px-3 text-xs font-semibold text-[#202b28] transition-colors hover:border-[#17312b] hover:bg-[#efeee8]"
    >
      {icon}
      {text}
    </button>
  );
}

export function BudgetSummary({ trip, budget }: { trip: ForgedTrip; budget: ForgedTrip["budget"] }) {
  const isPlannerSynced = Boolean(trip.plan.syncedBudget && trip.plan.syncedBudget.total > 0);
  const rows: Array<[string, number, string]> = [
    ["Flights & transport", budget.transportation, "#6d8c82"],
    ["Stays", budget.hotels, "#202b28"],
    ["Food & dining", budget.food, "#52645b"],
    ...(budget.activities > 0 ? [["Activities", budget.activities, "#9a6b2f"] as [string, number, string]] : []),
    ...(budget.miscellaneous > 0 ? [["Other", budget.miscellaneous, "#a7b4ac"] as [string, number, string]] : []),
  ];
  return (
    <section className="rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-2xl tracking-[-.03em] text-[#202b28]">Budget estimate</h3>
        <WalletCards className="h-4 w-4 text-[#66766e]" strokeWidth={1.5} />
      </div>
      <div className="mt-5 grid gap-3.5">
        {rows.map(([label, value, colour]) => (
          <div key={label}>
            <div className="flex justify-between text-sm">
              <span className="text-[#52645b]">{label}</span>
              <span className="font-semibold tabular-nums text-[#202b28]">
                {formatCurrency(value, trip.plan.currency)}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#f3f1ec]">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${budget.total > 0 ? Math.min(100, (value / budget.total) * 100) : 0}%`,
                  backgroundColor: colour,
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 border-t border-[#202b28]/12 pt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-semibold text-[#202b28]">Total</span>
          <span className="font-display text-2xl tabular-nums text-[#202b28]">
            {budget.total > 0 ? formatCurrency(budget.total, trip.plan.currency) : "Not set"}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-[#66766e]">
          {isPlannerSynced
            ? "Matches your planner estimate exactly — not live booking prices."
            : "Planning baseline only — not live booking prices."}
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
  isSignedIn = true,
}: {
  trip: ForgedTrip;
  onShare: () => void;
  onSave: () => void;
  onExport: () => void;
  isSaving: boolean;
  isSharing: boolean;
  isSaved: boolean;
  isSignedIn?: boolean;
}) {
  return (
    <section className="rounded-lg border border-[#202b28]/14 bg-[#202b28] p-5 text-[#faf9f6]">
      <h3 className="font-display text-2xl tracking-[-.03em]">Trip actions</h3>
      <div className="mt-4 grid grid-cols-2 gap-4 border-b border-white/15 pb-4 text-sm">
        <div>
          <p className="text-xs text-white/65">Stops</p>
          <p className="mt-0.5 font-display text-2xl tabular-nums">
            {(Array.isArray(trip.days) ? trip.days : []).reduce(
              (sum, day) => sum + (Array.isArray(day?.activities) ? day.activities.length : 0),
              0,
            )}
          </p>
        </div>
        <div>
          <p className="text-xs text-white/65">Pace</p>
          <p className="mt-0.5 font-display text-2xl">{trip.plan.travelStyle}</p>
        </div>
        {trip.plan.interests.length > 0 && (
          <div className="col-span-2">
            <p className="text-xs text-white/65">Interests</p>
            <p className="mt-0.5 text-sm font-medium">{trip.plan.interests.join(" · ")}</p>
          </div>
        )}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={isSharing}
          onClick={onShare}
          className="grid place-items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2 py-2.5 text-xs font-semibold transition-colors hover:bg-white/18 disabled:opacity-55"
        >
          <Share2 className="h-4 w-4" strokeWidth={1.5} /> {isSharing ? "Copying…" : "Share"}
        </button>
        <button
          type="button"
          disabled={isSaving}
          onClick={onSave}
          className="grid place-items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2 py-2.5 text-xs font-semibold transition-colors hover:bg-white/18 disabled:opacity-55"
        >
          <Heart className={`h-4 w-4 ${isSaved ? "fill-current text-[#cfe0d7]" : ""}`} strokeWidth={1.5} />{" "}
          {isSaving ? "Saving…" : isSaved ? "Saved" : "Save"}
        </button>
        <button
          type="button"
          onClick={onExport}
          className="grid place-items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2 py-2.5 text-xs font-semibold transition-colors hover:bg-white/18"
        >
          <Download className="h-4 w-4" strokeWidth={1.5} /> Export
        </button>
      </div>
      {!isSignedIn && (
        <p className="mt-3 text-xs leading-5 text-white/70">
          Edit freely without an account. Sign in only to save, share, or export.
        </p>
      )}
    </section>
  );
}

type NearbyCategory = "attraction" | "culture" | "nature" | "food" | "family" | "heritage" | "adventure";

function toNearbyCategory(category?: string): NearbyCategory {
  switch (category) {
    case "Food":
      return "food";
    case "History":
    case "Architecture":
      return "heritage";
    case "Culture":
    case "Photography":
    case "Shopping":
    case "Nightlife":
      return "culture";
    case "Nature":
    case "Beaches":
      return "nature";
    case "Adventure":
      return "adventure";
    case "Family":
      return "family";
    default:
      return "attraction";
  }
}

export function ReplaceDialog({
  target,
  fallbackLocation,
  existingTitles,
  onOpenChange,
  onReplace,
}: {
  target: Activity | null;
  fallbackLocation?: { lat: number; lng: number } | null;
  existingTitles: Set<string>;
  onOpenChange: (open: boolean) => void;
  onReplace: (place: AttractionPlace) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>("");
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const coords = target?.location ?? fallbackLocation ?? null;
  const category = toNearbyCategory(target?.category);

  useEffect(() => {
    setSelectedId("");
  }, [target?.id]);

  const nearby = trpc.places.nearby.useQuery(
    {
      lat: coords?.lat ?? 0,
      lng: coords?.lng ?? 0,
      category,
      radius: 10000,
    },
    {
      enabled: Boolean(target && coords),
      staleTime: 60_000,
      retry: false,
    },
  );

  const alternatives = useMemo(() => {
    const raw = (nearby.data?.places ?? []) as AttractionPlace[];
    return raw
      .filter(place => !existingTitles.has(place.name.trim().toLowerCase()))
      .slice(0, 8);
  }, [nearby.data?.places, existingTitles]);

  const selectedPlace = alternatives.find(place => place.id === selectedId) ?? null;

  return (
    <Dialog open={Boolean(target)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto border-[#202b28]/14 bg-[#faf9f6] text-[#202b28] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-[-.035em]">
            Replace {target?.title}
          </DialogTitle>
          <DialogDescription className="text-sm text-[#52645b]">
            Choose a nearby alternative for this time slot.
          </DialogDescription>
        </DialogHeader>

        {!coords ? (
          <div className="rounded-md border border-[#202b28]/14 bg-[#fdfcf9] p-4 text-sm text-[#52645b]">
            No coordinates are saved for this stop yet. Open the Explore tab to add a replacement.
          </div>
        ) : nearby.isLoading ? (
          <div className="rounded-md border border-[#202b28]/14 bg-[#fdfcf9] p-6 text-center text-sm text-[#52645b]">
            Finding nearby alternatives…
          </div>
        ) : nearby.isError ? (
          <div role="alert" className="rounded-md border border-[#9f3a2b]/25 bg-[#f9ecea]/60 p-4 text-sm text-[#9f3a2b]">
            <p className="font-semibold">Couldn’t load alternatives right now.</p>
            <button
              type="button"
              onClick={() => void nearby.refetch()}
              className="mt-2 font-semibold underline underline-offset-4"
            >
              Try again
            </button>
          </div>
        ) : alternatives.length === 0 ? (
          <div className="rounded-md border border-[#202b28]/14 bg-[#fdfcf9] p-5 text-sm text-[#52645b]">
            No other nearby places were found in this category. Open Explore to browse all options.
          </div>
        ) : (
          <div className="grid max-h-[42vh] gap-2 overflow-y-auto pr-1" role="listbox" aria-label="Nearby replacement places">
            {alternatives.map(place => {
              const active = selectedId === place.id;
              const showImg = Boolean(place.image && !failedImages.includes(place.id));
              return (
                <button
                  key={place.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => setSelectedId(place.id)}
                  className={`flex w-full items-start gap-3 rounded-md border p-3 text-left transition-colors ${
                    active
                      ? "border-[#17312b] bg-[#efeee8]"
                      : "border-[#202b28]/12 bg-[#fdfcf9] hover:border-[#17312b]/45"
                  }`}
                >
                  {showImg ? (
                    <img
                      src={place.image}
                      alt={place.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages(current => [...current, place.id])}
                      className="h-14 w-16 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <span className="grid h-14 w-16 shrink-0 place-items-center rounded bg-[#efeee8] text-[#52645b]">
                      <MapPin className="h-4 w-4" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#202b28]">{place.name}</p>
                    {place.address && (
                      <p className="mt-0.5 truncate text-xs text-[#66766e]">{place.address}</p>
                    )}
                    <p className="mt-1 text-[11px] capitalize text-[#52645b]">
                      {place.kind?.replaceAll("_", " ") || place.category}
                      {place.openingHours ? ` · ${place.openingHours}` : ""}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <DialogFooter className="gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="min-h-10 rounded-md border border-[#202b28]/18 px-4 text-sm font-semibold text-[#52645b] hover:text-[#202b28]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedPlace}
            onClick={() => selectedPlace && onReplace(selectedPlace)}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-[#17312b] px-4 text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#21423a] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Use selected stop <Check className="h-4 w-4" />
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


