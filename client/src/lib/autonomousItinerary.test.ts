import { describe, expect, it } from "vitest";
import { buildSingleDayPlan, curateResearchPlaces, scheduleActivitiesWithRouteLegs, type ResearchPlace } from "./autonomousItinerary";
import { blankPlan, buildTrip } from "./tripData";

const place = (id: string, name: string, lat: number, lng: number, category = "attraction"): ResearchPlace => ({
  id, name, category, location: { lat, lng }, source: "OpenStreetMap",
  description: name + " is a researched visitor place with useful historical context and practical visitor information.",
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

  it("keeps geographically clustered research spread across every available day", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-16",
    });
    const result = curateResearchPlaces(trip, [
      place("a", "Museum One", 35.680, 139.650, "culture"),
      place("b", "Museum Two", 35.681, 139.651, "culture"),
      place("c", "Garden One", 35.682, 139.652, "nature"),
      place("d", "Temple One", 35.683, 139.653, "heritage"),
      place("e", "Gallery One", 35.684, 139.654, "culture"),
      place("f", "Park One", 35.685, 139.655, "nature"),
    ]);
    expect(result.days.filter(day => day.activities.length > 0)).toHaveLength(trip.days.length);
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

  it("adds a clearly labelled lunch pause between midday visits without inventing a restaurant", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-14",
    });
    const result = curateResearchPlaces(trip, [
      place("a", "Morning Museum", 35.68, 139.65, "culture"),
      place("b", "Afternoon Garden", 35.82, 139.66, "nature"),
    ]);
    const activities = result.days[0].activities;
    const lunch = activities.find(activity => activity.kind === "meal_break");
    expect(lunch).toBeDefined();
    expect(lunch?.title).toBe("Lunch break");
    expect(lunch?.location).toBeUndefined();
    expect(lunch?.description).toContain("No venue or booking is assumed");
    expect(activities.filter(activity => activity.kind === "meal_break")).toHaveLength(1);
  });

  it("adds lunch before a venue whose opening hours push its visit into the afternoon", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Paris, France",
      destinationLocation: { lat: 48.8566, lng: 2.3522 },
      startDate: "2027-01-14", endDate: "2027-01-15",
    });
    const venue = place("afternoon", "Afternoon Museum", 48.87, 2.35, "culture");
    venue.openingHours = "Mo-Su 13:00-18:00";
    const result = curateResearchPlaces(trip, [
      place("morning", "Morning Gallery", 48.857, 2.352, "culture"),
      venue,
    ]);
    const activities = result.days.flatMap(day => day.activities);
    const lunch = activities.find(activity => activity.kind === "meal_break");
    const museum = activities.find(activity => activity.title === "Afternoon Museum");
    expect(lunch).toBeDefined();
    expect(museum).toBeDefined();
    expect(Number(museum!.time.slice(0, 2))).toBeGreaterThanOrEqual(13);
  });

  it("does not add a lunch break to a single-stop day", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-14",
    });
    const result = curateResearchPlaces(trip, [
      place("a", "One Museum", 35.68, 139.65, "culture"),
    ]);
    expect(result.days[0].activities.some(activity => activity.kind === "meal_break")).toBe(false);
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

  it("rejects generic one-word descriptions instead of presenting them as visitor guidance", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Jammu, India",
      destinationLocation: { lat: 32.7266, lng: 74.8570 },
      startDate: "2027-01-14", endDate: "2027-01-14",
    });
    const generic = place("generic", "Unnamed Park", 32.73, 74.85);
    generic.description = "Park";
    expect(curateResearchPlaces(trip, [generic]).days.flatMap(day => day.activities)).toHaveLength(0);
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


  it("schedules new research after the latest existing stop even when the day array is out of order", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-14",
    });
    trip.days[0].activities = [
      {
        id: "late", time: "18:00", title: "Evening visit",
        description: "An existing evening stop.", category: "Culture",
        cost: 0, duration: "1 hr", distance: "0 km", marker: 1,
        location: { lat: 35.68, lng: 139.65 },
      },
      {
        id: "early", time: "10:00", title: "Morning visit",
        description: "An existing morning stop.", category: "Culture",
        cost: 0, duration: "2 hr", distance: "0 km", marker: 2,
        location: { lat: 35.681, lng: 139.651 },
      },
    ];
    const result = curateResearchPlaces(trip, [
      place("new", "Night Garden", 35.682, 139.652, "nature"),
    ]);
    const added = result.days[0].activities.find(item => item.id === "research-new");
    expect(added).toBeDefined();
    expect(Number(added!.time.slice(0, 2))).toBeGreaterThanOrEqual(19);
  });

  it("does not add a researched stop when existing activities already occupy the day past the planning cutoff", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Tokyo, Japan",
      destinationLocation: { lat: 35.6762, lng: 139.6503 },
      startDate: "2027-01-14", endDate: "2027-01-14",
    });
    trip.days[0].activities = [{
      id: "late", time: "20:00", title: "Late existing visit",
      description: "An existing late stop.", category: "Culture",
      cost: 0, duration: "2 hr", distance: "0 km", marker: 1,
      location: { lat: 35.68, lng: 139.65 },
    }];
    const result = curateResearchPlaces(trip, [
      place("new", "Night Garden", 35.682, 139.652, "nature"),
    ]);
    expect(result.days[0].activities.some(item => item.id === "research-new")).toBe(false);
  });

  it("does not invent activities when research returns nothing", () => {
    const trip = buildTrip({
      ...blankPlan, destination: "Unlisted City",
      destinationLocation: { lat: 12, lng: 12 },
      startDate: "2027-01-14", endDate: "2027-01-16",
    });
    expect(curateResearchPlaces(trip, []).days.flatMap(day => day.activities)).toHaveLength(0);
  });
  it("pushes a later stop back when the routed transfer would overlap its visit", () => {
    const activities = [
      { id: "a", time: "09:00", title: "First", description: "", category: "Culture" as const, cost: 0, duration: "90 min", distance: "", marker: 1, location: { lat: 48.86, lng: 2.33 } },
      { id: "b", time: "10:30", title: "Second", description: "", category: "Culture" as const, cost: 0, duration: "60 min", distance: "", marker: 2, location: { lat: 48.85, lng: 2.34 } },
      { id: "c", time: "12:00", title: "Third", description: "", category: "Culture" as const, cost: 0, duration: "60 min", distance: "", marker: 3, location: { lat: 48.84, lng: 2.35 } },
    ];
    const result = scheduleActivitiesWithRouteLegs(activities, [
      { distanceKm: 3, durationMinutes: 25, duration: "25m" },
      { distanceKm: 4, durationMinutes: 35, duration: "35m" },
    ]);
    expect(result.map(item => item.time)).toEqual(["09:00", "10:55", "12:30"]);
    expect(result[1].travelTime).toBe("~25 min routed travel");
    expect(result[2].travelTime).toBe("~35 min routed travel");
  });

  it("does not move activities when routed travel already fits the schedule", () => {
    const activities = [
      { id: "a", time: "09:00", title: "First", description: "", category: "Culture" as const, cost: 0, duration: "60 min", distance: "", marker: 1, location: { lat: 48.86, lng: 2.33 } },
      { id: "b", time: "11:00", title: "Second", description: "", category: "Culture" as const, cost: 0, duration: "60 min", distance: "", marker: 2, location: { lat: 48.85, lng: 2.34 } },
    ];
    expect(scheduleActivitiesWithRouteLegs(activities, [
      { distanceKm: 3, durationMinutes: 25, duration: "25m" },
    ])).toBe(activities);
  });

  it("aligns routed legs to the exact routed stop IDs when an activity has no coordinates", () => {
    const activities = [
      { id: "a", time: "09:00", title: "First", description: "", category: "Culture" as const, cost: 0, duration: "60 min", distance: "", marker: 1, location: { lat: 48.86, lng: 2.33 } },
      { id: "unmapped", time: "10:00", title: "Unmapped pause", description: "", category: "Culture" as const, cost: 0, duration: "30 min", distance: "", marker: 2 },
      { id: "c", time: "10:30", title: "Third", description: "", category: "Culture" as const, cost: 0, duration: "60 min", distance: "", marker: 3, location: { lat: 48.84, lng: 2.35 } },
    ];
    const result = scheduleActivitiesWithRouteLegs(activities, [
      { distanceKm: 4, durationMinutes: 35, duration: "35m" },
    ], ["a", "c"]);
    expect(result[2].time).toBe("11:05");
    expect(result[2].travelTime).toBe("~35 min routed travel");
  });

  it("does not change an itinerary when route legs are unavailable", () => {
    const activities = [
      { id: "a", time: "09:00", title: "First", description: "", category: "Culture" as const, cost: 0, duration: "60 min", distance: "", marker: 1, location: { lat: 48.86, lng: 2.33 } },
      { id: "b", time: "09:30", title: "Second", description: "", category: "Culture" as const, cost: 0, duration: "60 min", distance: "", marker: 2, location: { lat: 48.85, lng: 2.34 } },
    ];
    expect(scheduleActivitiesWithRouteLegs(activities, [])).toBe(activities);
  });

  it("schedules long-haul Day 1 lightly at 3 PM and clusters stops in one NYC neighborhood", () => {
    const trip = buildTrip({
      ...blankPlan,
      startLocation: "New Delhi, India",
      destination: "New York, United States",
      destinationLocation: { lat: 40.758, lng: -73.9855 },
      startDate: "2027-01-15",
      endDate: "2027-01-22",
      travelStyle: "Packed",
    });
    const nycPlaces: ResearchPlace[] = [
      { ...place("moma", "Museum of Modern Art", 40.7614, -73.9776, "culture"), image: "https://example.com/moma.jpg", wikipediaUrl: "https://en.wikipedia.org/wiki/MoMA" },
      { ...place("rock", "Rockefeller Center", 40.7587, -73.9787, "attraction"), image: "https://example.com/rock.jpg" },
      { ...place("bryant", "Bryant Park", 40.7536, -73.9832, "nature"), image: "https://example.com/bryant.jpg" },
      { ...place("staten", "Staten Island Greenbelt", 40.583, -74.149, "nature"), image: "https://example.com/si.jpg" },
      { ...place("bronx", "Bronx Zoo", 40.8506, -73.877, "family"), image: "https://example.com/bx.jpg" },
    ];
    const updated = buildSingleDayPlan(trip, 0, nycPlaces, {
      startHour: 15,
      maxStops: 3,
      clusterByNeighborhood: true,
      arrivalNote: "After ~16 hr flight (IST → EST, -10.5 hrs)",
    });

    const day1 = updated.days[0];
    expect(day1.activities.length).toBeLessThanOrEqual(3);
    expect(day1.activities[0].time).toBe("15:00");
    expect(day1.subtitle).toContain("IST → EST, -10.5 hrs");
    const titles = day1.activities.map(a => a.title);
    expect(titles).not.toContain("Staten Island Greenbelt");
    expect(titles).not.toContain("Bronx Zoo");
  });
});
