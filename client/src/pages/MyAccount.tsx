import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bookmark,
  Compass,
  LockKeyhole,
  LogOut,
  Map,
  Plus,
  Route,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { setPageSEO } from "@/lib/seo";
import { useAuth } from "@/_core/hooks/useAuth";
import { BrandMark } from "@/components/SiteHeader";
import { userFacingError } from "@/lib/userFacingError";

const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

function SigningOutOverlay() {
  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-[100] grid place-items-center bg-[#0b2925]/55 px-5 backdrop-blur-md">
      <div className="w-full max-w-xs border border-white/10 bg-[#103b34] px-8 py-9 text-center text-[#fffaf0] shadow-2xl">
        <Compass className="mx-auto h-7 w-7 text-[#ed8a50]" strokeWidth={1.4} />
        <p className="mt-5 font-display text-2xl">Until next time.</p>
        <p className="mt-2 text-sm text-white/60">Closing your TripsForge session</p>
        <div className="mt-7 h-px overflow-hidden bg-white/15"><div className="h-full w-1/3 animate-[signout-progress_520ms_ease-in-out_forwards] bg-[#ed8a50]" /></div>
      </div>
      <style>{`@keyframes signout-progress{from{transform:translateX(-110%)}to{transform:translateX(310%)}}`}</style>
    </div>
  );
}

const spaces = [
  {
    index: "01",
    title: "Saved journeys",
    description: "Every route you've kept, in one place.",
    href: "/trips",
    icon: Bookmark,
  },
  {
    index: "02",
    title: "Itinerary studio",
    description: "Pick up where your day-by-day plan left off.",
    href: "/itinerary",
    icon: Map,
  },
  {
    index: "03",
    title: "Transportation",
    description: "Your selected flights, trains, buses and rides.",
    href: "/transportation",
    icon: Route,
  },
];

export default function MyAccount() {
  useEffect(() => setPageSEO({ title: "My account | TripsForge", description: "Your TripsForge profile and travel workspace.", path: "/my-account", indexable: false }), []);
  const [, navigate] = useLocation();
  const auth = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await wait(520);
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
    return <main className="grid min-h-screen place-items-center bg-[#f4f0e6] px-5 text-sm text-[#617b74]">Preparing your travel desk…</main>;
  }

  const displayName = auth.user?.name?.trim() || "TripsForge traveller";
  const initials = displayName.split(/\\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "T";

  return (
    <>
      {signingOut && <SigningOutOverlay />}
      <div className="min-h-screen overflow-hidden bg-[#f4f0e6] text-[#153b35]">
        <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-6 sm:px-8">
          <Link href="/" aria-label="TripsForge home" className="flex items-center gap-2.5">
            <BrandMark />
            <span className="brand-wordmark">TripsForge</span>
          </Link>
          <Link href="/" className="group inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#617b74] transition hover:text-[#d66c37]">
            Return to the journey <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </header>

        <main className="mx-auto max-w-6xl px-5 pb-16 pt-5 sm:px-8 sm:pt-10">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#153b35]/15 pb-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.28em] text-[#d66c37]">The traveller's desk · 01</p>
              <h1 className="mt-3 font-display text-5xl leading-none tracking-[-.065em] sm:text-6xl">Your account<span className="text-[#d66c37]">.</span></h1>
            </div>
            <p className="max-w-xs text-sm leading-6 text-[#71847b]">A quieter place to keep your details, revisit plans and prepare for what's next.</p>
          </div>

          <div className="grid gap-10 lg:grid-cols-[.82fr_1.18fr] lg:gap-16">
            <aside className="relative min-h-[390px] overflow-hidden bg-[#103b34] p-7 text-[#fffaf0] sm:p-9">
              <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/10" />
              <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 rounded-full border border-white/10" />
              <div aria-hidden="true" className="pointer-events-none absolute bottom-[-5rem] left-[-4rem] h-64 w-64 rounded-full border border-[#ed8a50]/25" />
              <div className="relative flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[.24em] text-white/55">Member folio</span>
                <Compass className="h-5 w-5 text-[#ed8a50]" strokeWidth={1.3} />
              </div>

              <div className="relative mt-12 flex items-center gap-4">
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full border border-[#ed8a50]/60 bg-[#ed8a50]/10 font-display text-2xl text-[#f2a477]">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-2xl tracking-[-.035em]">{displayName}</p>
                  <p className="mt-1 break-all text-xs text-white/55">{auth.user?.email}</p>
                </div>
              </div>

              <div className="relative mt-10 border-t border-white/15 pt-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-[.2em] text-white/45">Account status</span>
                  <span className="inline-flex items-center gap-2 text-xs text-[#b8d2bc]"><span className="h-1.5 w-1.5 rounded-full bg-[#9bc7a4]" /> Active session</span>
                </div>
                <div className="mt-5 flex items-center justify-between text-[10px] uppercase tracking-[.18em] text-white/40">
                  <span>TRIPSFORGE / TF-01</span>
                  <span>EST. FOR EXPLORERS</span>
                </div>
              </div>

              <div className="relative mt-9 flex items-end justify-between">
                <div>
                  <p className="font-display text-3xl tracking-[-.04em]">Go further.</p>
                  <p className="mt-1 text-xs text-white/50">The next chapter starts anywhere.</p>
                </div>
                <div aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-full border border-white/20 text-[#ed8a50]">
                  <ArrowDownRight className="h-5 w-5" strokeWidth={1.3} />
                </div>
              </div>
            </aside>

            <section className="min-w-0">
              <div className="flex items-center justify-between border-b border-[#153b35]/15 pb-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#d66c37]">Your workspace</p>
                  <h2 className="mt-2 font-display text-3xl tracking-[-.045em]">Where to next?</h2>
                </div>
                <span className="hidden text-xs text-[#8a9990] sm:block">03 destinations</span>
              </div>

              <nav aria-label="Your travel workspace" className="mt-1">
                {spaces.map(item => {
                  const Icon = item.icon;
                  return (
                    <Link key={item.href} href={item.href} className="group grid grid-cols-[2.5rem_2rem_minmax(0,1fr)_2rem] items-center gap-3 border-b border-[#153b35]/15 py-6 transition-colors hover:bg-[#ebe6da] sm:gap-4 sm:py-7">
                      <span className="self-start pt-1 text-[10px] tabular-nums text-[#a1a99f]">{item.index}</span>
                      <Icon className="h-5 w-5 text-[#d66c37] transition-transform group-hover:-translate-y-0.5" strokeWidth={1.5} />
                      <span className="min-w-0">
                        <span className="block font-display text-[1.45rem] tracking-[-.035em]">{item.title}</span>
                        <span className="mt-1 block text-xs leading-5 text-[#788980]">{item.description}</span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 justify-self-end text-[#829188] transition-all group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[#d66c37]" />
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-10">
                <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#d66c37]">Account & security</p>
                <div className="mt-4 grid gap-0 border-y border-[#153b35]/15 sm:grid-cols-2 sm:divide-x sm:divide-[#153b35]/15">
                  <Link href="/account?mode=reset" className="group flex items-center gap-3 py-5 pr-4 transition-colors hover:text-[#d66c37]">
                    <LockKeyhole className="h-4 w-4 text-[#829188]" strokeWidth={1.5} />
                    <span className="flex-1 text-sm font-semibold">Change password</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#9aa69e] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </Link>
                  <div className="flex items-center gap-3 border-t border-[#153b35]/15 py-5 sm:pl-5 sm:border-t-0">
                    <ShieldCheck className="h-4 w-4 text-[#829188]" strokeWidth={1.5} />
                    <span className="text-sm text-[#71847b]">Your account is protected</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
                <button type="button" onClick={() => void signOut()} disabled={signingOut} className="inline-flex items-center gap-2 text-xs font-semibold text-[#8b938b] transition hover:text-[#c65e36] disabled:opacity-50">
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </button>
                <Link href="/planner" className="group inline-flex items-center gap-3 bg-[#d96f3b] px-5 py-3 text-xs font-bold tracking-wide text-white transition hover:bg-[#bf5d30]">
                  <Plus className="h-4 w-4" /> Start a new journey <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </section>
          </div>

          <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-[#153b35]/15 pt-5 text-[11px] text-[#87958c]">
            <span>Made for the journeys worth remembering.</span>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Link href="/privacy" className="transition hover:text-[#153b35]">Privacy</Link>
              <Link href="/terms" className="transition hover:text-[#153b35]">Terms</Link>
              <a href="mailto:contact@tripsforge.com" className="transition hover:text-[#153b35]">Contact</a>
            </div>
          </footer>
        </main>
      </div>
    </>
  );
}
