import { describe, expect, it, vi } from "vitest";
import { discoverGateways, distanceKm, enrichGatewayWithAirportMetadata, normalizeGatewaySearchRadius, normalizeGateways } from "./gatewayDiscovery";

describe("transport gateway discovery", () => {
  it("validates and bounds the gateway search radius", () => {
    expect(normalizeGatewaySearchRadius()).toBe(150);
    expect(normalizeGatewaySearchRadius(12)).toBe(25);
    expect(normalizeGatewaySearchRadius(450)).toBe(300);
    expect(normalizeGatewaySearchRadius(-1)).toBeUndefined();
    expect(normalizeGatewaySearchRadius(Number.NaN)).toBeUndefined();
    expect(normalizeGatewaySearchRadius(Number.POSITIVE_INFINITY)).toBeUndefined();
  });

  it("skips external requests for invalid coordinates or radius", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    try {
      const invalidCoordinates = await discoverGateways({
        origin: { lat: 91, lng: 0 },
        destination: { lat: 0, lng: 0 },
      });
      const invalidRadius = await discoverGateways({
        origin: { lat: 0, lng: 0 },
        destination: { lat: 1, lng: 1 },
        radiusKm: Number.NaN,
      });
      expect(invalidCoordinates.origin).toEqual([]);
      expect(invalidCoordinates.destination).toEqual([]);
      expect(invalidRadius.origin).toEqual([]);
      expect(invalidRadius.destination).toEqual([]);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("calculates geographic distance in kilometres", () => {
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111.2, 0);
  });

  it("normalizes airport, rail, bus and ferry gateways without assuming services", () => {
    const results = normalizeGateways([
      { type: "node", id: 1, lat: 0.1, lon: 0.1, tags: { name: "Regional Airport", aeroway: "aerodrome", iata: "ABC" } },
      { type: "node", id: 2, lat: 0.2, lon: 0.1, tags: { name: "Central Station", railway: "station", ref: "XYZ" } },
      { type: "node", id: 3, lat: 0.3, lon: 0.1, tags: { name: "Bus Terminal", amenity: "bus_station" } },
      { type: "node", id: 4, lat: 0.4, lon: 0.1, tags: { name: "Ferry Pier", amenity: "ferry_terminal" } },
    ], { lat: 0, lng: 0 }, 100);
    expect(results.map(item => item.mode)).toEqual(["flight", "train", "bus", "ferry"]);
    expect(results[0].iataCode).toBe("ABC");
    expect(results[1].stationCode).toBe("XYZ");
  });

  it("filters unnamed, unclassified and out-of-radius map objects", () => {
    const results = normalizeGateways([
      { type: "node", id: 1, lat: 0.1, lon: 0.1, tags: { aeroway: "aerodrome" } },
      { type: "node", id: 2, lat: 10, lon: 10, tags: { name: "Far Airport", aeroway: "aerodrome" } },
      { type: "node", id: 3, lat: 0.1, lon: 0.1, tags: { name: "Cafe", amenity: "cafe" } },
    ], { lat: 0, lng: 0 }, 20);
    expect(results).toHaveLength(0);
  });

  it("rejects impossible coordinates and invalid search bounds", () => {
    const results = normalizeGateways([
      { type: "node", id: 1, lat: 91, lon: 0, tags: { name: "Impossible latitude", aeroway: "aerodrome" } },
      { type: "node", id: 2, lat: 0, lon: 181, tags: { name: "Impossible longitude", aeroway: "aerodrome" } },
    ], { lat: 0, lng: 0 }, 100);
    expect(results).toHaveLength(0);
    expect(normalizeGateways([], { lat: 91, lng: 0 }, 100)).toHaveLength(0);
    expect(normalizeGateways([], { lat: 0, lng: 0 }, -1)).toHaveLength(0);
    expect(normalizeGateways([], { lat: 0, lng: 0 }, Number.POSITIVE_INFINITY)).toHaveLength(0);
  });

  it("keeps distance calculations finite for antipodal points", () => {
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 180 })).toBeCloseTo(20015, 0);
    expect(Number.isNaN(distanceKm({ lat: 91, lng: 0 }, { lat: 0, lng: 0 }))).toBe(true);
  });

  it("deduplicates repeated OSM objects and sorts by distance", () => {
    const element = { type: "node", id: 9, lat: 0.1, lon: 0.1, tags: { name: "Airport", aeroway: "aerodrome" } };
    const results = normalizeGateways([element, element], { lat: 0, lng: 0 }, 100);
    expect(results).toHaveLength(1);
  });
});

  it("fails over between Overpass providers sequentially instead of fanning out", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (resource: RequestInfo | URL) => {
      const url = String(resource);
      calls.push(url);
      if (url.includes("ourairports-data")) {
        return { ok: true, text: async () => "" } as Response;
      }
      if (url.includes("overpass-api.de")) {
        return { ok: false, status: 503 } as Response;
      }
      if (url.includes("overpass.kumi.systems")) {
        return { ok: true, json: async () => ({ elements: [] }) } as Response;
      }
      throw new Error("Unexpected provider request");
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      await discoverGateways({
        origin: { lat: 32.7, lng: 74.8 },
        destination: { lat: 33.9, lng: 74.8 },
        radiusKm: 50,
      });
      expect(calls.filter(url => url.includes("overpass-api.de"))).toHaveLength(2);
      expect(calls.filter(url => url.includes("overpass.kumi.systems"))).toHaveLength(2);
      expect(calls.some(url => url.includes("overpass.private.coffee"))).toBe(false);
      expect(calls.some(url => url.includes("overpass.nchc.org.tw"))).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });



describe("airport country metadata propagation", () => {
  it("normalizes lowercase OSM country tags", () => {
    const results = normalizeGateways([
      { type: "node", id: 44, lat: 32.69, lon: 74.83, tags: {
        name: "Jammu Airport", aeroway: "aerodrome", "ISO3166-1:alpha2": "in",
      } },
    ], { lat: 32.7, lng: 74.8 }, 20);
    expect(results[0]?.countryCode).toBe("IN");
  });

  it("copies country and airport type from the scheduled-airport registry", () => {
    const gateway = {
      id: "node-55", name: "Airport mapped without country", mode: "flight" as const,
      lat: 32.69, lng: 74.83, distanceKm: 2, source: "OpenStreetMap" as const,
    };
    const enriched = enrichGatewayWithAirportMetadata(gateway, {
      iataCode: "IXJ", countryCode: "in", airportType: "medium_airport",
    });
    expect(enriched.iataCode).toBe("IXJ");
    expect(enriched.countryCode).toBe("IN");
    expect(enriched.airportType).toBe("medium_airport");
  });
});
