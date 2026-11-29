export type WebResearchResult = {
  title: string;
  url: string;
  snippet: string;
  pageContent: string | null;
  score: number | null;
  publishedAt: string | null;
  sourceDomain: string;
};

export type WebResearchResponse =
  | {
      status: "provider_not_configured";
      provider: "Tavily";
      query: string;
      results: [];
      message: string;
    }
  | {
      status: "results_found" | "no_results";
      provider: "Tavily";
      query: string;
      answer: string | null;
      retrievedAt: string;
      results: WebResearchResult[];
      limitations: string[];
    };

type TavilyResult = {
  title?: string;
  url?: string;
  content?: string;
  raw_content?: string | null;
  score?: number;
  published_date?: string | null;
};

function safeDomain(rawUrl: string) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return null;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) || host === "::1") return null;
    return host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export async function searchWeb(queryValue: unknown, maxResultsValue: unknown): Promise<WebResearchResponse> {
  const query = String(queryValue ?? "").trim().slice(0, 400);
  if (query.length < 3) throw new Error("WEB_RESEARCH_QUERY_TOO_SHORT");

  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    return {
      status: "provider_not_configured",
      provider: "Tavily",
      query,
      results: [],
      message: "Web search is not connected yet. Configure TAVILY_API_KEY on the server to enable source-backed research. No results have been fabricated.",
    };
  }

  const maxResults = Math.min(8, Math.max(1, Math.floor(Number(maxResultsValue) || 5)));
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: "basic",
      topic: "general",
      max_results: maxResults,
      include_answer: true,
      include_raw_content: "markdown",
      include_images: false,
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("WEB_RESEARCH_PROVIDER_AUTH_FAILED");
    if (response.status === 429) throw new Error("WEB_RESEARCH_PROVIDER_RATE_LIMITED");
    throw new Error(`WEB_RESEARCH_PROVIDER_HTTP_${response.status}`);
  }

  const payload = await response.json() as { answer?: string | null; results?: TavilyResult[] };
  const results = (payload.results ?? []).flatMap(item => {
    const url = String(item.url ?? "");
    const sourceDomain = safeDomain(url);
    if (!sourceDomain) return [];
    const pageContent = String(item.raw_content ?? "").trim().slice(0, 12000) || null;
    const snippet = String(item.content ?? "").trim().slice(0, 1600);
    return [{
      title: String(item.title ?? sourceDomain).slice(0, 300),
      url,
      snippet,
      pageContent,
      score: Number.isFinite(item.score) ? Number(item.score) : null,
      publishedAt: item.published_date ?? null,
      sourceDomain,
    }];
  });

  return {
    status: results.length ? "results_found" : "no_results",
    provider: "Tavily",
    query,
    answer: String(payload.answer ?? "").trim() || null,
    retrievedAt: new Date().toISOString(),
    results,
    limitations: [
      "Search ranking and extracted page content are supplied by the search provider, not independently verified by TripsForge.",
      "A result's publication date may be missing or may describe an updated page rather than the original publication.",
      "Search results do not prove real-time availability, operating status, or bookability. Recheck critical travel details with the original provider.",
      "Some websites block extraction or expose only partial page content.",
    ],
  };
}


export type TripResearchSection = {
  id: "destination" | "stops" | "updates";
  title: string;
  summary: string | null;
  results: WebResearchResult[];
};

export type TripResearchResponse =
  | { status: "provider_not_configured"; provider: "Tavily"; sections: []; message: string }
  | { status: "results_found" | "no_results"; provider: "Tavily"; retrievedAt: string; route: string; travelDate: string; sections: TripResearchSection[]; limitations: string[] };

type TripResearchInput = { origin: unknown; destination: unknown; travelDate?: unknown };

function cleanTripText(value: unknown, maxLength = 120) {
  return String(value ?? "").replace(/\\s+/g, " ").trim().slice(0, maxLength);
}

function clipText(value: unknown, maxLength: number) {
  return String(value ?? "").replace(/\\s+/g, " ").trim().slice(0, maxLength);
}

async function tavilyTripSearch(apiKey: string, query: string, topic: "general" | "news", includeAnswer: boolean) {
  const body: Record<string, unknown> = {
    api_key: apiKey,
    query,
    search_depth: "basic",
    topic,
    max_results: 3,
    include_answer: includeAnswer,
    include_raw_content: false,
    include_images: false,
  };
  if (topic === "news") body.time_range = "month";
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("WEB_RESEARCH_PROVIDER_AUTH_FAILED");
    if (response.status === 429) throw new Error("WEB_RESEARCH_PROVIDER_RATE_LIMITED");
    throw new Error(`WEB_RESEARCH_PROVIDER_HTTP_${response.status}`);
  }
  return await response.json() as { answer?: string | null; results?: TavilyResult[] };
}

function normalizeTripResults(payload: { results?: TavilyResult[] }): WebResearchResult[] {
  const seen = new Set<string>();
  return (payload.results ?? []).flatMap(item => {
    const url = String(item.url ?? "");
    const sourceDomain = safeDomain(url);
    if (!sourceDomain || seen.has(url)) return [];
    seen.add(url);
    return [{
      title: clipText(item.title || sourceDomain, 180),
      url,
      snippet: clipText(item.content, 320),
      pageContent: null,
      score: Number.isFinite(item.score) ? Number(item.score) : null,
      publishedAt: item.published_date ?? null,
      sourceDomain,
    }];
  });
}

/**
 * Trip-first research: one compact destination search, one route-stop search,
 * and one recent-news search. Never return full extracted page text to the UI.
 */
export async function researchTrip(input: TripResearchInput): Promise<TripResearchResponse> {
  const origin = cleanTripText(input.origin);
  const destination = cleanTripText(input.destination);
  const travelDate = cleanTripText(input.travelDate, 80);
  if (origin.length < 2 || destination.length < 2) throw new Error("WEB_RESEARCH_ROUTE_REQUIRED");

  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    return {
      status: "provider_not_configured",
      provider: "Tavily",
      sections: [],
      message: "Web research is not connected. Configure TAVILY_API_KEY on the server. No results have been fabricated.",
    };
  }

  const route = `${origin} to ${destination}`;
  const dateContext = travelDate ? `for travel ${travelDate}` : "for an upcoming trip";
  const searches = [
    {
      id: "destination" as const,
      title: `Places to visit in ${destination}`,
      query: `Best places to visit, attractions, local experiences and visitor highlights in ${destination}, India ${dateContext}. Prioritize destination tourism sources and practical traveller information.`,
      topic: "general" as const,
      includeAnswer: true,
    },
    {
      id: "stops" as const,
      title: `Worthwhile stops: ${route}`,
      query: `Interesting towns, scenic stops, attractions and useful stopover places along the road journey from ${origin} to ${destination}, India ${dateContext}. Distinguish places actually along the route from detours.`,
      topic: "general" as const,
      includeAnswer: false,
    },
    {
      id: "updates" as const,
      title: `Recent travel news and route conditions`,
      query: `Recent road conditions, closures, weather-related travel advisories, roadwork and travel news relevant to ${route}, India ${dateContext}. Prefer official authorities and reputable news sources. Do not report old advisories as current.`,
      topic: "news" as const,
      includeAnswer: false,
    },
  ];

  const settled = await Promise.allSettled(searches.map(item => tavilyTripSearch(apiKey, item.query.slice(0, 400), item.topic, item.includeAnswer)));
  const sections: TripResearchSection[] = searches.map((item, index) => {
    const result = settled[index];
    if (result.status !== "fulfilled") return { id: item.id, title: item.title, summary: null, results: [] };
    return {
      id: item.id,
      title: item.title,
      summary: item.includeAnswer ? clipText(result.value.answer, 620) || null : null,
      results: normalizeTripResults(result.value),
    };
  });
  const totalResults = sections.reduce((count, section) => count + section.results.length, 0);
  if (totalResults === 0 && settled.every(result => result.status === "rejected")) {
    throw settled[0].status === "rejected" ? settled[0].reason : new Error("WEB_RESEARCH_FAILED");
  }

  return {
    status: totalResults ? "results_found" : "no_results",
    provider: "Tavily",
    retrievedAt: new Date().toISOString(),
    route,
    travelDate,
    sections,
    limitations: [
      "Search results are research leads, not verified bookings or live transport inventory.",
      "News and road information can change quickly. Check the linked official source before travelling.",
      "A suggested stop may require a detour; check its location against your actual route.",
    ],
  };
}
