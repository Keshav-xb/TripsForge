/** Pure, evidence-honest timeline health aggregation for Wayfinder. */

export type TimelineItemInput = {
  id: string;
  day_id?: string | null;
  item_type: string;
  title: string;
  description?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  sort_order?: number | null;
  verification_status?: string | null;
  source_metadata?: {
    local_time?: string | null;
    duration?: string | null;
    category?: string | null;
    address?: string | null;
  } | null;
};

export type TimelineDayInput = {
  id: string;
  day_number: number;
  trip_date?: string | null;
  title?: string | null;
};

export type TimelineImpactInput = {
  id: string;
  affected_item_id?: string | null;
  impact_type: string;
  impact_level?: string | null;
  confidence: string;
  explanation: string;
  evidence?: Record<string, unknown> | null;
};

export type TimelineDisruptionInput = {
  id: string;
  related_item_id?: string | null;
  category: string;
  summary: string;
  reported_at: string;
  status?: string | null;
  trip_disruption_impacts?: TimelineImpactInput[] | null;
};

export type NodeHealthStatus = "clear" | "needs_review" | "at_risk" | "disrupted";

export type TimelineNode = {
  item: TimelineItemInput;
  status: NodeHealthStatus;
  timeLabel: string;
  hasTimezoneAwareTime: boolean;
  directDisruptions: TimelineDisruptionInput[];
  impacts: Array<{
    impact: TimelineImpactInput;
    disruptionSummary: string;
    overlapMinutes: number | null;
  }>;
};

export type TimelineDayGroup = {
  key: string;
  label: string;
  dateLabel: string | null;
  nodes: TimelineNode[];
};

export type JourneyHealthSummary = {
  totalItems: number;
  openDisruptionCount: number;
  disruptedCount: number;
  atRiskCount: number;
  needsReviewCount: number;
  untimedCount: number;
  headline: string;
  tone: "calm" | "caution" | "alert";
  dayGroups: TimelineDayGroup[];
  tripWideDisruptions: TimelineDisruptionInput[];
};

const AT_RISK_TYPES = new Set([
  "timing_conflict",
  "missed_connection_risk",
  "activity_at_risk",
  "accommodation_at_risk",
]);

function formatIsoTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid time";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
  }).format(date);
}

function getTimeInfo(item: TimelineItemInput): { label: string; hasTimezoneAwareTime: boolean } {
  if (item.starts_at && /(?:Z|[+-]\d{2}:?\d{2})$/i.test(item.starts_at.trim())) {
    return { label: formatIsoTime(item.starts_at), hasTimezoneAwareTime: true };
  }
  const localTime = item.source_metadata?.local_time?.trim();
  if (localTime) {
    return { label: `${localTime} (no TZ)`, hasTimezoneAwareTime: false };
  }
  return { label: "Time not set", hasTimezoneAwareTime: false };
}

function statusRank(status: NodeHealthStatus): number {
  if (status === "disrupted") return 3;
  if (status === "at_risk") return 2;
  if (status === "needs_review") return 1;
  return 0;
}

function upgradeStatus(current: NodeHealthStatus, next: NodeHealthStatus): NodeHealthStatus {
  return statusRank(next) > statusRank(current) ? next : current;
}

function formatDayDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function buildJourneyHealth(
  days: TimelineDayInput[],
  items: TimelineItemInput[],
  disruptions: TimelineDisruptionInput[],
): JourneyHealthSummary {
  const activeDisruptions = disruptions.filter(
    item => item.status !== "resolved" && item.status !== "dismissed",
  );

  const itemIds = new Set(items.map(item => item.id));
  const nodeMap = new Map<string, TimelineNode>();

  for (const item of items) {
    const time = getTimeInfo(item);
    nodeMap.set(item.id, {
      item,
      status: "clear",
      timeLabel: time.label,
      hasTimezoneAwareTime: time.hasTimezoneAwareTime,
      directDisruptions: [],
      impacts: [],
    });
  }

  const tripWideDisruptions: TimelineDisruptionInput[] = [];

  for (const disruption of activeDisruptions) {
    const relatedNode = disruption.related_item_id ? nodeMap.get(disruption.related_item_id) : undefined;
    if (relatedNode) {
      relatedNode.directDisruptions.push(disruption);
      relatedNode.status = upgradeStatus(relatedNode.status, "disrupted");
    } else if (!disruption.related_item_id || !itemIds.has(disruption.related_item_id)) {
      tripWideDisruptions.push(disruption);
    }

    for (const impact of disruption.trip_disruption_impacts ?? []) {
      const targetNode = impact.affected_item_id ? nodeMap.get(impact.affected_item_id) : undefined;
      if (!targetNode) continue;
      // Skip duplicating the generic self-reference manual review on the already-disrupted stop.
      if (targetNode.item.id === disruption.related_item_id && impact.impact_type === "manual_review") {
        continue;
      }
      const rawOverlap = impact.evidence?.overlapMinutes;
      const overlapMinutes = typeof rawOverlap === "number" && Number.isFinite(rawOverlap) ? rawOverlap : null;
      targetNode.impacts.push({
        impact,
        disruptionSummary: disruption.summary,
        overlapMinutes,
      });
      if (AT_RISK_TYPES.has(impact.impact_type)) {
        targetNode.status = upgradeStatus(targetNode.status, "at_risk");
      } else {
        targetNode.status = upgradeStatus(targetNode.status, "needs_review");
      }
    }
  }

  const sortedItems = [...items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const sortedDays = [...days].sort((a, b) => a.day_number - b.day_number);
  const dayGroups: TimelineDayGroup[] = [];
  const placedIds = new Set<string>();

  for (const day of sortedDays) {
    const dayNodes = sortedItems
      .filter(item => item.day_id === day.id)
      .map(item => {
        placedIds.add(item.id);
        return nodeMap.get(item.id)!;
      });
    if (dayNodes.length === 0) continue;
    dayGroups.push({
      key: day.id,
      label: day.title?.trim() || `Day ${day.day_number}`,
      dateLabel: formatDayDate(day.trip_date),
      nodes: dayNodes,
    });
  }

  const ungroupedNodes = sortedItems
    .filter(item => !placedIds.has(item.id))
    .map(item => nodeMap.get(item.id)!);

  if (ungroupedNodes.length > 0) {
    dayGroups.push({
      key: "ungrouped",
      label: dayGroups.length > 0 ? "Additional stops" : "Saved itinerary",
      dateLabel: null,
      nodes: ungroupedNodes,
    });
  }

  const allNodes = Array.from(nodeMap.values());
  const disruptedCount = allNodes.filter(node => node.status === "disrupted").length;
  const atRiskCount = allNodes.filter(node => node.status === "at_risk").length;
  const needsReviewCount = allNodes.filter(node => node.status === "needs_review").length;
  const untimedCount = allNodes.filter(node => !node.hasTimezoneAwareTime).length;

  let headline = "No disruptions reported";
  let tone: JourneyHealthSummary["tone"] = "calm";

  if (disruptedCount > 0) {
    headline = disruptedCount === 1
      ? "1 stop has a reported disruption"
      : `${disruptedCount} stops have reported disruptions`;
    tone = "alert";
  } else if (atRiskCount > 0) {
    headline = atRiskCount === 1
      ? "1 downstream stop may be affected"
      : `${atRiskCount} downstream stops may be affected`;
    tone = "caution";
  } else if (tripWideDisruptions.length > 0 || needsReviewCount > 0) {
    const count = tripWideDisruptions.length + needsReviewCount;
    headline = count === 1
      ? "1 item needs your review"
      : `${count} items need your review`;
    tone = "caution";
  }

  return {
    totalItems: items.length,
    openDisruptionCount: activeDisruptions.length,
    disruptedCount,
    atRiskCount,
    needsReviewCount,
    untimedCount,
    headline,
    tone,
    dayGroups,
    tripWideDisruptions,
  };
}

export const TIMEZONE_OFFSETS: ReadonlyArray<readonly [string, string]> = [
  ["-10:00", "UTC−10:00 (HST)"],
  ["-08:00", "UTC−08:00 (PST)"],
  ["-07:00", "UTC−07:00 (MST/PDT)"],
  ["-06:00", "UTC−06:00 (CST/MDT)"],
  ["-05:00", "UTC−05:00 (EST/CDT)"],
  ["-04:00", "UTC−04:00 (AST/EDT)"],
  ["-03:00", "UTC−03:00 (ART/BRT)"],
  ["+00:00", "UTC+00:00 (GMT/UTC)"],
  ["+01:00", "UTC+01:00 (CET/BST)"],
  ["+02:00", "UTC+02:00 (EET/CEST)"],
  ["+03:00", "UTC+03:00 (AST/EAT)"],
  ["+04:00", "UTC+04:00 (GST)"],
  ["+05:00", "UTC+05:00 (PKT)"],
  ["+05:30", "UTC+05:30 (IST)"],
  ["+06:00", "UTC+06:00 (BST)"],
  ["+07:00", "UTC+07:00 (ICT)"],
  ["+08:00", "UTC+08:00 (SGT/CST)"],
  ["+09:00", "UTC+09:00 (JST/KST)"],
  ["+09:30", "UTC+09:30 (ACST)"],
  ["+10:00", "UTC+10:00 (AEST)"],
  ["+12:00", "UTC+12:00 (NZST)"],
];

const LOCAL_DATETIME_RE = /^(\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d)(?::[0-5]\d)?$/;
const OFFSET_RE = /^([+-])(\d{2}):?(\d{2})$/;

function isValidOffset(offset: string): boolean {
  const match = offset.trim().match(OFFSET_RE);
  if (!match) return false;
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  if (minutes > 59) return false;
  if (hours === 14 && minutes === 0) return true;
  return hours >= 0 && hours <= 13;
}

export function normalizeUtcOffset(offset: string): string | null {
  const trimmed = offset.trim();
  if (trimmed.toUpperCase() === "Z") return "+00:00";
  const match = trimmed.match(OFFSET_RE);
  if (!match) return null;
  const normalized = `${match[1]}${match[2]}:${match[3]}`;
  return isValidOffset(normalized) ? normalized : null;
}

export function detectBrowserUtcOffset(referenceDate: Date = new Date()): string {
  const totalMinutes = -referenceDate.getTimezoneOffset();
  const sign = totalMinutes >= 0 ? "+" : "-";
  const absMinutes = Math.abs(totalMinutes);
  const hours = String(Math.floor(absMinutes / 60)).padStart(2, "0");
  const minutes = String(absMinutes % 60).padStart(2, "0");
  return `${sign}${hours}:${minutes}`;
}

export function extractIsoOffset(isoValue?: string | null): string | null {
  if (!isoValue) return null;
  const match = isoValue.trim().match(/(Z|[+-]\d{2}:?\d{2})$/i);
  return match ? normalizeUtcOffset(match[1]) : null;
}

/**
 * Extracts the wall-clock YYYY-MM-DDTHH:mm portion from an ISO timestamp
 * without converting it into the browser's local timezone.
 */
export function toLocalDateTimeInput(isoValue?: string | null): string {
  if (!isoValue) return "";
  const match = isoValue.trim().match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/);
  return match ? match[1] : "";
}

/**
 * Combines a datetime-local value and an explicit UTC offset into an
 * RFC 3339 timestamp string accepted by the API and Postgres timestamptz.
 */
export function toOffsetIsoString(localDateTime: string, offset: string): string | null {
  const dtMatch = localDateTime.trim().match(LOCAL_DATETIME_RE);
  const normalizedOffset = normalizeUtcOffset(offset);
  if (!dtMatch || !normalizedOffset) return null;
  const candidate = `${dtMatch[1]}:00${normalizedOffset}`;
  if (Number.isNaN(new Date(candidate).getTime())) return null;
  return candidate;
}

