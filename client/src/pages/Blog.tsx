import { ArrowRight, Clock3, MapPin } from "lucide-react";
import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { useEffect, useMemo, useState } from "react";
import { setPageSEO } from "@/lib/seo";

type JournalStory = { slug: string; href?: string; category: string; title: string; summary: string; image: string; imageAlt?: string; minutes: number; sections: [string, string][] };

const stories: JournalStory[] = [
  { slug: "tokyo-to-kanazawa", href: "/guides/tokyo-to-kanazawa", category: "Japan routes", title: "Tokyo to Kanazawa: Shinkansen, Bus or Flight?", summary: "Compare the Hokuriku Shinkansen, overnight highway bus and Haneda–Komatsu flight, including realistic door-to-door journey times.", image: "https://upload.wikimedia.org/wikipedia/commons/7/76/Tsuzumi-mon,_Kanazawa_Station_-_Kanazawa,_Japan_-_DSC09640.jpg", imageAlt: "The wooden Tsuzumi-mon gate outside Kanazawa Station in Japan.", minutes: 8, sections: [] },
  { slug: "kanazawa-to-kyoto", href: "/guides/kanazawa-to-kyoto", category: "Japan routes", title: "Kanazawa to Kyoto: The Tsuruga Transfer Explained", summary: "Understand the Shinkansen-to-Thunderbird change at Tsuruga, compare direct highway buses and plan the onward journey to Kyoto.", image: "https://upload.wikimedia.org/wikipedia/commons/4/4b/Kyoto-STA_Central.jpg", imageAlt: "The modern glass and steel exterior of Kyoto Station in Japan.", minutes: 6, sections: [] },
  { slug: "build-a-realistic-multi-city-route", category: "Route planning", title: "How to build a multi-city route that actually works", summary: "A practical way to order destinations, compare transfer days and avoid backtracking.", image: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=85", minutes: 6,
    sections: [
      ["Start with the places, not the transport", "Write down the places you genuinely want to visit and group them by region. Before choosing dates, put them in a sensible geographic order. A route that repeatedly crosses the same region can quietly consume days and money."],
      ["Treat transfer days as part of the trip", "A journey between two cities is rarely just the time shown for the train or flight. Include the trip to the station or airport, check-in, waiting, arrival transfer and the time needed to settle in. If the day is mostly travel, don't plan it as a full sightseeing day."],
      ["Compare the whole connection", "A cheap ticket can become an expensive choice when it requires an overnight stay, a long taxi ride or a risky self-transfer. Compare door-to-door time, total cost and the consequences of a delay, not just the headline fare."],
      ["Leave room to change your mind", "Avoid filling every hour. Keep one flexible block where possible, and don't build a tight connection around separate tickets unless you understand the risk. Confirm schedules and ticket conditions with the operator before paying."]
    ] },
  { slug: "choose-the-right-place-to-stay-longer", category: "Trip design", title: "How many nights should you spend in each place?", summary: "Decide where to slow down by looking at travel time, priorities and the shape of each stop.", image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85", minutes: 5,
    sections: [
      ["Count usable time, not calendar days", "Arrival and departure days are often only partly usable. A late arrival may leave time for dinner, not a full day of sightseeing. Plan around the hours you will actually have on the ground."],
      ["Give each stop a reason", "A city with several neighbourhoods or day trips may deserve more time than a stop chosen only for one quick photograph. List the experiences that matter to you, then check whether the available time allows them without rushing."],
      ["Account for the next move", "A one-night stop can look efficient on paper but become tiring when packing, checkout and transfers repeat every day. Fewer hotel changes often make a multi-stop trip easier."],
      ["Make the plan adjustable", "Book fixed-date essentials first. Where cancellation terms allow, keep some flexibility until transport times and the pace of the route are clear."]
    ] },
  { slug: "compare-transport-door-to-door", category: "Getting around", title: "Compare transport by the whole journey, not the ticket", summary: "A useful checklist for comparing flights, trains, buses and driving between two stops.", image: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1200&q=85", minutes: 7,
    sections: [
      ["Measure door to door", "Add the journey to the departure point, required arrival buffer, time in transit and the final transfer. This gives a more honest comparison than the timetable alone."],
      ["Check what the fare includes", "Look for baggage, seat selection, station or airport transfers, change fees and refund conditions. A low base fare may not represent the cost you will actually pay."],
      ["Understand connection risk", "Separate tickets usually provide less protection if an earlier leg is delayed. Check whether the operator guarantees the connection and leave a sensible buffer when you are responsible for making it."],
      ["Choose for the route you have", "A train may be convenient between central stations; a flight may make sense over a long distance; a car may help where stops are spread out. Compare the available services for your actual dates before deciding."]
    ] }
];

const filters = ["All topics", "Route planning", "Trip design", "Getting around", "Japan routes"];

export default function Blog() {
  const [filter, setFilter] = useState("All topics");
  const visible = useMemo(() => filter === "All topics" ? stories : stories.filter((story) => story.category === filter), [filter]);
  useEffect(() => {
    setPageSEO({ title: "Travel Journal & Planning Guides | TripsForge", description: "Practical travel guides for building multi-city routes, planning realistic stays and comparing transport connections.", path: "/blog" });
  }, []);

  return <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
    <SiteHeader />
    <main>
      <section className="border-b border-[#123a35]/15 px-5 pb-8 pt-9 sm:px-8 lg:px-10 lg:pt-14">
        <div className="mx-auto max-w-[1240px]">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#71857e]">TripsForge travel guides</p>
          <div className="mt-4 grid gap-5 md:grid-cols-[1fr_360px] md:items-end">
            <h1 className="max-w-3xl font-display text-5xl leading-[.98] tracking-[-.06em] sm:text-6xl lg:text-7xl">Plan the journey.<br/>Know before you go.</h1>
            <p className="text-base leading-7 text-[#526a62]">Straightforward guides to routes, places and the practical decisions that make a trip work.</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-2" aria-label="Filter travel guides">
            {filters.map((item) => <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)} className={`min-h-10 border px-4 text-sm font-semibold transition ${filter === item ? "border-[#123a35] bg-[#123a35] text-white" : "border-[#123a35]/20 bg-transparent text-[#526a62] hover:border-[#123a35]"}`}>{item}</button>)}
          </div>
        </div>
      </section>
      <section className="px-5 py-9 sm:px-8 lg:px-10 lg:py-14">
        <div className="mx-auto max-w-[1240px]">
          <div className="mb-6 flex items-center justify-between border-b border-[#123a35]/15 pb-4">
            <h2 className="font-display text-2xl tracking-tight sm:text-3xl">Travel guides</h2>
            <span className="text-xs font-semibold text-[#71857e]">{visible.length} guides</span>
          </div>
          <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((story) => <article key={story.slug} className="group min-w-0">
              {story.href ? <a href={story.href} className="block"> : <Link href={`/blog/${story.slug}`} className="block">}
                <div className="aspect-[5/3] overflow-hidden bg-[#e8e5dc]">
                  <img src={story.image} alt={story.imageAlt ?? story.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"/>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-[.12em] text-[#71857e]">
                  <span>{story.category}</span><span className="inline-flex items-center gap-1.5 normal-case tracking-normal"><Clock3 className="h-3.5 w-3.5"/>{story.minutes} min read</span>
                </div>
                <h3 className="mt-3 font-display text-2xl leading-tight tracking-[-.035em] group-hover:underline decoration-1 underline-offset-4">{story.title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#526a62]">{story.summary}</p>
                <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold">Read guide <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1"/></span>
              {story.href ? </a> : </Link>}
            </article>)}
          </div>
          <div className="mt-14 flex flex-col gap-4 border-t border-[#123a35]/15 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#526a62]">Ready to put the places together?</p>
            <Link href="/planner" className="inline-flex min-h-12 items-center justify-center gap-3 bg-[#123a35] px-6 text-sm font-bold text-white hover:bg-[#1b4a42]">Open trip planner <ArrowRight className="h-4 w-4"/></Link>
          </div>
        </div>
      </section>
    </main>
    <SiteFooter/>
  </div>;
}

export function BlogArticle() {
  const slug = window.location.pathname.split("/").filter(Boolean).pop() || "";
  const story = stories.find((item) => item.slug === slug);
  useEffect(() => {
    if (story) setPageSEO({ title: `${story.title} | TripsForge`, description: story.summary, path: `/blog/${story.slug}` });
  }, [story]);
  if (!story) return <div className="min-h-screen bg-[#fffdf8] text-[#123a35]"><SiteHeader/><main className="mx-auto max-w-3xl px-5 py-20"><h1 className="font-display text-4xl">Guide not found</h1><Link href="/blog" className="mt-6 inline-flex items-center gap-2 font-semibold">Back to travel guides <ArrowRight className="h-4 w-4"/></Link></main><SiteFooter/></div>;
  return <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
    <SiteHeader/>
    <main>
      <section className="px-5 pb-10 pt-8 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-[1100px]">
          <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-semibold text-[#526a62] hover:text-[#123a35]"><ArrowRight className="h-4 w-4 rotate-180"/> All travel guides</Link>
          <div className="mt-8 grid gap-8 md:grid-cols-[1fr_.8fr] md:items-end">
            <div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#71857e]">{story.category} · {story.minutes} min read</p><h1 className="mt-4 font-display text-4xl leading-[1.02] tracking-[-.05em] sm:text-5xl lg:text-6xl">{story.title}</h1><p className="mt-5 max-w-xl text-lg leading-8 text-[#526a62]">{story.summary}</p></div>
            <div className="aspect-[5/4] overflow-hidden bg-[#e8e5dc]"><img src={story.image} alt="" className="h-full w-full object-cover"/></div>
          </div>
        </div>
      </section>
      <section className="bg-[#f3efe5] px-5 py-10 sm:px-8 lg:py-16">
        <article className="mx-auto max-w-[760px]">
          {story.sections.map(([heading, body], index) => <section key={heading} className="mb-10 last:mb-0"><p className="text-xs font-bold uppercase tracking-[.15em] text-[#71857e]">0{index+1}</p><h2 className="mt-3 font-display text-3xl leading-tight tracking-[-.04em]">{heading}</h2><p className="mt-4 text-base leading-8 text-[#365b53]">{body}</p></section>)}
          <div className="mt-12 border-t border-[#123a35]/15 pt-7"><p className="text-sm leading-6 text-[#526a62]">Check current schedules, fares and ticket conditions directly with the relevant transport operator before booking.</p><Link href="/planner" className="mt-5 inline-flex min-h-12 items-center justify-center gap-3 bg-[#123a35] px-6 text-sm font-bold text-white hover:bg-[#1b4a42]">Plan this journey <ArrowRight className="h-4 w-4"/></Link></div>
        </article>
      </section>
    </main>
    <SiteFooter/>
  </div>;
}
