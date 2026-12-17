import { afterEach, describe, expect, it, vi } from "vitest";
import { researchTrip, searchWeb } from "./webIntelligence";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.TAVILY_API_KEY;
});

describe("web intelligence search", () => {
  it("returns an honest unconfigured state when no provider key exists", async () => {
    const result = await searchWeb("Jammu to Delhi flights", 5);
    expect(result.status).toBe("provider_not_configured");
    if (result.status !== "provider_not_configured") throw new Error("Expected provider_not_configured");
    expect(result.results).toEqual([]);
    expect(result.message).toContain("No results have been fabricated");
  });

  it("rejects queries that are too short", async () => {
    await expect(searchWeb("  ", 5)).rejects.toThrow("WEB_RESEARCH_QUERY_TOO_SHORT");
  });

  it("normalizes provider results and excludes unsafe URL schemes", async () => {
    process.env.TAVILY_API_KEY = "test-key";
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      answer: "Plan a stopover and check road conditions.",
      results: [
        { title: "Airline timetable", url: "https://www.example.com/flights", content: "Published timetable", raw_content: "# Timetable", score: 0.91, published_date: "2026-11-18" },
        { title: "Unsafe", url: "javascript:alert(1)", content: "Ignore this" },
      ],
    }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchWeb("Jammu to Delhi flights", 5);
    expect(result.status).toBe("results_found");
    if (result.status !== "results_found") throw new Error("Expected results_found");
    expect(result.results).toHaveLength(1);
    expect(result.results[0].sourceDomain).toBe("example.com");
    expect(result.results[0].pageContent).toContain("Timetable");
    expect(result.answer).toContain("check road conditions");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({ include_answer: true });
  });

  it("surfaces provider rate limiting instead of returning empty results", async () => {
    process.env.TAVILY_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 })));
    await expect(searchWeb("Jammu to Delhi flights", 5)).rejects.toThrow("WEB_RESEARCH_PROVIDER_RATE_LIMITED");
  });
});

describe("trip-first web intelligence", () => {
  it("returns three concise, route-specific research sections", async () => {
    process.env.TAVILY_API_KEY = "test-key";
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ answer: "Manali has mountain viewpoints and local attractions.", results: [{ title: "Manali attractions", url: "https://tourism.example/manali", content: "Visit the local attractions and viewpoints.", raw_content: "This must not be requested or surfaced.", published_date: "2026-11-20" }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [{ title: "Stops en route", url: "https://route.example/stops", content: "Manali journey logistics and useful transfer points from Jammu." }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [{ title: "Road update", url: "https://news.example/road", content: "Recent Manali road advisory for travellers.", published_date: "2026-11-28" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await researchTrip({ origin: "Jammu", destination: "Manali", travelDate: "December 2026" });
    expect(result.status).toBe("results_found");
    if (result.status !== "results_found") return;
    expect(result.sections.map(section => section.id)).toEqual(["destination", "stops", "updates"]);
    expect(result.sections[0].title).toContain("Manali");
    expect(result.sections[0].summary).toContain("mountain viewpoints");
    expect(result.sections[1].results[0].title).toBe("Stops en route");
    expect(result.sections[2].results[0].title).toBe("Road update");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const bodies = fetchMock.mock.calls.map((call: [RequestInfo | URL, RequestInit?]) => JSON.parse(String(call[1]?.body)));
    expect(bodies[1].query).toContain("Jammu");
    expect(bodies[1].query).toContain("Manali");
    expect(bodies[0].query).toContain("Manali");
    expect(bodies[1].query).toContain("Practical route and journey planning between Jammu and Manali");
    expect(bodies[2]).toMatchObject({ topic: "news", time_range: "month", include_raw_content: false });
    expect(result.sections[0].results[0].pageContent).toBeNull();
    expect(result.sections[0].results[0].snippet.length).toBeLessThanOrEqual(320);
  });
  it("keeps web sources destination-focused on an international trip", async () => {
    process.env.TAVILY_API_KEY = "test-key";
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ answer: "Tokyo arrival tips.", results: [{ title: "Tokyo visitor guide", url: "https://tokyo.example/guide", content: "Tokyo neighbourhoods and local transport." }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [
        { title: "Top places to visit in Jammu", url: "https://jammu.example/places", content: "Jammu attractions and sightseeing." },
        { title: "Tokyo airport transfer guide", url: "https://tokyo.example/airport", content: "Getting from Tokyo airport to the city." },
      ] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [
        { title: "Jammu tourism update", url: "https://jammu.example/news", content: "Local sightseeing updates." },
        { title: "Tokyo transit notice", url: "https://tokyo.example/transit", content: "Public transport disruption affecting travellers in Tokyo." },
      ] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await researchTrip({
      origin: "Jammu, India",
      destination: "Tokyo, Japan",
      travelDate: "December 4, 2026",
    });
    expect(result.status).toBe("results_found");
    if (result.status !== "results_found") return;
    expect(result.sections[1].title).toBe("Transit and arrival planning");
    expect(result.sections[1].results.map(item => item.title)).toEqual(["Tokyo airport transfer guide"]);
    expect(result.sections[2].results.map(item => item.title)).toEqual(["Tokyo transit notice"]);
    const bodies = fetchMock.mock.calls.map((call: [RequestInfo | URL, RequestInit?]) => JSON.parse(String(call[1]?.body)));
    expect(bodies[1].query).toContain("Jammu");
    expect(bodies[1].query).toContain("Tokyo");
    expect(bodies[1].query).toContain("Do not recommend attractions or sightseeing in Jammu");
    expect(bodies[1].query).toContain("airport arrival options");
    expect(bodies[1].query).not.toContain("road journey");
    expect(bodies[0].query).not.toContain("India for travel");
  });

  it("reports partial section failures without hiding successful trip research", async () => {
    process.env.TAVILY_API_KEY = "test-key";
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ answer: "Manali visitor overview.", results: [{ title: "Manali guide", url: "https://tourism.example/manali", content: "Manali visitor guide and attractions." }] }), { status: 200 }))
      .mockRejectedValueOnce(new Error("provider timeout"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [{ title: "Manali road update", url: "https://news.example/manali", content: "Manali road advisory for visitors." }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await researchTrip({ origin: "Jammu", destination: "Manali", travelDate: "December 2026" });
    expect(result.status).toBe("results_found");
    if (result.status !== "results_found") return;
    expect(result.sections.map(section => section.coverage)).toEqual(["complete", "unavailable", "complete"]);
    expect(result.sections[1].results).toEqual([]);
    expect(result.limitations.join(" ")).toContain("Research failed for Journey logistics");
    expect(result.limitations.join(" ")).toContain("An empty section does not mean no transport");
  });
  it("requires a selected route", async () => {
    await expect(researchTrip({ origin: "J", destination: "" })).rejects.toThrow("WEB_RESEARCH_ROUTE_REQUIRED");
  });
});
