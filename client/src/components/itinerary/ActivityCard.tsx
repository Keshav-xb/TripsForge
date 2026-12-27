import { useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ExternalLink,
  Heart,
  Languages,
  MapPin,
  MoreHorizontal,
  PencilLine,
  Trash2,
  X,
} from "lucide-react";
import { sanitizeDisplayAddress } from "@/lib/bookingPartners";
import { formatCurrency } from "@/lib/currency";
import { getCategoryVisual } from "@/lib/destinationFormat";
import { formatOpeningHoursShort, summarizeForTravel } from "@/lib/placeBrief";
import type { Activity } from "@/lib/tripData";

export type SwapIntent = "cheaper" | "quieter" | "closer";

function buildMapsCheckUrl(activity: Activity, destinationCity?: string): string {
  const queryParts = [activity.title, activity.address || destinationCity || ""].filter(Boolean);
  if (queryParts.length) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryParts.join(", "))}`;
  }
  if (activity.location) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${activity.location.lat},${activity.location.lng}`)}`;
  }
  return "https://www.google.com/maps";
}

/**
 * Calm, high-legibility editorial timeline stop.
 * Uses readable 15px copy, minimal icons, clean text rows, and a single
 * overflow sheet for editing actions instead of 3 stacked button rows.
 */
export function ActivityCard({
  activity,
  destinationCity,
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
  onQuickSwap,
  swapping,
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
  destinationCity?: string;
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
  onQuickSwap?: (intent: SwapIntent) => void;
  swapping?: boolean;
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);

  const visual = getCategoryVisual(activity.category);
  const isBreak = activity.kind === "meal_break";
  const hasPhoto = Boolean(activity.image && !imageFailed && !isBreak);
  const summary = summarizeForTravel(activity.description, 170, destinationCity);
  const hoursShort = formatOpeningHoursShort(activity.openingHours);
  const cleanAddress = sanitizeDisplayAddress(activity.address);
  const mapsCheckUrl = buildMapsCheckUrl(activity, destinationCity);

  const howToReach = routeLeg
    ? `${routeLeg.distanceKm} km · ${routeLeg.duration} drive from previous`
    : activity.distance && activity.distance !== "Not calculated"
      ? activity.travelTime
        ? `${activity.distance} · ${activity.travelTime}`
        : activity.distance
      : "";

  const closeMenu = () => setMenuOpen(false);

  return (
    <article
      onClick={onSelect}
      className={`group relative cursor-pointer pb-8 pl-9 sm:pl-11 ${
        activityIndex < activityCount - 1
          ? "border-l border-[#202b28]/16"
          : "border-l border-transparent"
      }`}
    >
      {/* Timeline number node */}
      <span
        aria-hidden="true"
        className={`absolute -left-[14px] top-0.5 grid h-7 w-7 place-items-center rounded-full text-xs font-bold tabular-nums ${
          selected
            ? "bg-[#17312b] text-[#faf9f6] ring-4 ring-[#17312b]/12"
            : isBreak
              ? "border border-[#202b28]/20 bg-[#efeee8] text-[#52645b]"
              : "border border-[#17312b]/35 bg-[#faf9f6] text-[#17312b]"
        }`}
      >
        {activityIndex + 1}
      </span>

      {/* Top meta line — clean, high contrast, easy to read on mobile */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-[#52645b]">
          <strong className="font-semibold tabular-nums text-[#17312b]">
            {activity.time || "Unscheduled"}
          </strong>
          <span className="mx-2 text-[#202b28]/25">·</span>
          <span>{activity.duration}</span>
          {!isBreak && (
            <>
              <span className="mx-2 text-[#202b28]/25">·</span>
              <span className="text-[#40534b]">{activity.category}</span>
            </>
          )}
        </p>

        {activity.cost > 0 && (
          <span className="text-[13px] font-semibold tabular-nums text-[#17312b]">
            {formatCurrency(activity.cost, currency)}
          </span>
        )}
      </div>

      {/* Lunch break — ultra-clean prompt with one direct action */}
      {isBreak ? (
        <div className="mt-2.5 border-b border-[#202b28]/12 pb-6">
          <h4 className="font-display text-2xl tracking-[-.025em] text-[#17312b]">
            {activity.title}
          </h4>
          <p className="mt-1.5 text-[15px] leading-6 text-[#40534b]">
            Pause to eat nearby before your next stop.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {onFindFoodNearby && (
              <button
                type="button"
                onClick={event => {
                  event.stopPropagation();
                  onFindFoodNearby();
                }}
                className="inline-flex h-10 items-center rounded-full bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#24483f]"
              >
                Compare restaurants nearby
              </button>
            )}
            <button
              type="button"
              onClick={event => {
                event.stopPropagation();
                setMenuOpen(true);
              }}
              aria-label="More options for lunch break"
              className="grid h-10 w-10 place-items-center rounded-full border border-[#202b28]/16 bg-[#fdfcf9] text-[#40534b] hover:border-[#17312b]"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 border-b border-[#202b28]/12 pb-6">
          {/* Photo + details */}
          <div className="flex flex-col gap-4 sm:flex-row">
            {hasPhoto ? (
              <div className={`relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl sm:h-32 sm:w-44 sm:aspect-auto ${visual.bg}`}>
                <img
                  src={activity.image}
                  alt={activity.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
            ) : null}

            <div className="min-w-0 flex-1">
              <h4 className="font-display text-[26px] leading-[1.12] tracking-[-.03em] text-[#17312b]">
                {activity.title}
              </h4>

              {summary && (
                <p className="mt-2 text-[15px] leading-6 text-[#3f5249]">
                  {summary}
                </p>
              )}

              {(howToReach || hoursShort || cleanAddress) && (
                <dl className="mt-3.5 space-y-1.5 text-[13px] leading-5">
                  {howToReach && (
                    <div className="flex gap-2.5">
                      <dt className="w-[74px] shrink-0 font-semibold text-[#66766e]">Get there</dt>
                      <dd className="min-w-0 font-medium text-[#17312b]">{howToReach}</dd>
                    </div>
                  )}
                  {hoursShort && (
                    <div className="flex gap-2.5">
                      <dt className="w-[74px] shrink-0 font-semibold text-[#66766e]">Hours</dt>
                      <dd className="min-w-0 text-[#202b28]">{hoursShort}</dd>
                    </div>
                  )}
                  {cleanAddress && (
                    <div className="flex gap-2.5">
                      <dt className="w-[74px] shrink-0 font-semibold text-[#66766e]">Address</dt>
                      <dd className="min-w-0 truncate text-[#40534b]">{cleanAddress}</dd>
                    </div>
                  )}
                </dl>
              )}
            </div>
          </div>

          {/* Single calm action row — one-tap Swap, Route, Check on Maps */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {activity.location && (
              <button
                type="button"
                onClick={event => {
                  event.stopPropagation();
                  if (onOpenDirections) onOpenDirections();
                  else onShowOnMap();
                }}
                className="inline-flex h-9 items-center rounded-md bg-[#202b28] px-4 text-xs font-semibold text-[#faf9f6] transition-colors hover:bg-[#31423e]"
              >
                Route
              </button>
            )}
            <button
              type="button"
              onClick={event => {
                event.stopPropagation();
                if (onQuickSwap) setSwapOpen(open => !open);
                else onReplace();
              }}
              aria-expanded={swapOpen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3.5 text-xs font-semibold transition-colors ${
                swapOpen
                  ? "border-[#202b28] bg-[#f3f1ec] text-[#202b28]"
                  : "border-[#202b28]/16 bg-[#fdfcf9] text-[#202b28] hover:border-[#202b28]"
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#52645b]" strokeWidth={1.5} />
              {swapping ? "Swapping…" : "Swap"}
            </button>
            {onFindFoodNearby && activity.location && (
              <button
                type="button"
                onClick={event => {
                  event.stopPropagation();
                  onFindFoodNearby();
                }}
                className="inline-flex h-9 items-center rounded-md border border-[#202b28]/16 bg-[#fdfcf9] px-3.5 text-xs font-semibold text-[#202b28] transition-colors hover:border-[#202b28]"
              >
                Eat nearby
              </button>
            )}
            <a
              href={mapsCheckUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={event => event.stopPropagation()}
              className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#52645b] transition-colors hover:text-[#202b28]"
            >
              Check on Maps
              <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
            </a>
            <button
              type="button"
              onClick={event => {
                event.stopPropagation();
                setMenuOpen(true);
              }}
              aria-label={`More actions for ${activity.title}`}
              className="ml-auto grid h-9 w-9 place-items-center rounded-md border border-[#202b28]/16 bg-[#fdfcf9] text-[#40534b] transition-colors hover:border-[#202b28] hover:text-[#202b28]"
            >
              <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          {swapOpen && onQuickSwap && (
            <div
              onClick={event => event.stopPropagation()}
              className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-[#202b28]/12 bg-[#f3f1ec] px-3 py-2.5"
              role="group"
              aria-label={`Quick swap options for ${activity.title}`}
            >
              <span className="text-xs font-medium text-[#52645b]">Swap for:</span>
              {([
                ["cheaper", "Cheaper"],
                ["quieter", "Quieter"],
                ["closer", "Closer"],
              ] as const).map(([intent, label]) => (
                <button
                  key={intent}
                  type="button"
                  disabled={swapping}
                  onClick={() => {
                    setSwapOpen(false);
                    onQuickSwap(intent);
                  }}
                  className="rounded-md border border-[#202b28]/18 bg-[#faf9f6] px-2.5 py-1 text-xs font-semibold text-[#202b28] transition-colors hover:border-[#202b28] disabled:opacity-50"
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setSwapOpen(false);
                  onReplace();
                }}
                className="ml-auto text-xs font-medium text-[#52645b] underline underline-offset-4 hover:text-[#202b28]"
              >
                Browse all
              </button>
            </div>
          )}
        </div>
      )}

      {/* Clean TripsForge action sheet for secondary stop actions */}
      {menuOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[1750] flex items-end justify-center bg-[#0c211d]/55 p-0 sm:items-center sm:p-4"
            role="presentation"
            onClick={event => {
              event.stopPropagation();
              closeMenu();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Actions for ${activity.title}`}
              onClick={event => event.stopPropagation()}
              className="w-full max-w-sm overflow-hidden rounded-t-2xl border border-[#202b28]/16 bg-[#faf9f6] text-[#202b28] shadow-sm sm:rounded-xl"
            >
              <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#202b28]/15 sm:hidden" />
              <div className="flex items-center justify-between gap-3 border-b border-[#202b28]/10 px-5 py-4">
                <h3 className="truncate font-display text-xl text-[#17312b]">{activity.title}</h3>
                <button
                  type="button"
                  onClick={closeMenu}
                  aria-label="Close actions"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#202b28]/12 text-[#52645b]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="divide-y divide-[#202b28]/8 p-2">
                <button
                  type="button"
                  onClick={() => {
                    onSave();
                    closeMenu();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-[#efeee8]"
                >
                  <Heart className={`h-4 w-4 ${saved ? "fill-current text-[#17312b]" : "text-[#52645b]"}`} />
                  {saved ? "Remove from saved" : "Save stop"}
                </button>

                {activity.location && (
                  <button
                    type="button"
                    onClick={() => {
                      onShowOnMap();
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-[#efeee8]"
                  >
                    <MapPin className="h-4 w-4 text-[#52645b]" />
                    Pin on itinerary map
                  </button>
                )}

                {onShowDriverCard && (activity.location || activity.localName || cleanAddress) && (
                  <button
                    type="button"
                    onClick={() => {
                      onShowDriverCard();
                      closeMenu();
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-[#efeee8]"
                  >
                    <Languages className="h-4 w-4 text-[#52645b]" />
                    Show to driver card
                  </button>
                )}

                {activity.website && (
                  <a
                    href={activity.website}
                    target="_blank"
                    rel="noreferrer"
                    onClick={closeMenu}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-[#efeee8]"
                  >
                    <ExternalLink className="h-4 w-4 text-[#52645b]" />
                    Official website
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onReplace();
                    closeMenu();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-[#efeee8]"
                >
                  <PencilLine className="h-4 w-4 text-[#52645b]" />
                  Replace this stop
                </button>

                <button
                  type="button"
                  disabled={activityIndex === 0}
                  onClick={() => {
                    onMoveUp();
                    closeMenu();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-[#efeee8] disabled:opacity-35"
                >
                  <ArrowUp className="h-4 w-4 text-[#52645b]" />
                  Move earlier
                </button>

                <button
                  type="button"
                  disabled={activityIndex >= activityCount - 1}
                  onClick={() => {
                    onMoveDown();
                    closeMenu();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-[#efeee8] disabled:opacity-35"
                >
                  <ArrowDown className="h-4 w-4 text-[#52645b]" />
                  Move later
                </button>

                {days.length > 1 && (
                  <div className="px-4 py-3">
                    <p className="mb-2 text-xs font-semibold text-[#66766e]">Move to another day</p>
                    <div className="flex flex-wrap gap-2">
                      {days.map(option => (
                        <button
                          key={option.index}
                          type="button"
                          onClick={() => {
                            onMoveDay(option.index);
                            closeMenu();
                          }}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                            option.index === dayIndex
                              ? "bg-[#17312b] text-[#faf9f6]"
                              : "bg-[#efeee8] text-[#17312b] hover:bg-[#e1ded3]"
                          }`}
                        >
                          Day {option.day}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onRemove();
                    closeMenu();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-[#9f3a2b] hover:bg-[#f9ecea]"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove from Day {days[dayIndex]?.day ?? 1}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </article>
  );
}
