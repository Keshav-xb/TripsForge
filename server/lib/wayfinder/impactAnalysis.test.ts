import { describe, expect, it } from "vitest";
import { assessWayfinderImpact } from "./impactAnalysis.js";

const items = [
  { id: "flight", itemType: "transport" as const, title: "Flight", startsAt: "2027-01-10T08:00:00+05:30", endsAt: "2027-01-10T12:00:00+05:30" },
  { id: "museum", itemType: "attraction" as const, title: "Museum", startsAt: "2027-01-10T13:00:00+05:30" },
  { id: "hotel", itemType: "accommodation" as const, title: "Hotel", startsAt: "2027-01-10T15:00:00+05:30" },
];

describe("assessWayfinderImpact", () => {
  it("flags only later itinerary items overlapped by a timezone-aware revised arrival", () => {
    const impacts = assessWayfinderImpact({
      category: "delay",
      relatedItemId: "flight",
      summary: "Reported delay",
      details: { revisedArrivalAt: "2027-01-10T14:00:00+05:30" },
    }, items);
    expect(impacts.map(impact => impact.affectedItemId)).toEqual(["flight", "museum"]);
    expect(impacts[1].impactType).toBe("activity_at_risk");
    expect(impacts[1].confidence).toBe("possible");
  });

  it("keeps a cancellation explicitly unverified and surfaces downstream review", () => {
    const impacts = assessWayfinderImpact({
      category: "cancellation",
      relatedItemId: "flight",
      summary: "Traveller reports cancellation",
    }, items);
    expect(impacts).toHaveLength(2);
    expect(impacts[0].impactType).toBe("booking_status_unknown");
    expect(impacts[0].evidence.verification).toBe("unverified");
    expect(impacts[1].evidence.reason).toBe("downstream_after_cancellation");
  });

  it("projects revised arrival from delayMinutes and catches exact-boundary overlaps", () => {
    const impacts = assessWayfinderImpact({
      category: "delay",
      relatedItemId: "flight",
      summary: "Delayed 60 minutes",
      details: { delayMinutes: 60 },
    }, items);
    expect(impacts.map(impact => impact.affectedItemId)).toEqual(["flight", "museum"]);
    expect(impacts[1].impactType).toBe("activity_at_risk");
    expect(impacts[1].evidence.revisedArrivalSource).toBe("computed_from_delay_minutes");
    expect(impacts[1].evidence.overlapMinutes).toBe(0);
  });

  it("requests manual review when the affected item is unknown", () => {
    const impacts = assessWayfinderImpact({
      category: "missed_connection",
      summary: "Connection missed",
    }, items);
    expect(impacts).toHaveLength(1);
    expect(impacts[0].impactType).toBe("manual_review");
    expect(impacts[0].confidence).toBe("unknown");
  });

  it("does not compare an invalid or timezone-naive revised arrival", () => {
    const impacts = assessWayfinderImpact({
      category: "delay",
      relatedItemId: "flight",
      summary: "Delay",
      details: { revisedArrivalAt: "2027-01-10T14:00:00" },
    }, items);
    expect(impacts.some(impact => impact.evidence.reason === "invalid_revised_arrival_timestamp")).toBe(true);
    expect(impacts.some(impact => impact.affectedItemId === "museum" || impact.affectedItemId === "hotel")).toBe(false);
  });

  it("does not invent downstream impact when no revised arrival is available", () => {
    const impacts = assessWayfinderImpact({
      category: "delay",
      relatedItemId: "flight",
      summary: "Delay without revised arrival",
    }, items);
    expect(impacts).toHaveLength(2);
    expect(impacts[1].confidence).toBe("unknown");
  });

  it("surfaces untimed itinerary items for manual review instead of silently ignoring them", () => {
    const impacts = assessWayfinderImpact({
      category: "delay",
      relatedItemId: "flight",
      summary: "Reported delay",
      details: { revisedArrivalAt: "2027-01-10T14:00:00+05:30" },
    }, [...items, { id: "transfer", itemType: "transport" as const, title: "Airport transfer", startsAt: null }]);
    expect(impacts.some(impact => impact.evidence.reason === "untimed_itinerary_items")).toBe(true);
    expect(impacts.find(impact => impact.evidence.reason === "untimed_itinerary_items")?.confidence).toBe("unknown");
  });
});
