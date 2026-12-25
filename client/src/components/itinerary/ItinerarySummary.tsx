import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Download, Heart, MapPin, Share2, Sparkles, WalletCards } from "lucide-react";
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
          <p className="atlas-label text-[#52645b]">Nearby alternatives</p>
          <DialogTitle className="font-display text-2xl tracking-[-.04em] sm:text-3xl">
            Replace with a real nearby place.
          </DialogTitle>
          <DialogDescription className="leading-6 text-[#52645b]">
            Swap <strong className="text-[#202b28]">{target?.title}</strong> with a verified place discovered via OpenStreetMap. Ticket prices are not inferred.
          </DialogDescription>
        </DialogHeader>

        {!coords ? (
          <div className="rounded-md border border-[#202b28]/14 bg-[#fdfcf9] p-4 text-sm text-[#52645b]">
            This stop does not have map coordinates yet. Use Nearby Discovery below the itinerary to pick a replacement.
          </div>
        ) : nearby.isLoading ? (
          <div className="rounded-md border border-[#202b28]/14 bg-[#fdfcf9] p-6 text-center text-sm text-[#52645b]">
            Searching nearby {category} places…
          </div>
        ) : nearby.isError ? (
          <div role="alert" className="rounded-md border border-[#9f3a2b]/25 bg-[#f9ecea]/60 p-4 text-sm text-[#9f3a2b]">
            <p className="font-semibold">Nearby search is temporarily unavailable.</p>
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
            No other nearby {category} places were found within 10 km. Try adding a stop from Nearby Discovery below.
          </div>
        ) : (
          <div className="grid max-h-[42vh] gap-2 overflow-y-auto pr-1" role="listbox" aria-label="Nearby replacement places">
            {alternatives.map(place => {
              const active = selectedId === place.id;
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
                  {place.image ? (
                    <img
                      src={place.image}
                      alt={place.name}
                      loading="lazy"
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
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#52645b]">
                      <span className="capitalize">{place.kind?.replaceAll("_", " ") || place.category}</span>
                      <span>·</span>
                      <span>Price unavailable</span>
                      {place.openingHours && (
                        <>
                          <span>·</span>
                          <span className="truncate">{place.openingHours}</span>
                        </>
                      )}
                    </div>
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
            Use selected stop <Sparkles className="h-4 w-4" />
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

