import { ArrowDown, ArrowUp, Heart, PencilLine, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import type { Activity } from "@/lib/tripData";

const CATEGORY_HUES: Record<string, string> = {
  Food: "bg-[#fff0db] text-[#b34a15]",
  History: "bg-[#eee6dc] text-[#795a3e]",
  Architecture: "bg-[#e7edf6] text-[#38557c]",
  Photography: "bg-[#eee3f5] text-[#72498a]",
  Culture: "bg-[#e7f0e6] text-[#3f7248]",
  Nature: "bg-[#e0efe4] text-[#357044]",
  Adventure: "bg-[#e4edf6] text-[#365f83]",
  Beaches: "bg-[#dff2f0] text-[#28726e]",
  Shopping: "bg-[#f8e4ea] text-[#9c4961]",
  Nightlife: "bg-[#eee4fa] text-[#6c4d92]",
  Family: "bg-[#fff0d9] text-[#945d15]",
  "Local pick": "bg-[#f2eddf] text-[#6e6958]",
};

export function ActivityCard({
  activity,
  routeLeg,
  currency,
  selected,
  saved,
  onSelect,
  onShowOnMap,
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
  return (
    <div
      onClick={onSelect}
      className={`grid cursor-pointer gap-3 py-4 transition-colors sm:grid-cols-[52px_1fr_auto] ${
        selected ? "rounded-xl bg-[#f4f0e6] px-3 sm:px-4" : "px-1 sm:px-2"
      }`}
    >
      <span className="font-mono text-xs font-bold text-[#68837c] sm:pt-1">
        {activity.time || "Time set later"}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-bold">{activity.title}</p>
          <span
            className={`rounded-full px-2 py-1 text-[10px] font-black ${
              CATEGORY_HUES[activity.category] ?? CATEGORY_HUES["Local pick"]
            }`}
          >
            {activity.category}
          </span>
        </div>
        <div className="mt-2 flex min-w-0 flex-col gap-3 sm:flex-row">
          {activity.image && (
            <img
              src={activity.image}
              alt={`${activity.title} photo`}
              loading="lazy"
              className="h-36 w-full max-w-[220px] shrink-0 rounded-lg object-cover sm:h-20 sm:w-28"
            />
          )}
          <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
            <p className="break-words text-sm leading-6 text-[#627d75] [overflow-wrap:anywhere]">
              {activity.description}
            </p>
            {activity.address && (
              <p className="mt-1 text-xs text-[#71857e]">{activity.address}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-[#69827c]">
              <span>{activity.duration}</span>
              <span>•</span>
              {routeLeg ? (
                <span>
                  {routeLeg.distanceKm} km road · {routeLeg.duration}
                </span>
              ) : (
                <span>
                  {activity.distance === "Not calculated"
                    ? "Distance not calculated"
                    : activity.distance.startsWith("~")
                      ? `${activity.distance} straight-line estimate`
                      : `${activity.distance} from last stop`}
                </span>
              )}
              {!routeLeg && activity.travelTime && (
                <>
                  <span>•</span>
                  <span>{activity.travelTime}</span>
                </>
              )}
              {activity.openingHours && <span>• {activity.openingHours}</span>}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold">
              <button
                type="button"
                onClick={event => {
                  event.stopPropagation();
                  onShowOnMap();
                }}
                className="text-[#52645b] underline underline-offset-2"
              >
                Show on TripsForge map
              </button>
              {activity.website && (
                <a
                  href={activity.website}
                  target="_blank"
                  rel="noreferrer"
                  onClick={event => event.stopPropagation()}
                  className="text-[#45645b] underline underline-offset-2"
                >
                  Official site
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-start justify-between gap-2 sm:flex-col sm:items-end">
        <p className="max-w-[120px] rounded-full bg-[#f4f0e6] px-2.5 py-1 text-center text-[11px] font-semibold leading-4 text-[#71857e]">
          {activity.cost > 0 ? formatCurrency(activity.cost, currency) : "Price unavailable"}
        </p>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={event => {
              event.stopPropagation();
              onSave();
            }}
            className={`grid h-8 w-8 place-items-center rounded-full border transition-colors ${
              saved
                ? "border-[#556b60] bg-[#17312b] text-white"
                : "border-[#123a35]/12 bg-white text-[#53716a] hover:text-[#17312b]"
            }`}
            aria-label="Save activity"
          >
            <Heart className={`h-3.5 w-3.5 ${saved ? "fill-current" : ""}`} />
          </button>
          <button
            type="button"
            onClick={event => {
              event.stopPropagation();
              onReplace();
            }}
            className="grid h-8 w-8 place-items-center rounded-full border border-[#123a35]/12 bg-white text-[#53716a] hover:text-[#17312b]"
            aria-label="Replace activity"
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
            className="grid h-8 w-8 place-items-center rounded-full border border-[#123a35]/12 bg-white text-[#53716a] disabled:opacity-30"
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
            className="grid h-8 w-8 place-items-center rounded-full border border-[#123a35]/12 bg-white text-[#53716a] disabled:opacity-30"
            aria-label="Move stop later"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <select
            aria-label="Move stop to another day"
            value={dayIndex}
            onClick={event => event.stopPropagation()}
            onChange={event => {
              event.stopPropagation();
              onMoveDay(Number(event.target.value));
            }}
            className="h-8 max-w-[105px] rounded-full border border-[#123a35]/12 bg-white px-2 text-[10px] font-semibold text-[#53716a]"
          >
            {days.map(option => (
              <option key={option.index} value={option.index}>
                Day {option.day}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={event => {
              event.stopPropagation();
              onRemove();
            }}
            className="grid h-8 w-8 place-items-center rounded-full border border-red-200 bg-white text-red-600"
            aria-label="Remove stop"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
