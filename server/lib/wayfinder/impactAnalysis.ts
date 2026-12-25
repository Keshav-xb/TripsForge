import { parseOffsetTimestamp } from "../transport/providerContract.js";

export type WayfinderCategory =
  | "delay" | "cancellation" | "missed_connection" | "traveller_late"
  | "service_change" | "access_issue" | "other";

export type WayfinderItineraryItem = {
  id: string;
  itemType: "activity" | "attraction" | "restaurant" | "accommodation" | "transport" | "note" | "other";
  title: string;
  startsAt?: string | null;
  endsAt?: string | null;
};

export type WayfinderDisruptionInput = {
  category: WayfinderCategory;
  relatedItemId?: string | null;
  relatedBookingId?: string | null;
  occurredAt?: string | null;
  summary: string;
  details?: {
    revisedArrivalAt?: string;
    delayMinutes?: number;
  };
};

export type WayfinderImpact = {
  affectedItemId: string | null;
  affectedBookingId: string | null;
  impactType: "timing_conflict" | "missed_connection_risk" | "booking_status_unknown" | "activity_at_risk" | "accommodation_at_risk" | "manual_review";
  impactLevel: "informational" | "warning" | "high" | "critical";
  confidence: "confirmed" | "likely" | "possible" | "unknown";
  explanation: string;
  evidence: Record<string, string | number | boolean | null>;
};

const validId = (id: string | null | undefined) => Boolean(id && id.trim());
const time = (value?: string | null) => value ? parseOffsetTimestamp(value) : undefined;

function manualReview(reason: string, explanation: string): WayfinderImpact {
  return {
    affectedItemId: null,
    affectedBookingId: null,
    impactType: "manual_review",
    impactLevel: "informational",
    confidence: "unknown",
    explanation,
    evidence: { reason },
  };
}

/**
 * Conservative, deterministic assessment. This function never infers provider
 * status, transfer nodes, timezones, or missing schedule facts.
 */
export function assessWayfinderImpact(
  disruption: WayfinderDisruptionInput,
  items: WayfinderItineraryItem[],
): WayfinderImpact[] {
  const direct = validId(disruption.relatedItemId)
    ? items.find(item => item.id === disruption.relatedItemId)
    : undefined;
  const impacts: WayfinderImpact[] = [];

  if (!direct) {
    impacts.push({
      affectedItemId: null,
      affectedBookingId: disruption.relatedBookingId ?? null,
      impactType: "manual_review",
      impactLevel: "warning",
      confidence: "unknown",
      explanation: "The affected itinerary item is not identified. Review the trip timeline manually.",
      evidence: { reason: "missing_related_item" },
    });
    return impacts;
  }

  if (disruption.category === "cancellation") {
    impacts.push({
      affectedItemId: direct.id,
      affectedBookingId: disruption.relatedBookingId ?? null,
      impactType: "booking_status_unknown",
      impactLevel: "high",
      confidence: "possible",
      explanation: "A cancellation was reported for this item. The report is not independently verified.",
      evidence: { source: "traveller_report", verification: "unverified", itemTitle: direct.title },
    });
    return impacts;
  }

  impacts.push({
    affectedItemId: direct.id,
    affectedBookingId: disruption.relatedBookingId ?? null,
    impactType: "manual_review",
    impactLevel: "warning",
    confidence: "possible",
    explanation: "This itinerary item has a reported disruption. Check the latest details with the service provider.",
    evidence: { source: "traveller_report", category: disruption.category, itemTitle: direct.title },
  });

  const revisedArrival = time(disruption.details?.revisedArrivalAt);
  if (disruption.details?.revisedArrivalAt && revisedArrival === undefined) {
    impacts.push(manualReview(
      "invalid_revised_arrival_timestamp",
      "The reported revised arrival time is not a valid timezone-aware timestamp, so downstream timing cannot be compared.",
    ));
    return impacts;
  }

  if (revisedArrival === undefined) {
    impacts.push(manualReview(
      "missing_revised_arrival",
      "No timezone-aware revised arrival time was supplied. Downstream itinerary impact is unknown.",
    ));
    return impacts;
  }

  const directStart = time(direct.startsAt);
  if (directStart === undefined) {
    impacts.push(manualReview(
      "missing_direct_item_start",
      "The affected item's scheduled start is missing or lacks a timezone. Downstream itinerary order cannot be established safely.",
    ));
    return impacts;
  }

  const otherItems = items.filter(item => item.id !== direct.id);
  const untimedItems = otherItems.filter(item => time(item.startsAt) === undefined);
  if (untimedItems.length > 0) {
    impacts.push({
      ...manualReview(
        "untimed_itinerary_items",
        "One or more other itinerary items have no usable timezone-aware start time. Their position relative to this disruption is unknown.",
      ),
      evidence: { reason: "untimed_itinerary_items", count: untimedItems.length },
    });
  }

  const laterItems = otherItems
    .map(item => ({ item, startsAt: time(item.startsAt) }))
    .filter((entry): entry is { item: WayfinderItineraryItem; startsAt: number } =>
      entry.startsAt !== undefined && entry.startsAt > directStart)
    .sort((a, b) => a.startsAt - b.startsAt);

  for (const { item, startsAt } of laterItems) {
    if (startsAt >= revisedArrival) continue;
    const isAccommodation = item.itemType === "accommodation";
    const isTransport = item.itemType === "transport";
    impacts.push({
      affectedItemId: item.id,
      affectedBookingId: null,
      impactType: isAccommodation ? "accommodation_at_risk" : isTransport ? "missed_connection_risk" : "activity_at_risk",
      impactLevel: "warning",
      confidence: "possible",
      explanation: isTransport
        ? "The reported revised arrival is later than this planned transport departure. The transfer cannot be confirmed without matching station or airport evidence."
        : isAccommodation
          ? "The reported revised arrival is later than this accommodation itinerary time. Check the property's arrival and check-in arrangements."
          : "The reported revised arrival is later than this planned activity start. This item may need to be rescheduled.",
      evidence: {
        revisedArrivalAt: disruption.details!.revisedArrivalAt!,
        downstreamStartAt: item.startsAt!,
        overlapMinutes: Math.ceil((revisedArrival - startsAt) / 60_000),
        transferNodeVerified: false,
      },
    });
  }

  return impacts;
}
