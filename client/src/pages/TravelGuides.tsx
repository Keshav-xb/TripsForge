import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import LocationSearch from "@/components/LocationSearch";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { useTrip } from "@/contexts/TripContext";
import { defaultPlan } from "@/lib/tripData";
import { setPageSEO } from "@/lib/seo";
import { userFacingError } from "@/lib/userFacingError";

type City = { label: string; lat: number; lng: number; placeId?: string; placeType?: string };
type Topic = {
  id: "overview" | "places" | "getting-around" | "practical";
  title: string;
  summary: string | null;
  takeaways: string[];
  steps: Array<{ title: string; detail: string }>;
  sourceNotes?: string[];
  results: Array<{ title: string; url: string; snippet: string; sourceDomain: string; publishedAt: string | null }>;
};
type GuideResponse =
  | { status: "provider_not_configured"; city: string; message: string; topics: [] }
  | { status: "results_found" | "no_results"; city: string; retrievedAt: string; topics: Topic[]; limitations: string[]; editorialFallback?: boolean };

export default function TravelGuides() {
  const [, navigate] = useLocation();
  const { forgeTrip } = useTrip();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState<City | null>(null);
  const [guide, setGuide] = useState<GuideResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTopic, setActiveTopic] = useState<Topic["id"]>("overview");

  useEffect(() => {
    setPageSEO({
      title: "City Travel Guides | TripsForge",
      description: "A practical, intelligently organised guide to city highlights, local transport and essential travel advice.",
      path: "/guides",
    });
  }, []);

  const selectedTopic = useMemo(
    () => guide?.status === "results_found" ? guide.topics.find(topic => topic.id === activeTopic) ?? guide.topics[0] : undefined,
    [guide, activeTopic]
  );

  async function loadGuide() {
    if (!city || loading) return;
    setLoading(true);
    setError("");
    setGuide(null);
    try {
      const input = { json: { city: city.label, placeType: city.placeType } };
      const response = await fetch(`/api/trpc/cityGuide.research?input=${encodeURIComponent(JSON.stringify(input))}`);
      const raw = await response.text();
      let payload: { result?: { data?: { json?: GuideResponse } }; error?: { json?: { message?: string } } };
      try { payload = JSON.parse(raw); } catch { throw new Error(`City guide returned an unreadable response (HTTP ${response.status}).`); }
      const data = payload.result?.data?.json;
      if (!response.ok || !data) {
        const code = payload.error?.json?.message;
        const safeMessage = code === "CITY_GUIDE_REQUIRES_CITY"
          ? "Choose a city or town rather than a state, region or country."
          : code === "CITY_GUIDE_RESEARCH_AUTH_FAILED"
          ? "City research is temporarily unavailable because the research connection needs attention. Please try again later."
          : code === "CITY_GUIDE_RESEARCH_RATE_LIMITED"
            ? "City research is receiving too many requests right now. Please wait a moment and try again."
            : code === "CITY_GUIDE_RESEARCH_UNAVAILABLE"
              ? "Our city research service is temporarily unavailable. Please try again shortly."
              : code || `City guide failed (HTTP ${response.status}).`;
        throw new Error(safeMessage);
      }
      setGuide(data);
      if (data.status === "results_found") {
        const first = data.topics.find(topic => topic.results.length > 0) ?? data.topics[0];
        if (first) setActiveTopic(first.id);
      }
    } catch (cause) {
      setError(userFacingError(cause, "We couldn't research this city right now. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  function startPlanning() {
    if (!city) return;
    forgeTrip({
      ...defaultPlan,
      destination: city.label,
      destinationLocation: { lat: city.lat, lng: city.lng },
    });
    navigate(`/journey?name=${encodeURIComponent(city.label)}&lat=${city.lat}&lng=${city.lng}`);
  }

  return <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
    <SiteHeader />
    <main>
      <section className="relative overflow-hidden bg-[#f2eddf] px-5 pb-12 pt-12 sm:px-8 sm:pb-16 sm:pt-16 lg:px-10 lg:pt-20">
        <div className="relative mx-auto max-w-[1280px]">
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#a84c1b] sm:text-xs">TripsForge Journal <span className="px-2 text-[#c8a98f]">/</span> City guides</p>
          <h1 className="mt-5 max-w-4xl font-display text-[clamp(2.8rem,7vw,6.4rem)] leading-[.94] tracking-[-.07em]">Know the city.<br/><em>Travel with context.</em></h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#5d7771] sm:text-lg sm:leading-8">A practical guide to the place you choose. Discover what to see, how to move around, when to visit and what to know before you arrive.</p>
          <div className="mt-10 max-w-2xl border-y border-[#123a35]/20 py-5 sm:py-6">
            <LocationSearch
              label="Which city are you exploring?"
              value={query}
              placeholder="Search any city worldwide"
              variant="editorial"
              onChange={value => { setQuery(value); setCity(null); setGuide(null); }}
              onSelect={value => { setCity({ label: value.label, lat: value.lat, lng: value.lng, placeId: value.placeId, placeType: value.placeType }); setQuery(value.label); setGuide(null); setError(""); }}
            />
            <button type="button" onClick={() => void loadGuide()} disabled={!city || loading} className="mt-4 inline-flex min-h-12 w-full items-center justify-center bg-[#123a35] px-7 text-sm font-bold text-white transition hover:bg-[#1d514a] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto sm:min-w-52">{loading ? "Researching city…" : "Read the city guide"}</button>
            {city && <p className="mt-3 text-xs text-[#637e76]">Selected destination: <span className="font-semibold text-[#244a43]">{city.label}</span></p>}
            {!city && <p className="mt-3 text-xs text-[#82918a]">Choose a city from the search suggestions to begin.</p>}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 py-10 sm:px-8 sm:py-14 lg:px-10">
        {!guide && !loading && !error && <div className="grid gap-8 border-b border-[#123a35]/12 pb-10 md:grid-cols-[.8fr_1.2fr] md:items-center">
          <div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">A better way to arrive</p><h2 className="mt-3 max-w-md font-display text-3xl leading-tight tracking-[-.05em] sm:text-4xl">Not just places to visit. Know how the city works.</h2></div>
          <div className="grid gap-5 sm:grid-cols-2">
            {[["01","Understand the place","Local context, seasons and visitor essentials."],["02","Find your experiences","Landmarks, neighbourhoods, food and culture."],["03","Move around confidently","Public transport and airport transfer guidance."],["04","Check the details","Practical advice with links to original sources."]].map(item => <div key={item[0]} className="border-l-2 border-[#e6651b]/60 pl-4"><p className="text-[10px] font-bold tracking-widest text-[#a84c1b]">{item[0]}</p><h3 className="mt-1 font-bold">{item[1]}</h3><p className="mt-1 text-sm leading-6 text-[#71857e]">{item[2]}</p></div>)}
          </div>
        </div>}
        {loading && <div role="status" aria-live="polite" className="border-y border-[#123a35]/12 py-12"><p className="font-display text-3xl">Putting your city guide together…</p><p className="mt-2 text-sm text-[#71857e]">Researching visitor information, experiences, local transport and practical advice.</p><div className="mt-6 h-1 max-w-sm overflow-hidden rounded-full bg-[#e9e4d8]"><div className="h-full w-1/3 animate-pulse rounded-full bg-[#e6651b]"/></div></div>}
        {error && <div role="alert" className="border border-[#e7c8b6] bg-[#fff5ed] p-4 text-sm text-[#9b4c24]">{error}</div>}
        {guide?.status === "provider_not_configured" && <div className="border border-[#e6d5b8] bg-[#fffaf0] p-5"><h2 className="font-bold text-[#8b5b20]">City research is not connected</h2><p className="mt-2 text-sm leading-6 text-[#8b6b42]">{guide.message}</p></div>}
        {guide?.status === "no_results" && <div className="border-y border-[#123a35]/12 py-10"><h2 className="font-display text-3xl">No useful sources found for {guide.city}</h2><p className="mt-2 text-sm text-[#71857e]">Try another spelling or search again later.</p></div>}
        {guide?.status === "results_found" && <>
          {guide.editorialFallback && <div role="status" className="mb-6 border-l-2 border-[#c76b35] bg-[#f8f1e7] px-4 py-3 text-sm leading-6 text-[#6f6655]">The editorial guide service is temporarily unavailable. We’ve kept the available source excerpts and original references available instead of showing an empty page.</div>}
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#123a35]/15 pb-5">
            <div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">Your city guide</p><h2 className="mt-2 break-words font-display text-4xl tracking-[-.05em] sm:text-5xl">{guide.city}</h2></div>
            <div className="text-xs text-[#82918a]">Research updated {new Date(guide.retrievedAt).toLocaleString()}</div>
          </div>
          <div className="mt-8 grid gap-7 lg:grid-cols-[230px_minmax(0,1fr)]">
            <nav aria-label="City guide topics" className="grid grid-cols-2 gap-x-4 border-b border-[#123a35]/15 lg:flex lg:flex-col lg:border-b-0">
              {guide.topics.map(topic => {
                const active = selectedTopic?.id === topic.id;
                return <button key={topic.id} type="button" onClick={() => setActiveTopic(topic.id)} aria-pressed={active} className={`flex min-h-11 items-center border-b-2 px-2 py-3 text-left text-xs font-semibold leading-5 transition sm:text-sm ${active ? "border-[#c76b35] text-[#123a35]" : "border-transparent text-[#71857e] hover:border-[#d9c7b4] hover:text-[#244a43]"}`}>{topic.title}</button>;
              })}
            </nav>
            {selectedTopic && <article className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">{guide.city} <span className="px-1 text-[#c8a98f]">/</span> Field notes</p><h3 className="mt-2 font-display text-3xl tracking-[-.04em] sm:text-4xl">{selectedTopic.title}</h3>
              {selectedTopic.summary && <p className="mt-4 max-w-3xl text-sm leading-7 text-[#45645b] sm:text-base">{selectedTopic.summary}</p>}
              {selectedTopic.takeaways.length > 0 && <div className="mt-8 border-y border-[#123a35]/15 py-6">
                <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">What matters</p>
                <ol className="mt-5 space-y-5">
                  {selectedTopic.takeaways.map((point, index) => <li key={index} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3">
                    <span className="font-display text-2xl text-[#c76b35]">{String(index + 1).padStart(2, "0")}</span>
                    <p className="pt-1 text-[15px] leading-7 text-[#45645b]">{point}</p>
                  </li>)}
                </ol>
              </div>}
              {selectedTopic.steps.length > 0 && <div className="mt-8">
                <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">A practical way to approach it</p>
                <ol className="mt-5 space-y-0">
                  {selectedTopic.steps.map((step, index) => <li key={index} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 border-b border-[#123a35]/12 py-4 first:pt-2">
                    <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#c76b35]/40 text-xs font-bold text-[#a84c1b]">{index + 1}</span>
                    <div><h4 className="font-semibold text-[#244a43]">{step.title}</h4><p className="mt-1 text-sm leading-7 text-[#71857e]">{step.detail}</p></div>
                  </li>)}
                </ol>
              </div>}
              {guide.editorialFallback && selectedTopic.results.length > 0 && <div className="mt-8 border-y border-[#123a35]/15 py-6"><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">Original research notes</p><p className="mt-2 text-xs leading-5 text-[#82918a]">The editorial writer did not complete this guide. These are cleaned source excerpts, not TripsForge recommendations.</p><ol className="mt-5 space-y-5">{selectedTopic.results.slice(0, 3).map((source, index) => <li key={source.url} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3"><span className="font-display text-2xl text-[#c76b35]">{String(index + 1).padStart(2, "0")}</span><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#a84c1b]">{source.sourceDomain}</p><p className="mt-1 text-sm leading-7 text-[#45645b]">{source.snippet || source.title}</p><a href={source.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-bold text-[#a84c1b] underline underline-offset-4">Read original source</a></div></li>)}</ol></div>}{selectedTopic.takeaways.length === 0 && selectedTopic.steps.length === 0 && !guide.editorialFallback && <p className="mt-6 border-y border-[#123a35]/12 py-6 text-sm leading-6 text-[#71857e]">There is not enough verified source material to create this part of the guide yet. Check the references below or try again later.</p>}
              <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#82918a]">Built from multiple travel-information sources and organised by TripsForge.</p>
                <span className="text-[10px] font-bold uppercase tracking-[.14em] text-[#a84c1b]">{selectedTopic.results.length} references reviewed</span>
              </div>
            </article>}
          </div>
          <section className="mt-12 border-y border-[#123a35]/15 py-8">
            <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">Before you go</p>
            <h3 className="mt-2 max-w-2xl font-display text-3xl tracking-[-.04em]">Five details worth checking before departure.</h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#71857e]">A practical checklist for the details that can change or depend on your passport, dates and plans.</p>
            <div className="mt-6 grid gap-x-10 gap-y-4 sm:grid-cols-2">
              {["Check entry and visa requirements for your passport","Confirm attraction opening days and timed-ticket rules","Check current public-transport fares and pass options","Plan the airport transfer for your arrival time","Review the local forecast shortly before departure"].map((item, index) => <label key={item} className="flex items-start gap-3 border-b border-[#123a35]/10 pb-3 text-sm leading-6 text-[#45645b]"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[#123a35]" /><span><span className="mr-2 text-[10px] font-bold tracking-widest text-[#a84c1b]">0{index + 1}</span>{item}</span></label>)}
            </div>
          </section>
          <section className="mt-10 border-t border-[#123a35]/15 pt-7">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">Go deeper</p><h3 className="mt-2 font-display text-2xl tracking-[-.03em]">A few useful places to continue reading</h3></div>
              <p className="text-xs text-[#82918a]">Selected references, not a search-results feed</p>
            </div>
            <div className="mt-5 divide-y divide-[#123a35]/12 border-y border-[#123a35]/12">
              {Array.from(new Map(guide.topics.flatMap(topic => topic.results).map(source => [source.url, source])).values()).slice(0, 4).map((source, index) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="group flex items-center justify-between gap-4 py-4">
                <span className="min-w-0"><span className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#a84c1b]">{source.sourceDomain}</span><span className="mt-1 block text-sm font-semibold leading-6 text-[#244a43] group-hover:text-[#a84c1b]">{source.title}</span></span>
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-[.12em] text-[#a84c1b]">Read source</span>
              </a>)}
            </div>
          </section>
          <div className="mt-12 flex flex-col gap-4 border-y border-[#123a35]/20 py-8 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="text-[10px] font-black uppercase tracking-[.16em] text-[#ffbd70]">Take the next step</p><h3 className="mt-2 font-display text-3xl">Turn what you learned into a journey.</h3><p className="mt-2 text-sm text-white/65">Carry your selected city into Journey Studio and build the rest of your trip.</p></div>
            <button type="button" onClick={startPlanning} className="inline-flex min-h-12 shrink-0 items-center justify-center bg-[#ffbd70] px-6 text-sm font-bold text-[#123a35] hover:bg-white">Plan a journey to {guide.city}</button>
          </div>
          <p className="mt-5 text-[11px] leading-5 text-[#87978f]">TripsForge organises publicly available travel information into a practical starting point. Confirm time-sensitive details with official operators before travelling.</p>
        </>}
      </section>
    </main>
    <SiteFooter />
  </div>;
}
