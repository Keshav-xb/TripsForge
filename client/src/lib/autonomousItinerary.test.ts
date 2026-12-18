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
      startDate: "2027-01-14", endDate: "2027-01-16",
    });
    const result = curateResearchPlaces(trip, [
      place("a", "  Senso-ji  ", 35.7148, 139.7967),
      place("b", "senso ji", 35.7148, 139.7967),
    ]);
    expect(result.days.flatMap(day => day.activities)).toHaveLength(1);
  });

  it("filters lodging and unrelated food stops unless food is an expressed interest", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-16",
      interests: ["History"],
    });
    const result = curateResearchPlaces(trip, [
      { ...place("hotel", "Hotel Example", 35.68, 139.65), category: "lodging", kind: "hotel" },
      place("cafe", "Cafe Example", 35.68, 139.66, "food"),
      place("temple", "Historic Temple", 35.69, 139.67, "heritage"),
    ]);
    expect(result.days.flatMap(day => day.activities).map(item => item.title)).toEqual(["Historic Temple"]);
  });

  it("groups nearby places into the same day instead of spreading adjacent stops", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-16",
      interests: ["History", "Culture"],
    });
    const result = curateResearchPlaces(trip, [
      place("a", "Asakusa Temple", 35.7148, 139.7967, "heritage"),
      place("b", "Asakusa Museum", 35.7152, 139.7971, "culture"),
      place("c", "Ueno Park", 35.7146, 139.7732, "nature"),
      place("d", "Ueno Museum", 35.7188, 139.7765, "culture"),
      place("e", "Shibuya Crossing", 35.6595, 139.7005, "attraction"),
      place("f", "Meiji Shrine", 35.6764, 139.6993, "heritage"),
    ]);
    const groups = result.days.map(day => day.activities.map(activity => activity.title));
    expect(groups.some(group => group.includes("Asakusa Temple") && group.includes("Asakusa Museum"))).toBe(true);
    expect(groups.some(group => group.includes("Ueno Park") && group.includes("Ueno Museum"))).toBe(true);
    expect(groups.some(group => group.includes("Shibuya Crossing") && group.includes("Meiji Shrine"))).toBe(true);
  });

  it("distributes a small number of places across separate trip days", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Paris, France",
      destinationLocation: { lat: 48.8566, lng: 2.3522 },
      startDate: "2027-04-12", endDate: "2027-04-14",
    });
    const result = curateResearchPlaces(trip, [
      place("a", "Louvre Museum", 48.8606, 2.3376, "culture"),
      place("b", "Eiffel Tower", 48.8584, 2.2945, "attraction"),
    ]);
    expect(result.days.filter(day => day.activities.length > 0)).toHaveLength(2);
  });

  it("treats weekdays omitted from explicit opening-hour rules as closed", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Paris, France",
      destinationLocation: { lat: 48.8566, lng: 2.3522 },
      startDate: "2027-04-11", endDate: "2027-04-11",
    });
    const venue = place("museum", "Weekday Museum", 48.86, 2.33, "culture");
    venue.kind = "museum";
    venue.openingHours = "Mo-Fr 09:00-17:00";
    expect(curateResearchPlaces(trip, [venue]).days.flatMap(day => day.activities)).toHaveLength(0);
  });

  it("schedules a venue inside its published opening window", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-15",
    });
    const venue = place("museum", "City Museum", 35.68, 139.66, "culture");
    venue.kind = "museum";
    venue.openingHours = "Mo-Su 10:00-17:00";
    const result = curateResearchPlaces(trip, [venue]);
    const activity = result.days.flatMap(day => day.activities)[0];
    expect(activity.time).toBe("10:00");
    expect(activity.travelTime).toMatch(/transfer/);
  });

  it("moves a venue to a later trip day when its published schedule says it is closed", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Paris, France",
      destinationLocation: { lat: 48.8566, lng: 2.3522 },
      startDate: "2027-04-11", endDate: "2027-04-13",
    });
    const venue = place("museum", "Weekday Museum", 48.86, 2.33, "culture");
    venue.kind = "museum";
    venue.openingHours = "Mo-Fr 10:00-17:00";
    const result = curateResearchPlaces(trip, [venue]);
    expect(result.days[0].activities).toHaveLength(0);
    expect(result.days[1].activities[0]?.time).toBe("10:00");
  });

  it("honors AI-provided day assignments while keeping every stop grounded", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-17",
    });
    const places = [
      place("a", "Asakusa Temple", 35.7148, 139.7967, "heritage"),
      place("b", "Ueno Museum", 35.7188, 139.7765, "culture"),
      place("c", "Shibuya Crossing", 35.6595, 139.7005, "attraction"),
    ];
    const result = curateResearchPlaces(trip, places, [
      { day: 1, placeIds: ["a"] },
      { day: 2, placeIds: ["b"] },
      { day: 3, placeIds: ["c", "not-a-real-place"] },
    ]);
    expect(result.days.map(day => day.activities[0]?.title)).toEqual([
      "Asakusa Temple", "Ueno Museum", "Shibuya Crossing",
    ]);
  });

  it("does not schedule a venue on a day explicitly marked closed", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-17", endDate: "2027-01-17",
    });
    const venue = place("museum", "Closed Museum", 35.68, 139.66, "culture");
    venue.kind = "museum";
    venue.openingHours = "Su off";
    expect(curateResearchPlaces(trip, [venue]).days.flatMap(day => day.activities)).toHaveLength(0);
  });

  it("does not add places without a sourced description", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-16",
    });
    const placeWithoutDescription = place("empty", "Unverified Place", 35.68, 139.65);
    placeWithoutDescription.description = "";
    expect(curateResearchPlaces(trip, [placeWithoutDescription]).days.flatMap(day => day.activities)).toHaveLength(0);
  });

  it("preserves non-Latin destination names during global deduplication", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-16",
    });
    const result = curateResearchPlaces(trip, [
      place("a", "浅草寺", 35.7148, 139.7967, "heritage"),
      place("b", "浅草寺", 35.7148, 139.7967, "heritage"),
    ]);
    expect(result.days.flatMap(day => day.activities).map(item => item.title)).toEqual(["浅草寺"]);
  });

  it("does not invent activities when research returns nothing", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Unlisted City",
      destinationLocation: { lat: 12, lng: 12 },
      startDate: "2027-01-14", endDate: "2027-01-16",
    });
    expect(curateResearchPlaces(trip, []).days.flatMap(day => day.activities)).toHaveLength(0);
  });
});
