import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Clock3, Search, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { setPageSEO } from "@/lib/seo";
import { JOURNAL_STORIES as stories } from "@/lib/journalStories";

const filters = ["All topics", "Japan routes", "Route planning", "Trip design", "Getting around"];

export default function Blog() {
  const [filter, setFilter] = useState("All topics");
  const [query, setQuery] = useState("");

  useEffect(() => {
    setPageSEO({
      title: "Travel Planning Journal | TripsForge",
      description: "Practical travel articles on multi-city routes, realistic travel days, transport comparisons and trip planning.",
      path: "/blog",
    });
  }, []);

  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return stories.filter((story) => {
      const matchesTopic = filter === "All topics" || story.category === filter;
      if (!matchesTopic) return false;
      if (!normalized) return true;
      return (
        story.title.toLowerCase().includes(normalized) ||
        story.summary.toLowerCase().includes(normalized) ||
        story.category.toLowerCase().includes(normalized)
      );
    });
  }, [filter, query]);

  const showFeatured = filter === "All topics" && query.trim().length === 0 && visible.length > 0;
  const featured = showFeatured ? visible[0] : null;
  const gridStories = featured ? visible.slice(1) : visible;

  return (
    <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#202b28]">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-[#202b28]/14 px-5 pb-8 pt-10 sm:px-8 lg:px-10 lg:pt-14">
          <div className="mx-auto max-w-[1240px]">
            <p className="atlas-label">TripsForge Journal</p>
            <div className="mt-4 grid gap-5 md:grid-cols-[1fr_360px] md:items-end">
              <h1 className="max-w-3xl font-display text-5xl leading-[.98] tracking-[-.05em] text-[#202b28] sm:text-6xl lg:text-7xl">
                Plan the journey.
                <br />
                Know before you go.
              </h1>
              <p className="text-base leading-7 text-[#52645b]">
                Straightforward field notes on multi-city routes, realistic travel days and the practical choices that keep a trip calm.
              </p>
            </div>

            <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter Journal articles">
                {filters.map((item) => {
                  const active = filter === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(item)}
                      className={`min-h-10 rounded-md border px-3.5 text-sm font-semibold transition-colors ${
                        active
                          ? "border-[#17312b] bg-[#17312b] text-[#faf9f6]"
                          : "border-[#202b28]/18 bg-transparent text-[#52645b] hover:border-[#17312b]/50 hover:text-[#202b28]"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>

              <label className="relative flex w-full items-center lg:w-72">
                <Search className="pointer-events-none h-4 w-4 text-[#66766e]" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search guides…"
                  aria-label="Search Journal guides"
                  className="h-10 w-full border-b border-[#202b28]/25 bg-transparent pl-2.5 pr-8 text-sm text-[#202b28] outline-none placeholder:text-[#7c8c84] focus:border-[#17312b]"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="absolute right-0 grid h-8 w-8 place-items-center text-[#66766e] hover:text-[#202b28]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </label>
            </div>
          </div>
        </section>

        <section className="px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
          <div className="mx-auto max-w-[1240px]">
            {featured && (
              <article className="mb-12 border-b border-[#202b28]/14 pb-12">
                <Link href={`/blog/${featured.slug}`} className="group grid gap-7 md:grid-cols-[1.25fr_.75fr] md:items-center lg:gap-12">
                  <div className="aspect-[16/10] overflow-hidden rounded-md bg-[#efeee8]">
                    <img
                      src={featured.image}
                      alt={featured.imageAlt}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025]"
                    />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold uppercase tracking-[.14em] text-[#52645b]">
                      <span className="text-[#17312b]">Featured</span>
                      <span aria-hidden="true">·</span>
                      <span>{featured.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 normal-case tracking-normal">
                        <Clock3 className="h-3.5 w-3.5" />
                        {featured.minutes} min read
                      </span>
                    </div>
                    <h2 className="mt-4 font-display text-3xl leading-[1.06] tracking-[-.04em] text-[#202b28] decoration-[#17312b]/40 underline-offset-4 group-hover:underline sm:text-4xl lg:text-5xl">
                      {featured.title}
                    </h2>
                    <p className="mt-4 max-w-lg text-base leading-7 text-[#52645b]">{featured.summary}</p>
                    <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#17312b]">
                      Read featured guide <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              </article>
            )}

            <div className="mb-7 flex items-baseline justify-between gap-4 border-b border-[#202b28]/14 pb-3.5">
              <h2 className="font-display text-2xl tracking-[-.03em] text-[#202b28] sm:text-3xl">
                {featured ? "More from the Journal" : filter === "All topics" ? "Journal articles" : filter}
              </h2>
              <span className="text-xs font-semibold tabular-nums text-[#66766e]">
                {visible.length} {visible.length === 1 ? "guide" : "guides"}
              </span>
            </div>

            {visible.length === 0 ? (
              <div className="rounded-md border border-[#202b28]/14 bg-[#fdfcf9] px-6 py-12 text-center">
                <p className="font-display text-2xl text-[#202b28]">No guides match that search</p>
                <p className="mt-2 text-sm text-[#52645b]">Try another keyword or clear your filters to browse every Journal article.</p>
                <button
                  type="button"
                  onClick={() => { setFilter("All topics"); setQuery(""); }}
                  className="mt-5 inline-flex min-h-10 items-center rounded-md border border-[#202b28]/20 px-4 text-sm font-semibold text-[#17312b] transition-colors hover:bg-[#efeee8]"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid gap-x-8 gap-y-11 sm:grid-cols-2 lg:grid-cols-3">
                {gridStories.map((story) => (
                  <article key={story.slug} className="group min-w-0">
                    <Link href={`/blog/${story.slug}`} className="block">
                      <div className="aspect-[5/3] overflow-hidden rounded-md bg-[#efeee8]">
                        <img
                          src={story.image}
                          alt={story.imageAlt}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="mt-4 flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-[.12em] text-[#66766e]">
                        <span>{story.category}</span>
                        <span className="inline-flex items-center gap-1.5 normal-case tracking-normal tabular-nums">
                          <Clock3 className="h-3.5 w-3.5" />
                          {story.minutes} min read
                        </span>
                      </div>
                      <h3 className="mt-3 font-display text-2xl leading-tight tracking-[-.035em] text-[#202b28] decoration-[#17312b]/40 underline-offset-4 group-hover:underline">
                        {story.title}
                      </h3>
                      <p className="mt-3 text-sm leading-6 text-[#52645b]">{story.summary}</p>
                      <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#17312b]">
                        Read article <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </span>
                    </Link>
                  </article>
                ))}
              </div>
            )}

            <div className="mt-14 flex flex-col gap-4 border-t border-[#202b28]/14 pt-7 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[#52645b]">Ready to turn these ideas into a realistic route?</p>
              <Link
                href="/planner"
                className="inline-flex min-h-11 items-center justify-center gap-2.5 rounded-md bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#21423a]"
              >
                Open trip planner <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

export function BlogArticle() {
  const [location] = useLocation();
  const slug = useMemo(
    () => location.split("?")[0].split("/").filter(Boolean).pop() || "",
    [location],
  );
  const story = stories.find((item) => item.slug === slug);
  const relatedStory = story?.relatedSlug ? stories.find((item) => item.slug === story.relatedSlug) : undefined;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    if (story) {
      setPageSEO({
        title: `${story.title} | TripsForge`,
        description: story.summary,
        path: `/blog/${story.slug}`,
      });
    }
  }, [story]);

  if (!story) {
    return (
      <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#202b28]">
        <SiteHeader />
        <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-20">
          <p className="atlas-label">Journal</p>
          <h1 className="mt-3 font-display text-4xl tracking-[-.04em]">Article not found</h1>
          <p className="mt-3 text-sm leading-6 text-[#52645b]">This guide may have moved or been renamed.</p>
          <Link href="/blog" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#17312b] underline underline-offset-4">
            <ArrowLeft className="h-4 w-4" /> Back to Journal
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#202b28]">
      <SiteHeader />
      <main className="flex-1">
        <section className="px-5 pb-10 pt-8 sm:px-8 lg:px-10 lg:pb-12">
          <div className="mx-auto max-w-[1100px]">
            <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-semibold text-[#52645b] transition-colors hover:text-[#202b28]">
              <ArrowLeft className="h-4 w-4" /> All Journal articles
            </Link>
            <div className="mt-8 grid gap-8 md:grid-cols-[1fr_.85fr] md:items-end lg:gap-12">
              <div>
                <p className="atlas-label flex items-center gap-2">
                  <span>{story.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{story.minutes} min read</span>
                </p>
                <h1 className="mt-4 font-display text-4xl leading-[1.03] tracking-[-.045em] text-[#202b28] sm:text-5xl lg:text-6xl">
                  {story.title}
                </h1>
                <p className="mt-5 max-w-xl text-lg leading-8 text-[#52645b]">{story.summary}</p>
              </div>
              <div className="aspect-[5/4] overflow-hidden rounded-md bg-[#efeee8]">
                <img src={story.image} alt={story.imageAlt} className="h-full w-full object-cover" />
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-[#202b28]/14 bg-[#efeee8]/55 px-5 py-10 sm:px-8 lg:py-16">
          <article className="mx-auto max-w-[760px]">
            {story.comparison && (
              <section className="mb-12 rounded-md border border-[#202b28]/12 bg-[#fdfcf9] p-5 sm:p-6">
                <h2 className="font-display text-2xl tracking-[-.03em] text-[#202b28] sm:text-3xl">At a glance</h2>
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[580px] border-collapse text-left text-sm">
                    <thead>
                      <tr>
                        {story.comparison.headers.map((header) => (
                          <th key={header} className="border-b border-[#202b28]/20 bg-[#efeee8] px-3 py-3 font-semibold text-[#202b28]">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {story.comparison.rows.map((row) => (
                        <tr key={row[0]}>
                          {row.map((cell, index) => (
                            <td key={index} className="border-b border-[#202b28]/10 px-3 py-3 align-top leading-6 text-[#4b5b53]">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-xs leading-5 text-[#66766e]">
                  Indicative editorial reference values, not live fares or availability. Confirm current prices and timetables with operators.
                </p>
              </section>
            )}

            {story.sections.map((section, index) => (
              <section key={section.heading} className="mb-12 last:mb-0">
                <p className="text-xs font-semibold uppercase tracking-[.15em] tabular-nums text-[#66766e]">
                  {String(index + 1).padStart(2, "0")}
                </p>
                <h2 className="mt-2.5 font-display text-3xl leading-tight tracking-[-.035em] text-[#202b28]">
                  {section.heading}
                </h2>
                <p className="mt-4 text-base leading-8 text-[#384942]">{section.body}</p>
                {section.bullets && (
                  <ul className="mt-4 list-disc space-y-2 pl-6 text-base leading-7 text-[#384942]">
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}
                {section.image && (
                  <figure className="mt-6">
                    <img
                      src={section.image}
                      alt={section.imageAlt || section.heading}
                      loading="lazy"
                      className="aspect-[16/9] w-full rounded-md object-cover"
                    />
                    {section.imageAlt && (
                      <figcaption className="mt-2 text-xs leading-5 text-[#66766e]">{section.imageAlt}</figcaption>
                    )}
                  </figure>
                )}
              </section>
            ))}

            {(story.sources?.length ?? 0) > 0 && (
              <section className="mt-14 border-t border-[#202b28]/14 pt-7">
                <h2 className="font-display text-2xl text-[#202b28]">Official sources and current information</h2>
                <p className="mt-2 text-sm leading-6 text-[#52645b]">
                  Use these operator and destination sources to confirm timetables, fares and ticket conditions for your date.
                </p>
                <ul className="mt-4 space-y-3 text-sm">
                  {(story.sources ?? []).map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#17312b] underline decoration-[#17312b]/35 underline-offset-4 hover:decoration-[#17312b]"
                      >
                        {source.label} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {relatedStory && (
              <aside className="mt-12 rounded-r-md border-l-2 border-[#17312b] bg-[#fdfcf9] p-6">
                <p className="atlas-label">Continue reading</p>
                <h2 className="mt-2 font-display text-2xl text-[#202b28]">{relatedStory.title}</h2>
                <p className="mt-2 text-sm leading-6 text-[#52645b]">{relatedStory.summary}</p>
                <Link
                  href={`/blog/${relatedStory.slug}`}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#17312b] hover:underline underline-offset-4"
                >
                  Read next guide <ArrowRight className="h-4 w-4" />
                </Link>
              </aside>
            )}

            <div className="mt-12 border-t border-[#202b28]/14 pt-7">
              <p className="text-sm leading-6 text-[#52645b]">
                Check current schedules, fares and ticket conditions directly with the relevant transport operator before booking.
              </p>
              <Link
                href="/planner"
                className="mt-5 inline-flex min-h-11 items-center justify-center gap-2.5 rounded-md bg-[#17312b] px-6 text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#21423a]"
              >
                Plan this journey <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </article>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

