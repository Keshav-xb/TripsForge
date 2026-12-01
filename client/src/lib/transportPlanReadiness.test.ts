import { describe, expect, it } from "vitest";
import { createEmptyTransportLeg } from "./transportLegs";
import { getTransportPlanReadiness } from "./transportPlanReadiness";

describe("transport plan readiness", () => {
  it("flags disconnected legs, unknown modes, unverified transfers and missing costs", () => {
    const first = {
      ...createEmptyTransportLeg("Jammu", "Delhi"),
      mode: "flight" as const,
      unitCost: 4500,
      providerService: { provider: "provider", label: "Flight", serviceDate: "2026-12-12", transferStatus: "not_verified" as const },
    };
    const second = { ...createEmptyTransportLeg("Mumbai", "Goa"), mode: "unverified" as const, unitCost: 0 };
    expect(getTransportPlanReadiness([first, second])).toMatchObject({
      enabledSegments: 2,
      providerSegments: 1,
      manualSegments: 1,
      unverifiedTransfers: 1,
      unpricedSegments: 1,
      status: "needs_review",
      issues: expect.arrayContaining([
        expect.stringContaining("does not match"),
        expect.stringContaining("Choose a transport mode"),
        expect.stringContaining("unverified station/stop transfer"),
        expect.stringContaining("no entered fare or cost"),
      ]),
    });
  });

  it("keeps connected manual segments distinguishable from provider evidence", () => {
    const legs = [
      { ...createEmptyTransportLeg("Jammu", "Delhi"), mode: "car" as const, unitCost: 1000 },
      { ...createEmptyTransportLeg("Delhi", "Agra"), mode: "train" as const, unitCost: 500 },
    ];
    expect(getTransportPlanReadiness(legs)).toMatchObject({
      enabledSegments: 2,
      providerSegments: 0,
      manualSegments: 2,
      issues: [],
      status: "ready_with_notes",
    });
  });

  it("reports an empty plan as not started", () => {
    expect(getTransportPlanReadiness([])).toMatchObject({
      enabledSegments: 0,
      status: "not_started",
      issues: ["No transport segments have been added."],
    });
  });
});
