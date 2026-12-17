import { describe, expect, it } from "vitest";
import { blankPlan, buildTrip } from "./tripData";

describe("buildTrip destination integrity", () => {
  it("does not fill an uncurated international destination with generic city stops", () => {
    const trip = buildTrip({
      ...blankPlan,
      destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      budget: 0,
      currency: "USD",
      startDate: "2027-01-14",
      endDate: "2027-01-17",
    });

    expect(trip.destination.name).toBe("Tokyo, Japan");
    expect(trip.days).toHaveLength(3);
    expect(trip.days.flatMap(day => day.activities)).toHaveLength(0);
    expect(trip.days[0].subtitle).toContain("No verified local places");
    expect(trip.budget.total).toBe(0);
  });

  it("keeps destination-authored stops for curated destinations", () => {
    const trip = buildTrip({
      ...blankPlan,
      destination: "Jaipur",
      budget: 0,
      startDate: "2027-01-14",
      endDate: "2027-01-17",
    });

    expect(trip.days.flatMap(day => day.activities).length).toBeGreaterThan(0);
    expect(trip.days.flatMap(day => day.activities).some(activity => activity.title === "Amber Fort ramparts")).toBe(true);
    expect(trip.budget.total).toBe(0);
  });
  it("never repeats curated stops to fill every day", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Jaipur", travelStyle: "Packed",
      startDate: "2027-01-14", endDate: "2027-01-19",
    });
    const act¶»§q«^