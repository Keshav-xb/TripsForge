import { describe, expect, it } from "vitest";
import { estimateDestinationBudget, getDestinationBudgetCurrency } from "./budgetEstimate";

describe("destination budget model", () => {
  it("selects a local currency for supported destinations", () => {
    expect(getDestinationBudgetCurrency("Tokyo, Japan")).toBe("JPY");
    expect(getDestinationBudgetCurrency("Paris, France")).toBe("EUR");
  });

  it("builds non-zero estimates and scenario ranges for a supported destination", () => {
    const estimate = estimateDestinationBudget({
      destination: "Tokyo, Japan",
      currency: "JPY",
      nights: 5,
      adults: 2,
      children: 0,
      rooms: 1,
    });
    expect(estimate.profileFound).toBe(true);
    expect(estimate.items.length).toBeGreaterThan(0);
    const hotel = estimate.items.find(item => item.id === "model-stay");
    expect(hotel?.unitCost).toBeGreaterThan(0);
    expect(hotel?.scenarioUnitCosts?.economy).toBeLessThan(hotel?.scenarioUnitCosts?.expected ?? 0);
    expect(hotel?.scenarioUnitCosts?.comfort).toBeGreaterThan(hotel?.scenarioUnitCosts?.expected ?? 0);
  });

  it("does not invent a price when the destination or currency profile is unsupported", () => {
    const estimate = estimateDestinationBudget({
      destination: "Somewhere, Unknown",
      currency: "INR",
      nights: 4,
      adults: 1,
      children: 0,
      rooms: 1,
    });
    expect(estimate.profileFound).toBe(false);
    expect(estimate.items).toHaveLength(0);
  });

  it("does not estimate a zero-night trip", () => {
    const estimate = estimateDestinationBudget({
      destination: "Paris, France",
      currency: "EUR",
      nights: 0,
      adults: 1,
      children: 0,
      rooms: 1,
    });
    expect(estimate.profileFound).toBe(false);
  });
});
