import { describe, expect, it } from "vitest";
import { estimateDestinationBudget, estimateFlightBudget, getDestinationBudgetCurrency } from "./budgetEstimate";

const estimate = (destination: string, travelMonth = 5) => estimateDestinationBudget({
  destination, currency: "JPY", nights: 5, adults: 2, children: 0, rooms: 1, travelMonth,
});

describe("destination budget model", () => {
  it("selects a local currency for supported destinations", () => {
    expect(getDestinationBudgetCurrency("Tokyo, Japan")).toBe("JPY");
    expect(getDestinationBudgetCurrency("Paris, France")).toBe("EUR");
    expect(getDestinationBudgetCurrency("Jaipur, India")).toBe("INR");
  });

  it("builds non-zero estimates and scenario ranges for a supported destination", () => {
    const result = estimate("Tokyo, Japan");
    expect(result.profileFound).toBe(true);
    expect(result.profileLevel).toBe("city");
    expect(result.items.length).toBeGreaterThan(0);
    const hotel = result.items.find(item => item.id === "model-stay");
    expect(hotel?.unitCost).toBeGreaterThan(0);
    expect(hotel?.scenarioUnitCosts?.economy).toBeLessThan(hotel?.scenarioUnitCosts?.expected ?? 0);
    expect(hotel?.scenarioUnitCosts?.comfort).toBeGreaterThan(hotel?.scenarioUnitCosts?.expected ?? 0);
  });

  it("differentiates cities within the same country", () => {
    const tokyo = estimate("Tokyo, Japan");
    const kyoto = estimate("Kyoto, Japan");
    expect(tokyo.items.find(item => item.id === "model-stay")?.unitCost)
      .not.toBe(kyoto.items.find(item => item.id === "model-stay")?.unitCost);
  });

  it("applies destination-specific seasonal adjustments", () => {
    const TokyoMay = estimate("Tokyo, Japan", 5);
    const TokyoApril = estimate("Tokyo, Japan", 4);
    expect(TokyoApril.seasonalFactor).toBeGreaterThan(TokyoMay.seasonalFactor ?? 0);
    expect(TokyoApril.items.find(item => item.id === "model-stay")?.unitCost)
      .toBeGreaterThan(TokyoMay.items.find(item => item.id === "model-stay")?.unitCost ?? 0);
  });

  it("converts local estimates into the selected display currency", () => {
    const result = estimateDestinationBudget({
      destination: "Tokyo, Japan", currency: "USD", nights: 3,
      adults: 1, children: 0, rooms: 1, exchangeRate: 0.0062,
    });
    expect(result.profileFound).toBe(true);
    expect(result.currency).toBe("USD");
    expect(result.items.find(item => item.id === "model-food")?.unitCost).toBeGreaterThan(0);
  });

  it("recognizes local currencies and distinct profiles for global destinations", () => {
    expect(getDestinationBudgetCurrency("Machu Picchu, Peru")).toBe("PEN");
    expect(getDestinationBudgetCurrency("Swiss Alps, Switzerland")).toBe("CHF");
    const machu = estimateDestinationBudget({
      destination: "Machu Picchu, Peru", currency: "PEN", nights: 4,
      adults: 2, children: 0, rooms: 1, travelMonth: 7,
    });
    const cusco = estimateDestinationBudget({
      destination: "Cusco, Peru", currency: "PEN", nights: 4,
      adults: 2, children: 0, rooms: 1, travelMonth: 7,
    });
    expect(machu.profileFound).toBe(true);
    expect(machu.profileLevel).toBe("city");
    expect(machu.items.find(item => item.id === "model-stay")?.unitCost)
      .toBeGreaterThan(cusco.items.find(item => item.id === "model-stay")?.unitCost ?? 0);
  });

  it("does not invent a price when the destination or currency profile is unsupported", () => {
    const result = estimateDestinationBudget({
      destination: "Somewhere, Unknown", currency: "INR", nights: 4,
      adults: 1, children: 0, rooms: 1,
    });
    expect(result.profileFound).toBe(false);
    expect(result.items).toHaveLength(0);
  });

  it("does not estimate a zero-night trip", () => {
    const result = estimateDestinationBudget({
      destination: "Paris, France", currency: "EUR", nights: 0,
      adults: 1, children: 0, rooms: 1,
    });
    expect(result.profileFound).toBe(false);
  });

  it("infers country and currency for bare city names like Osaka", () => {
    expect(getDestinationBudgetCurrency("Osaka")).toBe("JPY");
    const result = estimateDestinationBudget({
      destination: "Osaka", currency: "JPY", nights: 3,
      adults: 1, children: 0, rooms: 1, travelMonth: 1,
    });
    expect(result.profileFound).toBe(true);
    expect(result.profileLevel).toBe("city");
    expect(result.items.map(i => i.id)).toEqual(["model-stay", "model-food"]);
  });

  it("computes realistic round-trip flight estimates and doubled round-trip distance from coordinates", () => {
    const delhiToTokyo = estimateFlightBudget({
      originPoint: { lat: 28.6139, lng: 77.209 },
      destinationPoint: { lat: 35.6762, lng: 139.6503 },
      adults: 2,
      currency: "INR",
      scenario: "expected",
    });
    expect(delhiToTokyo).not.toBeNull();
    expect(delhiToTokyo!.distanceKm).toBeGreaterThan(5500);
    expect(delhiToTokyo!.roundTripDistanceKm).toBe(delhiToTokyo!.distanceKm * 2);
    expect(delhiToTokyo!.total).toBe(delhiToTokyo!.perPerson * 2);

    const delhiToNewYork = estimateFlightBudget({
      originPoint: { lat: 28.6139, lng: 77.209 },
      destinationPoint: { lat: 40.7128, lng: -74.006 },
      adults: 1,
      currency: "INR",
      scenario: "expected",
    });
    expect(delhiToNewYork).not.toBeNull();
    expect(delhiToNewYork!.distanceKm).toBeGreaterThan(11600);
    expect(delhiToNewYork!.distanceKm).toBeLessThan(11900);
    expect(delhiToNewYork!.roundTripDistanceKm).toBe(delhiToNewYork!.distanceKm * 2);
  });
});
