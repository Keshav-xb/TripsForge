import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import { setPageSEO } from "@/lib/seo";
import { useAuth } from "@/_core/hooks/useAuth";
import { BrandMark } from "@/components/SiteHeader";
import { userFacingError } from "@/lib/userFacingError";

const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

function SigningOutOverlay() {
  return <div role="status" aria-live="polite" className="fixed inset-0 z-[100] grid place-items-center bg-[#0d2c28]/35 px-5 backdrop-blur-sm animate-[signout-fade-in_180ms_ease-out]">
    <div className="w-full max-w-xs rounded-2xl border border-[#123a35]/10 bg-[#fffdf8] px-7 py-8 text-center shadow-[0_24px_80px_rgba(13,44,40,.22)]">
      <p className="font-display text-2xl text-[#123a35]">Signing out</p>
      <p className="mt-2 text-sm text-[#71877f]">Closing your TripsForge session</p>
      <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-[#e7e2d7]"><div className="h-full w-1/3 rounded-full bg-[#e6651b] animate-[signout-progress_520ms_ease-in-out_forwards]" /></div>
    </div>
    <style>{`@keyframes signout-fade-in{from{opacity:0}to{opacity:1}}@keyframes signout-progress{from{transform:translateX(-110%)}to{transform:translateX(310%)}}`}</style>
  </div>;
}

const destinations = [
  { title: "My trips", description: "Open your saved travel archive.", href: "/trips" },
  { title: "My itinerary", description: "Continue shaping your day-by-day plan.", href: "/itinerary" },
  { title: "Transportation", description: "Review transport options saved to your journey.", href: "/transportation" },
  { title: "Change password", description: "Update the password for this account.", href: "/account?mode=reset" },
];

export default function MyAccount() {
  useEffect(() => setPageSEO({ title: "My account | TripsForge", description: "Manage your TripsForge account and travel plans.", path: "/my-account", indexable: false }), []);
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

  if (auth.loading || !auth.isAuthenticated) return <main className="grid min-h-screen place-items-center bg-[#f7f2e7] px-5 text-sm text-[#617b74]">Loading account…</main>;

  return <>{signingOut && <SigningOutOverlay />}<div className="min-h-screen bg-[#f7f2e7] px-4 py-6 text-[#123a35] sm:px-6">
    <header className="mx-auto flex max-w-5xl items-center justify-between gap-4">
      <Link href="/" aria-label="TripsForge home" className="flex items-center gap-2.5"><BrandMark /><span className="brand-wordmark">TripsForge</span></Link>
      <Link href="/" className="text-sm font-semibold text-[#55716a] hover:text-[#e6651b]">Back to TripsForge</Link>
    </header>

    <main className="mx-auto mt-8 max-w-3xl overflow-hidden rounded-3xl border border-[#123a35]/10 bg-[#fffdf8] sm:mt-12">
      <section className="border-b border-[#123a35]/10 p-6 sm:p-9">
        <p className="atlas-label text-[#e6651b]">My account</p>
        <h1 className="mt-3 font-display text-4xl tracking-[-.06em] sm:text-5xl">Account overview</h1>
        <p className="mt-3 text-sm leading-6 text-[#617b74]">Your profile and travel plans, together.</p>
        <div className="mt-6 rounded-2xl bg-[#f7f2e7] p-5">
          <p className="font-semibold">{auth.user?.name || "TripsForge traveller"}</p>
          <p className="mt-1 break-all text-sm text-[#617b74]">{auth.user?.email}</p>
        </div>
      </section>

      <section className="p-4 sm:p-6">
        <div className="divide-y divide-[#123a35]/10">
          {destinations.map(item => <Link key={item.href} href={item.href} className="flex items-center justify-between gap-5 rounded-xl px-3 py-5 transition-colors hover:bg-[#f7f2e7]">
            <span><span className="block font-semibold">{item.title}</span><span className="mt-1 block text-sm leading-5 text-[#71877f]">{item.description}</span></span>
            <span aria-hidden="true" className="shrink-0 text-lg text-[#71877f]">→</span>
          </Link>)}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#123a35]/10 pt-5">
          <button type="button" onClick={() => void signOut()} disabled={signingOut} className="text-sm font-semibold text-[#71877f] hover:text-[#e6651b]">Sign out</button>
          <Link href="/planner" className="rounded-full bg-[#123a35] px-5 py-3 text-sm font-bold text-white hover:bg-[#1d514a]">Plan a trip</Link>
        </div>
      </section>
      <footer className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[#123a35]/10 bg-[#f7f2e7] px-6 py-4 text-xs font-medium text-[#71877f]">
        <Link href="/privacy" className="hover:text-[#123a35]">Privacy Policy</Link>
        <Link href="/terms" className="hover:text-[#123a35]">Terms and Conditions</Link>
        <a href="mailto:contact@tripsforge.com" className="hover:text-[#123a35]">Contact</a>
      </footer>
    </main>
  </div></>;
}
