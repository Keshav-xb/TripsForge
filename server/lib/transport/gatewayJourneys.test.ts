import { describe, expect, it } from "vitest";
import { createCityAirportGatewayFallback, pendingOnwardTransit, buildFlightHubPairs, filterActionableGatewayResults, filterGatewaysToCountry, filterTransferHubsToCountry, areSameKnownCountries, isCrossCountryRoute, isFlightDepartureOnDate, isPlausibleLocalRoadAccess, groupGatewayCandidates, nextFlightSearchDate, selectGateways, supportsLocalTransitProviders } from "./gatewayJourneys";
import type { TransportGateway } from "./gatewayDiscovery";

const gateway = (id: string, mode: TransportGateway["mode"], distanceKm: number): TransportGateway => ({
  id, mode, distanceKm, name: id, lat: 0, lng: 0, source: "OpenStreetMap",
});

describe("local road access validation", () => {
  it("accepts plausible first/last-mile road access", () => {
    expect(isPlausibleLocalRoadAccess({ lat: 28.6, lng: 77.2 }, { lat: 28.7, lng: 77.1 }, 25)).toBe(true);
  });
  it("rejects transfer airports hundreds of kilometres away as local access", () => {
    expect(isPlausibleLocalRoadAccess({ lat: 32.7, lng: 74.8 }, { lat: 37.5, lng: 126.4 }, 6791)).toBe(false);
  });
  it("rejects geographically implausible road-provider detours", () => {
    expect(isPlausibleLocalRoadAccess({ lat: 28.6, lng: 77.2 }, { lat: 28.7, lng: 77.1 }, 1200)).toBe(false);
  });
});

describe("supportsLocalTransitProviders", () => {
  it("enables India-only rail and bus adapters for Indian endpoints", () => {
    expect(supportsLocalTransitProviders("Jammu, Jammu and Kashmir, India", "Delhi, India")).toBe(true);
  });

  it("disables India-only transit adapters for domestic routes elsewhere", () => {
    expect(supportsLocalTransitProviders("New York, USA", "Boston, USA")).toBe(false);
  });

  it("disables India-only transit adapters for international routes", () => {
    expect(supportsLocalTransitProviders("Jammu, India", "London, United Kingdom")).toBe(false);
  });

  it("recognizes India by its ISO country code as well as its name", () => {
    expect(supportsLocalTransitProviders("Jammu, IN", "Delhi, India")).toBe(true);
  });
});

describe("gateway journey candidate selection", () => {
  it("does not fabricate airport access coordinates from the city point", () => {
    const city = { lat: 32.7, lng: 74.8 };
    expect(createCityAirportGatewayFallback([], "Jammu, India", city, "IXJ")).toEqual([]);
  });

  it("uses actual airport coordinates and computes the real access distance", () => {
    const city = { lat: 32.7, lng: 74.8 };
    const airport = { lat: 32.6891, lng: 74.8374 };
    const fallback = createCityAirportGatewayFallback([], "Jammu, India", city, "IXJ", airport);
    expect(fallback[0]?.iataCode).toBe("IXJ");
    expect(fallback[0]?.lat).toBe(airport.lat);
    expect(fallback[0]?.lng).toBe(airport.lng);
    expect(fallback[0]?.distanceKm).toBeGreaterThan(0);
  });
  it("advances an overnight flight connection search across month and year boundaries", () => {
    expect(nextFlightSearchDate("2026-11-30")).toBe("2026-12-01");
    expect(nextFlightSearchDate("2026-12-31")).toBe("2027-01-01");
    expect(() => nextFlightSearchDate("2026-02-30")).toThrow("INVALID_FLIGHT_DATE");
  });
  it("returns matching gateways ordered by proximity for the requested mode", () => {
    const items = [
      gateway("airport-far", "flight", 90),
      gateway("station-near", "train", 4),
      gateway("airport-near", "flight", 12),
      gateway("airport-mid", "flight", 30),
    ];
    expect(selectGateways(items, "flight").map(item => item.id)).toEqual(["airport-near", "airport-mid", "airport-far"]);
  });

  it("includes a reachable major airport ahead of a smaller airport when detour is reasonable", () => {
    const items = [
      { ...gateway("small-near", "flight", 45), airportType: "small_airport" as const },
      { ...gateway("large-regional", "flight", 75), airportType: "large_airport" as const },
      { ...gateway("medium", "flight", 60), airportType: "medium_airport" as const },
    ];
    expect(selectGateways(items, "flight").map(item => item.id)).toEqual(["large-regional", "medium", "small-near"]);
  });

  it("caps gateway selection at the four nearest matching gateways", () => {
    const items = [
      gateway("g5", "flight", 50),
      gateway("g3", "flight", 30),
      gateway("g1", "flight", 10),
      gateway("g4", "flight", 40),
      gateway("g2", "flight", 20),
    ];
    expect(selectGateways(items, "flight").map(item => item.id)).toEqual(["g1", "g2", "g3", "g4"]);
  });

  it("returns fewer than two when only one matching gateway exists", () => {
    expect(selectGateways([gateway("one", "train", 3)], "train").map(item => item.id)).toEqual(["one"]);
  });

  it("returns an empty list when no gateway of that mode exists", () => {
    expect(selectGateways([gateway("airport", "flight", 3)], "train")).toEqual([]);
  });
});


describe("gateway flight departure date guard", () => {
  it("accepts provider departures on the selected local date", () => {
    expect(isFlightDepartureOnDate("2026-11-27 17:35", "2026-11-27")).toBe(true);
    expect(isFlightDepartureOnDate("2026-11-27T17:35:00", "2026-11-27")).toBe(true);
  });

  it("rejects stale or next-day flight offers outside the selected date", () => {
    expect(isFlightDepartureOnDate("2026-12-25 17:35", "2026-11-27")).toBe(false);
    expect(isFlightDepartureOnDate("2026-11-28 00:15", "2026-11-27")).toBe(false);
    expect(isFlightDepartureOnDate(undefined, "2026-11-27")).toBe(false);
  });
});


describe("gateway mode feasibility by country", () => {
  it("identifies international routes from resolved location labels", () => {
    expect(isCrossCountryRoute("Jammu, Jammu and Kashmir, India", "Miami, Florida, United States")).toBe(true);
  });

  it("keeps local transport eligible for domestic routes", () => {
    expect(isCrossCountryRoute("Jammu, Jammu and Kashmir, India", "Delhi, India")).toBe(false);
  });

  it("normalizes common country aliases for worldwide domestic routes", () => {
    expect(isCrossCountryRoute("New York, USA", "Boston, United States")).toBe(false);
    expect(isCrossCountryRoute("London, UK", "Manchester, United Kingdom")).toBe(false);
    expect(isCrossCountryRoute("Shimla, India", "Tokyo, Japan")).toBe(true);
  });
  it("does not infer a country when labels are incomplete", () => {
    expect(isCrossCountryRoute("Jammu", "Delhi")).toBe(false);
  });
});


describe("gateway country filtering", () => {
  it("rejects cross-border and unknown-country gateways when endpoint country is known", () => {
    const items = [
      { ...gateway("jammu", "flight", 5), countryCode: "IN" },
      { ...gateway("sialkot", "flight", 18), countryCode: "PK" },
      gateway("unknown-country", "flight", 2),
    ];
    expect(filterGatewaysToCountry(items, "IN").map(item => item.id)).toEqual(["jammu"]);
  });

  it("does not apply a country filter when the endpoint country is unknown", () => {
    const items = [gateway("unknown", "flight", 1)];
    expect(filterGatewaysToCountry(items).map(item => item.id)).toEqual(["unknown"]);
  });
});

describe("traveller-facing gateway results", () => {
  it("hides provider failures and empty searches while retaining actual services", () => {
    const results = [
      { status: "provider_unavailable", services: [], serviceOptions: [], id: "failed" },
      { status: "no_service_found", services: [], serviceOptions: [], id: "empty" },
      { status: "offers_found", services: [{ trainNumber: "123" }], serviceOptions: [], id: "service" },
    ];
    expect(filterActionableGatewayResults(results).map(result => result.id)).toEqual(["service"]);
  });

  it("keeps hub-to-hub flight legs out of standalone traveller options", () => {
    expect(filterActionableGatewayResults([
      { status: "offers_found", services: [{ id: "hub-leg" }], serviceOptions: [], displayCandidate: false, id: "transfer-leg" },
      { status: "offers_found", services: [{ id: "end-to-end" }], serviceOptions: [], displayCandidate: true, id: "endpoint-pair" },
    ]).map(result => result.id)).toEqual(["endpoint-pair"]);
  });

  it("does not expose an offers status without service evidence", () => {
    expect(filterActionableGatewayResults([
      { status: "offers_found", services: [], serviceOptions: [{ id: "unvalidated" }], id: "no-service-data" },
    ])).toEqual([]);
  });
});


describe("gateway candidate grouping", () => {
  it("merges duplicate date searches for the same airport pair without duplicate services", () => {
    const origin = { ...gateway("origin", "flight", 5), iataCode: "AAA" };
    const destination = { ...gateway("destination", "flight", 8), iataCode: "BBB" };
    const service = { id: "offer-1", amount: "100", currency: "INR", segments: [
      { from: "AAA", to: "BBB", departure: "2026-12-04 08:00", arrival: "2026-12-04 10:00", flightNumber: "AB123" },
    ] };
    const base: any = {
      mode: "flight", displayCandidate: true, searchedDate: "2026-12-04",
      originGateway: origin, destinationGateway: destination, serviceProvider: "SerpApi",
      status: "offers_found", serviceCount: 1, services: [service], serviceOptions: [],
      access: { origin: { status: "route_found", distanceKm: 12 }, destination: { status: "route_found", distanceKm: 8 } },
      connectionAssessment: "access_routes_found_timing_unverified", caveat: "test",
    };
    const secondService = { ...service, id: "offer-2", amount: "120", segments: [{ ...service.segments[0], flightNumber: "AB456", departure: "2026-12-05 08:00", arrival: "2026-12-05 10:00" }] };
    const grouped = groupGatewayCandidates([base, { ...base, searchedDate: "2026-12-05", services: [service, secondService] }]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].services).toHaveLength(2);
    expect(grouped[0].serviceCount).toBe(2);
  });
});

describe("gateway service graph offer isolation", () => {
  it("retains separate provider offers without mixing their segments", async () => {
    const { buildGatewayServiceGraph } = await import("./gatewayJourneys");
    const retrievedAt = "2026-01-01T00:00:00.000Z";
    const validUntil = "2026-01-01T00:05:00.000Z";
    const result = buildGatewayServiceGraph({
      provider: "SerpApi",
      retrievedAt,
      evidence: "live_offer",
      status: "results",
      items: [
        { id: "offer-a:1", provider: "SerpApi", mode: "flight", fromNodeId: "airport:iata:AAA", toNodeId: "airport:iata:BBB", fromLabel: "Alpha (AAA)", toLabel: "Bravo (BBB)", evidence: "live_offer", retrievedAt, validUntil, sourceReference: "offer-a" },
        { id: "offer-b:1", provider: "SerpApi", mode: "flight", fromNodeId: "airport:iata:AAA", toNodeId: "airport:iata:BBB", fromLabel: "Alpha (AAA)", toLabel: "Bravo (BBB)", evidence: "live_offer", retrievedAt, validUntil, sourceReference: "offer-b" },
      ],
    }, Date.parse("2026-01-01T00:01:00.000Z"));
    expect(result.serviceOptions).toHaveLength(2);
    expect(new Set(result.serviceOptions.map(option => option.legs[0]?.id))).toEqual(new Set(["offer-a:1", "offer-b:1"]));
  });

  it("does not join segments belonging to different provider offers", async () => {
    const { buildGatewayServiceGraph } = await import("./gatewayJourneys");
    const retrievedAt = "2026-01-01T00:00:00.000Z";
    const validUntil = "2026-01-01T00:05:00.000Z";
    const result = buildGatewayServiceGraph({
      provider: "SerpApi",
      retrievedAt,
      evidence: "live_offer",
      status: "results",
      items: [
        { id: "offer-a:1", provider: "SerpApi", mode: "flight", fromNodeId: "airport:iata:AAA", toNodeId: "airport:iata:CCC", fromLabel: "Alpha (AAA)", toLabel: "Charlie (CCC)", evidence: "live_offer", retrievedAt, validUntil, sourceReference: "offer-a" },
        { id: "offer-b:1", provider: "SerpApi", mode: "flight", fromNodeId: "airport:iata:CCC", toNodeId: "airport:iata:BBB", fromLabel: "Charlie (CCC)", toLabel: "Bravo (BBB)", evidence: "live_offer", retrievedAt, validUntil, sourceReference: "offer-b" },
      ],
    }, Date.parse("2026-01-01T00:01:00.000Z"));
    expect(result.serviceOptions.map(option => option.id)).toEqual(["offer-a:1", "offer-b:1"]);
    expect(result.serviceOptions.every(option => option.legs.length === 1)).toBe(true);
  });
});


describe("provider-backed leg network", () => {
  it("joins verified legs through exact airport nodes and checked connection times", async () => {
    const { buildProviderLegNetwork } = await import("./gatewayJourneys");
    const retrievedAt = "2026-11-30T00:00:00.000Z";
    const providerResults = [{
      provider: "Flight supplier",
      retrievedAt,
      evidence: "published_schedule" as const,
      status: "results" as const,
      items: [
        {
          id: "leg-1", provider: "Flight supplier", mode: "flight" as const,
          fromNodeId: "airport:iata:AAA", toNodeId: "airport:iata:HHH",
          fromLabel: "Airport AAA", toLabel: "Airport HHH",
          departureAt: "2099-12-01T08:00:00+05:30",
          arrivalAt: "2099-12-01T10:00:00+05:30",
          durationMinutes: 120, price: 3000, currency: "INR",
          evidence: "published_schedule" as const, retrievedAt,
          validUntil: "2099-12-01T08:00:00+05:30",
        },
        {
          id: "leg-2", provider: "Flight supplier", mode: "flight" as const,
          fromNodeId: "airport:iata:HHH", toNodeId: "airport:iata:BBB",
          fromLabel: "Airport HHH", toLabel: "Airport BBB",
          departureAt: "2099-12-01T12:00:00+05:30",
          arrivalAt: "2099-12-01T14:00:00+05:30",
          durationMinutes: 120, price: 2500, currency: "INR",
          evidence: "published_schedule" as const, retrievedAt,
          validUntil: "2099-12-01T12:00:00+05:30",
        },
      ],
    }];
    const network = buildProviderLegNetwork({
      providerResults,
      originNodes: ["airport:iata:AAA"],
      destinationNodes: ["airport:iata:BBB"],
      maxLegs: 3,
    });
    expect(network.legs).toHaveLength(2);
    expect(network.options).toHaveLength(1);
    expect(network.options[0].legs.map(leg => leg.id)).toEqual(["leg-1", "leg-2"]);
    expect(network.options[0].price).toBe(5500);
    expect(network.options[0].transferCount).toBe(1);
  });

  it("does not connect similarly named airports with different canonical IDs", async () => {
    const { buildProviderLegNetwork } = await import("./gatewayJourneys");
    const retrievedAt = "2026-11-30T00:00:00.000Z";
    const network = buildProviderLegNetwork({
      providerResults: [{
        provider: "Flight supplier", retrievedAt, evidence: "published_schedule" as const,
        status: "results" as const,
        items: [
          { id: "leg-1", provider: "Flight supplier", mode: "flight" as const, fromNodeId: "airport:iata:AAA", toNodeId: "airport:iata:HHH", fromLabel: "Airport AAA", toLabel: "Airport HHH", departureAt: "2026-12-01T08:00:00+05:30", arrivalAt: "2026-12-01T10:00:00+05:30", evidence: "published_schedule" as const, retrievedAt, validUntil: "2026-12-01T08:00:00+05:30" },
          { id: "leg-2", provider: "Flight supplier", mode: "flight" as const, fromNodeId: "airport:iata:HHX", toNodeId: "airport:iata:BBB", fromLabel: "Airport HHH", toLabel: "Airport BBB", departureAt: "2026-12-01T12:00:00+05:30", arrivalAt: "2026-12-01T14:00:00+05:30", evidence: "published_schedule" as const, retrievedAt, validUntil: "2026-12-01T12:00:00+05:30" },
        ],
      }],
      originNodes: ["airport:iata:AAA"], destinationNodes: ["airport:iata:BBB"],
    });
    expect(network.options).toHaveLength(0);
  });
});


describe("route-midpoint flight hub discovery", () => {
  it("prefers provider-searchable major hubs for long-haul routes", async () => {
    const { buildFlightHubPairs } = await import("./gatewayJourneys");
    const origin = { ...gateway("origin", "flight", 4), iataCode: "IXJ", lat: 32.6891, lng: 74.8374 };
    const destination = { ...gateway("destination", "flight", 5), iataCode: "HND", lat: 35.5494, lng: 139.7798 };
    const hubs = [
      { ...gateway("near-midpoint", "flight", 10), iataCode: "URC", lat: 43.9071, lng: 87.4742 },
      { ...gateway("hong-kong", "flight", 20), iataCode: "HKG", lat: 22.3080, lng: 113.9185 },
      { ...gateway("delhi", "flight", 30), iataCode: "DEL", lat: 28.5562, lng: 77.1000 },
      { ...gateway("singapore", "flight", 40), iataCode: "SIN", lat: 1.3644, lng: 103.9915 },
      { ...gateway("near-destination-airport", "flight", 50), iataCode: "NRT", lat: 35.7720, lng: 140.3929 },
    ];
    const pairs = buildFlightHubPairs([origin], [destination], hubs);
    expect(pairs.slice(0, 2).map(pair => pair.to.iataCode)).toEqual(["DEL", "HKG"]);
    expect(pairs.some(pair => pair.to.iataCode === "NRT" || pair.from.iataCode === "NRT")).toBe(false);
  });
  it("handles dateline routes and builds bounded provider search pairs", async () => {
    const { greatCircleMidpoint, buildFlightHubPairs } = await import("./gatewayJourneys");
    const midpoint = greatCircleMidpoint({ lat: 0, lng: 170 }, { lat: 0, lng: -170 });
    expect(Math.abs(Math.abs(midpoint.lng) - 180)).toBeLessThan(0.001);
    const origin = { ...gateway("origin", "flight", 4), iataCode: "AAA", lat: 0, lng: 170 };
    const destination = { ...gateway("destination", "flight", 5), iataCode: "BBB", lat: 0, lng: -170 };
    const hubs = [
      { ...gateway("hub1", "flight", 10), iataCode: "HUB", lat: 0, lng: 179 },
      { ...gateway("hub2", "flight", 20), iataCode: "HUX", lat: 0, lng: -179 },
      { ...gateway("hub3", "flight", 30), iataCode: "HUY", lat: 0, lng: 178 },
      { ...gateway("origin-copy", "flight", 1), iataCode: "AAA" },
    ];
    const pairs = buildFlightHubPairs([origin], [destination], hubs);
    expect(pairs).toHaveLength(4);
    expect(pairs.map(pair => `${pair.from.iataCode}:${pair.to.iataCode}`)).toEqual([
      "AAA:HUB", "AAA:HUX", "HUB:BBB", "HUX:BBB",
    ]);
  });
});


describe("static transfer hub country filtering", () => {
  it("keeps domestic routes from using foreign fallback hubs", () => {
    const hubs = [
      { ...gateway("delhi", "flight", 1), iataCode: "DEL", countryCode: "IN" },
      { ...gateway("dubai", "flight", 2), iataCode: "DXB", countryCode: "AE" },
      { ...gateway("doha", "flight", 3), iataCode: "DOH", countryCode: "QA" },
    ];
    expect(filterTransferHubsToCountry(hubs, "IN").map(item => item.iataCode)).toEqual(["DEL"]);
  });

  it("retains international transfer hubs when endpoint country is not shared", () => {
    const hubs = [
      { ...gateway("delhi", "flight", 1), countryCode: "IN" },
      { ...gateway("dubai", "flight", 2), countryCode: "AE" },
    ];
    expect(filterTransferHubsToCountry(hubs).map(item => item.id)).toEqual(["delhi", "dubai"]);
  });
});


describe("resolved endpoint country transfer restriction", () => {
  it("restricts hubs when endpoint country codes are resolved from labels", () => {
    expect(areSameKnownCountries("IN", "IN")).toBe(true);
  });

  it("does not restrict international or unknown-country routes", () => {
    expect(areSameKnownCountries("IN", "AE")).toBe(false);
    expect(areSameKnownCountries("IN", undefined)).toBe(false);
    expect(areSameKnownCountries(undefined, undefined)).toBe(false);
  });
});


describe("transfer hub detour screening", () => {
  it("rejects a distant major hub that creates an excessive geographic detour", () => {
    const origin = { ...gateway("origin", "flight", 5), iataCode: "AAA", lat: 28.6, lng: 77.2 };
    const destination = { ...gateway("destination", "flight", 5), iataCode: "BBB", lat: 19.1, lng: 72.9 };
    const onRouteHub = { ...gateway("near-route", "flight", 20), iataCode: "HUB", lat: 24, lng: 75 };
    const remoteHub = { ...gateway("remote-major", "flight", 30), iataCode: "DXB", lat: 25.25, lng: 55.36 };
    const pairs = buildFlightHubPairs([origin], [destination], [remoteHub, onRouteHub]);
    expect(pairs.some(pair => pair.to.iataCode === "HUB" || pair.from.iataCode === "HUB")).toBe(true);
    expect(pairs.some(pair => pair.to.iataCode === "DXB" || pair.from.iataCode === "DXB")).toBe(false);
  });

  it("keeps geographically reasonable hubs even when not the nearest airport", () => {
    const origin = { ...gateway("origin", "flight", 5), iataCode: "AAA", lat: 28.6, lng: 77.2 };
    const destination = { ...gateway("destination", "flight", 5), iataCode: "BBB", lat: 19.1, lng: 72.9 };
    const hub = { ...gateway("hub", "flight", 30), iataCode: "HUB", lat: 25, lng: 74 };
    expect(buildFlightHubPairs([origin], [destination], [hub])).toHaveLength(2);
  });
});


describe("route country label normalization", () => {
  it("treats a country name and its ISO code as the same country", () => {
    expect(isCrossCountryRoute("Jammu, India", "Delhi, IN")).toBe(false);
    expect(isCrossCountryRoute("New York, US", "Boston, United States")).toBe(false);
  });

  it("recognizes multi-part country suffixes", () => {
    expect(isCrossCountryRoute("Seoul, Korea, Republic of", "Busan, South Korea")).toBe(false);
    expect(isCrossCountryRoute("Seoul, South Korea", "Tokyo, Japan")).toBe(true);
  });
});


describe("onward timetable date safety", () => {
  it("does not use the trip departure date before a flight arrival is selected", () => {
    const pending = pendingOnwardTransit("Jammu Airport");
    expect(pending.coverage).toBe("arrival_date_pending");
    expect(pending.gatewayName).toBe("Jammu Airport");
    expect(pending.rail).toBeNull();
    expect(pending.bus).toBeNull();
    expect(pending.note).toContain("actual local arrival date");
  });

  it("supports a pending arrival when no destination airport is known", () => {
    expect(pendingOnwardTransit().coverage).toBe("arrival_date_pending");
  });
});
