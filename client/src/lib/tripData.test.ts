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

  it("preserves exact planner syncedBudget without recalculation drift and supports 7-night trips", () => {
    const trip = buildTrip({
      ...blankPlan,
      startLocation: "New Delhi, India",
      destination: "New York, United States",
      destinationLocation: { lat: 40.7128, lng: -74.006 },
      startDate: "2027-01-15",
      endDate: "2027-01-22",
      currency: "INR",
      budget: 215000,
      syncedBudget: {
        transportation: 82000,
        hotels: 98000,
        food: 35000,
        activities: 0,
        miscellaneous: 0,
        total: 215000,
        currency: "INR",
        source: "planner_live",
      },
    });

    expect(trip.days).toHaveLength(7);
    expect(trip.destination.image).toBe("/assets/hero-newyork.jpg");
    expect(trip.budget.transportation).toBe(82000);
    expect(trip.budget.hotels).toBe(98000);
    expect(trip.budget.food).toBe(35000);
    expect(trip.budget.activities).toBe(0);
    expect(trip.budget.miscellaneous).toBe(0);
    expect(trip.budget.total).toBe(215000);
  });
});
