import { ArrowRight, ArrowUpRight, Clock3, Compass, MapPin } from "lucide-react";
import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { useEffect, useMemo, useState } from "react";
import { setPageSEO } from "@/lib/seo";

const posts = [
  {
    id: "plan-without-rushing",
    category: "Planning",
    read: "4 min read",
    date: "The art of a better itinerary",
    title: "A multi-stop trip that doesn’t feel like a race",
    intro: "The trick is not fitting in more places. It’s giving each place enough time to become a memory.",
    image: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1800&q=85",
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
    read: "3 min read",
    date: "A slower way to travel",
    title: "Leave a little space in the itinerary",
    intro: "An open afternoon is not wasted time. It’s often where the best part of a trip happens.",
    image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85",
    paragraphs: [
      "It’s tempting to fill every morning and evening before you leave. But a plan works better when it gives you choices instead of turning every hour into an obligation.",
      "Try booking the things that truly need a reservation, then leave the smaller decisions for when you arrive. A café, a market or a quiet street can be worth more than another timed attraction.",
      "An unplanned window also gives everyone travelling together a chance to choose what sounds good that day."
    ],
  },
  {
    id: "route-before-list",
    category: "Route design",
    read: "4 min read",
    date: "Make the connections count",
    title: "Think about the route before the checklist",
    intro: "A good journey is more than a collection of pins on a map.",
    image: "https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=1200&q=85",
    paragraphs: [
      "When you choose destinations one by one, it’s easy to end up zigzagging across a region. Put the places on a rough map and look for a natural order before you commit to dates.",
      "Consider how you want to move: a direct train, a scenic drive, a short flight or a slower connection. The best option depends on the route, your time and what you want the travel day to feel like.",
      "Then check the practical details. Seasonal schedules, transfer times and local transport can change the shape of a plan. Treat early estimates as a starting point and confirm important details with the transport operator before booking."
    ],
  },
];

const categories = ["All stories", "Planning", "Travel notes", "Route design"];

export default function Blog() {
  const [activeCategory, setActiveCategory] = useState("All stories");
  const visiblePosts = useMemo(
    () => activeCategory === "All stories" ? posts : posts.filter((post) => post.category === activeCategory),
    [activeCategory],
  );

  useEffect(() => {
    setPageSEO({
      title: "TripsForge Journal | Thoughtful travel, better journeys",
      description: "Ideas and practical guidance for planning thoughtful multi-stop journeys, choosing destinations and making every connection count.",
      path: "/blog",
    });
  }, []);

  const featured = posts[0];

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
      <SiteHeader />
      <main>
        <section className="px-5 pb-10 pt-8 sm:px-8 lg:px-10 lg:pt-12">
          <div className="mx-auto max-w-[1320px]">
            <div className="flex items-center justify-between gap-4 border-b border-[#123a35]/15 pb-4">
              <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.14em] text-[#5d7771] transition hover:text-[#a84c1b]">
                <Compass className="h-4 w-4" /> TripsForge Journal
              </Link>
              <span className="hidden text-xs font-semibold uppercase tracking-[.14em] text-[#82938a] sm:block">Ideas for the journey</span>
            </div>

            <div className="grid gap-8 py-10 md:grid-cols-[1fr_auto] md:items-end md:py-14">
              <div>
                <p className="atlas-label text-[#a84c1b]">Go further. Travel thoughtfully.</p>
                <h1 className="mt-4 max-w-4xl font-display text-[clamp(3.2rem,8vw,7.2rem)] leading-[.88] tracking-[-.075em]">A better journey<br /><span className="text-[#a84c1b]">starts with an idea.</span></h1>
              </div>
              <p className="max-w-sm text-base leading-7 text-[#5d7771] md:pb-2">Field notes, practical guidance and fresh perspectives for people who want the journey to feel as good as the destination.</p>
            </div>

            <Link href="#plan-without-rushing" className="group grid overflow-hidden border-y border-[#123a35]/15 md:grid-cols-[1.05fr_.95fr]">
              <div className="relative min-h-[270px] overflow-hidden bg-[#e7e2d7] md:min-h-[470px]">
                <img src={featured.image} alt="Mountain lake and alpine landscape" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.025]" loading="eager" />
                <span className="absolute left-5 top-5 bg-[#fffdf8] px-3 py-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#a84c1b] sm:left-7 sm:top-7">Editor's pick</span>
              </div>
              <div className="flex flex-col justify-between bg-[#f3efe5] p-6 sm:p-9 lg:p-12">
                <div>
                  <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[.15em] text-[#a84c1b]"><span>{featured.category}</span><span className="h-1 w-1 rounded-full bg-[#a84c1b]" /><span>{featured.read}</span></div>
                  <h2 className="mt-6 max-w-xl font-display text-4xl leading-[.98] tracking-[-.06em] sm:text-5xl lg:text-6xl">{featured.title}</h2>
                  <p className="mt-5 max-w-md text-base leading-7 text-[#5d7771]">{featured.intro}</p>
                </div>
                <span className="mt-10 inline-flex items-center gap-3 text-sm font-bold text-[#123a35]">Read the story <ArrowUpRight className="h-5 w-5 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" /></span>
              </div>
            </Link>
          </div>
        </section>

        <section className="px-5 pb-16 sm:px-8 lg:px-10 lg:pb-24">
          <div className="mx-auto max-w-[1320px]">
            <div className="flex flex-col gap-5 border-b border-[#123a35]/15 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="atlas-label text-[#a84c1b]">The journal</p>
                <h2 className="mt-2 font-display text-3xl tracking-[-.05em] sm:text-4xl">Stories worth taking with you.</h2>
              </div>
              <div className="flex flex-wrap gap-2" aria-label="Filter stories">
                {categories.map((category) => (
                  <button key={category} type="button" onClick={() => setActiveCategory(category)} aria-pressed={activeCategory === category}
                    className={`min-h-10 border px-3 text-xs font-semibold transition-colors ${activeCategory === category ? "border-[#123a35] bg-[#123a35] text-white" : "border-[#123a35]/20 text-[#5d7771] hover:border-[#a84c1b] hover:text-[#a84c1b]"}`}>
                    {category}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-7 grid gap-x-7 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {visiblePosts.map((post, index) => (
                <article key={post.id} className="group min-w-0">
                  <a href={`#${post.id}`} className="block">
                    <div className="relative aspect-[5/4] overflow-hidden bg-[#e7e2d7]">
                      <img src={post.image} alt="" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" loading="lazy" />
                      <span className="absolute bottom-3 left-3 bg-[#fffdf8] px-3 py-2 text-[10px] font-bold uppercase tracking-[.14em] text-[#a84c1b]">{post.category}</span>
                    </div>
                    <div className="flex items-center gap-2 pt-4 text-[11px] font-semibold uppercase tracking-[.12em] text-[#82938a]"><Clock3 className="h-3.5 w-3.5" /> {post.read}</div>
                    <h3 className="mt-3 max-w-md font-display text-2xl leading-[1.05] tracking-[-.04em] transition-colors group-hover:text-[#a84c1b] sm:text-[1.8rem]">{post.title}</h3>
                    <p className="mt-3 max-w-md text-sm leading-6 text-[#5d7771]">{post.intro}</p>
                    <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#123a35]">Read story <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#123a35] px-5 py-12 text-[#fffdf8] sm:px-8 lg:px-10 lg:py-16">
          <div className="mx-auto flex max-w-[1320px] flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <p className="atlas-label text-[#ffb34b]">Plan beyond the page</p>
              <h2 className="mt-3 font-display text-3xl leading-tight tracking-[-.05em] sm:text-4xl">Have the idea. We’ll help connect the places.</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#c0d0c8]">Turn the places on your list into a route that makes sense.</p>
            </div>
            <Link href="/planner" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-3 border border-white/30 px-5 text-sm font-semibold text-white transition hover:border-[#ffb34b] hover:text-[#ffb34b]">Start planning <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>

        <section className="bg-[#f3efe5] px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div className="mx-auto max-w-[1320px]">
            <p className="atlas-label text-[#a84c1b]">Read and reflect</p>
            {posts.map((post, index) => (
              <article id={post.id} key={post.id} className="scroll-mt-28 border-b border-[#123a35]/15 py-9 last:border-b-0 sm:py-12">
                <div className="grid gap-6 md:grid-cols-[.7fr_1.3fr] md:gap-14">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[.14em] text-[#a84c1b]">{post.category} · {post.read}</p>
                    <h2 className="mt-3 font-display text-3xl leading-[1.02] tracking-[-.05em] sm:text-4xl">{post.title}</h2>
                    <p className="mt-4 text-base leading-7 text-[#5d7771]">{post.intro}</p>
                  </div>
                  <div className="max-w-2xl space-y-5 text-base leading-7 text-[#365b53]">
                    {post.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                    {index === 0 && <Link href="/planner" className="mt-3 inline-flex min-h-11 items-center gap-2 bg-[#123a35] px-4 text-sm font-semibold text-white hover:bg-[#1d514a]">Put a route together <ArrowUpRight className="h-4 w-4 text-[#ffb34b]" /></Link>}
                  </div>
                </div>
              </article>
            ))}
            <div className="flex flex-col gap-4 pt-7 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm leading-6 text-[#5d7771]">Have a planning question or a story idea?</p>
              <a href="mailto:contact@tripsforge.com?subject=TripsForge%20Journal" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#a84c1b] hover:text-[#123a35]">Write to the team <ArrowUpRight className="h-4 w-4" /></a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
