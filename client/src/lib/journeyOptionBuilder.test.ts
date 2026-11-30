import { describe, expect, it } from "vitest";
import { createJourneyOptions, isRoadEstimateGeographicallyCompatible } from "./journeyOptionBuilder";

const research = {
  origin: "Jammu",
  destination: "Delhi",
  travelDate: "2026-12-01",
  retrievedAt: new Date().toISOString(),
  road: { status: "route_found", durationMinutes: 720, provider: "OSRM" },
  trainAvailability: {
    status: "offers_found",
    provider: "RailCore",
    trains: [{ trainNumber: "12345", trainName: "Example Express", departureTime: "22:15", arrivalTime: "06:30", durationMinutes: 495 }],
  },
};

describe("createJourneyOptions", () => {
  it("does not present an OSRM route as a direct car journey across a sea gap", () => {
    expect(isRoadEstimateGeographicallyCompatible("Jammu, Jammu and Kashmir, India", "Tokyo, Japan")).toBe(false);
    const result = createJourneyOptions({
      research: {
        ...research,
        origin: "Jammu, Jammu and Kashmir, India",
        destination: "Tokyo, Japan",
        road: { status: "route_found", durationMinutes: 5790, provider: "OSRM" },
        trainAvailability: { status: "no_service_found", provider: "RailCore", trains: [] },
      },
    });
    expect(result.options.some(option => option.legs.some(leg => leg.mode === "car"))).toBe(false);
  });
  it("compares only provider-backed flights, trains and road estimates", () => {
    const result = createJourneyOptions({
      research,
      flights: {
        status: "offers_found",
        provider: "SerpApi",
        checkedAt: new Date().toISOString(),
        offers: [{ id: "flight-1", amount: "4500", currency: "INR", totalDurationMinutes: 95 }],
      },
    });
    expect(result.options).toHaveLength(3);
    expect(result.options.map(option => option.legs[0].mode)).toEqual(
      expect.arrayContaining(["flight", "train", "car"]),
    );
  });

  it("does not collapse a multi-segment flight itinerary into a direct option", () => {
    const now = Date.now();
    const result = createJourneyOptions({
      research: { ...research, road: null, trainAvailability: { status: "no_service_found", provider: "RailCore", trains: [] } },
      flights: {
        status: "offers_found",
        provider: "SerpApi",
        checkedAt: new Date(now).toISOString(),
        offers: [
          { id: "direct", amount: "5000", currency: "INR", totalDurationMinutes: 90, segments: [{ from: "Jammu (IXJ)", to: "Delhi (DEL)" }] },
          { id: "connecting", amount: "4200", currency: "INR", totalDurationMinutes: 250, segments: [{ from: "Jammu (IXJ)", to: "Delhi (DEL)" }, { from: "Delhi (DEL)", to: "Manali (KUU)" }] },
        ],
      },
      now,
    });
    const flights = result.options.filter(option => option.legs[0].mode === "flight");
    expect(flights.map(option => option.legs[0].id)).toEqual(["direct"]);
    expect(flights.every(option => option.connectionStatus === "direct")).toBe(true);
  });

  it("does not invent bus results when a provider has none", () => {
    const result = createJourneyOptions({
      research: { ...research, trainAvailability: { status: "no_service_found", provider: "RailCore", trains: [] } },
      buses: { status: "no_service_found", provider: "Reclaim India GTFS", offers: [] },
    });
    expect(result.options).toHaveLength(1);
    expect(result.options[0].legs[0].mode).toBe("car");
  });

  it("does not claim intermodal connections without exact intermediate nodes", () => {
    const result = createJourneyOptions({
      research,
      flights: { status: "offers_found", provider: "SerpApi", offers: [{ id: "flight-1", amount: "4500", currency: "INR" }] },
      buses: { status: "offers_found", provider: "GTFS", offers: [{ route: "R1", departureTime: "08:00", fromStop: "Jammu", toStop: "Delhi" }] },
    });
    expect(result.options.every(option => option.legs.length === 1)).toBe(true);
  });
  it("preserves Indian train timetable times and rolls overnight arrivals to the next date", () => {
    const result = createJourneyOptions({ research });
    const train = result.options.find(option => option.legs[0].mode === "train")?.legs[0];
    expect(train?.departureAt).toBe("2026-12-01T22:15:00+05:30");
    expect(train?.arrivalAt).toBe("2026-12-02T01:00:00.000Z");
  });

  it("leaves unrecognized or timezone-ambiguous train times unknown", () => {
    const result = createJourneyOptions({
      research: {
        ...research,
        travelDate: undefined,
        trainAvailability: {
          ...research.trainAvailability,
          trains: [{ trainNumber: "12345", trainName: "Example Express", departureTime: "22:15", arrivalTime: "06:30" }],
        },
      },
    });
    const train = result.options.find(option => option.legs[0].mode === "train")?.legs[0];
    expect(train?.departureAt).toBeUndefined();
    expect(train?.arrivalAt).toBeUndefined();
  });
  it("does not turn missing or blank flight fares into zero", () => {
    const now = Date.now();
    const result = createJourneyOptions({
      research,
      flights: {
        status: "offers_found",
        provider: "SerpApi",
        checkedAt: new Date(now).toISOString(),
        offers: [
          { id: "missing-fare", amount: null, currency: "INR" },
          { id: "blank-fare", amount: "", currency: "INR" },
          { id: "known-fare", amount: "4500", currency: "INR" },
        ],
      },
      now,
      priority: "cheapest",
    });
    const flightOptions = result.options.filter(option => option.legs[0].mode === "flight");
    expect(flightOptions).toHaveLength(3);
    expect(flightOptions[0].legs[0].id).toBe("known-fare");
    expect(flightOptions.find(option => option.legs[0].id === "missing-fare")?.price).toBeUndefined();
    expect(flightOptions.find(option => option.legs[0].id === "blank-fare")?.price).toBeUndefined();
  });

  it("excludes flight snapshots older than the five-minute application TTL", () => {
    const now = Date.now();
    const result = createJourneyOptions({
      research: { ...research, retrievedAt: new Date(now).toISOString() },
      flights: {
        status: "offers_found",
        provider: "SerpApi",
        checkedAt: new Date(now - 6 * 60 * 1000).toISOString(),
        offers: [{ id: "stale-flight", amount: "4500", currency: "INR", totalDurationMinutes: 95 }],
      },
      now,
    });
    expect(result.options.some(option => option.legs[0].mode === "flight")).toBe(false);
  });

  it("excludes road estimates older than the 24-hour network snapshot TTL", () => {
    const now = Date.now();
    const result = createJourneyOptions({
      research: { ...research, retrievedAt: new Date(now - 25 * 60 * 60 * 1000).toISOString() },
      now,
    });
    expect(result.options.some(option => option.legs[0].mode === "car")).toBe(false);
  });


  it("excludes train schedules older than the 24-hour schedule snapshot TTL", () => {
    const now = Date.now();
    const result = createJourneyOptions({
      research: {
        ...research,
        retrievedAt: new Date(now).toISOString(),
        trainAvailability: {
          ...research.trainAvailability,
          retrievedAt: new Date(now - 25 * 60 * 60 * 1000).toISOString(),
        },
      },
      now,
    });
    expect(result.options.some(option => option.legs[0].mode === "train")).toBe(false);
  });

  it("excludes bus schedules older than the 24-hour schedule snapshot TTL", () => {
    const now = Date.now();
    const result = createJourneyOptions({
      research: { ...research, retrievedAt: new Date(now).toISOString(), road: null,
        trainAvailability: { status: "no_service_found", provider: "RailCore", trains: [] } },
      buses: {
        status: "offers_found",
        provider: "GTFS",
        checkedAt: new Date(now - 25 * 60 * 60 * 1000).toISOString(),
        offers: [{ feedId: "stale-feed", route: "R1", fromStop: "Jammu", toStop: "Delhi" }],
      },
      now,
    });
    expect(result.options.some(option => option.legs[0].mode === "bus")).toBe(false);
  });

  it("rejects bus stops that do not match the requested city endpoints", () => {
    const result = createJourneyOptions({
      research: { ...research, trainAvailability: { status: "no_service_found", provider: "RailCore", trains: [] }, road: null },
      buses: {
        status: "offers_found",
        provider: "GTFS",
        offers: [
          { feedId: "wrong-route", route: "R9", fromStop: "Srinagar", toStop: "Delhi" },
          { feedId: "right-route", route: "R1", fromStop: "Jammu Tawi", toStop: "Delhi ISBT" },
        ],
      },
    });
    const busOptions = result.options.filter(option => option.legs[0].mode === "bus");
    expect(busOptions).toHaveLength(1);
    expect(busOptions[0].legs[0].id).toContain("right-route");
  });

  it("matches bus stops when the requested city includes state and country", () => {
    const result = createJourneyOptions({
      research: {
        ...research,
        origin: "Jammu, Jammu and Kashmir, India",
        destination: "Delhi, India",
        trainAvailability: { status: "no_service_found", provider: "RailCore", trains: [] },
        road: null,
      },
      buses: {
        status: "offers_found",
        provider: "GTFS",
        offers: [{
          feedId: "qualified-city",
          route: "R1",
          fromStop: "Jammu Tawi Railway Station",
          toStop: "Delhi ISBT",
        }],
      },
    });
    expect(result.options.filter(option => option.legs[0].mode === "bus")).toHaveLength(1);
  });

  it("rejects stop names that share only one word with a multi-word city", () => {
    const result = createJourneyOptions({
      research: {
        ...research,
        origin: "New York",
        destination: "Boston",
        trainAvailability: { status: "no_service_found", provider: "RailCore", trains: [] },
        road: null,
      },
      buses: {
        status: "offers_found",
        provider: "GTFS",
        offers: [{ feedId: "partial-city", route: "R3", fromStop: "York Bus Terminal", toStop: "Boston South Station" }],
      },
    });
    expect(result.options.filter(option => option.legs[0].mode === "bus")).toHaveLength(0);
  });

  it("matches Delhi stops for the New Delhi city alias", () => {
    const result = createJourneyOptions({
      research: {
        ...research,
        origin: "New Delhi, India",
        destination: "Agra, Uttar Pradesh, India",
        trainAvailability: { status: "no_service_found", provider: "RailCore", trains: [] },
        road: null,
      },
      buses: {
        status: "offers_found",
        provider: "GTFS",
        offers: [{
          feedId: "delhi-alias",
          route: "R2",
          fromStop: "Delhi ISBT Kashmere Gate",
          toStop: "Agra ISBT",
        }],
      },
    });
    expect(result.options.filter(option => option.legs[0].mode === "bus")).toHaveLength(1);
  });

  it("keeps same-route bus offers from different GTFS feeds distinct", () => {
    const result = createJourneyOptions({
      research: { ...research, trainAvailability: { status: "no_service_found", provider: "RailCore", trains: [] }, road: null },
      buses: {
        status: "offers_found",
        provider: "Mobility Database India GTFS",
        offers: [
          { feedId: "feed-a", route: "R1", departureTime: "08:00", fromStop: "Jammu", toStop: "Delhi" },
          { feedId: "feed-b", route: "R1", departureTime: "08:00", fromStop: "Jammu", toStop: "Delhi" },
        ],
      },
    });
    const busOptions = result.options.filter(option => option.legs[0].mode === "bus");
    expect(busOptions).toHaveLength(2);
    expect(new Set(busOptions.map(option => option.legs[0].id)).size).toBe(2);
  });

});
