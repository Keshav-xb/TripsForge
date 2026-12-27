import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowDownToLine,
  ArrowRight,
  CalendarDays,
  Check,
  Loader2,
  MapPin,
  PlaneLanding,
  ShieldCheck,
  TrainFront,
  Utensils,
  Wallet,
} from "lucide-react";
import LocationSearch from "@/components/LocationSearch";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { useTrip } from "@/contexts/TripContext";
import { defaultPlan } from "@/lib/tripData";
import { setPageSEO } from "@/lib/seo";
import { userFacingError } from "@/lib/userFacingError";

type City = { label: string; lat: number; lng: number; placeId?: string; placeType?: string };
type TopicId =
  | "overview"
  | "when-to-go"
  | "places"
  | "food-culture"
  | "getting-around"
  | "arrival"
  | "money-connectivity"
  | "practical";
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

const FEATURED_GUIDES = [
  {
    city: "Tokyo",
    country: "Japan",
    slug: "tokyo-japan",
    image: "/assets/dest-tokyo.jpg",
    bestSeason: "Mar–May & Oct–Nov",
    idealStay: "5–7 days",
    summary: "Neighborhoods, rail cards, food districts, arrival trains, and local etiquette.",
  },
  {
    city: "Paris",
    country: "France",
    slug: "paris-france",
    image: "/assets/dest-paris.jpg",
    bestSeason: "Apr–Jun & Sep–Oct",
    idealStay: "4–5 days",
    summary: "Left Bank vs Right Bank stays, museum booking windows, Metro passes, and dining tips.",
  },
  {
    city: "Udaipur",
    country: "India",
    slug: "udaipur-india",
    image: "/assets/dest-udaipur.jpg",
    bestSeason: "Oct–Mar",
    idealStay: "3–4 days",
    summary: "Old city lakesides, palace visiting hours, rooftop dinners, and airport transfers.",
  },
  {
    city: "Rishikesh",
    country: "India",
    slug: "rishikesh-india",
    image: "/assets/dest-rishikesh.jpg",
    bestSeason: "Sep–Nov & Feb–Apr",
    idealStay: "3–4 days",
    summary: "Tapovan vs riverfront stays, bridge crossings, evening aarti, and foothill walks.",
  },
];

const chapterMeta: Array<{ id: TopicId; title: string; description: string; icon: typeof CalendarDays }> = [
  { id: "overview", title: "Overview", description: "Orientation, neighborhoods, and pace", icon: MapPin },
  { id: "when-to-go", title: "When to go", description: "Weather windows and crowd patterns", icon: CalendarDays },
  { id: "places", title: "Places to see", description: "Essential sights and quieter corners", icon: MapPin },
  { id: "food-culture", title: "Food & culture", description: "Local dishes and everyday etiquette", icon: Utensils },
  { id: "getting-around", title: "Getting around", description: "Rail, transit passes, and walking", icon: TrainFront },
  { id: "arrival", title: "Arrival", description: "Airports, transfers, and entry tips", icon: PlaneLanding },
  { id: "money-connectivity", title: "Money & SIM", description: "Cards, cash, and mobile data", icon: Wallet },
  { id: "practical", title: "Practical notes", description: "Safety, health, and emergency contacts", icon: ShieldCheck },
];

function escapeHtml(value: unknown) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string,
  );
}

function exportWordGuide(guide: EditorialGuide) {
  const chapters = guide.topics
    .map(topic => {
      const sources = topic.results
        .map(
          source =>
            `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.title || source.sourceDomain)}</a> (${escapeHtml(source.sourceDomain)})</li>`,
        )
        .join("");
      const takeaways = topic.takeaways.map(point => `<li>${escapeHtml(point)}</li>`).join("");
      const steps = topic.steps
        .map(step => `<li><strong>${escapeHtml(step.title)}</strong><p>${escapeHtml(step.detail)}</p></li>`)
        .join("");
      return `<section><h1>${escapeHtml(topic.title)}</h1><p class="summary">${escapeHtml(topic.summary)}</p><h2>Key notes</h2><ul>${takeaways}</ul><h2>Action plan</h2><ol>${steps}</ol><h2>Sources</h2><ul>${sources || "<li>No chapter-specific links returned.</li>"}</ul></section>`;
    })
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(guide.city)} | TripsForge Travel Guide</title><style>body{font-family:Arial,sans-serif;color:#304e47;line-height:1.7;max-width:820px;margin:48px auto;padding:0 28px}h1,h2{font-family:Georgia,serif;color:#123a35}h1{font-size:30px;margin-top:48px;border-bottom:1px solid #ddd5c7;padding-bottom:14px}h2{font-size:19px;margin-top:26px}.cover{padding:70px 0 42px;border-bottom:4px solid #17312b}.cover h1{font-size:46px;border:0;margin:18px 0}.summary{font-size:18px;color:#526e65}li{margin:10px 0}section{page-break-before:always;padding-top:20px}a{color:#17312b}.note{font-size:12px;color:#71857e}</style></head><body><div class="cover"><h1>${escapeHtml(guide.city)}</h1><p class="summary">Practical city guide for timing, neighborhoods, arrival, and getting around.</p><p class="note">Compiled ${escapeHtml(new Date(guide.retrievedAt).toLocaleString())}. Confirm time-sensitive details before travel.</p></div>${chapters}</body></html>`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `TripsForge-${guide.city.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")}-Guide.html`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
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
    setPageSEO({
      title: "Travel Guides | TripsForge",
      description: "Detailed, photo-rich city guides covering seasons, neighborhoods, arrival, food, transit, and practical preparation.",
      path: "/guides",
    });
  }, []);

  const selectedTopic = useMemo(
    () =>
      guide?.status === "results_found"
        ? guide.topics.find(topic => topic.id === activeTopic) ?? guide.topics[0]
        : undefined,
    [guide, activeTopic],
  );

  async function loadGuide() {
    if (!city || loading) return;
    setLoading(true);
    setError("");
    setGuide(null);
    setCheckedItems([]);
    try {
      const input = { json: { city: city.label, placeType: city.placeType } };
      const response = await fetch(`/api/trpc/cityGuide.research?input=${encodeURIComponent(JSON.stringify(input))}`);
      const raw = await response.text();
      let payload: { result?: { data?: { json?: GuideResponse } }; error?: { json?: { message?: string } } };
      try {
        payload = JSON.parse(raw);
      } catch {
        throw new Error(`City guide returned an unreadable response (HTTP ${response.status}).`);
      }
      const data = payload.result?.data?.json;
      if (!response.ok || !data) {
        const code = payload.error?.json?.message;
        const messages: Record<string, string> = {
          CITY_GUIDE_REQUIRES_CITY: "Choose a city or town rather than a state, region, or country.",
          CITY_GUIDE_EDITORIAL_UNAVAILABLE: "We couldn't complete this city guide right now. Please try again shortly.",
          CITY_GUIDE_RESEARCH_AUTH_FAILED: "City research is temporarily unavailable.",
          CITY_GUIDE_RESEARCH_RATE_LIMITED: "Too many guide requests right now. Please pause a moment and retry.",
          CITY_GUIDE_RESEARCH_UNAVAILABLE: "City research is temporarily unavailable. Please try again shortly.",
        };
        throw new Error((code && messages[code]) || code || `City guide failed (HTTP ${response.status}).`);
      }
      setGuide(data);
      if (data.status === "results_found") {
        const first = chapterMeta.find(meta =>
          data.topics.some(topic => topic.id === meta.id && (topic.summary || topic.takeaways.length || topic.steps.length)),
        );
        if (first) setActiveTopic(first.id);
      }
    } catch (cause) {
      setError(userFacingError(cause, "We couldn't load this city guide right now. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  function startPlanning() {
    if (!city) return;
    forgeTrip({ ...defaultPlan, destination: city.label, destinationLocation: { lat: city.lat, lng: city.lng } });
    navigate(`/journey?name=${encodeURIComponent(city.label)}&lat=${city.lat}&lng=${city.lng}`);
  }

  const checklist = [
    "Confirm entry and visa rules for your passport",
    "Reserve priority sights and timed-entry tickets",
    "Save your stay address and airport route offline",
    "Arrange mobile data, local currency, and cards",
    "Check weather forecast and emergency contacts",
  ];

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17312b]">
      <SiteHeader />

      {/* Full-bleed editorial photograph hero */}
      <section className="relative isolate min-h-[340px] overflow-visible sm:min-h-[420px]">
        <img
          src="/assets/hero-guides.jpg"
          alt="Quiet sunlit cobblestone street with outdoor cafe tables"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111917]/84 via-[#111917]/42 to-[#111917]/20"
        />

        <div className="mx-auto flex min-h-[340px] max-w-[1280px] flex-col justify-end px-5 pb-12 pt-14 text-white sm:min-h-[420px] sm:px-8 sm:pb-14 lg:px-10">
          <h1 className="max-w-3xl font-display text-[2.6rem] leading-[1.02] tracking-[-.045em] sm:text-5xl lg:text-6xl">
            Arrive informed.<br /><em>Travel deeper.</em>
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-7 text-white/85 sm:text-base">
            Honest, practical city guides — when to go, best areas to stay, airport arrivals, food, transit, and etiquette.
          </p>

          <div className="relative z-20 mt-7 flex max-w-2xl flex-col gap-3 bg-[#fffdf8] p-4 text-[#17312b] shadow-[0_18px_46px_rgba(0,0,0,0.2)] sm:flex-row sm:items-end sm:p-5">
            <div className="min-w-0 flex-1">
              <LocationSearch
                label="Search any city worldwide"
                value={query}
                placeholder="Try Kyoto, Lisbon, Bangkok, or Jaipur"
                variant="editorial"
                onChange={value => {
                  setQuery(value);
                  setCity(null);
                  setGuide(null);
                }}
                onSelect={value => {
                  setCity({
                    label: value.label,
                    lat: value.lat,
                    lng: value.lng,
                    placeId: value.placeId,
                    placeType: value.placeType,
                  });
                  setQuery(value.label);
                  setGuide(null);
                  setError("");
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => void loadGuide()}
              disabled={!city || loading}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {loading ? "Building guide…" : "Open guide"}
            </button>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1280px] px-5 pb-24 pt-14 sm:px-8 lg:px-10">
        {loading && (
          <div role="status" aria-live="polite" className="border-y border-[#17312b]/14 py-14 text-center">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#17312b]" />
            <p className="mt-4 font-display text-3xl text-[#17312b]">
              Preparing your {city?.label.split(",")[0]} guide
            </p>
            <p className="mt-2 text-sm text-[#52645b]">
              Organizing seasons, arrival transfers, neighborhoods, transit, food, and practical notes.
            </p>
          </div>
        )}

        {error && (
          <p role="alert" className="mb-8 border-l-2 border-[#a8381d] bg-[#fdf1ed] px-5 py-4 text-sm text-[#7f2814]">
            {error}
          </p>
        )}

        {guide?.status === "provider_not_configured" && (
          <div className="mb-10 border-l-2 border-[#b77b3b] bg-[#fbf5ec] px-5 py-4 text-sm text-[#764b19]">
            Live custom city research is temporarily unavailable. Explore our curated city guides below in the meantime.
          </div>
        )}

        {guide?.status === "no_results" && (
          <div className="mb-10 border-y border-[#17312b]/14 py-10">
            <h2 className="font-display text-3xl text-[#17312b]">No complete notes found for {guide.city}</h2>
            <p className="mt-2 text-sm text-[#52645b]">Try searching a nearby major city or browse our featured guides below.</p>
          </div>
        )}

        {/* Active custom researched guide */}
        {guide?.status === "results_found" && (
          <div className="mb-20">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#17312b]/15 pb-7">
              <div>
                <h2 className="font-display text-4xl tracking-[-.04em] text-[#17312b] sm:text-5xl">
                  {guide.city}
                </h2>
                <p className="mt-2 text-sm text-[#52645b]">
                  Compiled {new Date(guide.retrievedAt).toLocaleDateString()} · {guide.topics.length} sections
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => exportWordGuide(guide)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[#17312b]/22 px-4 text-xs font-semibold text-[#17312b] hover:border-[#17312b]"
                >
                  <ArrowDownToLine className="h-3.5 w-3.5" /> Save offline
                </button>
                <button
                  type="button"
                  onClick={startPlanning}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#17312b] px-5 text-xs font-semibold text-[#faf9f6] hover:bg-[#23483f]"
                >
                  Plan trip <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </header>

            <div className="mt-8 grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)]">
              <nav aria-label="Guide chapters" className="flex gap-2 overflow-x-auto pb-2 lg:sticky lg:top-24 lg:flex-col lg:self-start lg:overflow-visible">
                {chapterMeta.map(meta => {
                  const active = selectedTopic?.id === meta.id;
                  const exists = guide.topics.some(topic => topic.id === meta.id);
                  return (
                    <button
                      key={meta.id}
                      type="button"
                      disabled={!exists}
                      onClick={() => {
                        setActiveTopic(meta.id);
                        document.getElementById("city-guide-chapter")?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className={`shrink-0 border-b-2 px-3 py-2 text-left text-sm font-semibold transition lg:border-b-0 lg:border-l-2 ${
                        active
                          ? "border-[#17312b] text-[#17312b]"
                          : "border-transparent text-[#66766e] hover:text-[#17312b]"
                      } disabled:opacity-35`}
                    >
                      {meta.title}
                    </button>
                  );
                })}
              </nav>

              {selectedTopic && (
                <article id="city-guide-chapter" className="min-w-0 scroll-mt-24">
                  <h3 className="font-display text-3xl tracking-[-.03em] text-[#17312b] sm:text-4xl">
                    {selectedTopic.title}
                  </h3>
                  <p className="mt-4 max-w-3xl text-base leading-8 text-[#314a44]">
                    {selectedTopic.summary || "Limited public notes available for this section."}
                  </p>

                  {selectedTopic.takeaways.length > 0 && (
                    <section className="mt-8 border-t border-[#17312b]/12 pt-7">
                      <h4 className="font-display text-2xl text-[#17312b]">What to know</h4>
                      <ul className="mt-4 divide-y divide-[#17312b]/10">
                        {selectedTopic.takeaways.map((point, index) => (
                          <li key={index} className="py-3.5 text-sm leading-7 text-[#314a44]">
                            {point}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {selectedTopic.steps.length > 0 && (
                    <section className="mt-8 border-t border-[#17312b]/12 pt-7">
                      <h4 className="font-display text-2xl text-[#17312b]">Practical steps</h4>
                      <div className="mt-4 space-y-5">
                        {selectedTopic.steps.map((step, index) => (
                          <div key={index} className="border-l-2 border-[#17312b]/25 pl-4">
                            <h5 className="font-semibold text-[#17312b]">{step.title}</h5>
                            <p className="mt-1 text-sm leading-6 text-[#52645b]">{step.detail}</p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </article>
              )}
            </div>

            <section className="mt-14 border-t border-[#17312b]/14 pt-9">
              <h3 className="font-display text-2xl text-[#17312b]">Before you go</h3>
              <div className="mt-4 divide-y divide-[#17312b]/10 border-y border-[#17312b]/10">
                {checklist.map(item => (
                  <label key={item} className="flex cursor-pointer items-center gap-3 py-3.5 text-sm text-[#314a44]">
                    <input
                      type="checkbox"
                      checked={checkedItems.includes(item)}
                      onChange={event =>
                        setCheckedItems(current =>
                          event.target.checked ? [...current, item] : current.filter(value => value !== item),
                        )
                      }
                      className="h-4 w-4 accent-[#17312b]"
                    />
                    <span className={checkedItems.includes(item) ? "text-[#82918a] line-through" : ""}>{item}</span>
                    {checkedItems.includes(item) && <Check className="ml-auto h-4 w-4 text-[#245940]" />}
                  </label>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Featured City Handbooks — always lush, visual, and immediately readable */}
        <section>
          <div className="mb-8 border-b border-[#17312b]/14 pb-4">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b] sm:text-4xl">
              Featured city guides
            </h2>
            <p className="mt-1 text-sm text-[#52645b]">
              Complete editorial handbooks ready to read — neighborhoods, transit, arrival, food, and practical details.
            </p>
          </div>

          <div className="grid gap-x-8 gap-y-12 md:grid-cols-2">
            {FEATURED_GUIDES.map(item => (
              <Link
                key={item.slug}
                href={`/guides/${item.slug}`}
                className="group flex flex-col"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#e7e4dc]">
                  <img
                    src={item.image}
                    alt={`${item.city}, ${item.country}`}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col border-b border-[#17312b]/14 pb-6 pt-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-3xl tracking-[-.025em] text-[#17312b] group-hover:underline group-hover:underline-offset-4">
                      {item.city}
                    </h3>
                    <span className="text-sm font-medium text-[#52645b]">{item.country}</span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[#40534b]">{item.summary}</p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-[#52645b]">
                    <span>Best {item.bestSeason} · {item.idealStay}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#17312b]">
                      Read guide <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
