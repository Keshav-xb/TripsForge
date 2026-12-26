import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  Bookmark,
  CircleHelp,
  Compass,
  LockKeyhole,
  LogOut,
  MapPinned,
  Plus,
  Route,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { setPageSEO } from "@/lib/seo";
import { useAuth } from "@/_core/hooks/useAuth";
import { BrandMark } from "@/components/SiteHeader";
import { userFacingError } from "@/lib/userFacingError";

const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

function SigningOutOverlay() {
  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-[100] grid place-items-center bg-[#0c211d]/55 px-5 backdrop-blur-sm">
      <div className="w-full max-w-xs rounded-2xl bg-[#faf9f6] px-7 py-8 text-center shadow-2xl">
        <Compass className="mx-auto h-6 w-6 text-[#17312b]" />
        <p className="mt-4 font-display text-2xl text-[#17312b]">Until next time.</p>
        <p className="mt-2 text-sm text-[#52645b]">Closing your TripsForge session</p>
        <div className="mt-6 h-1 overflow-hidden rounded-full bg-[#e6ece8]">
          <div className="h-full w-1/3 animate-[signout-progress_520ms_ease-in-out_forwards] bg-[#17312b]" />
        </div>
      </div>
      <style>{`@keyframes signout-progress{from{transform:translateX(-110%)}to{transform:translateX(310%)}}`}</style>
    </div>
  );
}

export default function MyAccount() {
  useEffect(() => setPageSEO({
    title: "My account | TripsForge",
    description: "Your TripsForge travel dashboard and account settings.",
    path: "/my-account",
    indexable: false,
  }), []);
  const [, navigate] = useLocation();
  const auth = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await wait(420);
      await auth.logout();
      navigate("/");
    } catch (error) {
      setSigningOut(false);
      toast.error(userFacingError(error, "Could not sign out. Please try again."));
    }
  };

  useEffect(() => {
    if (!auth.loading && !auth.isAuthenticated) navigate("/account?next=/my-account");
  }, [auth.loading, auth.isAuthenticated, navigate]);

  if (auth.loading || !auth.isAuthenticated) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#faf9f6] px-5 text-sm text-[#52645b]">
        Loading your account…
      </main>
    );
  }

  const displayName = auth.user?.name?.trim() || "Traveller";
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "T";

  return (
    <>
      {signingOut && <SigningOutOverlay />}
      <div className="min-h-screen bg-[#faf9f6] text-[#202b28] lg:flex">
        <aside className="hidden w-[248px] shrink-0 flex-col bg-[#0c211d] px-5 py-7 text-[#faf9f6] lg:flex">
          <Link href="/" aria-label="TripsForge home" className="flex items-center gap-3 px-2">
            <BrandMark />
            <span className="brand-wordmark text-white">TripsForge</span>
          </Link>
          <p className="mb-2 mt-12 px-3 text-xs font-medium text-white/45">Workspace</p>
          <nav aria-label="Account navigation" className="grid gap-1">
            <Link href="/my-account" className="flex items-center gap-3 rounded-lg border-l-2 border-[#e6d5b8] bg-white/10 px-3 py-2.5 text-sm font-semibold">
              <UserRound className="h-4 w-4" /> My account
            </Link>
            <Link href="/trips" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/75 transition hover:bg-white/10 hover:text-white">
              <Bookmark className="h-4 w-4" /> Saved journeys
            </Link>
            <Link href="/transportation" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/75 transition hover:bg-white/10 hover:text-white">
              <Route className="h-4 w-4" /> Transportation
            </Link>
            <Link href="/itinerary" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/75 transition hover:bg-white/10 hover:text-white">
              <MapPinned className="h-4 w-4" /> Itinerary studio
            </Link>
          </nav>
          <div className="my-6 border-t border-white/12" />
          <p className="mb-2 px-3 text-xs font-medium text-white/45">Account</p>
          <nav className="grid gap-1">
            <Link href="/account?mode=change" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/75 transition hover:bg-white/10 hover:text-white">
              <ShieldCheck className="h-4 w-4" /> Security
            </Link>
            <Link href="/my-account" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/75 transition hover:bg-white/10 hover:text-white">
              <SlidersHorizontal className="h-4 w-4" /> Preferences
            </Link>
            <a href="mailto:contact@tripsforge.com" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/75 transition hover:bg-white/10 hover:text-white">
              <CircleHelp className="h-4 w-4" /> Help & support
            </a>
          </nav>
          <div className="mt-auto rounded-xl border border-white/12 bg-white/[.05] p-4">
            <p className="font-display text-lg text-white">Plan a new route</p>
            <p className="mt-1 text-xs leading-5 text-white/65">Start from scratch or pick up where you left off.</p>
            <Link href="/planner" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#e6d5b8] hover:text-white">
              Open planner <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="border-b border-[#202b28]/10 bg-[#fdfcf9]">
            <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 sm:px-8">
              <Link href="/" aria-label="TripsForge home" className="flex items-center gap-2.5 lg:hidden">
                <BrandMark />
                <span className="brand-wordmark text-[#17312b]">TripsForge</span>
              </Link>
              <nav className="hidden items-center gap-8 text-xs font-semibold text-[#52645b] lg:flex">
                <Link href="/planner" className="transition hover:text-[#17312b]">Plan</Link>
                <Link href="/explore" className="transition hover:text-[#17312b]">Explore</Link>
                <Link href="/transportation" className="transition hover:text-[#17312b]">Transportation</Link>
                <Link href="/blog" className="transition hover:text-[#17312b]">Journal</Link>
              </nav>
              <Link href="/" className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-[#52645b] transition hover:text-[#17312b]">
                Back to TripsForge <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </header>

          <main className="mx-auto max-w-[1500px] px-4 pb-12 pt-5 sm:px-7 sm:pt-7 lg:px-8">
            <section className="relative isolate flex min-h-[240px] items-center overflow-hidden rounded-2xl bg-[#17312b] px-6 py-8 text-white sm:min-h-[280px] sm:px-10 lg:px-12">
              <img
                src="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=2200&q=90"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0c211d]/92 via-[#0c211d]/68 to-[#0c211d]/18" />
              <div className="max-w-2xl">
                <h1 className="font-display text-4xl leading-[1.08] tracking-[-.04em] sm:text-5xl">
                  Welcome back, <span className="text-[#e6d5b8]">{displayName.split(" ")[0]}.</span>
                </h1>
                <p className="mt-3 max-w-lg text-sm leading-6 text-white/85 sm:text-base">
                  Manage your saved trips, transport legs, and day plans from one place.
                </p>
                <Link
                  href="/planner"
                  className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#e6d5b8] px-5 text-sm font-semibold text-[#17312b] transition hover:bg-[#f1e5cf] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <Plus className="h-4 w-4" /> Plan a journey <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </section>

            <section className="relative z-10 mx-1 -mt-5 flex flex-col gap-4 rounded-xl border border-[#202b28]/12 bg-[#fdfcf9] p-4 shadow-[0_14px_38px_rgba(23,49,43,.09)] sm:mx-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#e7efe9] font-display text-2xl text-[#17312b]">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-xl leading-tight text-[#17312b]">{displayName}</p>
                  <p className="mt-0.5 break-all text-xs text-[#66766e]">{auth.user?.email}</p>
                  <span className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2f5d47]">
                    <span className="h-2 w-2 rounded-full bg-[#3a7a5a]" /> Signed in
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-[#202b28]/10 pt-3 sm:border-0 sm:pt-0">
                <Link
                  href="/account?mode=change"
                  className="inline-flex items-center gap-2 rounded-full border border-[#202b28]/18 px-4 py-2 text-xs font-semibold text-[#17312b] transition hover:border-[#17312b] hover:bg-[#efeee8]"
                >
                  <LockKeyhole className="h-3.5 w-3.5" /> Account security
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  disabled={signingOut}
                  className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold text-[#52645b] transition hover:bg-[#f9ecea] hover:text-[#9f3a2b] disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </button>
              </div>
            </section>

            <section className="mt-10">
              <div className="mb-5">
                <h2 className="font-display text-3xl tracking-[-.04em] text-[#17312b] sm:text-4xl">
                  Your trips & tools
                </h2>
              </div>
              <nav aria-label="Your travel workspace" className="grid gap-4 md:grid-cols-3">
                <Link
                  href="/trips"
                  className="group relative isolate flex min-h-[220px] flex-col justify-end overflow-hidden rounded-2xl bg-[#17312b] p-5 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17312b] sm:min-h-[250px]"
                >
                  <img
                    src="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=85"
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0c211d]/95 via-[#0c211d]/30 to-transparent" />
                  <span className="mb-auto grid h-10 w-10 place-items-center rounded-xl bg-[#0c211d]/80 text-[#e6d5b8]">
                    <Bookmark className="h-5 w-5" />
                  </span>
                  <span className="font-display text-2xl">Saved journeys</span>
                  <span className="mt-1 max-w-[18rem] text-xs leading-5 text-white/85">
                    Revisit and continue the places and routes you have saved.
                  </span>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#e6d5b8]">
                    Open saved journeys <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>

                <Link
                  href="/transportation"
                  className="group relative isolate flex min-h-[220px] flex-col justify-end overflow-hidden rounded-2xl bg-[#273835] p-5 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17312b] sm:min-h-[250px]"
                >
                  <img
                    src="https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1000&q=85"
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#132220]/95 via-[#132220]/30 to-transparent" />
                  <span className="mb-auto grid h-10 w-10 place-items-center rounded-xl bg-[#132220]/80 text-[#e6d5b8]">
                    <Route className="h-5 w-5" />
                  </span>
                  <span className="font-display text-2xl">Transportation</span>
                  <span className="mt-1 max-w-[18rem] text-xs leading-5 text-white/85">
                    Compare flights, trains, buses, and saved route legs.
                  </span>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#e6d5b8]">
                    Open transportation <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>

                <Link
                  href="/itinerary"
                  className="group relative isolate flex min-h-[220px] flex-col justify-end overflow-hidden rounded-2xl bg-[#314138] p-5 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17312b] sm:min-h-[250px]"
                >
                  <img
                    src="https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=1000&q=85"
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#1a2820]/95 via-[#1a2820]/30 to-transparent" />
                  <span className="mb-auto grid h-10 w-10 place-items-center rounded-xl bg-[#1a2820]/80 text-[#e6d5b8]">
                    <MapPinned className="h-5 w-5" />
                  </span>
                  <span className="font-display text-2xl">Itinerary studio</span>
                  <span className="mt-1 max-w-[18rem] text-xs leading-5 text-white/85">
                    Edit daily stops, view route maps, and track your trip budget.
                  </span>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#e6d5b8]">
                    Open itinerary studio <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </nav>
            </section>

            <section className="mt-8 grid gap-4 rounded-xl border border-[#202b28]/12 bg-[#fdfcf9] p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:px-7 sm:py-6">
              <div>
                <h2 className="font-display text-2xl tracking-[-.03em] text-[#17312b]">Browse destination guides</h2>
                <p className="mt-1 max-w-xl text-sm leading-6 text-[#52645b]">
                  Look up ideas, seasonal timing, and suggested routes for your next trip.
                </p>
              </div>
              <Link
                href="/explore"
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[#17312b] px-5 text-xs font-semibold text-[#faf9f6] transition hover:bg-[#24483f]"
              >
                Explore destinations <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </section>

            <footer className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#202b28]/10 pt-5 text-[11px] text-[#66766e]">
              <span>TripsForge</span>
              <div className="flex gap-5">
                <Link href="/privacy" className="hover:text-[#17312b]">Privacy</Link>
                <Link href="/terms" className="hover:text-[#17312b]">Terms</Link>
                <a href="mailto:contact@tripsforge.com" className="hover:text-[#17312b]">Contact</a>
              </div>
            </footer>
          </main>
        </div>
      </div>
    </>
  );
}
