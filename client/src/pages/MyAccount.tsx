import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import { ArrowRight, Bookmark, Compass, LockKeyhole, LogOut, MapPinned, Plus, Route, ShieldCheck, SlidersHorizontal, CircleHelp, UserRound } from "lucide-react";
import { setPageSEO } from "@/lib/seo";
import { useAuth } from "@/_core/hooks/useAuth";
import { BrandMark } from "@/components/SiteHeader";
import { userFacingError } from "@/lib/userFacingError";

const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

function SigningOutOverlay() {
  return <div role="status" aria-live="polite" className="fixed inset-0 z-[100] grid place-items-center bg-[#0d1d2b]/45 px-5 backdrop-blur-sm">
    <div className="w-full max-w-xs rounded-2xl bg-[#fffdf8] px-7 py-8 text-center shadow-2xl">
      <Compass className="mx-auto h-6 w-6 text-[#e87532]" />
      <p className="mt-4 font-display text-2xl text-[#132b40]">Until next time.</p>
      <p className="mt-2 text-sm text-[#718092]">Closing your TripsForge session</p>
      <div className="mt-6 h-1 overflow-hidden rounded-full bg-[#eee8dc]"><div className="h-full w-1/3 animate-[signout-progress_520ms_ease-in-out_forwards] bg-[#e87532]" /></div>
    </div>
    <style>{`@keyframes signout-progress{from{transform:translateX(-110%)}to{transform:translateX(310%)}}`}</style>
  </div>;
}

const spaces = [
  { title: "Saved journeys", description: "Revisit the places and routes you have saved.", href: "/trips", icon: Bookmark, image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=85", action: "Explore saved journeys" },
  { title: "Transportation", description: "Keep your selected flights, trains, buses and rides together.", href: "/transportation", icon: Route, image: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1000&q=85", action: "Open transportation" },
  { title: "Itinerary studio", description: "Shape your trip with stops, days and details.", href: "/itinerary", icon: MapPinned, image: "https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=1000&q=85", action: "Open itinerary studio" },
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

  if (auth.loading || !auth.isAuthenticated) return <main className="grid min-h-screen place-items-center bg-[#f6f3ed] px-5 text-sm text-[#637d75]">Preparing your travel space…</main>;

  const displayName = auth.user?.name?.trim() || "Traveller";
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "T";

  return <>
    {signingOut && <SigningOutOverlay />}
    <div className="min-h-screen bg-[#f6f3ed] text-[#142b40] lg:flex">
      <aside className="hidden w-[248px] shrink-0 flex-col bg-[#101e2d] px-5 py-7 text-white lg:flex">
        <Link href="/" aria-label="TripsForge home" className="flex items-center gap-3 px-2">
          <BrandMark /><span className="brand-wordmark text-white">TripsForge</span>
        </Link>
        <p className="mb-3 mt-14 px-3 text-[10px] font-extrabold uppercase tracking-[.2em] text-white/35">Your space</p>
        <nav aria-label="Account navigation" className="grid gap-1">
          <Link href="/my-account" className="flex items-center gap-3 rounded-xl border-l-2 border-[#ed873d] bg-white/10 px-3 py-3 text-sm font-bold"><UserRound className="h-4 w-4" /> My account</Link>
          <Link href="/trips" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/75 transition hover:bg-white/10 hover:text-white"><Bookmark className="h-4 w-4" /> Saved journeys</Link>
          <Link href="/transportation" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/75 transition hover:bg-white/10 hover:text-white"><Route className="h-4 w-4" /> Transportation</Link>
          <Link href="/itinerary" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/75 transition hover:bg-white/10 hover:text-white"><MapPinned className="h-4 w-4" /> Itinerary studio</Link>
        </nav>
        <div className="my-6 border-t border-white/10" />
        <p className="mb-3 px-3 text-[10px] font-extrabold uppercase tracking-[.2em] text-white/35">Account</p>
        <nav className="grid gap-1">
          <Link href="/account?mode=reset" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/75 transition hover:bg-white/10 hover:text-white"><ShieldCheck className="h-4 w-4" /> Security</Link>
          <Link href="/account?mode=reset" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/75 transition hover:bg-white/10 hover:text-white"><SlidersHorizontal className="h-4 w-4" /> Preferences</Link>
          <a href="mailto:contact@tripsforge.com" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/75 transition hover:bg-white/10 hover:text-white"><CircleHelp className="h-4 w-4" /> Help & support</a>
        </nav>
        <div className="mt-auto rounded-2xl border border-white/10 bg-white/[.04] p-4">
          <Compass className="h-5 w-5 text-[#f1a36b]" />
          <p className="mt-3 font-display text-lg">The world is wide.</p>
          <p className="mt-1 text-xs leading-5 text-white/55">Make your next journey count.</p>
          <Link href="/planner" className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#f1a36b]">Plan a trip <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="border-b border-[#142b40]/10 bg-[#fffdf9]">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 sm:px-8">
            <Link href="/" aria-label="TripsForge home" className="flex items-center gap-2.5 lg:hidden"><BrandMark /><span className="brand-wordmark text-[#142b40]">TripsForge</span></Link>
            <nav className="hidden items-center gap-8 text-xs font-bold text-[#526579] lg:flex">
              <Link href="/planner" className="transition hover:text-[#df7135]">Plan</Link><Link href="/explore" className="transition hover:text-[#df7135]">Explore</Link><Link href="/transportation" className="transition hover:text-[#df7135]">Transportation</Link><Link href="/blog" className="transition hover:text-[#df7135]">Journal</Link>
            </nav>
            <Link href="/" className="ml-auto inline-flex items-center gap-2 text-xs font-bold text-[#526579] transition hover:text-[#df7135]">Back to TripsForge <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] px-4 pb-12 pt-5 sm:px-7 sm:pt-7 lg:px-8">
          <section className="relative isolate flex min-h-[260px] items-center overflow-hidden rounded-[1.4rem] bg-[#172f42] px-6 py-8 text-white sm:min-h-[300px] sm:px-10 lg:px-12">
            <img src="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=2200&q=90" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#10283a]/95 via-[#10283a]/65 to-[#10283a]/10" />
            <div className="max-w-2xl">
              <p className="text-[10px] font-extrabold uppercase tracking-[.24em] text-[#ffc08d]">MY ACCOUNT</p>
              <h1 className="mt-3 font-display text-4xl leading-[1.08] tracking-[-.04em] sm:text-5xl">Welcome back,<br className="sm:hidden" /> <span className="text-[#ffc08d]">{displayName.split(" ")[0]}.</span></h1>
              <p className="mt-3 max-w-lg text-sm leading-6 text-white/85 sm:text-base">Manage your journeys, transportation and travel plans, all in one place.</p>
              <Link href="/planner" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#f4a36b] px-5 text-sm font-extrabold text-[#192d3e] transition hover:bg-[#ffc08d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"><Plus className="h-4 w-4" /> Plan a journey <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </section>

          <section className="relative z-10 -mt-5 mx-1 flex flex-col gap-4 rounded-2xl border border-[#142b40]/10 bg-[#fffdf9] p-4 shadow-[0_14px_38px_rgba(20,43,64,.10)] sm:mx-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#f4e5d7] font-display text-2xl text-[#b65d2e]">{initials}</div>
              <div className="min-w-0"><p className="truncate font-display text-xl leading-tight">{displayName}</p><p className="mt-1 break-all text-xs text-[#718092]">{auth.user?.email}</p><span className="mt-2 inline-flex items-center gap-2 text-[11px] font-semibold text-[#4e855c]"><span className="h-2 w-2 rounded-full bg-[#5a9c68]" /> Active account</span></div>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-[#142b40]/10 pt-3 sm:border-0 sm:pt-0">
              <Link href="/account?mode=reset" className="inline-flex items-center gap-2 rounded-full border border-[#d77a40] px-4 py-2.5 text-xs font-bold text-[#a9572b] transition hover:bg-[#fff2e8]"><LockKeyhole className="h-3.5 w-3.5" /> Account security</Link>
              <button type="button" onClick={() => void signOut()} disabled={signingOut} className="inline-flex items-center gap-2 rounded-full px-3 py-2.5 text-xs font-bold text-[#718092] transition hover:bg-[#f8eee6] hover:text-[#b9542c] disabled:opacity-50"><LogOut className="h-3.5 w-3.5" /> Sign out</button>
            </div>
          </section>

          <section className="mt-9 sm:mt-11">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#d66c37]">YOUR TRAVEL SPACE</p><h2 className="mt-2 font-display text-3xl tracking-[-.04em] sm:text-4xl">Make the most of the journey.</h2></div><p className="pb-1 text-xs text-[#7d8994]">Plan better · Travel smarter · Stay organized</p></div>
            <nav aria-label="Your travel workspace" className="grid gap-4 md:grid-cols-3">
              <Link href="/trips" className="group relative isolate flex min-h-[220px] flex-col justify-end overflow-hidden rounded-2xl bg-[#1b3944] p-5 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e87532] sm:min-h-[250px]">
                <img src="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=85" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-500 group-hover:scale-105" /><div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#09232d]/95 via-[#09232d]/25 to-transparent" />
                <span className="mb-auto grid h-11 w-11 place-items-center rounded-xl bg-[#102d37]/85 text-[#ffd19f]"><Bookmark className="h-5 w-5" /></span><span className="font-display text-2xl">Saved journeys</span><span className="mt-1 max-w-[18rem] text-xs leading-5 text-white/85">Revisit and continue the places and routes you have saved.</span><span className="mt-4 inline-flex items-center gap-2 text-xs font-extrabold text-[#ffd19f]">Explore saved journeys <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
              </Link>
              <Link href="/transportation" className="group relative isolate flex min-h-[220px] flex-col justify-end overflow-hidden rounded-2xl bg-[#513e4b] p-5 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e87532] sm:min-h-[250px]">
                <img src="https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1000&q=85" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-500 group-hover:scale-105" /><div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#281c2b]/95 via-[#281c2b]/25 to-transparent" />
                <span className="mb-auto grid h-11 w-11 place-items-center rounded-xl bg-[#30242e]/85 text-[#ffd19f]"><Route className="h-5 w-5" /></span><span className="font-display text-2xl">Transportation</span><span className="mt-1 max-w-[18rem] text-xs leading-5 text-white/85">Your selected flights, trains, buses and other travel options.</span><span className="mt-4 inline-flex items-center gap-2 text-xs font-extrabold text-[#ffd19f]">Open transportation <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
              </Link>
              <Link href="/itinerary" className="group relative isolate flex min-h-[220px] flex-col justify-end overflow-hidden rounded-2xl bg-[#4c5946] p-5 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e87532] sm:min-h-[250px]">
                <img src="https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=1000&q=85" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-500 group-hover:scale-105" /><div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#1e2b21]/95 via-[#1e2b21]/25 to-transparent" />
                <span className="mb-auto grid h-11 w-11 place-items-center rounded-xl bg-[#253426]/85 text-[#ffd19f]"><MapPinned className="h-5 w-5" /></span><span className="font-display text-2xl">Itinerary studio</span><span className="mt-1 max-w-[18rem] text-xs leading-5 text-white/85">Create, edit and organize the details of your trip.</span><span className="mt-4 inline-flex items-center gap-2 text-xs font-extrabold text-[#ffd19f]">Open itinerary studio <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
              </Link>
            </nav>
          </section>

          <section className="mt-8 grid gap-4 rounded-2xl border border-[#142b40]/10 bg-[#fffaf3] p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:px-7 sm:py-6">
            <div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#d66c37]">A WORLD OF POSSIBILITIES</p><h2 className="mt-2 font-display text-2xl tracking-[-.03em] sm:text-3xl">Keep exploring with TripsForge.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-[#718092]">Smarter planning. Connected transportation. More room for the experiences that matter.</p></div>
            <Link href="/explore" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#142b40] px-5 text-xs font-extrabold text-white transition hover:bg-[#24435c]">Discover destinations <ArrowRight className="h-4 w-4" /></Link>
          </section>

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#142b40]/10 pt-5 text-[11px] text-[#87939d]"><span>TripsForge · Make the journey yours.</span><div className="flex gap-5"><Link href="/privacy" className="hover:text-[#142b40]">Privacy</Link><Link href="/terms" className="hover:text-[#142b40]">Terms</Link><a href="mailto:contact@tripsforge.com" className="hover:text-[#142b40]">Contact</a></div></footer>
        </main>
      </div>
    </div>
  </>;
}
