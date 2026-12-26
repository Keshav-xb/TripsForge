import { useMemo, useState } from "react";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import { Link } from "wouter";
import {
  AlertTriangle,
  ArrowUpRight,
  BedDouble,
  Clock,
  Compass,
  MapPin,
  StickyNote,
  TrainFront,
  Utensils,
} from "lucide-react";
import {
  TIMEZONE_OFFSETS,
  detectBrowserUtcOffset,
  extractIsoOffset,
  toLocalDateTimeInput,
  toOffsetIsoString,
  type JourneyHealthSummary,
  type NodeHealthStatus,
  type TimelineItemInput,
} from "@/lib/journeyHealth";

const typeIcon = (itemType: string) => {
  switch (itemType) {
    case "transport":
      return TrainFront;
    case "accommodation":
      return BedDouble;
    case "restaurant":
      return Utensils;
    case "note":
      return StickyNote;
    case "attraction":
    case "activity":
      return MapPin;
    default:
      return Compass;
  }
};

const statusNodeClasses: Record<NodeHealthStatus, string> = {
  clear: "border-[#202b28]/25 bg-[#fdfcf9] text-[#52645b]",
  needs_review: "border-[#9a6b2f] bg-[#fbf5eb] text-[#7a5322]",
  at_risk: "border-[#9a6b2f] bg-[#fbf5eb] text-[#7a5322]",
  disrupted: "border-[#9f3a2b] bg-[#f9ecea] text-[#9f3a2b]",
};

const toneDotClasses: Record<JourneyHealthSummary["tone"], string> = {
  calm: "bg-[#2f6b53]",
  caution: "bg-[#9a6b2f]",
  alert: "bg-[#9f3a2b]",
};

const statusBadge = (status: NodeHealthStatus) => {
  if (status === "disrupted") {
    return { label: "Unverified report", className: "bg-[#f9ecea] text-[#9f3a2b] border border-[#9f3a2b]/20" };
  }
  if (status === "at_risk") {
    return { label: "Possible conflict", className: "bg-[#fbf5eb] text-[#7a5322] border border-[#9a6b2f]/25" };
  }
  if (status === "needs_review") {
    return { label: "Needs review", className: "bg-[#efeee8] text-[#4b5b53] border border-[#202b28]/14" };
  }
  return null;
};

type Props = {
  health: JourneyHealthSummary;
  transportSearchHref: string;
  onReportItem: (item: TimelineItemInput) => void;
  onSaveSchedule?: (itemId: string, startsAt: string | null, endsAt: string | null) => Promise<boolean>;
  savingScheduleItemId?: string | null;
  onUpdateDisruptionStatus?: (disruptionId: string, status: "resolved" | "dismissed") => Promise<void>;
  updatingDisruptionId?: string | null;
  loading?: boolean;
};

export default function JourneyTimeline({
  health,
  transportSearchHref,
  onReportItem,
  onSaveSchedule,
  savingScheduleItemId = null,
  onUpdateDisruptionStatus,
  updatingDisruptionId = null,
  loading = false,
}: Props) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [startInput, setStartInput] = useState("");
  const [endInput, setEndInput] = useState("");
  const [offsetInput, setOffsetInput] = useState("+00:00");
  const [scheduleError, setScheduleError] = useState("");

  const browserOffset = useMemo(() => detectBrowserUtcOffset(), []);
  const offsetOptions = useMemo(() => {
    const entries = [...TIMEZONE_OFFSETS] as Array<[string, string]>;
    if (!entries.some(([code]) => code === browserOffset)) {
      entries.push([browserOffset, `UTC${browserOffset} (Local)`]);
    }
    if (offsetInput && !entries.some(([code]) => code === offsetInput)) {
      entries.push([offsetInput, `UTC${offsetInput}`]);
    }
    return entries;
  }, [browserOffset, offsetInput]);

  const openScheduleEditor = (item: TimelineItemInput) => {
    setEditingItemId(item.id);
    setStartInput(toLocalDateTimeInput(item.starts_at));
    setEndInput(toLocalDateTimeInput(item.ends_at));
    setOffsetInput(extractIsoOffset(item.starts_at) ?? extractIsoOffset(item.ends_at) ?? browserOffset);
    setScheduleError("");
  };

  const closeScheduleEditor = () => {
    setEditingItemId(null);
    setScheduleError("");
  };

  const handleSaveSchedule = async (itemId: string) => {
    if (!onSaveSchedule) return;
    setScheduleError("");

    if (!startInput.trim()) {
      setScheduleError("Choose a start date and time, or click Clear time.");
      return;
    }

    const startIso = toOffsetIsoString(startInput, offsetInput);
    if (!startIso) {
      setScheduleError("Enter a valid start time and timezone offset.");
      return;
    }

    let endIso: string | null = null;
    if (endInput.trim()) {
      endIso = toOffsetIsoString(endInput, offsetInput);
      if (!endIso) {
        setScheduleError("Enter a valid end time and timezone offset.");
        return;
      }
      if (new Date(endIso).getTime() < new Date(startIso).getTime()) {
        setScheduleError("End time must be after the start time.");
        return;
      }
    }

    const saved = await onSaveSchedule(itemId, startIso, endIso);
    if (saved) closeScheduleEditor();
  };

  const handleClearSchedule = async (itemId: string) => {
    if (!onSaveSchedule) return;
    setScheduleError("");
    const saved = await onSaveSchedule(itemId, null, null);
    if (saved) closeScheduleEditor();
  };

  return (
    <section className="border-b border-[#202b28]/14 py-7" aria-labelledby="journey-timeline-heading">
      <div className="rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="atlas-label flex items-center gap-2">
              <span className={`inline-block h-2 w-2 rounded-full ${toneDotClasses[health.tone]}`} aria-hidden="true" />
              Journey timeline
            </p>
            <h2 id="journey-timeline-heading" className="mt-2 font-display text-2xl tracking-[-.03em] text-[#202b28] sm:text-3xl">
              {loading ? "Checking saved itinerary…" : health.headline}
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-[#66766e]">
              Based on your saved itinerary and traveller reports — not live carrier feeds.
            </p>
          </div>

          <dl className="grid grid-cols-4 gap-4 border-t border-[#202b28]/10 pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#66766e]">Stops</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-[#202b28]">{health.totalItems}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#66766e]">Reports</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-[#202b28]">{health.openDisruptionCount}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#66766e]">At risk</dt>
              <dd className={`mt-1 text-lg font-semibold tabular-nums ${health.atRiskCount > 0 ? "text-[#7a5322]" : "text-[#202b28]"}`}>{health.atRiskCount}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#66766e]">Untimed</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-[#52645b]">{health.untimedCount}</dd>
            </div>
          </dl>
        </div>

        {health.tripWideDisruptions.length > 0 && (
          <div className="mt-5 divide-y divide-[#9a6b2f]/20 border-t border-[#9a6b2f]/25 pt-4">
            {health.tripWideDisruptions.map(disruption => {
              const isUpdating = updatingDisruptionId === disruption.id;
              return (
                <div key={disruption.id} className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9a6b2f]" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#202b28]">{disruption.summary}</p>
                      <p className="mt-0.5 text-xs text-[#66766e]">Trip-wide · Unverified traveller report</p>
                    </div>
                  </div>
                  {onUpdateDisruptionStatus && (
                    <div className="flex shrink-0 items-center gap-3 pl-7 sm:pl-0">
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => void onUpdateDisruptionStatus(disruption.id, "resolved")}
                        className="text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 transition-colors hover:decoration-[#17312b] disabled:opacity-45"
                      >
                        Mark resolved
                      </button>
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => void onUpdateDisruptionStatus(disruption.id, "dismissed")}
                        className="text-xs font-medium text-[#52645b] transition-colors hover:text-[#202b28] disabled:opacity-45"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {health.dayGroups.length === 0 ? (
        <p className="mt-6 text-sm text-[#52645b]">
          No itinerary stops were imported into this workspace yet. You can still log a trip-wide disruption below.
        </p>
      ) : (
        <div className="mt-7 space-y-8">
          {health.dayGroups.map(group => (
            <div key={group.key}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#202b28]/14 pb-2.5">
                <h3 className="font-display text-xl text-[#202b28]">{group.label}</h3>
                {group.dateLabel && (
                  <span className="text-xs font-medium text-[#66766e] tabular-nums">{group.dateLabel}</span>
                )}
              </div>

              <ol className="relative mt-5 space-y-0 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:w-px before:bg-[#202b28]/14">
                {group.nodes.map(node => {
                  const Icon = typeIcon(node.item.item_type);
                  const badge = statusBadge(node.status);
                  const showBackupLink =
                    node.item.item_type === "transport" &&
                    (node.status === "disrupted" || node.status === "at_risk");
                  const isEditing = editingItemId === node.item.id;
                  const isSavingSchedule = savingScheduleItemId === node.item.id;

                  return (
                    <li key={node.item.id} className="relative pb-6 pl-11 last:pb-1">
                      <span
                        className={`absolute left-0 top-0.5 grid h-8 w-8 place-items-center rounded-full border ${statusNodeClasses[node.status]}`}
                        aria-hidden="true"
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>

                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-[#52645b]">
                              <Clock className="h-3 w-3 text-[#66766e]" />
                              {node.timeLabel}
                            </span>
                            {badge && (
                              <span className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}>
                                {badge.label}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-base font-semibold text-[#202b28]">{node.item.title}</p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-3">
                          {showBackupLink && (
                            <Link
                              href={transportSearchHref}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/35 underline-offset-4 hover:decoration-[#17312b]"
                            >
                              Find backup <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          )}
                          {onSaveSchedule && (
                            <button
                              type="button"
                              onClick={() => (isEditing ? closeScheduleEditor() : openScheduleEditor(node.item))}
                              className="text-xs font-semibold text-[#52645b] transition-colors hover:text-[#17312b]"
                            >
                              {isEditing ? "Close" : node.hasTimezoneAwareTime ? "Edit time" : "Set time"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onReportItem(node.item)}
                            className="text-xs font-semibold text-[#52645b] transition-colors hover:text-[#17312b]"
                          >
                            Report issue
                          </button>
                        </div>
                      </div>

                      {isEditing && onSaveSchedule && (
                        <div className="mt-3 rounded-md border border-[#202b28]/14 bg-[#fdfcf9] p-4">
                          <div className="grid gap-4 sm:grid-cols-3">
                            <label className="grid gap-1.5">
                              <span className="text-[11px] font-semibold uppercase tracking-[.1em] text-[#52645b]">Start</span>
                              <input
                                type="datetime-local"
                                value={startInput}
                                onChange={event => setStartInput(event.target.value)}
                                className="h-10 w-full border-b border-[#202b28]/25 bg-transparent px-0 text-sm text-[#202b28] outline-none focus:border-[#17312b]"
                              />
                            </label>
                            <label className="grid gap-1.5">
                              <span className="text-[11px] font-semibold uppercase tracking-[.1em] text-[#52645b]">End (optional)</span>
                              <input
                                type="datetime-local"
                                value={endInput}
                                onChange={event => setEndInput(event.target.value)}
                                className="h-10 w-full border-b border-[#202b28]/25 bg-transparent px-0 text-sm text-[#202b28] outline-none focus:border-[#17312b]"
                              />
                            </label>
                            <div className="grid gap-1.5">
                              <span className="text-[11px] font-semibold uppercase tracking-[.1em] text-[#52645b]">Timezone offset</span>
                              <TripsForgePicker
                                title="Timezone offset"
                                ariaLabel="Timezone offset"
                                value={offsetInput}
                                options={offsetOptions.map(([code, label]) => ({ value: code, label }))}
                                onChange={setOffsetInput}
                                className="flex h-10 w-full items-center justify-between gap-2 border-b border-[#202b28]/25 bg-transparent px-0 text-sm text-[#202b28] outline-none hover:border-[#17312b]"
                              />
                            </div>
                          </div>
                          {scheduleError && (
                            <p role="alert" className="mt-3 text-xs font-medium text-[#9f3a2b]">{scheduleError}</p>
                          )}
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                            <p className="text-[11px] text-[#66766e]">Saved with an explicit UTC offset so conflict checks stay accurate.</p>
                            <div className="flex flex-wrap items-center gap-2">
                              {(node.item.starts_at || node.item.ends_at) && (
                                <button
                                  type="button"
                                  disabled={isSavingSchedule}
                                  onClick={() => void handleClearSchedule(node.item.id)}
                                  className="min-h-9 rounded-md px-3 text-xs font-medium text-[#9f3a2b] transition-colors hover:bg-[#f9ecea] disabled:opacity-45"
                                >
                                  Clear time
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isSavingSchedule}
                                onClick={closeScheduleEditor}
                                className="min-h-9 rounded-md border border-[#202b28]/18 px-3 text-xs font-semibold text-[#52645b] transition-colors hover:text-[#202b28] disabled:opacity-45"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={isSavingSchedule}
                                onClick={() => void handleSaveSchedule(node.item.id)}
                                className="min-h-9 rounded-md bg-[#17312b] px-4 text-xs font-semibold text-[#faf9f6] transition-colors hover:bg-[#21423a] disabled:opacity-45"
                              >
                                {isSavingSchedule ? "Saving…" : "Save time"}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {node.directDisruptions.map(disruption => {
                        const isUpdating = updatingDisruptionId === disruption.id;
                        return (
                          <div key={disruption.id} className="mt-3 flex flex-col gap-2 border-l-2 border-[#9f3a2b] bg-[#f9ecea]/60 px-3.5 py-2.5 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#202b28]">{disruption.summary}</p>
                              <p className="mt-0.5 text-[11px] text-[#66766e]">
                                Reported {new Date(disruption.reported_at).toLocaleString()} · Unverified traveller report
                              </p>
                            </div>
                            {onUpdateDisruptionStatus && (
                              <div className="flex shrink-0 items-center gap-3">
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => void onUpdateDisruptionStatus(disruption.id, "resolved")}
                                  className="text-xs font-semibold text-[#17312b] underline decoration-[#17312b]/30 underline-offset-4 transition-colors hover:decoration-[#17312b] disabled:opacity-45"
                                >
                                  Mark resolved
                                </button>
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => void onUpdateDisruptionStatus(disruption.id, "dismissed")}
                                  className="text-xs font-medium text-[#52645b] transition-colors hover:text-[#202b28] disabled:opacity-45"
                                >
                                  Dismiss
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {node.impacts.map(({ impact, overlapMinutes }) => (
                        <div key={impact.id} className="mt-3 border-l-2 border-[#9a6b2f] bg-[#fbf5eb]/70 px-3.5 py-2.5">
                          <p className="text-xs font-semibold text-[#7a5322]">
                            {overlapMinutes !== null && overlapMinutes > 0
                              ? `Potential overlap: ${overlapMinutes} min`
                              : "Potential schedule impact"}
                          </p>
                          <p className="mt-1 text-sm leading-6 text-[#4b5b53]">{impact.explanation}</p>
                        </div>
                      ))}
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

