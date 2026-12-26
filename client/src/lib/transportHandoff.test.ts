import { describe, expect, it } from "vitest";
import {
  buildIntercityLinks,
  buildRideOptions,
  detectTravelRegion,
  getDriverPhrase,
  getOutsideTransportRecommendations,
} from "./transportHandoff";

describe("detectTravelRegion", () => {
  it("matches major regions by destination name", () => {
    expect(detectTravelRegion("Jaipur, India")).toBe("india");
    expect(detectTravelRegion("Kyoto, Japan")).toBe("japan");
    expect(detectTravelRegion("Bangkok, Thailand")).toBe("sea");
    expect(detectTravelRegion("London, United Kingdom")).toBe("uk");
    expect(detectTravelRegion("Paris, France")).toBe("europe");
    expect(detectTravelRegion("New York, USA")).toBe("north_america");
    expect(detectTravelRegion("Seoul, South Korea")).toBe("korea");
    expect(detectTravelRegion("Dubai, UAE")).toBe("middle_east");
  });

  it("falls back to coordinates when destination text is ambiguous", () => {
    expect(detectTravelRegion("Unknown City", { lat: 34.6937, lng: 135.5023 })).toBe("japan");
    expect(detectTravelRegion("Unknown City", { lat: 26.9124, lng: 75.7873 })).toBe("india");
    expect(detectTravelRegion("Unknown City", { lat: 13.7563, lng: 100.5018 })).toBe("sea");
    expect(detectTravelRegion("Unknown City", { lat: 48.8566, lng: 2.3522 })).toBe("europe");
    expect(detectTravelRegion("Unknown City", { lat: 40.7128, lng: -74.006 })).toBe("north_america");
  });
});

describe("buildRideOptions", () => {
  const origin = { lat: 26.9124, lng: 75.7873 };
  const dest = { lat: 26.9855, lng: 75.8513 };

  it("returns Uber, Ola, and Rapido for India with pre-filled coordinates", () => {
    const options = buildRideOptions({
      region: "india",
      origin,
      originLabel: "Jaipur Junction",
      destination: dest,
      destinationLabel: "Amber Fort",
    });
    expect(options.map(o => o.id)).toEqual(["uber", "ola", "rapido"]);
    expect(options[0].url).toContain("dropoff%5Blatitude%5D=26.985500");
    expect(options[0].url).toContain("pickup%5Blatitude%5D=26.912400");
    expect(options[1].url).toContain("drop_lat=26.985500");
    expect(options[1].url).toContain("lat=26.912400");
  });

  it("returns Grab and Uber for Southeast Asia", () => {
    const options = buildRideOptions({
      region: "sea",
      destination: { lat: 13.75, lng: 100.49 },
      destinationLabel: "Grand Palace",
    });
    expect(options.map(o => o.id)).toEqual(["grab", "uber"]);
    expect(options[0].url).toContain("dropOffLatLng=13.750000%2C100.490000");
  });

  it("returns Uber and Lyft for North America and Uber and Bolt for Europe", () => {
    const us = buildRideOptions({
      region: "north_america",
      destination: { lat: 40.758, lng: -73.9855 },
      destinationLabel: "Times Square",
    });
    expect(us.map(o => o.id)).toEqual(["uber", "lyft"]);

    const eu = buildRideOptions({
      region: "europe",
      destination: { lat: 48.8584, lng: 2.2945 },
      destinationLabel: "Eiffel Tower",
    });
    expect(eu.map(o => o.id)).toEqual(["uber", "bolt"]);
  });

  it("returns empty list for Null Island coordinates", () => {
    expect(
      buildRideOptions({
        region: "india",
        destination: { lat: 0, lng: 0 },
        destinationLabel: "Invalid",
      }),
    ).toEqual([]);
  });
});

describe("buildIntercityLinks", () => {
  it("returns 12Go, redBus, and Rome2Rio for Indian routes", () => {
    const links = buildIntercityLinks({
      origin: "Delhi",
      destination: "Jaipur",
      travelDate: "2026-12-28",
      mode: "bus",
    });
    expect(links.map(l => l.id)).toEqual(["12go", "redbus", "rome2rio"]);
    expect(links[0].url).toContain("12go.asia/en/travel/delhi/jaipur?date=2026-12-28");
    expect(links[1].url).toContain("redbus.in/bus-tickets/delhi-to-jaipur");
  });

  it("returns 12Go and Rome2Rio for Japan rail routes", () => {
    const links = buildIntercityLinks({
      origin: "Tokyo, Japan",
      destination: "Kyoto, Japan",
      travelDate: "2027-04-02",
      mode: "train",
    });
    expect(links.map(l => l.id)).toEqual(["12go", "rome2rio"]);
  });

  it("returns Omio and Rome2Rio for European routes", () => {
    const links = buildIntercityLinks({
      origin: "Paris",
      destination: "Amsterdam",
      mode: "train",
    });
    expect(links.map(l => l.id)).toEqual(["omio", "rome2rio"]);
  });
});

describe("getDriverPhrase", () => {
  it("returns polite local phrases for common travel countries", () => {
    expect(getDriverPhrase("japan", "Kyoto").nativeText).toBe("こちらまでお願いします");
    expect(getDriverPhrase("india", "Jaipur").language).toBe("Hindi");
    expect(getDriverPhrase("sea", "Bangkok, Thailand").language).toBe("Thai");
    expect(getDriverPhrase("europe", "Paris, France").language).toBe("French");
    expect(getDriverPhrase("uk", "London").language).toBe("English");
  });
});

describe("getOutsideTransportRecommendations", () => {
  it("recommends SmartEX, JR Pass, and Klook for Japan routes", () => {
    const recs = getOutsideTransportRecommendations({ origin: "Tokyo, Japan", destination: "Osaka" });
    expect(recs.map(r => r.id)).toEqual(["smartex", "jrpass", "klook-jp"]);
  });

  it("recommends IRCTC, ixigo, and Google Flights for India routes", () => {
    const recs = getOutsideTransportRecommendations({ origin: "Delhi", destination: "Jaipur" });
    expect(recs.map(r => r.id)).toEqual(["irctc", "ixigo", "gflights-in"]);
  });

  it("recommends Trainline, FlixBus, and Google Flights for European routes", () => {
    const recs = getOutsideTransportRecommendations({ origin: "Paris", destination: "Amsterdam" });
    expect(recs.map(r => r.id)).toEqual(["raileurope", "flixbus", "gflights-eu"]);
  });
});
