import { ArrowRight, Clock3 } from "lucide-react";
import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { useEffect, useMemo, useState } from "react";
import { setPageSEO } from "@/lib/seo";
import { JOURNAL_STORIES as stories } from "@/lib/journalStories";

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
              <a href={`/blog/${story.slug}`} className="block">
                <div className="aspect-[5/3] overflow-hidden bg-[#e8e5dc]">
                  <img src={story.image} alt={story.imageAlt} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"/>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-[.12em] text-[#71857e]">
                  <span>{story.category}</span><span className="inline-flex items-center gap-1.5 normal-case tracking-normal"><Clock3 className="h-3.5 w-3.5"/>{story.minutes} min read</span>
                </div>
                <h3 className="mt-3 font-display text-2xl leading-tight tracking-[-.035em] group-hover:underline decoration-1 underline-offset-4">{story.title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#526a62]">{story.summary}</p>
                <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold">Read guide <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1"/></span>
              </a>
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
  const relatedStory = story?.relatedSlug ? stories.find((item) => item.slug === story.relatedSlug) : undefined;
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
            <div className="aspect-[5/4] overflow-hidden bg-[#e8e5dc]"><img src={story.image} alt={story.imageAlt} className="h-full w-full object-cover"/></div>
          </div>
        </div>
      </section>
      <section className="bg-[#f3efe5] px-5 py-10 sm:px-8 lg:py-16">
        <article className="mx-auto max-w-[760px]">
          {story.comparison && <section className="mb-12"><h2 className="font-display text-3xl tracking-[-.04em]">At a glance</h2><div className="mt-5 overflow-x-auto"><table className="w-full min-w-[620px] border-collapse text-left text-sm"><thead><tr>{story.comparison.headers.map((header) => <th key={header} className="border-b border-[#123a35]/20 bg-[#e9e6dc] px-3 py-3 font-bold">{header}</th>)}</tr></thead><tbody>{story.comparison.rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={index} className="border-b border-[#123a35]/10 px-3 py-3 align-top leading-6">{cell}</td>)}</tr>)}</tbody></table></div><p className="mt-3 text-xs leading-5 text-[#71857e]">Indicative editorial reference values, not live fares or availability. Confirm current prices and timetables with operators.</p></section>}{story.sections.map((section, index) => <section key={section.heading} className="mb-12 last:mb-0"><p className="text-xs font-bold uppercase tracking-[.15em] text-[#71857e]">0{index+1}</p><h2 className="mt-3 font-display text-3xl leading-tight tracking-[-.04em]">{section.heading}</h2><p className="mt-4 text-base leading-8 text-[#365b53]">{section.body}</p>{section.bullets && <ul className="mt-4 list-disc space-y-2 pl-6 text-base leading-7 text-[#365b53]">{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}{section.image && <figure className="mt-6"><img src={section.image} alt={section.imageAlt || section.heading} loading="lazy" className="aspect-[16/9] w-full object-cover"/>{section.imageAlt && <figcaption className="mt-2 text-xs leading-5 text-[#71857e]">{section.imageAlt}</figcaption>}</figure>}</section>)}
          {(story.sources?.length ?? 0) > 0 && <section className="mt-14 border-t border-[#123a35]/15 pt-7"><h2 className="font-display text-2xl">Official sources and current information</h2><p className="mt-2 text-sm leading-6 text-[#526a62]">Use these operator and destination sources to confirm timetables, fares and ticket conditions for your date.</p><ul className="mt-4 space-y-3 text-sm">{(story.sources ?? []).map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-[#a84c1b]/50 underline-offset-4 hover:text-[#a84c1b]">{source.label} ↗</a></li>)}</ul></section>}{relatedStory && <aside className="mt-12 border-l-4 border-[#b45d32] bg-[#e9e6dc] p-6"><p className="text-xs font-bold uppercase tracking-[.15em] text-[#71857e]">Continue the Japan route</p><h2 className="mt-2 font-display text-2xl">{relatedStory.title}</h2><p className="mt-2 text-sm leading-6 text-[#526a62]">{relatedStory.summary}</p><Link href={`/blog/${relatedStory.slug}`} className="mt-4 inline-flex items-center gap-2 text-sm font-bold">Read the next route guide <ArrowRight className="h-4 w-4"/></Link></aside>}<div className="mt-12 border-t border-[#123a35]/15 pt-7"><p className="text-sm leading-6 text-[#526a62]">Check current schedules, fares and ticket conditions directly with the relevant transport operator before booking.</p><Link href="/planner" className="mt-5 inline-flex min-h-12 items-center justify-center gap-3 bg-[#123a35] px-6 text-sm font-bold text-white hover:bg-[#1b4a42]">Plan this journey <ArrowRight className="h-4 w-4"/></Link></div>
        </article>
      </section>
    </main>
    <SiteFooter/>
  </div>;
}
