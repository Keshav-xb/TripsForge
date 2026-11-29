import { describe, expect, it } from "vitest";
import { buildTravelResearchQuery } from "./travelResearchQuery";

describe("buildTravelResearchQuery", () => {
  it("creates a route-aware default brief and avoids claiming live transport data", () => {
    const query = buildTravelResearchQuery({
      origin: "Jammu",
      destination: "Manali",
      travelDate: "2026-12-12",
      focus: "route",
    });
    expect(query).toContain("Jammu to Manali");
    expect(query).toContain("2026-12-12");
    expect(query).toContain("route-specific practical context");
    expect(query).toContain("Do not invent transport schedules");
  });

  it("creates destination essentials with official-source priority", () => {
    const query = buildTravelResearchQuery({
      origin: "Jammu",
      destination: "Manali",
      travelDate: "",
      focus: "essentials",
    });
    expect(query).toContain("destination travel essentials");
    expect(query).toContain("Prioritize official sources");
  });

  it("uses a custom question while retaining trip context", () => {
    const query = buildTravelResearchQuery({
      origin: "Jammu",
      destination: "Manali",
      travelDate: "December",
      focus: "custom",
      customQuestion: "Find family-friendly snow activities",
    });
    expect(query).toContain("Jammu to Manali");
    expect(query).toContain("family-friendly snow activities");
  });

  it("bounds provider queries to 400 characters", () => {
    const query = buildTravelResearchQuery({
      origin: "A".repeat(300),
      destination: "B".repeat(300),
      travelDate: "C".repeat(100),
      focus: "highlights",
    });
    expect(query.length).toBeLessThanOrEqual(400);
  });
});
