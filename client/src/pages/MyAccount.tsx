import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  Bookmark,
  Compass,
  LockKeyhole,
  LogOut,
  MapPinned,
  Plus,
  Route,
  ShieldCheck,
} from "lucide-react";
import { setPageSEO } from "@/lib/seo";
import { useAuth } from "@/_core/hooks/useAuth";
import { BrandMark } from "@/components/SiteHeader";
import { userFacingError } from "@/lib/userFacingError";

const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

function SigningOutOverlay() {
  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-[100] grid place-items-center bg-[#142d29]/35 px-5 backdrop-blur-sm">
      <div className="w-full max-w-xs rounded-2xl bg-[#fffdf8] px-7 py-8 text-center shadow-2xl">
        <Compass className="mx-auto h-6 w-6 text-[#e6651b]" />
        <p className="mt-4 font-display text-2xl text-[#123a35]">Until next time.</p>
        <p className="mt-2 text-sm text-[#71877f]">Closing your TripsForge session</p>
        <div className="mt-6 h-1 overflow-hidden rounded-full bg-[#eee8dc]"><div className="h-full w-1/3 animate-[signout-progress_520ms_ease-in-out_forwards] bg-[#e6651b]" /></div>
      </div>
      <style>{`@keyframes signout-progress{from{transform:translateX(-110%)}to{transform:translateX(310%)}}`}</style>
    </div>
  );
}

const spaces = [
  { number: "01", title: "Saved journeys", description: "Places and routes you want to come back to.", href: "/trips", icon: Bookmark, action: "View saved" },
  { number: "02", title: "Itinerary studio", description: "Build the days, stops and details of your trip.", href: "/itinerary", icon: MapPinned, action: "Open studio" },
  { number: "03", title: "Transportation", description: "Keep your chosen flights, trains, buses and rides together.", href: "/transportation", icon: Route, action: "View transport" },
];

export default function MyAccount() {
  useEffect(() => setPageSEO({ title: "My account | TripsForge", description: "Your TripsForge travel dashboard and account settings.", path: "/my-account", indexable: false }), []);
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
    return <main className="grid min-h-screen place-items-center bg-[#f7f4ec] px-5 text-sm text-[#637d75]">Preparing your travel space…</main>;
  }

  const displayName = auth.user?.name?.trim() || "TripsForge traveller";
  const initials = displayName.split(/\\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "T";

  return (
    <>
      {signingOut && <SigningOutOverlay />}
      <div className="min-h-screen bg-[#f7f4ec] text-[#123a35]">
        <header className="border-b border-[#123a35]/10 bg-[#fffdf8]">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
            <Link href="/" aria-label="TripsForge home" className="flex items-center gap-2.5">
              <BrandMark />
              <span className="brand-wordmark text-[#123a35]">TripsForge</span>
            </Link>
            <Link href="/" className="inline-flex items-center gap-2 text-xs font-bold text-[#526d65] transition hover:text-[#e6651b]">
              Back to exploring <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-5 pb-12 pt-7 sm:px-8 sm:pt-10">
          <section className="relative overflow-hidden rounded-[1.6rem] bg-[#173f39] px-6 py-7 text-white sm:px-9 sm:py-9">
            <div className="relative z-10 max-w-2xl">
              <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#f2a16f]">YOUR TRIPSFORGE SPACE</p>
              <h1 className="mt-3 font-display text-[2.35rem] leading-[1.05] tracking-[-.045em] sm:text-5xl">Every journey starts<br className="hidden sm:block" /> with a place.</h1>
              <p className="mt-3 max-w-md text-sm leading-6 text-white/70">Your saved places, plans and transport choices, ready when you are.</p>
              <Link href="/planner" className="mt-6 inline-flex min-h-11 items-center gap-3 rounded-full bg-[#f18a4d] px-5 text-sm font-extrabold text-[#1b332e] transition hover:bg-[#ffad7e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                <Plus className="h-4 w-4" /> Plan a new journey <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute -right-10 bottom-[-5rem] hidden h-72 w-72 rounded-full border border-white/10 sm:block" />
            <div aria-hidden="true" className="pointer-events-none absolute right-10 top-8 hidden h-20 w-20 items-center justify-center rounded-full border border-white/15 text-[#f2a16f] sm:flex">
              <Compass className="h-8 w-8" strokeWidth={1.2} />
            </div>
          </section>

          <section className="mt-5 flex flex-col gap-4 rounded-2xl border border-[#123a35]/10 bg-[#fffdf8] p-4 shadow-[0_8px_28px_rgba(18,58,53,.04)] sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#f4e7d8] font-display text-xl text-[#b95c2d]">{initials}</div>
              <div className="min-w-0">
                <p className="truncate font-display text-xl leading-tight tracking-[-.025em]">{displayName}</p>
                <p className="mt-1 break-all text-xs text-[#71877f]">{auth.user?.email}</p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-[#123a35]/10 pt-3 sm:border-0 sm:pt-0">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#5d776e]"><span className="h-2 w-2 rounded-full bg-[#4f9b70]" /> Signed in</span>
              <button type="button" onClick={() => void signOut()} disabled={signingOut} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold text-[#7d8981] transition hover:bg-[#f8eee6] hover:text-[#b9542c] disabled:opacity-50">
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </div>
          </section>

          <section className="mt-10 sm:mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#123a35]/15 pb-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#d66c37]">YOUR TRAVEL</p>
                <h2 className="mt-2 font-display text-3xl tracking-[-.04em] sm:text-4xl">Pick up where you left off.</h2>
              </div>
              <span className="pb-1 text-xs text-[#89958c]">Your workspace</span>
            </div>

            <nav aria-label="Your travel workspace" className="mt-2 grid gap-3 md:grid-cols-3">
              {spaces.map(item => {
                const Icon = item.icon;
                return (
                  <Link key={item.href} href={item.href} className="group flex min-h-[188px] flex-col rounded-2xl border border-[#123a35]/10 bg-[#fffdf8] p-5 transition duration-200 hover:-translate-y-1 hover:border-[#d66c37]/40 hover:shadow-[0_16px_35px_rgba(18,58,53,.08)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e6651b] sm:p-6">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold tracking-[.16em] text-[#a0a99f]">{item.number}</span>
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f7eee4] text-[#c76536] transition group-hover:bg-[#f4dfcd]"><Icon className="h-5 w-5" strokeWidth={1.6} /></span>
                    </div>
                    <span className="mt-5 font-display text-[1.45rem] leading-tight tracking-[-.03em]">{item.title}</span>
                    <span className="mt-2 text-xs leading-5 text-[#71877f]">{item.description}</span>
                    <span className="mt-auto flex items-center gap-2 pt-5 text-xs font-extrabold text-[#b95c2d]">{item.action}<ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></span>
                  </Link>
                );
              })}
            </nav>
          </section>

          <section className="mt-10 grid gap-5 border-t border-[#123a35]/15 pt-6 sm:mt-12 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#d66c37]">ACCOUNT SETTINGS</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href="/account?mode=reset" className="inline-flex items-center gap-2 text-sm font-bold text-[#365b52] transition hover:text-[#d66c37]"><LockKeyhole className="h-4 w-4" /> Change password <ArrowRight className="h-3.5 w-3.5" /></Link>
                <span className="inline-flex items-center gap-2 text-xs text-[#829087]"><ShieldCheck className="h-4 w-4 text-[#6c9278]" /> Privacy and account controls</span>
              </div>
            </div>
            <div className="flex gap-5 text-xs text-[#829087]">
              <Link href="/privacy" className="transition hover:text-[#123a35]">Privacy</Link>
              <Link href="/terms" className="transition hover:text-[#123a35]">Terms</Link>
              <a href="mailto:contact@tripsforge.com" className="transition hover:text-[#123a35]">Contact</a>
            </div>
          </section>
          <footer className="mt-8 border-t border-[#123a35]/10 pt-5 text-[11px] text-[#9aa39a]">TripsForge · Make the journey yours.</footer>
        </main>
      </div>
    </>
  );
}
