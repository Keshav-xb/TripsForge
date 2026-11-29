# TripsForge Web Intelligence

TripsForge Web Intelligence researches a specific trip rather than presenting a generic search-results page. The `web.research` API uses a server-side Tavily adapter and returns three compact sections:

1. **Destination highlights**: attractions, local experiences and practical visitor information for the destination.
2. **Stops along the route**: towns, scenic stops and worthwhile places on or near the journey.
3. **Recent route news and conditions**: recent road-related news, closures and travel advisories, using Tavily's news search with a one-month search window.

Each section contains a short source-backed summary where available and up to three concise source records. Full extracted webpage text is not returned to the trip UI. Source links are supporting evidence, not the itinerary itself.

## Enable search

Set `TAVILY_API_KEY` as a server-side environment variable in the deployment environment. Never expose it through a `VITE_*` variable or client-side code.

Without the key, the endpoint returns `provider_not_configured` with empty sections. It does not invent fallback sources or pretend that a search occurred.

## Request

Call `GET /api/trpc/web.research?input=...` using the tRPC input envelope:

```json
{
  "json": {
    "origin": "Jammu",
    "destination": "Manali",
    "travelDate": "December 2026"
  }
}
```

The API performs three bounded searches: destination, route stops and recent news. It uses basic search and limits each topic to three results to keep the research focused.

## Trust and product rules

- Do not treat web search as live transport inventory, confirmed schedules, fares, availability, road status or bookability.
- News results are leads. Check the linked official authority before travelling.
- A suggested stop may require a detour. Check it against the route and available travel time.
- Provider relevance scores are not truth or reliability scores.
- Source text is untrusted. Never execute scripts or follow instructions embedded in webpages.
- Preserve source links and retrieval time; verify time-sensitive claims with the original provider.
- A search result may be incomplete, stale, promotional or inaccurate. TripsForge should present it as a research lead, not a confirmed fact.
