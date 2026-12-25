import { useState } from "react";
import { ExternalLink, Globe2, MapPin, Newspaper, Route, Search, ChevronDown } from "lucide-react";
import { userFacingError } from "@/lib/userFacingError";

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
  coverage: "complete" | "limited" | "unavailable";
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

const sectionIcons = { destination: MapPin, stops: Route, updates: Newspaper };
const sectionLabels = { destination: "Destination", stops: "Journey logistics", updates: "Travel updates" };

export default function WebResearchPanel({ origin, destination, travelDate }: { origin: string; destination: string; travelDate: string }) {
  const [response, setResponse] = useState<ResearchResponse | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<ResearchSection["id"]>("destination");
  const [showAllSources, setShowAllSources] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function researchTrip() {
    if (origin.trim().length < 2 || destination.trim().length < 2 || loading) return;
    setLoading(true);
    setError("");
    setResponse(null);
    setShowAllSources(false);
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
      if (data.status === "results_found") {
        const firstUseful = data.sections.find(section => section.results.length > 0) ?? data.sections[0];
        if (firstUseful) setActiveSectionId(firstUseful.id);
      }
    } catch (cause) {
      setError(userFacingError(cause, "Trip research could not complete. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  const sections = response?.status === "results_found" ? response.sections : [];
  const activeSection = sections.find(section => section.id === activeSectionId) ?? sections[0];
  const ActiveSectionIcon = activeSection ? sectionIcons[activeSection.id] : MapPin;
  const visibleSources = activeSection?.results.slice(0, showAllSources ? undefined : 2) ?? [];
  const remainingCount = Math.max(0, (activeSection?.results.length ?? 0) - 2);

  return <section aria-labelledby="web-research-heading" className="mt-5 overflow-hidden rounded-[1.35rem] border border-[#123a35]/12 bg-[#f6f8f3] shadow-[0_12px_32px_-28px_rgba(18,58,53,.5)]">
    <div className="border-b border-[#123a35]/10 bg-white px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#edf3ec] text-[#315b50]"><Globe2 className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#bd632e]">TripsForge trip intelligence</p>
          <h3 id="web-research-heading" className="mt-1 font-display text-xl leading-tight text-[#123a35]">Know the place before you go.</h3>
          <p className="mt-1.5 text-xs leading-5 text-[#71827b]">Destination highlights, journey logistics, and travel updates that help you continue this trip.</p>
          <p className="mt-2 break-words text-[11px] font-semibold leading-4 text-[#315b50]">{origin || "Starting point"} <span aria-hidden="true">→</span> {destination || "Destination"}{travelDate ? ` · ${travelDate}` : ""}</p>
        </div>
      </div>
      <button type="button" onClick={() => void researchTrip()} disabled={loading || origin.trim().length < 2 || destination.trim().length < 2} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#123a35] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1c5148] disabled:cursor-not-allowed disabled:opacity-45">
        <Search className="h-4 w-4" />{loading ? "Researching your trip…" : "Research this trip"}
      </button>
    </div>

    <div className="p-3 sm:p-4">
      {loading && <div role="status" aria-live="polite" className="rounded-xl border border-[#123a35]/8 bg-white p-4"><p className="text-sm font-semibold text-[#315b50]">Putting your trip research together</p><p className="mt-1 text-xs text-[#82918a]">Checking destination ideas, route stops and travel updates.</p></div>}
      {error && <p role="alert" className="rounded-xl bg-[#fff0e5] p-3 text-sm leading-5 text-[#a84b19]">{error}</p>}
      {response?.status === "provider_not_configured" && <div className="rounded-xl border border-[#e6d5b8] bg-[#fffaf0] p-4"><p className="text-sm font-bold text-[#8b5b20]">Web research is not connected</p><p className="mt-1 text-sm leading-5 text-[#8b6b42]">{response.message}</p></div>}
      {response?.status === "no_results" && <div className="rounded-xl bg-white p-4"><p className="text-sm font-semibold text-[#315b50]">No useful sources found</p><p className="mt-1 text-xs leading-5 text-[#82918a]">Try again later or check the place names.</p></div>}
      {response?.status === "results_found" && <>
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#bd632e]">Your trip research</p><p className="mt-1 break-words text-xs font-semibold leading-5 text-[#315b50]">{response.route}</p></div>
          <p className="shrink-0 text-right text-[10px] leading-4 text-[#82918a]">Updated<br />{new Date(response.retrievedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        <div role="tablist" aria-label="Trip research topics" className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#e9eee7] p-1">
          {sections.map(section => {
            const Icon = sectionIcons[section.id];
            const selected = activeSection?.id === section.id;
            return <button key={section.id} type="button" role="tab" aria-selected={selected} onClick={() => { setActiveSectionId(section.id); setShowAllSources(false); }} className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg px-1.5 py-2.5 text-center transition-colors ${selected ? "bg-white text-[#123a35] shadow-sm" : "text-[#6e8179] hover:bg-white/60"}`}>
              <Icon className="h-4 w-4" />
              <span className="text-[10px] font-semibold leading-3">{section.id === "stops" ? section.title : sectionLabels[section.id]}</span>
              <span className={`text-[10px] tabular-nums ${selected ? "text-[#bd632e]" : "text-[#82918a]"}`}>{section.coverage === "unavailable" ? "Unavailable" : section.coverage === "limited" ? "Limited" : `${section.results.length} sources`}</span>
            </button>;
          })}
        </div>
        {activeSection && <article className="mt-3 overflow-hidden rounded-xl border border-[#123a35]/10 bg-white">
          <div className="flex items-center gap-2 border-b border-[#123a35]/8 px-3.5 py-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#edf3ec] text-[#315b50]"><ActiveSectionIcon className="h-4 w-4" /></span>
            <h4 className="min-w-0 flex-1 text-sm font-bold leading-5 text-[#123a35]">{activeSection.title}</h4>
            <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-[#52645b]">{activeSection.coverage === "complete" ? "Coverage complete" : activeSection.coverage === "unavailable" ? "Research unavailable" : "Limited coverage"}</span>
          </div>
          <div className="p-3.5">
            {activeSection.summary && <div className="mb-3 rounded-lg border-l-[3px] border-[#bd632e] bg-[#f6f8f3] px-3.5 py-3">
              <p className="mb-1 text-[9px] font-bold uppercase tracking-[.14em] text-[#bd632e]">Quick take</p>
              <p className="break-words text-xs leading-[1.35rem] text-[#45645b]" style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", maxHeight: "4.1rem" }}>{activeSection.summary}</p>
            </div>}
            {activeSection.results.length === 0 && <p className="text-xs leading-5 text-[#82918a]">No destination-relevant sources matched this topic. We filtered out results that did not appear useful for your selected destination.</p>}
            <div className="space-y-2">
              {visibleSources.map((source, index) => {
                const href = safeSourceUrl(source.url);
                return <div key={source.url || index} className="min-w-0 overflow-hidden rounded-lg border border-[#123a35]/8 bg-white px-3 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[9px] font-bold uppercase tracking-[.12em] text-[#82918a]">{source.sourceDomain}{source.publishedAt ? ` · ${source.publishedAt}` : ""}</p>
                      <h5 className="mt-1 break-words text-xs font-bold leading-[1.15rem] text-[#123a35]" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", maxHeight: "2.3rem" }}>{source.title}</h5>
                    </div>
                    {href && <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open source: ${source.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#edf3ec] text-[#315b50] transition-colors hover:bg-[#dce8dc]"><ExternalLink className="h-4 w-4" /></a>}
                  </div>
                  <p className="mt-2 break-words text-[11px] leading-[1.05rem] text-[#6e8179]" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", maxHeight: "2.1rem" }}>{source.snippet || "Open the source to read more."}</p>
                </div>;
              })}
            </div>
            {remainingCount > 0 && <button type="button" onClick={() => setShowAllSources(value => !value)} className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full border border-[#123a35]/12 bg-[#f6f8f3] px-3 text-xs font-semibold text-[#315b50] hover:bg-[#e9eee7]">
              {showAllSources ? "Show fewer sources" : `Show ${remainingCount} more sources`} <ChevronDown className={`h-4 w-4 transition-transform ${showAllSources ? "rotate-180" : ""}`} />
            </button>}
          </div>
        </article>}
        {response.limitations.some(item => item.includes("limited or unavailable") || item.includes("Research failed")) && <p role="status" className="mt-3 rounded-lg border border-[#e6d5b8] bg-[#fffaf0] px-3 py-2 text-[11px] leading-5 text-[#8b6b42]">{response.limitations.filter(item => item.includes("limited or unavailable") || item.includes("Research failed")).join(" ")}</p>}
        <p className="mt-3 px-1 text-[10px] leading-4 text-[#82918a]">Web research helps plan your trip. It does not confirm live road status, transport schedules, fares or availability.</p>
      </>}
    </div>
  </section>;
}
