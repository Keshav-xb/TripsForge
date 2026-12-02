import { ArrowUpRight, Mail } from "lucide-react";
import { Link } from "wouter";
import { BrandMark } from "./SiteHeader";

const linkClass =
  "inline-flex min-h-9 items-center text-sm text-[#c4d3cc] transition-colors hover:text-[#ffb34b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffb34b]";

export default function SiteFooter() {
  return (
    <footer className="bg-[#0d2c28] px-5 pb-7 pt-12 text-[#e9efe7] sm:px-8 sm:pt-16 lg:px-10 lg:pt-20">
      <div className="mx-auto max-w-[1320px]">
        <div className="grid gap-10 border-b border-white/12 pb-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pb-14">
          <div>
            <Link href="/" className="inline-flex items-center gap-2" aria-label="TripsForge home">
              <BrandMark />
              <span className="brand-wordmark text-2xl text-[#f3f5ef]">TripsForge</span>
            </Link>
            <p className="mt-5 max-w-md text-base leading-7 text-[#bfd1c8]">
              Thoughtful trip planning, from the first place on your list to the journey between each stop.
            </p>
            <Link
              href="/planner"
              className="mt-6 inline-flex min-h-11 items-center gap-2 bg-[#ffb34b] px-4 text-sm font-bold text-[#123a35] transition-colors hover:bg-[#ffc56f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white"
            >
              Start planning <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-3">
            <div>
              <p className="atlas-label text-[#89a89e]">Discover</p>
              <nav aria-label="Discover" className="mt-3 grid gap-1">
                <Link href="/routes" className={linkClass}>Routes</Link>
                <Link href="/explore" className={linkClass}>Destinations</Link>
              </nav>
            </div>
            <div>
              <p className="atlas-label text-[#89a89e]">Your trip</p>
              <nav aria-label="Trip planning" className="mt-3 grid gap-1">
                <Link href="/planner" className={linkClass}>Trip planner</Link>
                <Link href="/itinerary" className={linkClass}>My itinerary</Link>
                <Link href="/trips" className={linkClass}>Saved trips</Link>
              </nav>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="atlas-label text-[#89a89e]">TripsForge</p>
              <nav aria-label="Company" className="mt-3 grid gap-1">
                <Link href="/blog" className={linkClass}>Journal</Link>
                <a href="mailto:contact@tripsforge.com" className={linkClass}>Contact us</a>
              </nav>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#e9efe7]">Have a question or a trip in mind?</p>
            <a
              href="mailto:contact@tripsforge.com"
              className="mt-2 inline-flex min-h-9 items-center gap-2 text-sm text-[#ffb34b] transition-colors hover:text-[#ffd18a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffb34b]"
            >
              <Mail className="h-4 w-4" /> contact@tripsforge.com
            </a>
          </div>
          <Link href="/blog" className="inline-flex min-h-10 items-center gap-2 self-start text-sm font-semibold text-[#c4d3cc] transition-colors hover:text-white sm:self-auto">
            Read the Journal <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/12 pt-5 text-xs leading-5 text-[#89a89e] sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} TripsForge. Made for the journey.</span>
          <span>Some route details and estimates may be illustrative.</span>
        </div>
      </div>
    </footer>
  );
}
