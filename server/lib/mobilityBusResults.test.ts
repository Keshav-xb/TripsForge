import { describe, expect, it } from "vitest";
import { combineMobilityBusFeedResults, type MobilityBusFeedResult } from "./mobilityBusResults";

const result = (feed: string, offerId: string, departureTime: string): MobilityBusFeedResult => ({
  status: "offers_found",
  provider: "GTFS",
  retrievedAt: "2026-11-29T10:00:00.000Z",
  feed,
  state: feed,
  disclaimer: "Scheduled timetable only",
  sourceLicence: `Licence for ${feed}`,
  offers: [{
    route: "B1", headsign: "Destination", departureTime, arrivalTime: "14:00:00",
    intermediateStops: 2, fromStop: "Origin", toStop: "Destination",
    feedId: feed, fromStopId: "from", toStopId: "to", serviceDate: "2026-11-30",
    // Unique IDs represent separate published feed records in this fixture.
    ...(offerId ? { headsign: offerId } : {}),
  }],
});

describe("combineMobilityBusFeedResults", () => {
  it("combines valid trips from multiple feeds and sorts by departure", () => {
    const combined = combineMobilityBusFeedResults([
      result("Feed A", "A", "13:00:00"),
      result("Feed B", "B", "09:00:00"),
    ]);
    expect(combined?.offers).toHaveLength(2);
    expect(combined?.offers.map(offer => offer.departureTime)).toEqual(["09:00:00", "13:00:00"]);
    expect(combined?.feed).toBe("Feed A + Feed B");
  });

  it("deduplicates repeated trips within the same feed", () => {
    const first = result("Feed A", "A", "09:00:00");
    const duplicate = result("Feed A", "A", "09:00:00");
    expect(combineMobilityBusFeedResults([first, duplicate])?.offers).toHaveLength(1);
  });

  it("returns null when no feed has a verified offer", () => {
    expect(combineMobilityBusFeedResults([])).toBeNull();
  });
});
