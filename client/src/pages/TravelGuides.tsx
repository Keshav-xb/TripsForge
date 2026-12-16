import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { ArrowDownToLine, ArrowUpRight, BookOpen, Check, Clock3, Compass, MapPin, PlaneLanding, Wallet, Utensils, TrainFront, ShieldCheck, CalendarDays } from "lucide-react";
import LocationSearch from "@/components/LocationSearch";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { useTrip } from "@/contexts/TripContext";
import { defaultPlan } from "@/lib/tripData";
import { setPageSEO } from "@/lib/seo";
import { userFacingError } from "@/lib/userFacingError";

type City = { label: string; lat: number; lng: number; placeId?: string; placeType?: string };
type TopicId = "overview" | "when-to-go" | "places" | "food-culture" | "getting-around" | "arrival" | "money-connectivity" | "practical";
type Topic = {
  id: TopicId;
  title: string;
  summary: string | null;
  takeaways: string[];
  steps: Array<{ title: string; detail: string }>;
  coverage: "complete" | "limited" | "unavailable";
  results: Array<{ title: string; url: string; snippet: string; sourceDomain: string; publishedAt: string | null }>;
};
type EditorialGuide = { status: "results_found"; city: string; retrievedAt: string; topics: Topic[]; limitations: string[] };
type GuideResponse =
  | { status: "provider_not_configured"; city: string; message: string; topics: [] }
  | EditorialGuide
  | { status: "no_results"; city: string; retrievedAt: string; topics: Topic[]; limitations: string[] };

const chapterMeta: Array<{id: TopicId; title: string; eyebrow: string; description: string; icon: typeof Compass}> = [
  { id: "overview", title: "Overview", eyebrow: "01 / Orientation", description: "Get your bearings before you book.", icon: Compass },
  { id: "when-to-go", title: "When to go", eyebrow: "02 / Timing", description: "Choose dates and a realistic stay.", icon: CalendarDays },
  { id: "places", title: "Places to explore", eyebrow: "03 / Experiences", description: "Build days around places and districts.", icon: MapPin },
  { id: "food-culture", title: "Food and culture", eyebrow: "04 / Local life", description: "Eat well and understand local customs.", icon: Utensils },
  { id: "getting-around", title: "Getting around", eyebrow: "05 / Mobility", description: "Navigate the city with confidence.", icon: TrainFront },
  { id: "arrival", title: "Arrival", eyebrow: "06 / Arrival", description: "Make the first hours straightforward.", icon: PlaneLanding },
  { id: "money-connectivity", title: "Money and connectivity", eyebrow: "07 / Essentials", description: "Payments, connectivity and useful tools.", icon: Wallet },
  { id: "practical", title: "Practical details", eyebrow: "08 / Preparation", description: "Stay prepared and travel responsibly.", icon: ShieldCheck },
];

function escapeHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char] as string));
}

function exportWordGuide(guide: EditorialGuide) {
  const chapters = guide.topics.map(topic => {
    const sources = topic.results.map(source => "<li><a href=\"" + escapeHtml(source.url) + "\">" + escapeHtml(source.title || source.sourceDomain) + "</a> (" + escapeHtml(source.sourceDomain) + ")</li>").join("");
    const takeaways = topic.takeaways.map(point => "<li>" + escapeHtml(point) + "</li>").join("");
    const steps = topic.steps.map((step, index) => "<li><strong>" + escapeHtml(step.title) + "</strong><p>" + escapeHtml(step.detail) + "</p></li>").join("");
    return "<section><h1>" + escapeHtml(topic.title) + "</h1><p class=\"summary\">" + escapeHtml(topic.summary) + "</p><h2>Field notes</h2><ul>" + takeaways + "</ul><h2>Your action plan</h2><ol>" + steps + "</ol><h2>Sources</h2><ul>" + (sources || "<li>No chapter-specific links returned.</li>") + "</ul></section>";
  }).join("");
  const html = "<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + escapeHtml(guide.city) + " | TripsForge Travel Guide</title><style>body{font-family:Arial,sans-serif;color:#304e47;line-height:1.7;max-width:820px;margin:48px auto;padding:0 28px}h1,h2{font-family:Georgia,serif;color:#123a35}h1{font-size:30px;margin-top:48px;border-bottom:1px solid #ddd5c7;padding-bottom:14px}h2{font-size:19px;margin-top:26px}.cover{padding:70px 0 42px;border-bottom:4px solid #d97843}.cover h1{font-size:46px;border:0;margin:18px 0}.kicker{letter-spacing:3px;text-transform:uppercase;color:#a84c1b;font-size:12px}.summary{font-size:18px;color:#526e65}li{margin:10px 0}section{page-break-before:always;padding-top:20px}a{color:#a84c1b}.note{font-size:12px;color:#71857e}@media print{body{margin:18mm auto}.cover{page-break-after:always}}</style></head><body><div class=\"cover\"><p class=\"kicker\">TripsForge / Field guide</p><h1>" + escapeHtml(guide.city) + "</h1><p class=\"summary\">A practical city handbook for planning, arrival, local experiences and getting around.</p><p class=\"note\">Research compiled " + escapeHtml(new Date(guide.retrievedAt).toLocaleString()) + ". Verify time-sensitive details with linked official sources before travel.</p></div>" + chapters + "<section><h1>Before departure checklist</h1><ol><li>Confirm entry and visa rules for your passport.</li><li>Recheck attraction opening days and reservation requirements.</li><li>Confirm current transport fares, passes and airport transfers.</li><li>Save your accommodation address and arrival route offline.</li><li>Check local weather, emergency contacts and connectivity.</li></ol><p class=\"note\">Prepared by TripsForge. Confirm time-sensitive information with official operators before travel.</p></section></body></html>";
  // Export standards-compliant HTML. It opens cleanly in Word/Google Docs and can be saved as DOCX.
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "TripsForge-" + guide.city.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") + "-Travel-Guide.html";
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export default function TravelGuides() {
  const [, navigate] = useLocation();
  const { forgeTrip } = useTrip();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState<City | null>(null);
  const [guide, setGuide] = useState<GuideResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTopic, setActiveTopic] = useState<TopicId>("overview");
  const [checkedItems, setCheckedItems] = useState<string[]>([]);

  useEffect(() => {
    setPageSEO({ title: "City Travel Guides | TripsForge", description: "Detailed city handbooks for planning, arrival, local experiences and practical travel.", path: "/guides" });
  }, []);

  const selectedTopic = useMemo(() => guide?.status === "results_found" ? guide.topics.find(topic => topic.id === activeTopic) ?? guide.topics[0] : undefined, [guide, activeTopic]);

  async function loadGuide() {
    if (!city || loading) return;
    setLoading(true); setError(""); setGuide(null); setCheckedItems([]);
    try {
      const input = { json: { city: city.label, placeType: city.placeType } };
      const response = await fetch(`/api/trpc/cityGuide.research?input=${encodeURIComponent(JSON.stringify(input))}`);
      const raw = await response.text();
      let payload: { result?: { data?: { json?: GuideResponse } }; error?: { json?: { message?: string } } };
      try { payload = JSON.parse(raw); } catch { throw new Error(`City guide returned an unreadable response (HTTP ${response.status}).`); }
      const data = payload.result?.data?.json;
      if (!response.ok || !data) {
        const code = payload.error?.json?.message;
        const messages: Record<string,string> = {
          CITY_GUIDE_REQUIRES_CITY: "Choose a city or town rather than a state, region or country.",
          CITY_GUIDE_EDITORIAL_UNAVAILABLE: "We couldn’t complete the researched guide. Please try again shortly.",
          CITY_GUIDE_RESEARCH_AUTH_FAILED: "The city research connection needs attention.",
          CITY_GUIDE_RESEARCH_RATE_LIMITED: "Research is receiving too many requests. Wait a moment and retry.",
          CITY_GUIDE_RESEARCH_UNAVAILABLE: "City research is temporarily unavailable. Please try again shortly.",
        };
        throw new Error((code && messages[code]) || code || `City guide failed (HTTP ${response.status}).`);
      }
      setGuide(data);
      if (data.status === "results_found") {
        const first = chapterMeta.find(meta => data.topics.some(topic => topic.id === meta.id && (topic.summary || topic.takeaways.length || topic.steps.length)));
        if (first) setActiveTopic(first.id);
      }
    } catch (cause) {
      setError(userFacingError(cause, "We couldn't research this city right now. Please try again."));
    } finally { setLoading(false); }
  }

  function startPlanning() {
    if (!city) return;
    forgeTrip({ ...defaultPlan, destination: city.label, destinationLocation: { lat: city.lat, lng: city.lng } });
    navigate(`/journey?name=${encodeURIComponent(city.label)}&lat=${city.lat}&lng=${city.lng}`);
  }

  const checklist = [
    "Confirm entry and visa requirements for your passport",
    "Book priority attractions and check timed-entry rules",
    "Save your accommodation address and arrival route offline",
    "Check current airport transfer options and transport passes",
    "Arrange mobile data, payment access and emergency contacts",
    "Review weather, local advisories and accessibility needs",
  ];

  return <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
    <SiteHeader />
    <main>
      <section className="bg-[#f2eddf] px-5 pb-12 pt-12 sm:px-8 sm:pb-16 sm:pt-16 lg:px-10">
        <div className="mx-auto grid max-w-[1280px] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(360px,.82fr)] lg:items-center">
          <div>
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#a84c1b] sm:text-xs">TripsForge Journal <span className="px-2 text-[#c8a98f]">/</span> The city handbook</p>
          <h1 className="mt-5 max-w-4xl font-display text-[clamp(2.8rem,7vw,6.4rem)] leading-[.94] tracking-[-.07em]">Arrive informed.<br/><em>Travel deeper.</em></h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#5d7771] sm:text-lg sm:leading-8">A considered handbook for the whole trip: from choosing your dates and planning your days to the first journey from the airport and the small details that make a city easier to navigate.</p>
          <div className="mt-10 max-w-2xl border-y border-[#123a35]/20 py-5 sm:py-6">
            <LocationSearch label="Build a handbook for which city?" value={query} placeholder="Search any city worldwide" variant="editorial" onChange={value => {setQuery(value);setCity(null);setGuide(null);}} onSelect={value => {setCity({label:value.label,lat:value.lat,lng:value.lng,placeId:value.placeId,placeType:value.placeType});setQuery(value.label);setGuide(null);setError("");}} />
            <button type="button" onClick={() => void loadGuide()} disabled={!city || loading} className="mt-4 inline-flex min-h-12 w-full items-center justify-center bg-[#123a35] px-7 text-sm font-bold text-white transition hover:bg-[#1d514a] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto sm:min-w-52">{loading ? "Researching your handbook…" : "Create city handbook"}</button>
            {city && <p className="mt-3 text-xs text-[#637e76]">Selected destination: <span className="font-semibold text-[#244a43]">{city.label}</span></p>}
          </div>
          </div>
          <aside className="hidden lg:block">
            <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">Featured city handbooks</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                {name:"Udaipur",country:"India",slug:"udaipur-india",image:"https://images.unsplash.com/photo-1589901164570-f9de6556e1c1?auto=format&fit=crop&w=800&q=80"},
                {name:"Rishikesh",country:"India",slug:"rishikesh-india",image:"https://images.unsplash.com/photo-1793765321137-975858f3daed?auto=format&fit=crop&w=800&q=80"},
                {name:"Tokyo",country:"Japan",slug:"tokyo-japan",image:"https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=80"},
                {name:"Paris",country:"France",slug:"paris-france",image:"https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=80"}
              ].map(item=><a key={item.slug} href={"/guides/"+item.slug} className="group relative min-h-36 overflow-hidden rounded-xl bg-[#123a35]"><img src={item.image} alt={item.name+" city view"} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"/><span className="absolute inset-0 bg-gradient-to-t from-[#102d29]/90 via-transparent to-transparent"/><span className="absolute bottom-3 left-3 text-white"><span className="block text-[10px] font-semibold uppercase tracking-wider text-white/75">{item.country}</span><span className="mt-0.5 block font-display text-xl">{item.name}</span></span></a>)}
            </div>
          </aside>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 py-10 sm:px-8 sm:py-14 lg:px-10">
        {!guide && !loading && !error && <div className="grid gap-8 border-b border-[#123a35]/12 pb-10 md:grid-cols-[.8fr_1.2fr] md:items-center">
          <div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">A useful guide, not a list of links</p><h2 className="mt-3 max-w-md font-display text-3xl leading-tight tracking-[-.05em] sm:text-4xl">Eight chapters. One clear plan for the city.</h2></div>
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{chapterMeta.map((chapter,index) => <div key={chapter.id} className="flex gap-3 border-b border-[#123a35]/10 pb-4"><span className="font-display text-xl text-[#c76b35]">0{index+1}</span><div><h3 className="text-sm font-bold">{chapter.title}</h3><p className="mt-1 text-xs leading-5 text-[#71857e]">{chapter.description}</p></div></div>)}</div>
        </div>}
        {loading && <div role="status" aria-live="polite" className="border-y border-[#123a35]/12 py-12"><p className="font-display text-3xl">Researching your city handbook…</p><p className="mt-2 text-sm text-[#71857e]">Checking local sources and organising practical guidance into eight chapters.</p><div className="mt-6 h-1 max-w-sm overflow-hidden rounded-full bg-[#e9e4d8]"><div className="h-full w-1/3 animate-pulse rounded-full bg-[#e6651b]"/></div></div>}
        {error && <div role="alert" className="border border-[#e7c8b6] bg-[#fff5ed] p-4 text-sm text-[#9b4c24]">{error}</div>}
        {guide?.status === "provider_not_configured" && <div className="border border-[#e6d5b8] bg-[#fffaf0] p-5"><h2 className="font-bold text-[#8b5b20]">City research is not connected</h2><p className="mt-2 text-sm leading-6 text-[#8b6b42]">{guide.message}</p></div>}
        {guide?.status === "no_results" && <div className="border-y border-[#123a35]/12 py-10"><h2 className="font-display text-3xl">No useful sources found for {guide.city}</h2><p className="mt-2 text-sm text-[#71857e]">Try another spelling or search again later.</p></div>}
        {guide?.status === "results_found" && <>
          <header className="flex flex-col gap-5 border-b border-[#123a35]/15 pb-7 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">TripsForge / Destination handbook</p><h2 className="mt-2 break-words font-display text-4xl tracking-[-.05em] sm:text-6xl">{guide.city}</h2><p className="mt-3 text-xs text-[#82918a]">Research compiled {new Date(guide.retrievedAt).toLocaleString()} · {guide.topics.reduce((sum,t)=>sum+t.results.length,0)} source references</p></div>
          </header>

          <nav aria-label="City handbook sections" className="mt-8 border-y border-[#123a35]/15 py-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">Explore this handbook</p><p className="mt-1 text-xs text-[#71857e]">Choose a chapter to jump straight to it.</p></div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#a84c1b]">{String(Math.max(0, chapterMeta.findIndex(meta=>meta.id===selectedTopic?.id)+1)).padStart(2,"0")} / 08</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {chapterMeta.map((meta,index) => {
                const active=selectedTopic?.id===meta.id;
                const exists=guide.topics.some(topic=>topic.id===meta.id);
                const Icon=meta.icon;
                return <button key={meta.id} type="button" disabled={!exists} onClick={()=>{setActiveTopic(meta.id);document.getElementById("city-guide-chapter")?.scrollIntoView({behavior:"smooth",block:"start"});}} aria-current={active?"step":undefined} className={`flex min-h-[68px] items-start gap-2 border px-3 py-3 text-left transition ${active?"border-[#123a35] bg-[#123a35] text-white":"border-[#123a35]/12 bg-white/50 text-[#45645b] hover:border-[#c76b35]"} disabled:opacity-35`}>
                  <span className={`mt-0.5 text-[10px] font-bold ${active?"text-[#ffbd70]":"text-[#b76a3c]"}`}>0{index+1}</span><span className="min-w-0"><span className="block text-xs font-bold leading-4">{meta.title}</span><span className={`mt-1 block text-[10px] leading-4 ${active?"text-white/65":"text-[#82918a]"}`}>{meta.description}</span></span>
                </button>;
              })}
            </div>
          </nav>

          <div className="mt-8 grid gap-9 lg:grid-cols-[270px_minmax(0,1fr)]">
            <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
              <p className="mb-3 text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">In this handbook</p>
              <nav aria-label="Handbook chapters" className="grid grid-cols-2 gap-x-3 border-y border-[#123a35]/15 py-2 lg:flex lg:flex-col">
                {chapterMeta.map((meta,index) => {
                  const active=selectedTopic?.id===meta.id;
                  const exists=guide.topics.some(topic=>topic.id===meta.id);
                  return <button key={meta.id} type="button" disabled={!exists} onClick={()=>setActiveTopic(meta.id)} aria-current={active?"page":undefined} className={`flex min-h-12 items-center gap-3 border-b border-transparent px-2 py-2 text-left transition ${active?"border-b-[#c76b35] bg-[#f5f0e5] text-[#123a35]":"text-[#73867e] hover:text-[#123a35]"} disabled:opacity-40`}><span className="text-[10px] font-bold text-[#b76a3c]">0{index+1}</span><span className="text-xs font-semibold leading-5">{meta.title}</span></button>;
                })}
              </nav>
              <div className="mt-6 hidden border-l-2 border-[#d97843] pl-4 lg:block"><p className="text-xs font-semibold">{chapterMeta.find(meta=>meta.id===activeTopic)?.description}</p><p className="mt-2 text-[11px] leading-5 text-[#82918a]">Work through the chapters in order, or jump directly to the information you need.</p></div>
            </aside>

            {selectedTopic && <article id="city-guide-chapter" className="min-w-0 scroll-mt-28">
              <div className="border-b border-[#123a35]/15 pb-6"><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">{chapterMeta.find(meta=>meta.id===selectedTopic.id)?.eyebrow}</p><h3 className="mt-3 max-w-3xl font-display text-3xl leading-tight tracking-[-.045em] sm:text-5xl">{selectedTopic.title}</h3><p className="mt-5 max-w-3xl text-base leading-8 text-[#45645b]">{selectedTopic.summary || "The available sources do not yet support a complete explanation for this chapter."}</p><p className="mt-3 text-[10px] font-bold uppercase tracking-[.14em] text-[#a84c1b]">{selectedTopic.coverage === "complete" ? "Research coverage · Complete" : selectedTopic.coverage === "unavailable" ? "Research coverage · Unavailable" : "Research coverage · Limited"}{selectedTopic.coverage !== "complete" ? " · Check linked sources before relying on this chapter" : ""}</p></div>

              {selectedTopic.takeaways.length>0 && <section className="border-b border-[#123a35]/15 py-7"><div className="flex items-baseline justify-between gap-3"><h4 className="font-display text-2xl">Know before you go</h4><span className="text-[10px] font-bold uppercase tracking-widest text-[#a84c1b]">{selectedTopic.takeaways.length} field notes</span></div><ol className="mt-5 divide-y divide-[#123a35]/10">{selectedTopic.takeaways.map((point,index)=><li key={index} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 py-4 first:pt-0"><span className="font-display text-2xl text-[#c76b35]">{String(index+1).padStart(2,"0")}</span><p className="pt-1 text-sm leading-7 text-[#45645b]">{point}</p></li>)}</ol></section>}

              {selectedTopic.steps.length>0 && <section className="py-7"><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">Your action plan</p><h4 className="mt-2 font-display text-2xl">Do this, step by step</h4><ol className="mt-6">{selectedTopic.steps.map((step,index)=><li key={index} className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 pb-7 last:pb-0"><span className="relative z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#c76b35]/55 bg-[#fffdf8] text-xs font-bold text-[#a84c1b]">{index+1}</span><div className="border-b border-[#123a35]/10 pb-5 last:border-0"><h5 className="font-bold text-[#244a43]">{step.title}</h5><p className="mt-2 text-sm leading-7 text-[#71857e]">{step.detail}</p></div></li>)}</ol></section>}

              <section className="border-t border-[#123a35]/15 pt-6"><div className="flex items-baseline justify-between gap-3"><h4 className="font-display text-xl">Sources and further checking</h4><span className="text-[10px] font-bold uppercase tracking-widest text-[#a84c1b]">{selectedTopic.results.length} references</span></div><div className="mt-4 divide-y divide-[#123a35]/10">{selectedTopic.results.slice(0,5).map(source=><a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="group flex items-center justify-between gap-4 py-3"><span className="min-w-0"><span className="block text-[10px] font-bold uppercase tracking-[.13em] text-[#a84c1b]">{source.sourceDomain}</span><span className="mt-1 block text-sm font-semibold leading-6 text-[#244a43] group-hover:text-[#a84c1b]">{source.title}</span></span><ArrowUpRight size={16} className="shrink-0 text-[#a84c1b]"/></a>)}</div></section>
              {(() => {
                const available = chapterMeta.filter(meta => guide.topics.some(topic => topic.id === meta.id));
                const currentIndex = available.findIndex(meta => meta.id === selectedTopic.id);
                const previous = available[currentIndex - 1];
                const next = available[currentIndex + 1];
                const moveTo = (id: TopicId) => { setActiveTopic(id); document.getElementById("city-guide-chapter")?.scrollIntoView({behavior:"smooth",block:"start"}); };
                return <nav aria-label="Chapter navigation" className="mt-8 flex items-center justify-between gap-3 border-t border-[#123a35]/15 pt-6">
                  {previous ? <button type="button" onClick={()=>moveTo(previous.id)} className="inline-flex min-h-12 items-center gap-2 px-2 text-sm font-semibold text-[#71857e] hover:text-[#123a35]"><span aria-hidden="true">←</span><span>Previous section</span></button> : <span/>}
                  {next ? <button type="button" onClick={()=>moveTo(next.id)} className="inline-flex min-h-12 items-center gap-3 bg-[#123a35] px-5 text-sm font-bold text-white transition hover:bg-[#1d514a]"><span className="text-right"><span className="block text-[9px] font-semibold uppercase tracking-widest text-[#ffbd70]">Next section</span><span className="block">{next.title}</span></span><span aria-hidden="true" className="text-xl">→</span></button> : <span className="text-xs font-bold uppercase tracking-widest text-[#a84c1b]">End of chapters</span>}
                </nav>;
              })()}
            </article>}
          </div>

          <section className="mt-14 grid gap-8 border-y border-[#123a35]/15 py-9 lg:grid-cols-[.8fr_1.2fr]"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">Departure desk</p><h3 className="mt-2 font-display text-3xl tracking-[-.04em]">Your pre-trip checklist.</h3><p className="mt-3 text-sm leading-7 text-[#71857e]">Tick off the practical details as you prepare. Your selections stay on this page while you work through the guide.</p><p className="mt-5 text-xs font-bold text-[#a84c1b]">{checkedItems.length} OF {checklist.length} COMPLETED</p><div className="mt-2 h-1 bg-[#eee8dc]"><div className="h-full bg-[#d97843] transition-all" style={{width:`${checkedItems.length/checklist.length*100}%`}}/></div></div><div className="divide-y divide-[#123a35]/10 border-y border-[#123a35]/10">{checklist.map((item,index)=><label key={item} className="flex cursor-pointer items-start gap-4 py-4 text-sm leading-6 text-[#45645b]"><input type="checkbox" checked={checkedItems.includes(item)} onChange={event=>setCheckedItems(current=>event.target.checked?[...current,item]:current.filter(value=>value!==item))} className="mt-1 h-4 w-4 shrink-0 accent-[#123a35]"/><span className="w-7 shrink-0 text-[10px] font-bold tracking-widest text-[#a84c1b]">0{index+1}</span><span className={checkedItems.includes(item)?"text-[#8b9b94] line-through":""}>{item}</span>{checkedItems.includes(item)&&<Check size={16} className="ml-auto shrink-0 text-[#4f7968]"/>}</label>)}</div></section>

          <section className="mt-10 flex flex-col gap-5 border-y border-[#123a35]/15 py-7 sm:flex-row sm:items-center sm:justify-between"><div className="max-w-2xl"><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">Keep it with you</p><h3 className="mt-2 font-display text-2xl tracking-[-.04em]">Take your handbook offline.</h3><p className="mt-2 text-sm leading-6 text-[#71857e]">Download the complete guide with its chapters, field notes, action steps, sources and departure checklist. Open the file in Word or Google Docs to save a DOCX copy.</p></div><button type="button" onClick={() => exportWordGuide(guide)} className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 bg-[#123a35] px-6 text-sm font-bold text-white transition hover:bg-[#1d514a]"><ArrowDownToLine size={17}/> Download handbook</button></section>

          <section className="mt-12 flex flex-col gap-5 bg-[#123a35] px-6 py-8 text-white sm:flex-row sm:items-center sm:justify-between sm:px-9"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#ffbd70]">From research to reality</p><h3 className="mt-2 font-display text-3xl">Turn this handbook into your journey.</h3><p className="mt-2 max-w-xl text-sm leading-6 text-white/65">Carry {guide.city} into Journey Studio and build your route, stays and transport plan.</p></div><button type="button" onClick={startPlanning} className="inline-flex min-h-12 shrink-0 items-center justify-center bg-[#ffbd70] px-6 text-sm font-bold text-[#123a35] hover:bg-white">Plan this journey</button></section>
          <p className="mt-5 text-[11px] leading-5 text-[#87978f]">TripsForge organises public travel information into a practical starting point. Fares, opening hours, entry rules and other time-sensitive details must be confirmed with official operators before travel.</p>
        </>}
      </section>
    </main>
    <SiteFooter />
  </div>;
}
