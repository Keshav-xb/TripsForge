import { describe, expect, it } from "vitest";
import { blankPlan, buildTrip } from "./tripData";

describe("buildTrip destination integrity", () => {
  it("builds a destination-specific Tokyo itinerary", () => {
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
    expect(trip.days.flatMap(day => day.activities).length).toBeGreaterThan(0);
    expect(trip.days.flatMap(day => day.activities).some(activity => activity.title === "Senso-ji and Nakamise Street")).toBe(true);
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
    const activities = trip.days.flatMap(day => day.activities);
    const titles = activities.map(activity => activity.title);
    expect(new Set(titles).size).toBe(titles.length);
    expect(activities.length).toBeLessThanOrEqual(trip.destination.activities.length);
  });

  it("does not invent route distance, travel time or a quality score", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Jaipur",
      startDate: "2027-01-14", endDate: "2027-01-17",
    });
    expect(trip.totalDistance).toBe(0);
    expect(trip.travelTime).toBe("Not calculated");
    expect(trip.score).toBe(0);
  });
});
