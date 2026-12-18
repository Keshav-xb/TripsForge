import { describe, expect, it } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "./trpc/[trpc]";

async function invoke(method: string, url: string) {
  const req = { method, url } as IncomingMessage;
  const headers = new Map<string, string | number>();
  let body = "";
  const res = {
    statusCode: 200,
    headersSent: false,
    once() { return this; },
    on() { return this; },
    removeListener() { return this; },
    getHeader(name: string) { return headers.get(name.toLowerCase()); },
    setHeader(name: string, value: string | number) { headers.set(name.toLowerCase(), value); return this; },
    writeHead(status: number, values?: Record<string, string | number>) {
      this.statusCode = status;
      for (const [name, value] of Object.entries(values ?? {})) headers.set(name.toLowerCase(), value);
      return this;
    },
    end(value?: string) { body = value ?? ""; this.headersSent = true; return this; },
  } as unknown as ServerResponse;
  await handler(req, res);
  return { status: res.statusCode, headers, body: body ? JSON.parse(body) : null };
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
