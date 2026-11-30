import { describe, expect, it } from "vitest";
import { buildRouteResearch } from "./routeResearch";
import { isTravelIntelligenceInput } from "./travelIntelligenceValidation";

function validInput() {
  return buildRouteResearch({
    origin: "Jammu", destination: "Manali", travelDate: "2026-12-20",
    retrievedAt: "2026-11-30T04:00:00.000Z",
    road: { status: "route_found", distanceKm: 210, durationMinutes: 420, provider: "OSRM" },
    infrastructure: [],
  });
}

describe("travel intelligence input validation", () => {
  it("accepts a valid route evidence report", () => {
    expect(isTravelIntelligenceInput(validInput())).toBe(true);
  });

  it("rejects impossible dates and oversized fields", () => {
    expect(isTravelIntelligenceInput({ ...validInput(), travelDate: "2026-02-31" })).toBe(false);
    expect(isTravelIntelligenceInput({ ...validInput(), origin: "x".repeat(181) })).toBe(false);
  });

  it("rejects unbounded or malformed infrastructure and mode evidence", () => {
    const input = validInput();
    expect(isTravelIntelligenceInput({ ...input, infrastructure: [{ kind: "flight", originCount: 999999, destinationCount: 0, originExamples: [], destinationExamples: [], checked: true }] })).toBe(false);
    expect(isTravelIntelligenceInput({ ...input, modes: [{ mode: "flight", status: "offers_found", evidence: "x", serviceStatus: "verified", bookingStatus: "not_connected" }] })).toBe(false);
  });

  it("rejects malformed provider offers and excessive train lists", () => {
    const input = validInput();
    expect(isTravelIntelligenceInput({ ...input, providerEvidence: { flight: { status: "offers_found", provider: "provider", count: -1 } } })).toBe(false);
    expect(isTravelIntelligenceInput({ ...input, trainAvailability: { status: "offers_found", provider: "provider", trains: Array.from({ length: 101 }, () => ({ trainNumber: "1", trainName: "Train" })) } })).toBe(false);
  });
});
