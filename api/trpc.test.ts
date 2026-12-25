import { describe, expect, it } from "vitest";
import { createServer } from "node:http";
import handler from "./trpc/[trpc]";

async function invoke(method: string, url: string, requestBody?: string) {
  const server = createServer((req, res) => {
    void handler(req, res);
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server did not bind to a TCP port");
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}${url}`, {
      method,
      headers: {
        connection: "close",
        ...(requestBody === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(requestBody === undefined ? {} : { body: requestBody }),
    });
    const text = await response.text();
    return {
      status: response.status,
      headers: response.headers,
      body: text ? JSON.parse(text) : null,
    };
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

const encoded = (value: unknown) => encodeURIComponent(JSON.stringify({ json: value }));

describe("TripsForge API request guardrails", () => {
  it("rejects non-GET methods", async () => {
    const response = await invoke("POST", "/api/trpc/location.search");
    expect(response.status).toBe(405);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const deleteResponse = await invoke("DELETE", "/api/trpc/location.search");
    expect(deleteResponse.status).toBe(405);
  });

  it("returns 400 instead of 502 for short web and city guide research inputs", async () => {
    const cityResponse = await invoke("GET", `/api/trpc/cityGuide.research?input=${encoded({ city: "a" })}`);
    expect(cityResponse.status).toBe(400);
    expect(cityResponse.body.error.json.message).toBe("CITY_GUIDE_CITY_REQUIRED");

    const tripResponse = await invoke("GET", `/api/trpc/web.research?input=${encoded({ origin: "a", destination: "b" })}`);
    expect(tripResponse.status).toBe(400);
    expect(tripResponse.body.error.json.message).toBe("WEB_RESEARCH_ROUTE_REQUIRED");
  });

  it("does not grant cross-origin API access by default", async () => {
    const response = await invoke("OPTIONS", "/api/trpc/location.search");
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    expect(response.headers.get("access-control-allow-methods")).toBeNull();
  });

  it("returns a client error for malformed JSON", async () => {
    const response = await invoke("GET", "/api/trpc/location.search?input=%7B");
    expect(response.status).toBe(400);
    expect(response.body.error.json.message).toBe("INVALID_REQUEST_JSON");
  });

  it("rejects oversized input before parsing", async () => {
    const response = await invoke("GET", `/api/trpc/location.search?input=${"x".repeat(16001)}`);
    expect(response.status).toBe(400);
    expect(response.body.error.json.message).toBe("REQUEST_INPUT_TOO_LARGE");
  });

  it("rejects unknown nearby-place categories instead of silently changing them", async () => {
    const input = encoded({ lat: 32.7, lng: 74.8, category: "hotel" });
    const response = await invoke("GET", `/api/trpc/places.nearby?input=${input}`);
    expect(response.status).toBe(400);
    expect(response.body.error.json.message).toBe("INVALID_PLACE_CATEGORY");
  });

  it("routes Guardian safety and extended discovery categories to Overpass instead of rejecting them", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input, init) => {
      if (String(input).includes("overpass-api.de/api/interpreter")) {
        return new Response(JSON.stringify({
          elements: [{
            type: "node",
            id: 42,
            lat: 32.7266,
            lon: 74.857,
            tags: { name: "City Care Hospital", amenity: "hospital" },
          }],
        }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return originalFetch(input, init);
    }) as typeof fetch;
    try {
      for (const category of ["hospital", "police", "pharmacy", "nightlife"]) {
        const input = encoded({ lat: 32.7, lng: 74.8, category, radius: 5000 });
        const response = await invoke("GET", `/api/trpc/places.nearby?input=${input}`);
        expect(response.status).toBe(200);
        expect(response.body.result.data.json.provider).toBe("OpenStreetMap");
        expect(response.body.result.data.json.places[0]).toMatchObject({
          name: "City Care Hospital",
          category,
        });
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("rejects invalid route preview modes before calling a routing provider", async () => {
    const input = encoded({ stops: [{ title: "A" }, { title: "B" }], mode: "teleport" });
    const response = await invoke("GET", `/api/trpc/route.preview?input=${input}`);
    expect(response.status).toBe(400);
    expect(response.body.error.json.message).toBe("INVALID_ROUTE_MODE");
  });

  it("accepts POST for itinerary mutations and validates their input", async () => {
    const response = await invoke("POST", "/api/trpc/places.plan", JSON.stringify({ json: {} }));
    expect(response.status).toBe(400);
    expect(response.body.error.json.data.code).toBe("BAD_REQUEST");
    expect(response.body.error.json.message).not.toBe("METHOD_NOT_ALLOWED");
  });

  it("routes Wayfinder procedures through server auth instead of returning 404 or 405", async () => {
    const tripId = "00000000-0000-0000-0000-000000000000";
    const listResponse = await invoke("GET", `/api/trpc/wayfinder.listDisruptions?input=${encoded({ tripId })}`);
    expect(listResponse.status).toBe(401);
    expect(listResponse.body.error.json.data.code).toBe("UNAUTHORIZED");

    const reportResponse = await invoke("POST", "/api/trpc/wayfinder.reportDisruption", JSON.stringify({
      json: { tripId, category: "delay", summary: "Train delayed 45 minutes" },
    }));
    expect(reportResponse.status).toBe(401);
    expect(reportResponse.body.error.json.data.code).toBe("UNAUTHORIZED");

    const statusResponse = await invoke("POST", "/api/trpc/wayfinder.updateDisruptionStatus", JSON.stringify({
      json: { tripId, disruptionId: tripId, status: "resolved" },
    }));
    expect(statusResponse.status).toBe(401);
    expect(statusResponse.body.error.json.data.code).toBe("UNAUTHORIZED");

    const scheduleResponse = await invoke("POST", "/api/trpc/wayfinder.updateItemSchedule", JSON.stringify({
      json: { tripId, itemId: tripId, startsAt: null, endsAt: null },
    }));
    expect(scheduleResponse.status).toBe(401);
    expect(scheduleResponse.body.error.json.data.code).toBe("UNAUTHORIZED");
  });

  it("keeps walking route previews on the walking router", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input, init) => {
      if (String(input).includes("routing.openstreetmap.de/routed-foot")) {
        return new Response(JSON.stringify({
          code: "Ok",
          routes: [{ distance: 1200, duration: 720, geometry: "encoded-route", legs: [{ distance: 1200, duration: 720 }] }],
          waypoints: [{ waypoint_index: 0 }, { waypoint_index: 1 }],
        }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return originalFetch(input, init);
    }) as typeof fetch;
    try {
      const input = encoded({
        destination: "Paris",
        mode: "walking",
        stops: [
          { title: "Louvre", location: { lat: 48.8606, lng: 2.3376 } },
          { title: "Eiffel Tower", location: { lat: 48.8584, lng: 2.2945 } },
        ],
      });
      const response = await invoke("GET", `/api/trpc/route.preview?input=${input}`);
      expect(response.status).toBe(200);
      expect(response.body.result.data.json.available).toBe(true);
      expect(response.body.result.data.json.mode).toBe("walking");
      expect(response.body.result.data.json.provider).toBe("OSRM / OpenStreetMap");
      expect(response.body.result.data.json.legs).toEqual([
        { distanceKm: 1.2, durationMinutes: 12, duration: "12m" },
      ]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("returns a client error for an impossible travel date", async () => {
    const input = encoded({
      origin: { lat: 32.7, lng: 74.8 },
      destination: { lat: 31.1, lng: 77.1 },
      originLabel: "Jammu",
      destinationLabel: "Manali",
      travelDate: "2026-02-30",
    });
    const response = await invoke("GET", `/api/trpc/route.gatewayJourneys?input=${input}`);
    expect(response.status).toBe(400);
    expect(response.body.error.json.message).toBe("INVALID_TRAVEL_DATE");
    expect(response.body.error.json.code).toBe("BAD_REQUEST");
  });

  it("returns a client error for an invalid gateway search radius", async () => {
    const input = encoded({
      origin: { lat: 32.7, lng: 74.8 },
      destination: { lat: 31.1, lng: 77.1 },
      radiusKm: 10,
    });
    const response = await invoke("GET", `/api/trpc/route.gateways?input=${input}`);
    expect(response.status).toBe(400);
    expect(response.body.error.json.message).toBe("INVALID_GATEWAY_RADIUS");
    expect(response.body.error.json.code).toBe("BAD_REQUEST");
  });
});
