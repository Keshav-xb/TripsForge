import { describe, expect, it } from "vitest";
import { buildJourneyHealth } from "./journeyHealth";

const days = [
  { id: "day-1", day_number: 1, trip_date: "2027-01-10", title: "Arrival in Kyoto" },
  { id: "day-2", day_number: 2, trip_date: "2027-01-11", title: "Temples & food" },
];

const items = [
  {
    id: "train-1",
    day_id: "day-1",
    item_type: "transport",
    title: "Shinkansen to Kyoto",
    starts_at: "2027-01-10T08:00:00+09:00",
    sort_order: 1,
  },
  {
    id: "hotel-1",
    day_id: "day-1",
    item_type: "accommodation",
    title: "Ryokan check-in",
    starts_at: "2027-01-10T11:30:00+09:00",
    sort_order: 2,
  },
  {
    id: "walk-1",
    day_id: "day-2",
    item_type: "activity",
    title: "Fushimi Inari morning walk",
    starts_at: null,
    source_metadata: { local_time: "07:30" },
    sort_order: 3,
  },
];

describe("buildJourneyHealth", () => {
  it("reports a calm state when there are no active disruptions", () => {
    const result = buildJourneyHealth(days, items, []);
    expect(result.tone).toBe("calm");
    expect(result.headline).toBe("No disruptions reported");
    expect(result.totalItems).toBe(3);
    expect(result.untimedCount).toBe(1);
    expect(result.dayGroups).toHaveLength(2);
    expect(result.dayGroups[1].nodes[0].timeLabel).toBe("07:30 (no TZ)");
  });

  it("pins disruptions and downstream overlap impacts to the right stops", () => {
    const result = buildJourneyHealth(days, items, [
      {
        id: "d-1",
        related_item_id: "train-1",
        category: "delay",
        summary: "Train delayed 90 minutes",
        reported_at: "2027-01-10T07:00:00Z",
        status: "reported",
        trip_disruption_impacts: [
          {
            id: "i-self",
            affected_item_id: "train-1",
            impact_type: "manual_review",
            confidence: "possible",
            explanation: "Check provider status.",
          },
          {
            id: "i-hotel",
            affected_item_id: "hotel-1",
            impact_type: "accommodation_at_risk",
            confidence: "possible",
            explanation: "Revised arrival passes check-in time.",
            evidence: { overlapMinutes: 45 },
          },
        ],
      },
    ]);

    expect(result.tone).toBe("alert");
    expect(result.disruptedCount).toBe(1);
    expect(result.atRiskCount).toBe(1);
    expect(result.dayGroups[0].nodes[0].status).toBe("disrupted");
    expect(result.dayGroups[0].nodes[0].impacts).toHaveLength(0);
    expect(result.dayGroups[0].nodes[1].status).toBe("at_risk");
    expect(result.dayGroups[0].nodes[1].impacts[0].overlapMinutes).toBe(45);
  });

  it("surfaces trip-wide disruptions without a related item", () => {
    const result = buildJourneyHealth(days, items, [
      {
        id: "d-2",
        related_item_id: null,
        category: "other",
        summary: "Heavy rain advisory across Kyoto",
        reported_at: "2027-01-10T06:00:00Z",
        status: "reported",
        trip_disruption_impacts: [],
      },
    ]);
    expect(result.tone).toBe("caution");
    expect(result.tripWideDisruptions).toHaveLength(1);
    expect(result.headline).toBe("1 item needs your review");
  });

  it("ignores resolved and dismissed disruptions", () => {
    const result = buildJourneyHealth(days, items, [
      {
        id: "d-3",
        related_item_id: "train-1",
        category: "delay",
        summary: "Old resolved delay",
        reported_at: "2027-01-09T06:00:00Z",
        status: "resolved",
        trip_disruption_impacts: [],
      },
    ]);
    expect(result.tone).toBe("calm");
    expect(result.openDisruptionCount).toBe(0);
  });
});
