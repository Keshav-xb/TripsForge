import { describe, expect, it } from "vitest";
import { formatCleanPlaceLabel, getCategoryVisual, splitDestinationName } from "./destinationFormat";
import { buildSingleDayPlan, type ResearchPlace } from "./autonomousItinerary";
import type { ForgedTrip } from "./tripData";

const sampleTrip: ForgedTrip = {
  destination: {
    name: "Jaipur, Jaipur District, Rajasthan, India",
    location: { lat: 26.9124, lng: 75.7873 },
    country: "India",
    image: "",
    summary: "",
  },
  plan: {
    origin: "Delhi",
    destination: "Jaipur",
    startDate: "2026-12-26",
    endDate: "2026-12-28",
    adults: 2,
    children: 0,
    budgetLevel: "Balanced",
    travelStyle: "Balanced",
    interests: ["Heritage", "Culture"],
    currency: "INR",
  },
  days: [
    { day: 1, title: "Day 1", subtitle: "Open day", activities: [] },
    { day: 2, title: "Day 2", subtitle: "Open day", activities: [] },
  ],
  budget: {
    transportation: 0,
    hotels: 0,
    food: 0,
    activities: 0,
    miscellaneous: 0,
    total: 0,
  },
};

const samplePlaces: ResearchPlace[] = [
  {
    id: "p1",
    name: "Amber Fort",
    category: "heritage",
    kind: "castle",
    description: "",
    address: "Devisinghpura, Amer, Jaipur",
    location: { lat: 26.9855, lng: 75.8513 },
  },
  {
    id: "p2",
    name: "Hawa Mahal",
    category: "heritage",
    kind: "monument",
    description: "Iconic sandstone palace built in 1799 with 953 small windows.",
    location: { lat: 26.9239, lng: 75.8267 },
  },
  {
    id: "p3",
    name: "Johari Bazaar",
    category: "culture",
    kind: "marketplace",
    description: "",
    location: { lat: 26.9196, lng: 75.8271 },
  },
  {
    id: "p4",
    name: "Random Budget Hotel",
    category: "lodging",
    kind: "hotel",
    description: "Rooms available.",
    location: { lat: 26.915, lng: 75.8 },
  },
];

describe("destinationFormat", () => {
  it("splits verbose geocoder names into clean title and region", () => {
    expect(splitDestinationName("Jaipur, Jaipur County, Rajasthan, India")).toEqual({
      title: "Jaipur",
      region: "Rajasthan, India",
    });
    expect(splitDestinationName("")).toEqual({ title: "", region: "" });
    expect(formatCleanPlaceLabel("Tokyo, Tokyo, Japan")).toBe("Tokyo, Japan");
    expect(formatCleanPlaceLabel("Osaka, osaka, Japan")).toBe("Osaka, Japan");
  });

  it("returns calm editorial fallback visuals for known and unknown categories", () => {
    expect(getCategoryVisual("food").label).toBe("Food & dining");
    expect(getCategoryVisual("history").label).toBe("Heritage");
    expect(getCategoryVisual("unknown").label).toBe("Attraction");
  });
});

describe("buildSingleDayPlan", () => {
  it("builds only the requested day and includes named landmarks even without long blurbs", () => {
    const updated = buildSingleDayPlan(sampleTrip, 0, samplePlaces);
    expect(updated.days[1].activities.length).toBe(0);
    const titles = updated.days[0].activities.map(a => a.title);
    expect(titles).toContain("Amber Fort");
    expect(titles).toContain("Hawa Mahal");
    expect(titles).toContain("Johari Bazaar");
    expect(titles).toContain("Lunch break");
    expect(titles).not.toContain("Random Budget Hotel");
    expect(updated.days[0].activities.length).toBe(4);
    expect(updated.days[0].activities.every(a => !/openstreetmap/i.test(a.description))).toBe(true);
  });

  it("does not duplicate already-scheduled places when building a second day", () => {
    const withDayOne = buildSingleDayPlan(sampleTrip, 0, samplePlaces);
    const withDayTwo = buildSingleDayPlan(withDayOne, 1, samplePlaces);
    expect(withDayTwo.days[1].activities.length).toBe(0);
  });
});
