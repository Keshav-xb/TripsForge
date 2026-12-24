import { ArrowDown, ArrowUpRight, Clock3, Search } from "lucide-react";
import { Link } from "wouter";
import { useEffect, useMemo, useState } from "react";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { setPageSEO } from "@/lib/seo";

const posts = [
  {
    id: "plan-without-rushing",
    category: "Planning",
    readTime: "4 min read",
    title: "A multi-stop trip that doesn’t feel like a race",
    intro: "The trick is not fitting in more places. It’s giving each place enough time to become a memory.",
    excerpt: "Build a route around the time each place deserves, not the number of pins you can fit on a map.",
    paragraphs: [
      "Start with the places you genuinely want to experience, not a list of everything nearby. A shorter route with room to wander often feels richer than a packed itinerary.",
      "Look at the travel time between stops before you assign nights. A transfer that looks short on a map can take half a day once you include stations, check-in and the walk to your accommodation.",
      "Give each stop a purpose. One might be for food and neighbourhood walks, another for museums, another for getting outdoors. That makes it easier to decide how long to stay.",
      "Keep one flexible block in the plan. Use it to rest, stay longer somewhere you love, or take a detour that wasn’t on the original list."
    ],
  },
  {
    id: "leave-space",
    category: "Travel notes",
    readTime: "3 min read",
    title: "Leave a little space in the itinerary",
    intro: "An open afternoon is not wasted time. It’s often where the best part of a trip happens.",
    excerpt: "A useful itinerary gives you room to change your mind once you arrive.",
    paragraphs: [
      "It’s tempting to fill every morning and evening before you leave. But a plan works better when it gives you choices instead of turning every hour into an obligation.",
      "Try booking the things that truly need a reservation, then leave the smaller decisions for when you arrive. A café, a market or a quiet street can be worth more than another timed attraction.",
      "An unplanned window also gives everyone travelling together a chance to choose what sounds good that day."
    ],
  },
  {
    id: "route-before-list",
    category: "Route design",
    readTime: "4 min read",
    title: "Think about the route before the checklist",
    intro: "A good journey is more than a collection of pins on a map.",
    excerpt: "Put the places in a sensible order before you commit to dates, nights or bookings.",
    paragraphs: [
      "When you choose destinations one by one, it’s easy to end up zigzagging across a region. Put the places on a rough map and look for a natural order before you commit to dates.",
      "Consider how you want to move: a direct train, a scenic drive, a short flight or a slower connection. The best option depends on the route, your time and what you want the travel day to feel like.",
      "Then check the practical details. Seasonal schedules, transfer times and local transport can change the shape of a plan. Treat early estimates as a starting point and confirm important details with the transport operator before booking."
    ],
  },
];

const categories = ["All stories", ...Array.from(new Set(posts.map((post) => post.category)))];

export default function Blog() {
  const [activeCategory, setActiveCategory] = useState("All stories");
  const [query, setQuery] = useState("");

  useEffect(() => {
    setPageSEO({
      title: "TripsForge Journal | Thoughtful travel, better journeys",
      description: "Ideas and practical guidance for planning thoughtful multi-stop journeys, choosing routes and making the time between places count.",
      path: "/blog",
    });
  }, []);

  const filteredPosts = useMemo(() => posts.filter((post) => {
    const matchesCategory = activeCategory === "All stories" || post.category === activeCategory;
    const searchText = `${post.title} ${post.intro} ${post.category}`.toLowerCase();
    return matchesCategory && searchText.includes(query.trim().toLowerCase());
  }), [activeCategory, query]);

  const featured = posts[0];

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
      <SiteHeader />
      <main>
        <section className="px-5 pb-10 pt-9 sm:px-8 sm:pt-14 lg:px-10 lg:pt-16">
          <div className="mx-auto max-w-[1320px]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#123a35]/15 pb-5">
              <p className="atlas-label text-[#64796f]">TripsForge / Journal</p>
              <p className="text-xs font-semibold uppercase tracking-[.14em] text-[#71877f]">Ideas for the way there</p>
            </div>

            <div className="grid gap-8 py-10 md:grid-cols-[1fr_auto] md:items-end md:py-14">
              <div>
                <p className="atlas-label text-[#a85b32]">The journal</p>
                <h1 className="mt-4 max-w-4xl font-display text-[clamp(3.3rem,8vw,7.5rem)] leading-[.88] tracking-[-.065em]">Go further.<br/><span className="text-[#7b8d82]">Travel better.</span></h1>
              </div>
              <p className="max-w-sm pb-1 text-base leading-7 text-[#5d7771] md:text-lg md:leading-8">Thoughtful notes on places, routes and the decisions that make a journey feel like your own.</p>
            </div>

            <Link href="#journal-stories" className="group relative grid min-h-[360px] overflow-hidden bg-[#123a35] text-[#fffdf8] md:min-h-[430px] md:grid-cols-[1.05fr_.95fr]">
              <div className="relative z-10 flex flex-col items-start justify-between p-7 sm:p-10 lg:p-14">
                <div className="flex items-center gap-3">
                  <span className="h-px w-8 bg-[#e6a16b]" />
                  <span className="atlas-label text-[#e6c6a9]">Editor's pick · {featured.category}</span>
                </div>
                <div className="mt-12 max-w-2xl">
                  <p className="text-sm text-[#c3d1c9]">{featured.readTime}</p>
                  <h2 className="mt-4 font-display text-4xl leading-[.98] tracking-[-.045em] sm:text-5xl lg:text-6xl">{featured.title}</h2>
                  <p className="mt-5 max-w-lg text-sm leading-6 text-[#d1ddd5] sm:text-base sm:leading-7">{featured.excerpt}</p>
                  <span className="mt-7 inline-flex min-h-12 items-center gap-3 border-b border-[#e6a16b] text-sm font-semibold text-white">Read the story <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" /></span>
                </div>
              </div>
              <div aria-hidden="true" className="relative hidden min-h-[360px] overflow-hidden md:block">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_45%,rgba(225,177,127,.22),transparent_52%),linear-gradient(135deg,transparent_20%,rgba(255,255,255,.04)_20.2%,transparent_20.7%,transparent_48%,rgba(255,255,255,.05)_48.2%,transparent_48.7%)]" />
                <div className="absolute -right-16 top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-full border border-[#d4b99e]/30" />
                <div className="absolute right-0 top-1/2 h-[310px] w-[310px] -translate-y-1/2 rounded-full border border-dashed border-[#d4b99e]/35" />
                <div className="absolute right-12 top-[27%] h-3 w-3 rounded-full bg-[#e6a16b] shadow-[0_0_0_9px_rgba(230,161,107,.12)]" />
                <div className="absolute right-[42%] top-[63%] h-2.5 w-2.5 rounded-full bg-[#e6a16b] shadow-[0_0_0_8px_rgba(230,161,107,.12)]" />
                <svg viewBox="0 0 500 430" className="absolute inset-0 h-full w-full" fill="none"><path d="M510 100 C410 110 430 220 330 220 S230 120 170 205 S100 315 -10 300" stroke="#d8b99d" strokeWidth="1.5" strokeDasharray="5 8" opacity=".8"/><path d="M510 330 C400 300 420 250 330 220" stroke="#d8b99d" strokeWidth="1" opacity=".35"/></svg>
                <div className="absolute bottom-9 right-10 text-right"><p className="atlas-label text-[#c3b19e]">A better kind of itinerary</p><p className="mt-2 font-display text-2xl text-[#e8d6c4]">Leave room to discover.</p></div>
              </div>
            </Link>
          </div>
        </section>

        <section id="journal-stories" className="scroll-mt-20 border-t border-[#123a35]/12 bg-[#f5f2ea] px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
          <div className="mx-auto max-w-[1320px]">
            <div className="flex flex-col gap-7 border-b border-[#123a35]/15 pb-7 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="atlas-label text-[#a85b32]">Explore the journal</p>
                <h2 className="mt-3 font-display text-4xl tracking-[-.045em] sm:text-5xl">Stories worth your time.</h2>
              </div>
              <label className="flex min-h-12 w-full items-center gap-3 border-b border-[#123a35]/30 bg-transparent px-1 sm:max-w-xs">
                <Search className="h-4 w-4 shrink-0 text-[#71877f]" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the journal" className="min-w-0 flex-1 bg-transparent text-sm text-[#123a35] outline-none placeholder:text-[#84938a]" />
              </label>
            </div>

            <div className="flex gap-2 overflow-x-auto py-6 scrollbar-hidden">
              {categories.map((category) => <button key={category} type="button" onClick={() => setActiveCategory(category)} aria-pressed={activeCategory === category} className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-semibold transition-colors ${activeCategory === category ? "border-[#123a35] bg-[#123a35] text-white" : "border-[#123a35]/20 bg-transparent text-[#526b61] hover:border-[#123a35]/50"}`}>{category}</button>)}
            </div>

            <div className="grid gap-x-8 gap-y-0 md:grid-cols-2 lg:grid-cols-3">
              {filteredPosts.map((post, index) => (
                <article key={post.id} className="group flex min-h-[310px] flex-col border-t border-[#123a35]/20 py-7 sm:py-8">
                  <div className="flex items-center justify-between gap-3">
                    <span className="atlas-label text-[#a85b32]">{post.category}</span>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#71877f]"><Clock3 className="h-3.5 w-3.5" />{post.readTime}</span>
                  </div>
                  <a href={`#${post.id}`} className="mt-7 block">
                    <h3 className="max-w-sm font-display text-3xl leading-[1.04] tracking-[-.04em] transition-colors group-hover:text-[#8b583a]">{post.title}</h3>
                    <p className="mt-4 text-sm leading-6 text-[#5d7771]">{post.excerpt}</p>
                  </a>
                  <a href={`#${post.id}`} className="mt-auto inline-flex items-center gap-2 pt-7 text-sm font-semibold text-[#123a35]">Read story <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" /></a>
                </article>
              ))}
              {filteredPosts.length === 0 && <p className="col-span-full border-t border-[#123a35]/20 py-10 text-sm text-[#5d7771]">No stories match that search. Try another word or category.</p>}
            </div>
          </div>
        </section>

        <section className="px-5 py-14 sm:px-8 lg:px-10 lg:py-20">
          <div className="mx-auto max-w-[1320px] border-t border-[#123a35]/15 pt-8 sm:flex sm:items-end sm:justify-between sm:gap-8">
            <div><p className="atlas-label text-[#a85b32]">Have a question?</p><h2 className="mt-3 max-w-xl font-display text-3xl tracking-[-.04em] sm:text-4xl">Good journeys start with good questions.</h2><p className="mt-3 text-sm leading-6 text-[#5d7771]">Send us a planning question or an idea for a future story.</p></div>
            <a href="mailto:contact@tripsforge.com?subject=TripsForge%20Journal" className="mt-6 inline-flex min-h-12 shrink-0 items-center gap-3 border border-[#123a35]/25 px-5 text-sm font-semibold text-[#123a35] transition-colors hover:bg-[#123a35] hover:text-white sm:mt-0">Write to the journal <ArrowUpRight className="h-4 w-4" /></a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
