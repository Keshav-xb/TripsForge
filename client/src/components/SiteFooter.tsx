import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";

const linkClass =
  "inline-flex min-h-10 items-center text-[15px] leading-6 text-[#e0e7e2] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d5ded8]";

export default function SiteFooter() {
  const { isAuthenticated } = useAuth();
  const accountHref = isAuthenticated ? "/my-account" : "/account";

  return (
    <footer className="bg-[#0d2c28] px-5 pb-7 pt-12 text-[#e9efe7] sm:px-8 sm:pt-16 lg:px-10 lg:pt-20">
      <div className="mx-auto max-w-[1320px]">
        <div className="grid gap-10 border-b border-white/12 pb-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pb-14">
          <div>
            <Link href="/" className="inline-flex items-center gap-3" aria-label="TripsForge home">
              <img
                src="/assets/tripsforge-logo-192.png"
                alt="TripsForge"
                className="h-14 w-14 shrink-0 object-contain"
                width="56"
                height="56"
                decoding="async"
              />
              <span className="brand-wordmark text-[1.8rem] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,.18)]">
                TripsForge
              </span>
            </Link>
            <p className="mt-5 max-w-md text-base leading-7 text-[#bfd1c8]">
              Thoughtful trip planning, from the first place on your list to the journey between each stop.
            </p>
            <Link
              href="/planner"
              className="mt-7 inline-flex min-h-12 items-center rounded-md border border-[#d5ded8]/55 bg-[#e8ece7] px-5 text-sm font-bold text-[#203b34] transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white"
            >
              Start planning
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-3">
            <div>
              <p className="atlas-label text-[#c0cdc5]">Discover</p>
              <nav aria-label="Discover" className="mt-3 grid gap-1">
                <Link href="/routes" className={linkClass}>Routes</Link>
                <Link href="/explore" className={linkClass}>Destinations</Link>
                <Link href="/flights" className={linkClass}>Flights</Link>
                <Link href="/hotels" className={linkClass}>Hotels</Link>
              </nav>
            </div>
            <div>
              <p className="atlas-label text-[#89a89e]">Your trip</p>
              <nav aria-label="Trip planning" className="mt-3 grid gap-1">
                <Link href="/planner" className={linkClass}>Trip planner</Link>
                <Link href="/itinerary" className={linkClass}>My itinerary</Link>
                <Link href="/trips" className={linkClass}>Saved trips</Link>
                <Link href={accountHref} className={linkClass}>My account</Link>
              </nav>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="atlas-label text-[#89a89e]">TripsForge</p>
              <nav aria-label="Company and policies" className="mt-3 grid gap-1">
                <Link href="/blog" className={linkClass}>Journal</Link>
                <Link href="/about" className={linkClass}>About</Link>
                <Link href="/pricing" className={linkClass}>Pricing</Link>
                <Link href="/contact" className={linkClass}>Contact</Link>
                <Link href="/privacy" className={linkClass}>Privacy Policy</Link>
                <Link href="/terms" className={linkClass}>Terms and Conditions</Link>
              </nav>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#e9efe7]">Have a question or a trip in mind?</p>
            <a
              href="mailto:contact@tripsforge.com"
              className="mt-2 inline-flex min-h-9 items-center text-sm font-semibold text-[#e0e7e2] underline decoration-[#8fa59a] underline-offset-4 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              contact@tripsforge.com
            </a>
          </div>
          <Link
            href="/blog"
            className="inline-flex min-h-10 items-center self-start text-sm font-semibold text-[#e0e7e2] underline decoration-[#8fa59a] underline-offset-4 transition-colors hover:text-white sm:self-auto"
          >
            Read the Journal
          </Link>
        </div>
        <div className="border-t border-white/12 pt-5 text-xs leading-5 text-[#c0cdc5]">
          <span>© {new Date().getFullYear()} TripsForge. Made for the journey.</span>
        </div>
      </div>
    </footer>
  );
}
