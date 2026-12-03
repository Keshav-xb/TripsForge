import { describe, expect, it } from "vitest";
import { buildTrip, defaultPlan, diversifyTripWithPlaces } from "./tripData";

describe("unique itinerary planning", () => {
  it("does not replace already-unique curated stops", () => {
    const trip = buildTrip({
      ...defaultPlan,
      destination: "Jaipur",
      startLocation: "Delhi",
      interests: ["History", "Food", "Architecture"],
      endDate: "2026-10-18",
    });
    const places = [
      {
        id: "live-1",
        name: "A different live place",
        category: "Food" as const,
        location: { lat: 26.91, lng: 75.78 },
      },
    ];
    const diversified = diversifyTripWithPlaces(trip, places);
    expect(diversified.days[0].activities.map(activity => activity.title)).toEqual(
      trip.days[0].activities.map(activity => activity.title)
    );
  });

  it("replaces repeated generated stops with distinct live places across days", () => {
    const trip = buildTrip({
      ...defaultPlan,
      destination: "Jaipur",
      startLocation: "Delhi",
      interests: ["History", "Food", "Architecture"],
      startDate: "2026-10-18",
      endDate: "2026-10-21",
      travelStyle: "Packed",
    });
    const places = [
      "Amber Sky Kitchen",
      "Pink City Ceramics",
      "Lakeside Courtyard",
      "Moonlit Bazaar",
    ].map((name, index) => ({
      id: `live-${index}`,
      name,
      category: "Local pick" as const,
      location: { lat: 26.9 + index / 100, lng: 75.78 + index / 100 },
    }));

    const originalActivities = trip.days.flatMap(day => day.activities);
    const diversified = diversifyTripWithPlaces(trip, places);
    const activities = diversified.days.flatMap(day => day.activities);
    const titles = activities.map(activity => activity.title);
    const originalUniqueCount = new Set(originalActivities.map(activity => activity.title)).size;

    // A 3-day packed itinerary has 18 activity slots, so a 20-title
    // threshold is impossible. Assert the actual product invariants instead.
    expect(activities).toHaveLength(originalActivities.length);
    expect(new Set(titles).size).toBeGreaterThan(originalUniqueCount);
    expect(new Set(titles).size).toBe(titles.length);
    for (const place of places) {
      expect(titles).toContain(place.name);
    }
  });
});
