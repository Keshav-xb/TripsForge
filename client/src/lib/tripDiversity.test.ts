import { describe, expect, it } from "vitest";
import { buildTrip, defaultPlan, diversifyTripWithPlaces } from "./tripData";

function dateAfter(date: string, days: number) {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + days);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

describe("unique itinerary planning", () => {
  it("does not replace already-unique curated stops", () => {
    const trip = buildTrip({
      ...defaultPlan,
      destination: "Jaipur",
      startLocation: "Delhi",
      interests: ["History", "Food", "Architecture"],
      endDate: dateAfter(defaultPlan.startDate, 2),
    });
    const places = [{ id: "live-1", name: "A different live place", category: "Food" as const, location: { lat: 26.91, lng: 75.78 } }];
    const diversified = diversifyTripWithPlaces(trip, places);
    expect(diversified.days[0].activities.map(activity => activity.title)).toEqual(trip.days[0].activities.map(activity => activity.title));
  });

  it("replaces repeated generated stops with distinct live places across days", () => {
    const trip = buildTrip({
      ...defaultPlan,
      destination: "Jaipur",
      startLocation: "Delhi",
      interests: ["History", "Food", "Architecture"],
      endDate: dateAfter(defaultPlan.startDate, 4),
      travelStyle: "Packed",
    });
    const places = [
      "Amber Sky Kitchen",
      "Pink City Ceramics",
      "Lakeside Courtyard",
      "Moonlit Bazaar",
      "Hawa Mahal Rooftop",
      "Jal Mahal Garden Walk",
      "Bapu Bazaar Textiles",
      "Nahargarh Sunset Point",
    ].map((name, index) => ({
      id: `live-${index}`,
      name,
      category: "Local pick" as const,
      location: { lat: 26.9 + index / 100, lng: 75.78 + index / 100 },
    }));
    const diversified = diversifyTripWithPlaces(trip, places);
    const originalTitles = trip.days.flatMap(day => day.activities.map(activity => activity.title));
    const titles = diversified.days.flatMap(day => day.activities.map(activity => activity.title));
    expect(new Set(titles).size).toBeGreaterThan(new Set(originalTitles).size);
    expect(titles).toContain("Amber Sky Kitchen");
    expect(new Set(titles).size).toBeGreaterThanOrEqual(20);
  });
});
