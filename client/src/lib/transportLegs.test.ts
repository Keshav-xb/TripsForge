import { describe, expect, it } from "vitest";
import { createEmptyTransportLeg, getTransportLegTotal, getTransportCostCoverage, getTransportResearchDate, validateTransportLegs } from "./transportLegs";

describe("transport leg helpers", () => {
  it("creates a leg with the supplied endpoints", () => {
    expect(createEmptyTransportLeg("Jammu", "Delhi")).toMatchObject({ origin: "Jammu", destination: "Delhi", mode: "unverified", unitCost: 0, enabled: true });
  });

  it("totals only enabled, positive finite leg costs", () => {
    const legs = [
      { ...createEmptyTransportLeg("Jammu", "Delhi"), unitCost: 4200 },
      { ...createEmptyTransportLeg("Delhi", "Paris"), unitCost: 38000 },
      { ...createEmptyTransportLeg("Paris", "Rome"), unitCost: 0 },
      { ...createEmptyTransportLeg("Rome", "Delhi"), unitCost: 9000, enabled: false },
    ];
    expect(getTransportLegTotal(legs)).toBe(42200);
  });


  it("reports priced and unpriced enabled transport segments without counting disabled legs", () => {
    const legs = [
      { ...createEmptyTransportLeg("A", "B"), unitCost: 1200 },
      { ...createEmptyTransportLeg("B", "C"), unitCost: 0 },
      { ...createEmptyTransportLeg("C", "D"), unitCost: 800, enabled: false },
    ];
    expect(getTransportCostCoverage(legs)).toEqual({
      enabledSegments: 2,
      pricedSegments: 1,
      unpricedSegments: 1,
    });
  });

  it("reports incomplete or identical enabled leg endpoints", () => {
    const legs = [createEmptyTransportLeg("", "Delhi"), createEmptyTransportLeg("Paris", "Paris")];
    expect(validateTransportLegs(legs)).toEqual([
      "Leg 1: add an origin.",
      "Leg 2: origin and destination must differ.",
    ]);
  });
  
  it("uses the first enabled segment date for route research", () => {
    const legs = [
      { ...createEmptyTransportLeg("A", "B"), travelDate: "2026-12-10", enabled: false },
      { ...createEmptyTransportLeg("B", "C"), travelDate: "2026-12-12", enabled: true },
      { ...createEmptyTransportLeg("C", "D"), travelDate: "2026-12-15", enabled: true },
    ];
    expect(getTransportResearchDate(legs, "2026-12-01")).toBe("2026-12-12");
  });

  it("falls back to the trip departure date when no enabled segment has a date", () => {
    const legs = [
      { ...createEmptyTransportLeg("A", "B"), travelDate: "2026-12-10", enabled: false },
      { ...createEmptyTransportLeg("B", "C"), travelDate: "", enabled: true },
    ];
    expect(getTransportResearchDate(legs, "2026-12-01")).toBe("2026-12-01");
  });
});
