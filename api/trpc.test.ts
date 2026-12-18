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
  });

  it("does not grant cross-origin API access by default", async () => {
    const response = await invoke("OPTIONS", "/api/trpc/location.search");
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBeUndefined();
    expect(response.headers.get("access-control-allow-methods")).toBeUndefined();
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

  it("rejects invalid route preview modes before calling a routing provider", async () => {
    const input = encoded({ stops: [{ title: "A" }, { title: "B" }], mode: "teleport" });
    const response = await invoke("GET", `/api/trpc/route.preview?input=${input}`);
    expect(response.status).toBe(400);
    expect(response.body.error.json.message).toBe("INVALID_ROUTE_MODE");
  });

  it("accepts POST for itinerary mutations and validates their input", async () => {
    const response = await invoke("POST", "/api/trpc/places.plan", JSON.stringify({ json: {} }));
    expect(response.status).toBe(400);
    expect(response.body.error.json.code).toBe("BAD_REQUEST");
    expect(response.body.error.json.message).not.toBe("METHOD_NOT_ALLOWED");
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
