import { describe, expect, it } from "vitest";
import { curateResearchPlaces, type ResearchPlace } from "./autonomousItinerary";
import { blankPlan, buildTrip } from "./tripData";

const place = (id: string, name: string, lat: number, lng: number, category = "attraction"): ResearchPlace => ({
  id, name, category, location: { lat, lng }, source: "OpenStreetMap",
  description: name + " visitor information.",
});

describe("autonomous itinerary curation", () => {
  it("turns live research into a populated itinerary for an uncurated city", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-17",
      interests: ["History", "Culture"],
    });
    const result = curateResearchPlaces(trip, [
      place("a", "Senso-ji", 35.7148, 139.7967, "heritage"),
      place("b", "Ueno Park", 35.7146, 139.7732, "nature"),
      place("c", "Tokyo National Museum", 35.7188, 139.7765, "culture"),
    ]);
    const activities = result.days.flatMap(day => day.activities);
    expect(activities).toHaveLength(3);
    expect(activities.map(item => item.title)).toContain("Senso-ji");
    expect(activities.every(item => item.location)).toBe(true);
  });

  it("deduplicates places by normalized name", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-¶»§q«^