import { useState } from "react";
import { ExternalLink, Globe2, MapPin, Newspaper, Route, Search } from "lucide-react";

type ResearchSource = {
  title: string;
  url: string;
  snippet: string;
  publishedAt: string | null;
  sourceDomain: string;
};

type ResearchSection = {
  id: "destination" | "stops" | "updates";
  title: string;
  summary: string | null;
  results: ResearchSource[];
};

type ResearchResponse =
  | { status: "provider_not_configured"; provider: string; sections: []; message: string }
  | { status: "results_found" | "no_results"; provider: string; retrievedAt: string; route: string; travelDate: string; sections: ResearchSection[]; limitations: string[] };

function safeSourceUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.toString() : null;
  } catch {
    return null;
  }
}

const sectionIcons = {
  destination: MapPin,
  stops: Route,
  updates: Newspaper,
};

export default function WebResearchPanel({ origin, destination, travelDate }: { origin: string; destination: string; travelDate: string }) {
  const [response, setResponse] = useState<ResearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function researchTrip() {
    if (origin.trim().length < 2 || destination.trim().length < 2 || loading) return;
    setLoading(true);
    setError("");
    setResponse(null);
    try {
      const input = { json: { origin: origin.trim(), destination: destination.trim(), travelDate: travelDate.trim() } };
      const result = await fetch(`/api/trpc/web.research?input=${encodeURIComponent(JSON.stringify(input))}`);
      const raw = await result.text();
      let payload: { result?: { data?: { json?: ResearchResponse } }; error?: { json?: { message?: string } } };
      try {
        payload = JSON.parse(raw);
      } catch {
        throw new Error(`Trip research returned an unreadable response (HTTP ${result.status}).`);
      }
      const data = payload.result?.data?.json;
      if (!result.ok || !data) throw new Error(payload.error?.json?.message || `Trip research failed (HTTP ${result.status}).`);
      setResponse(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Trip research could not complete. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <section aria-labelledby="web-research-heading" className="mt-5 rounded-2xl border border-[#123a35]/10 bg-[#f7f9f5] p-4 sm:p-5">
    <div className="flex items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[#45645b]"><Globe2 className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-black uppercase tracking-[.15em] text-[#e6651b]">TripsForge intelligence</p>
        <h3 id="web-research-heading" className="mt-1 font-display text-xl">Plan this trip with web intelligence</h3>
        <p className="mt-1 text-xs leading-5 text-[#71857e]">Find destination highlights, worthwhile stops along your route, and recent travel news or road advisories. TripsForge organizes the research for this journey.</p>
        <p className="mt-2 text-[10px] font-semibold text-[#45645b]">{origin || "Starting point"} <span aria-hidden="true">→</span> {destination || "Destination"}{travelDate ? ` · ${travelDate}` : ""}</p>
      </div>
    </div>

    <button type="button" onClick={() => void researchTrip()} disabled={loading || origin.trim().length < 2 || destination.trim().length < 2} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#123a35] px-4 text-xs font-bold text-white transition-colors hover:bg-[#1c5148] disabled:cursor-not-allowed disabled:opacity-45">
      <Search className="h-4 w-4" />{loading ? "Researching your trip…" : "Research this trip"}
    </button>
    {loading && <div role="status" aria-live="polite" className="mt-3 rounded-xl bg-white p-3"><p className="text-xs font-semibold text-[#45645b]">Searching 3 travel topics</p><p className="mt-1 text-[10px] leading-4 text-[#87958f]">Destination ideas · route stops · recent updates</p></div>}
    {error && <p role="alert" className="mt-3 rounded-xl bg-[#fff0e5] p-3 text-xs leading-5 text-[#a84b19]">{error}</p>}
    {response?.status === "provider_not_configured" && <div className="mt-4 rounded-xl border border-[#e6d5b8] bg-[#fffaf0] p-3"><p className="text-sm font-bold text-[#8b5b20]">Web research is not connected</p><p className="mt-1 text-xs leading-5 text-[#8b6b42]">{response.message}</p></div>}
    {response?.status === "no_results" && <p className="mt-4 rounded-xl bg-white p-3 text-sm text-[#71857e]">No useful sources were returned for this trip. Try again later or check a more specific destination name.</p>}
    {response?.status === "results_found" && <div className="mt-4 space-y-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <div><p className="text-[10px] font-black uppercase tracking-[.13em] text-[#e6651b]">Trip research</p><p className="mt-1 text-xs font-bold text-[#123a35]">{response.route}</p></div>
        <p className="text-right text-[10px] text-[#87958f]">Updated<br />{new Date(response.retrievedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
      </div>
      {response.sections.map(section => {
        const Icon = sectionIcons[section.id];
        return <article key={section.id} className="overflow-hidden rounded-xl border border-[#123a35]/10 bg-white">
          <div className="flex items-center gap-2 border-b border-[#123a35]/8 px-3 py-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#f1f5ef] text-[#45645b]"><Icon className="h-4 w-4" /></span>
            <h4 className="text-xs font-extrabold leading-5 text-[#123a35]">{section.title}</h4>
            <span className="ml-auto rounded-full bg-[#f1f5ef] px-2 py-1 text-[10px] font-bold text-[#45645b]">{section.results.length}</span>
          </div>
          <div className="space-y-2 p-3">
            {section.summary && <p className="line-clamp-5 rounded-lg bg-[#f7f9f5] p-3 text-xs leading-5 text-[#45645b]">{section.summary}</p>}
            {section.results.length === 0 && <p className="text-xs leading-5 text-[#87958f]">No relevant sources found for this topic in this search.</p>}
            {section.results.map((source, index) => {
              const href = safeSourceUrl(source.url);
              return <div key={source.url || index} className="rounded-lg bg-[#f7f9f5] px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[9px] font-bold uppercase tracking-wider text-[#87958f]">{source.sourceDomain}{source.publishedAt ? ` · ${source.publishedAt}` : ""}</p>
                    <h5 className="mt-1 line-clamp-2 text-xs font-extrabold leading-5 text-[#123a35]">{source.title}</h5>
                  </div>
                  {href && <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open source: ${source.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-[#45645b] hover:bg-[#e8eee6]"><ExternalLink className="h-4 w-4" /></a>}
                </div>
                <p className="mt-1.5 line-clamp-3 text-[11px] leading-4 text-[#637e76]">{source.snippet || "Open the source for details."}</p>
              </div>;
            })}
          </div>
        </article>;
      })}
      <p className="px-1 text-[10px] leading-4 text-[#87958f]">Research suggestions are not confirmed transport schedules or live road status. Verify time-sensitive conditions with official sources before departure.</p>
    </div>}
  </section>;
}
