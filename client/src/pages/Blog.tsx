import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { useEffect } from "react";
import { setPageSEO } from "@/lib/seo";

const posts = [
  {
    id: "plan-without-rushing",
    category: "Planning",
    title: "A multi-stop trip that doesn’t feel like a race",
    intro: "The trick is not fitting in more places. It’s giving each place enough time to become a memory.",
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
    title: "Leave a little space in the itinerary",
    intro: "An open afternoon is not wasted time. It’s often where the best part of a trip happens.",
    paragraphs: [
      "It’s tempting to fill every morning and evening before you leave. But a plan works better when it gives you choices instead of turning every hour into an obligation.",
      "Try booking the things that truly need a reservation, then leave the smaller decisions for when you arrive. A café, a market or a quiet street can be worth more than another timed attraction.",
      "An unplanned window also gives everyone travelling together a chance to choose what sounds good that day."
    ],
  },
  {
    id: "route-before-list",
    category: "Route design",
    title: "Think about the route before the checklist",
    intro: "A good journey is more than a collection of pins on a map.",
    paragraphs: [
      "When you choose destinations one by one, it’s easy to end up zigzagging across a region. Put the places on a rough map and look for a natural order before you commit to dates.",
      "Consider how you want to move: a direct train, a scenic drive, a short flight or a slower connection. The best option depends on the route, your time and what you want the travel day to feel like.",
      "Then check the practical details. Seasonal schedules, transfer times and local transport can change the shape of a plan. Treat early estimates as a starting point and confirm important details with the transport operator before booking."
    ],
  },
];

export default function Blog() {
  useEffect(() => {
    setPageSEO({
      title: "Travel Planning Journal | TripsForge",
      description: "Practical travel planning notes from TripsForge on multi-stop routes, destination choices, realistic travel days and building more flexible itineraries.",
      path: "/blog",
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
      <SiteHeader />
      <main>
        <section className="px-5 pb-12 pt-10 sm:px-8 lg:px-10 lg:pb-16 lg:pt-16">
          <div className="mx-auto max-w-[1200px]">
            <Link href="/" className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-[#5d7771] hover:text-[#a84c1b]">
              <ArrowLeft className="h-4 w-4" /> Back to TripsForge
            </Link>
            <div className="mt-8 grid gap-8 border-b border-[#123a35]/15 pb-10 md:grid-cols-[.9fr_1.1fr] md:items-end">
              <div>
                <p className="atlas-label text-[#a84c1b]">The TripsForge journal</p>
                <h1 className="mt-4 max-w-xl font-display text-5xl leading-[.98] tracking-[-.06em] sm:text-6xl lg:text-7xl">Notes for the road ahead.</h1>
              </div>
              <p className="max-w-lg text-base leading-7 text-[#5d7771] sm:text-lg sm:leading-8">Practical thoughts on planning, finding your pace and making the journey between places count.</p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post, index) => (
                <a key={post.id} href={"#" + post.id} className="group flex min-h-[220px] flex-col border border-[#123a35]/15 p-5 transition-colors hover:border-[#a84c1b]/50 hover:bg-[#f4f0e6]/60 sm:p-6">
                  <p className="flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-[.13em] text-[#a84c1b]"><span>{post.category}</span><span>0{index + 1}</span></p>
                  <h2 className="mt-5 font-display text-2xl leading-tight tracking-[-.04em]">{post.title}</h2>
                  <span className="mt-auto inline-flex items-center gap-2 pt-6 text-sm font-semibold text-[#123a35]">Read article <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" /></span>
                </a>
              ))}
            </div>
          </div>
        </section>
        <section className="bg-[#f4f0e6] px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
          <div className="mx-auto max-w-[1200px]">
            {posts.map((post, index) => (
              <article id={post.id} key={post.id} className="scroll-mt-24 border-t border-[#123a35]/15 py-9 first:border-t-0 first:pt-0 sm:py-12">
                <div className="grid gap-6 md:grid-cols-[.65fr_1.35fr] md:gap-12">
                  <div>
                    <p className="atlas-label text-[#a84c1b]">{post.category} · {index === 1 ? "3" : "4"} min read</p>
                    <h2 className="mt-4 font-display text-3xl leading-[1.05] tracking-[-.05em] sm:text-4xl">{post.title}</h2>
                    <p className="mt-4 text-base leading-7 text-[#5d7771]">{post.intro}</p>
                  </div>
                  <div className="max-w-2xl space-y-5 text-base leading-7 text-[#365b53]">
                    {post.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                    {index === 0 && <Link href="/planner" className="mt-3 inline-flex min-h-11 items-center gap-2 bg-[#123a35] px-4 text-sm font-semibold text-white hover:bg-[#1d514a]">Put a route together <ArrowUpRight className="h-4 w-4 text-[#ffb34b]" /></Link>}
                  </div>
                </div>
              </article>
            ))}
            <div className="mt-8 flex flex-col gap-4 border-t border-[#123a35]/15 pt-7 sm:flex-row sm:items-center sm:justify-between">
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
