import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Clock3,
  Compass,
  ExternalLink,
  Heart,
  Languages,
  MapPin,
  Navigation,
  PencilLine,
  Trash2,
  Utensils,
} from "lucide-react";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import { formatCurrency } from "@/lib/currency";
import { getCategoryVisual } from "@/lib/destinationFormat";
import {
  formatOpeningHoursShort,
  getActivityHighlight,
  summarizeForTravel,
} from "@/lib/placeBrief";
import type { Activity } from "@/lib/tripData";

export function ActivityCard({
  activity,
  routeLeg,
  currency,
  selected,
  saved,
  onSelect,
  onShowOnMap,
  onOpenDirections,
  onShowDriverCard,
  onFindFoodNearby,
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
  onOpenDirections?: () => void;
  onShowDriverCard?: () => void;
  onFindFoodNearby?: () => void;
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
  const isBreak = activity.kind === "meal_break";
  const hasPhoto = Boolean(activity.image && !imageFailed && !isBreak);
  const summary = summarizeForTravel(activity.description, isBreak ? 110 : 155);
  const highlight = isBreak ? "" : getActivityHighlight(activity.category, activity.kind);
  const hoursShort = formatOpeningHoursShort(activity.openingHours);

  const howToReach = routeLeg
    ? `${routeLeg.distanceKm} km · ${routeLeg.duration} drive from previous`
    : activity.distance && activity.distance !== "Not calculated"
      ? activity.travelTime
        ? `${activity.distance} · ${activity.travelTime}`
        : activity.distance
      : "";

  return (
    <article
      onClick={onSelect}
      className={`group relative cursor-pointer pb-7 pl-9 transition-colors sm:pl-11 ${
        activityIndex < activityCount - 1 ? "border-l border-[#202b28]/14" : "border-l border-transparent"
      }`}
    >
      {/* Timeline node */}
      <span
        aria-hidden="true"
        className={`absolute -left-[13px] top-0.5 grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold tabular-nums transition-colors ${
          selected
            ? "bg-[#17312b] text-[#faf9f6] ring-4 ring-[#17312b]/12"
            : isBreak
              ? "border border-[#202b28]/18 bg-[#efeee8] text-[#52645b]"
              : "border border-[#17312b]/28 bg-[#faf9f6] text-[#17312b]"
        }`}
      >
        {activityIndex + 1}
      </span>

      {/* Time + category header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#52645b]">
          <span className="font-semibold tabular-nums text-[#17312b]">
            {activity.time || "Unscheduled"}
          </span>
          <span aria-hidden="true" className="text-[#202b28]/25">·</span>
          <span>{activity.duration}</span>
          <span aria-hidden="true" className="text-[#202b28]/25">·</span>
          <span className="font-medium text-[#40534b]">{activity.category}</span>
        </div>

        {activity.cost > 0 && (
          <span className="rounded-full bg-[#efeee8] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#17312b]">
            {formatCurrency(activity.cost, currency)}
          </span>
        )}
      </div>

      {/* Main open layout — photo + concise briefing */}
      <div className="mt-2.5 flex flex-col gap-4 sm:flex-row">
        {!isBreak && (
          <div className={`relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl sm:h-28 sm:w-40 sm:aspect-auto ${visual.bg}`}>
            {hasPhoto ? (
              <img
                src={activity.image}
                alt={activity.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            ) : (
              <div className={`flex h-full flex-col justify-between p-3 ${visual.text}`}>
                <span className="text-[10px] font-semibold uppercase tracking-[.08em] opacity-75">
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
          <h4 className="font-display text-2xl leading-[1.15] tracking-[-.03em] text-[#17312b]">
            {activity.title}
          </h4>

          {summary && (
            <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-[#40534b]">
              {summary}
            </p>
          )}

          {/* Structured micro-briefing */}
          {!isBreak && (
            <dl className="mt-3 space-y-1.5 text-xs text-[#52645b]">
              {highlight && (
                <div className="flex items-start gap-2">
                  <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#17312b]" />
                  <dd className="leading-5">
                    <span className="font-semibold text-[#202b28]">What to do:</span> {highlight}
                  </dd>
                </div>
              )}
              {howToReach && (
                <div className="flex items-start gap-2">
                  <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#17312b]" />
                  <dd className="leading-5">
                    <span className="font-semibold text-[#202b28]">Getting here:</span> {howToReach}
                  </dd>
                </div>
              )}
              {hoursShort && (
                <div className="flex items-start gap-2">
                  <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#17312b]" />
                  <dd className="leading-5">
                    <span className="font-semibold text-[#202b28]">Hours:</span> {hoursShort}
                  </dd>
                </div>
              )}
              {activity.address && (
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#66766e]" />
                  <dd className="truncate leading-5 text-[#66766e]">{activity.address}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </div>

      {/* Calm, unboxed action bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#202b28]/10 pb-5">
        <div className="flex flex-wrap items-center gap-2">
          {!isBreak && activity.location && (
            <button
              type="button"
              onClick={event => {
                event.stopPropagation();
                if (onOpenDirections) onOpenDirections();
                else onShowOnMap();
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#17312b] px-3.5 text-xs font-semibold text-[#faf9f6] transition-colors hover:bg-[#24483f]"
            >
              <Navigation className="h-3 w-3" /> Route
            </button>
          )}
          {!isBreak && onShowDriverCard && (activity.location || activity.localName || activity.address) && (
            <button
              type="button"
              onClick={event => {
                event.stopPropagation();
                onShowDriverCard();
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#efeee8] px-3 text-xs font-semibold text-[#17312b] transition-colors hover:bg-[#e4e1d7]"
            >
              <Languages className="h-3 w-3" /> Driver card
            </button>
          )}
          {!isBreak && onFindFoodNearby && activity.location && (
            <button
              type="button"
              onClick={event => {
                event.stopPropagation();
                onFindFoodNearby();
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#efeee8] px-3 text-xs font-semibold text-[#17312b] transition-colors hover:bg-[#e4e1d7]"
            >
              <Utensils className="h-3 w-3" /> Eat nearby
            </button>
          )}
          {activity.location && (
            <button
              type="button"
              onClick={event => {
                event.stopPropagation();
                onShowOnMap();
              }}
              className="inline-flex h-8 items-center gap-1 px-1.5 text-xs font-medium text-[#52645b] hover:text-[#17312b]"
            >
              <MapPin className="h-3 w-3" /> Pin
            </button>
          )}
          {activity.website && (
            <a
              href={activity.website}
              target="_blank"
              rel="noreferrer"
              onClick={event => event.stopPropagation()}
              className="inline-flex h-8 items-center gap-1 px-1.5 text-xs font-medium text-[#52645b] hover:text-[#17312b]"
            >
              <ExternalLink className="h-3 w-3" /> Site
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
            className={`grid h-8 w-8 place-items-center rounded-lg transition-colors ${
              saved
                ? "bg-[#17312b] text-[#faf9f6]"
                : "text-[#52645b] hover:bg-[#efeee8] hover:text-[#17312b]"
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
            className="grid h-8 w-8 place-items-center rounded-lg text-[#52645b] hover:bg-[#efeee8] hover:text-[#17312b]"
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
            className="grid h-8 w-8 place-items-center rounded-lg text-[#52645b] hover:bg-[#efeee8] disabled:opacity-30"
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
            className="grid h-8 w-8 place-items-center rounded-lg text-[#52645b] hover:bg-[#efeee8] disabled:opacity-30"
            aria-label="Move stop later"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          {days.length > 1 && (
            <TripsForgePicker
              compact
              title="Move stop to day"
              ariaLabel="Move stop to another day"
              value={String(dayIndex)}
              options={days.map(option => ({
                value: String(option.index),
                label: `Day ${option.day}`,
                hint: option.title,
              }))}
              onChange={val => onMoveDay(Number(val))}
            />
          )}
          <button
            type="button"
            onClick={event => {
              event.stopPropagation();
              onRemove();
            }}
            className="grid h-8 w-8 place-items-center rounded-lg text-[#9f3a2b] hover:bg-[#f9ecea]"
            aria-label="Remove stop"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
