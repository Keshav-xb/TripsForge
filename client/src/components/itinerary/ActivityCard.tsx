import { useState } from "react";
import { ArrowDown, ArrowUp, Heart, PencilLine, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import { getCategoryVisual } from "@/lib/destinationFormat";
import type { Activity } from "@/lib/tripData";

export function ActivityCard({
  activity,
  routeLeg,
  currency,
  selected,
  saved,
  onSelect,
  onShowOnMap,
  onShowDriverCard,
  onSave,
  onReplace,
  dayIndex,
  days,
  activityIndex,
  activityCount,
  onMoveUp,
  onMoveDown,
  onRemove,
  onMoveDay,
}: {
  activity: Activity;
  routeLeg?: { distanceKm: number; durationMinutes: number; duration: string };
  currency: string;
  selected: boolean;
  saved: boolean;
  onSelect: () => void;
  onShowOnMap: () => void;
  onShowDriverCard?: () => void;
  onSave: () => void;
  onReplace: () => void;
  dayIndex: number;
  days: Array<{ day: number; title: string; index: number }>;
  activityIndex: number;
  activityCount: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  onMoveDay: (target: number) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const visual = getCategoryVisual(activity.category);
  const hasPhoto = Boolean(activity.image && !imageFailed);
  const howToReach = routeLeg
    ? `${routeLeg.distanceKm} km · ${routeLeg.duration} drive from previous`
    : activity.distance && activity.distance !== "Not calculated"
      ? activity.travelTime
        ? `${activity.distance} · ${activity.travelTime}`
        : activity.distance
      : null;

  return (
    <article
      onClick={onSelect}
      className={`cursor-pointer rounded-lg border p-4 transition-colors ${
        selected
          ? "border-[#17312b] bg-[#fdfcf9]"
          : "border-[#202b28]/12 bg-[#fdfcf9] hover:border-[#202b28]/28"
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        {activity.kind !== "meal_break" && (
          <div className={`h-36 w-full shrink-0 overflow-hidden rounded-md sm:h-24 sm:w-28 ${visual.bg}`}>
            {hasPhoto ? (
              <img
                src={activity.image}
                alt={activity.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className={`flex h-full flex-col justify-between p-2.5 ${visual.text}`}>
                <span className="text-[10px] font-semibold uppercase tracking-[.1em] opacity-80">
                  {activity.category}
                </span>
                <span className="line-clamp-2 font-display text-sm leading-tight">
                  {activity.title}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#52645b]">
                <span className="font-semibold tabular-nums text-[#202b28]">
                  {activity.time || "Unscheduled"}
                </span>
                <span>·</span>
                <span>{activity.duration}</span>
                <span>·</span>
                <span>{activity.category}</span>
              </div>
              <h4 className="mt-1 font-display text-xl leading-snug tracking-[-.025em] text-[#202b28]">
                {activity.title}
              </h4>
            </div>
            {activity.cost > 0 && (
              <span className="shrink-0 rounded-md bg-[#efeee8] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#202b28]">
                {formatCurrency(activity.cost, currency)}
              </span>
            )}
          </div>

          <p className="mt-1.5 text-sm leading-6 text-[#52645b]">
            {activity.description}
          </p>

          {(activity.address || howToReach || activity.openingHours) && (
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#66766e]">
              {howToReach && <span className="font-medium text-[#17312b]">{howToReach}</span>}
              {activity.address && <span className="truncate">{activity.address}</span>}
              {activity.openingHours && <span>Hours: {activity.openingHours}</span>}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#202b28]/10 pt-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
              {activity.location && (
                <button
                  type="button"
                  onClick={event => {
                    event.stopPropagation();
                    onShowOnMap();
                  }}
                  className="text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 hover:decoration-[#17312b]"
                >
                  Show on map
                </button>
              )}
              {onShowDriverCard && activity.kind !== "meal_break" && (activity.location || activity.localName || activity.address) && (
                <button
                  type="button"
                  onClick={event => {
                    event.stopPropagation();
                    onShowDriverCard();
                  }}
                  className="text-[#52645b] underline decoration-[#202b28]/25 underline-offset-4 hover:text-[#17312b]"
                >
                  Driver card
                </button>
              )}
              {activity.website && (
                <a
                  href={activity.website}
                  target="_blank"
                  rel="noreferrer"
                  onClick={event => event.stopPropagation()}
                  className="text-[#52645b] underline decoration-[#202b28]/25 underline-offset-4 hover:text-[#202b28]"
                >
                  Website
                </a>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={event => {
                  event.stopPropagation();
                  onSave();
                }}
                className={`grid h-8 w-8 place-items-center rounded-md border transition-colors ${
                  saved
                    ? "border-[#17312b] bg-[#17312b] text-[#faf9f6]"
                    : "border-[#202b28]/15 bg-[#faf9f6] text-[#52645b] hover:text-[#17312b]"
                }`}
                aria-label="Save stop"
              >
                <Heart className={`h-3.5 w-3.5 ${saved ? "fill-current" : ""}`} />
              </button>
              <button
                type="button"
                onClick={event => {
                  event.stopPropagation();
                  onReplace();
                }}
                className="grid h-8 w-8 place-items-center rounded-md border border-[#202b28]/15 bg-[#faf9f6] text-[#52645b] hover:text-[#17312b]"
                aria-label="Replace stop"
              >
                <PencilLine className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={activityIndex === 0}
                onClick={event => {
                  event.stopPropagation();
                  onMoveUp();
                }}
                className="grid h-8 w-8 place-items-center rounded-md border border-[#202b28]/15 bg-[#faf9f6] text-[#52645b] disabled:opacity-30"
                aria-label="Move stop earlier"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={activityIndex >= activityCount - 1}
                onClick={event => {
                  event.stopPropagation();
                  onMoveDown();
                }}
                className="grid h-8 w-8 place-items-center rounded-md border border-[#202b28]/15 bg-[#faf9f6] text-[#52645b] disabled:opacity-30"
                aria-label="Move stop later"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              {days.length > 1 && (
                <select
                  aria-label="Move stop to another day"
                  value={dayIndex}
                  onClick={event => event.stopPropagation()}
                  onChange={event => {
                    event.stopPropagation();
                    onMoveDay(Number(event.target.value));
                  }}
                  className="h-8 rounded-md border border-[#202b28]/15 bg-[#faf9f6] px-2 text-xs font-medium text-[#52645b]"
                >
                  {days.map(option => (
                    <option key={option.index} value={option.index}>
                      Day {option.day}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={event => {
                  event.stopPropagation();
                  onRemove();
                }}
                className="grid h-8 w-8 place-items-center rounded-md border border-[#9f3a2b]/25 bg-[#faf9f6] text-[#9f3a2b] hover:bg-[#f9ecea]"
                aria-label="Remove stop"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

