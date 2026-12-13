import { Link, useLocation } from "wouter";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { userFacingError } from "@/lib/userFacingError";
import { getPreferredCurrency, setPreferredCurrency, type SupportedCurrency } from "@/lib/currency";

const links = [
  { label: "Explore", href: "/explore" },
  { label: "Guides", href: "/guides" },
  { label: "Routes", href: "/routes" },
  { label: "My itinerary", href: "/itinerary" },
];
const accountLinks = [
  { label: "My account", href: "/my-account" },
  { label: "My trips", href: "/trips" },
  { label: "My itinerary", href: "/itinerary" },
  { label: "Transportation", href: "/transportation" },
  { label: "Change password", href: "/account?mode=change" },
];

const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

function SigningOutOverlay() {
  return <div role="status" aria-live="polite" className="fixed inset-0 z-[100] grid place-items-center bg-[#0d2c28]/35 px-5 backdrop-blur-sm animate-[signout-fade-in_180ms_ease-out]">
    <div className="w-full max-w-xs rounded-2xl border border-[#123a35]/10 bg-[#fffdf8] px-7 py-8 text-center shadow-[0_24px_80px_rgba(13,44,40,.22)]">
      <p className="font-display text-2xl text-[#123a35]">Signing out</p>
      <p className="mt-2 text-sm text-[#71877f]">Closing your TripsForge session</p>
      <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-[#e7e2d7]">
        <div className="h-full w-1/3 rounded-full bg-[#e6651b] animate-[signout-progress_520ms_ease-in-out_forwards]" />
      </div>
    </div>
    <style>{`@keyframes signout-fade-in{from{opacity:0}to{opacity:1}}@keyframes signout-progress{from{transform:translateX(-110%)}to{transform:translateX(310%)}}`}</style>
  </div>;
}

export function BrandMark() {
  return <img src="https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/tripforge-mark-hightech-premium-768.png" alt="TripsForge" className="h-10 w-10 shrink-0 object-contain sm:h-11 sm:w-11" decoding="async" />;
}

export default function SiteHeader() {
  const [location, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [currency, setCurrency] = useState<SupportedCurrency>(() => getPreferredCurrency());
  useEffect(() => { const sync = (event: Event) => setCurrency((event as CustomEvent<SupportedCurrency>).detail || getPreferredCurrency()); window.addEventListener("tripsforge:currency-change", sync); return () => window.removeEventListener("tripsforge:currency-change", sync); }, []);
  const { user, isAuthenticated, loading, logout } = useAuth();
  const closeMenus = () => { setOpen(false); setAccountOpen(false); };

  // The header persists across client-side navigation. Always dismiss the
  // mobile drawer when the route changes so it cannot cover the next page.
  useEffect(() => {
    setOpen(false);
    setAccountOpen(false);
  }, [location]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const signOut = async () => {
    if (signingOut) return;
    closeMenus();
    setSigningOut(true);

    try {
      // Keep the visual transition short while the local session is cleared.
      await Promise.all([
        wait(480),
        Promise.race([logout(), wait(1200)]),
      ]);
    } catch (error) {
      // Always leave the account screen; sign-out errors must not strand the user.
      toast.error(userFacingError(error, "We closed this session locally. Sign in again if needed."));
    } finally {
      setSigningOut(false);
      navigate("/");
    }
  };

  return <>{signingOut && <SigningOutOverlay />}<header className="sticky top-0 z-[60] border-b border-[#173e3a]/10 bg-[#fffdf8]/95 backdrop-blur-xl">
    <div className="mx-auto flex w-full max-w-[1440px] min-w-0 items-center gap-3 px-4 py-3 sm:px-6 lg:gap-4 lg:px-7 xl:px-8">
      <Link href="/" aria-label="TripsForge home" onClick={closeMenus} className="flex shrink-0 items-center gap-2">
        <BrandMark /><span className="brand-wordmark whitespace-nowrap text-[#123a35]">TripsForge</span>
      </Link>

      <nav aria-label="Main navigation" className="hidden min-w-0 flex-1 items-center justify-center gap-3 lg:flex xl:gap-4">
        {links.map(link => <Link key={link.label} href={link.href} className={`shrink-0 whitespace-nowrap text-xs font-semibold transition-colors hover:text-[#e65d16] xl:text-[13px] ${location === link.href ? "text-[#e65d16]" : "text-[#355752]"}`}>{link.label}</Link>)}
      </nav>

      <div className="ml-auto hidden shrink-0 items-center gap-2 lg:flex">
        {location !== "/planner" && location !== "/journey" && <><label className="sr-only" htmlFor="site-currency">Display currency</label><select id="site-currency" aria-label="Display currency" value={currency} onChange={event => { const next = event.target.value as SupportedCurrency; setCurrency(next); setPreferredCurrency(next); }} className="h-9 rounded-full border border-[#173e3a]/15 bg-transparent px-2 text-[11px] font-bold text-[#355752]"><option value="INR">INR ₹</option><option value="USD">USD $</option><option value="EUR">EUR €</option><option value="GBP">GBP £</option><option value="JPY">JPY ¥</option><option value="NZD">NZD $</option><option value="AUD">AUD $</option><option value="CAD">CAD $</option><option value="CHF">CHF</option><option value="SGD">SGD $</option><option value="AED">AED د.إ</option></select></>}
        {!loading && (isAuthenticated ? <div className="relative">
          <button type="button" onClick={() => setAccountOpen(v => !v)} aria-haspopup="menu" aria-expanded={accountOpen} className="whitespace-nowrap rounded-full border border-[#173e3a]/15 px-3 py-2.5 text-xs font-bold text-[#355752] transition hover:border-[#e6651b] hover:text-[#e6651b] xl:px-3.5">My account <span aria-hidden="true" className="ml-1">{accountOpen ? "−" : "+"}</span></button>
          {accountOpen && <div role="menu" className="absolute right-0 top-full mt-3 w-60 overflow-hidden rounded-2xl border border-[#173e3a]/10 bg-[#fffdf8] p-2 shadow-[0_20px_55px_-24px_rgba(18,58,53,.35)]">
            <div className="border-b border-[#173e3a]/10 px-3 py-3"><p className="truncate text-sm font-bold text-[#123a35]">{user?.name || "Traveller"}</p><p className="mt-1 truncate text-xs text-[#71877f]">{user?.email}</p></div>
            {accountLinks.map(item => <Link key={item.href} href={item.href} onClick={closeMenus} role="menuitem" className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-[#355752] hover:bg-[#f3eee3] hover:text-[#e6651b]">{item.label}</Link>)}
            <button type="button" onClick={() => void signOut()} role="menuitem" disabled={signingOut} className="mt-1 w-full border-t border-[#173e3a]/10 px-3 py-3 text-left text-sm font-semibold text-[#71877f] hover:text-[#e6651b]">Sign out</button>
          </div>}
        </div> : <Link href="/account" className="whitespace-nowrap rounded-full border border-[#173e3a]/15 px-3.5 py-2.5 text-xs font-bold text-[#355752] hover:border-[#e6651b] hover:text-[#e6651b]">Sign in</Link>)}
        <Link href="/planner" className="whitespace-nowrap rounded-full bg-[#123a35] px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-[#1d514a] xl:px-4">Plan a trip</Link>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
        {!loading && <Link href={isAuthenticated ? "/my-account" : "/account"} onClick={closeMenus} className="hidden rounded-full border border-[#173e3a]/15 px-3 py-2.5 text-xs font-bold text-[#355752] hover:border-[#e6651b] sm:inline-flex">{isAuthenticated ? "My account" : "Sign in"}</Link>}
        <button type="button" onClick={() => { setOpen(v => !v); setAccountOpen(false); }} className="inline-flex h-10 items-center rounded-full border border-[#173e3a]/15 px-4 text-sm font-semibold text-[#123a35]" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
    </div>
  </header>
  {open && <>
    <button type="button" aria-label="Close navigation" onClick={closeMenus} className="fixed inset-x-0 top-[64px] bottom-0 z-[50] bg-[#123a35]/25 lg:hidden" />
    <div className="fixed inset-x-0 top-[64px] bottom-0 z-[55] overflow-y-auto overscroll-contain border-t border-[#173e3a]/10 bg-[#fffdf8] px-4 pb-[env(safe-area-inset-bottom)] pt-4 sm:px-6 lg:hidden">
      <nav aria-label="Mobile navigation" className="mx-auto grid max-w-5xl gap-1">
        {location !== "/planner" && location !== "/journey" && <><label className="px-3 pt-2 text-[11px] font-semibold uppercase tracking-wider text-[#71877f]" htmlFor="mobile-site-currency">Display currency</label><select id="mobile-site-currency" value={currency} onChange={event => { const next = event.target.value as SupportedCurrency; setCurrency(next); setPreferredCurrency(next); }} className="mx-3 mb-2 h-10 rounded-lg border border-[#173e3a]/15 bg-white px-3 text-sm font-bold text-[#355752]"><option value="INR">INR ₹</option><option value="USD">USD $</option><option value="EUR">EUR €</option><option value="GBP">GBP £</option><option value="JPY">JPY ¥</option><option value="NZD">NZD $</option><option value="AUD">AUD $</option><option value="CAD">CAD $</option><option value="CHF">CHF</option><option value="SGD">SGD $</option><option value="AED">AED د.إ</option></select></>}
        {links.map(link => <Link onClick={closeMenus} key={link.label} href={link.href} className="rounded-xl px-3 py-3 text-sm font-semibold text-[#123a35] hover:bg-[#f3eee3]">{link.label}</Link>)}
        <div className="my-2 border-t border-[#173e3a]/10" />
        {isAuthenticated ? <>
          <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[.16em] text-[#8b9b91]">Your account</p>
          {accountLinks.map(item => <Link onClick={closeMenus} key={item.href} href={item.href} className="rounded-xl px-3 py-3 text-sm font-semibold text-[#123a35] hover:bg-[#f3eee3]">{item.label}</Link>)}
          <button type="button" onClick={() => void signOut()} disabled={signingOut} className="rounded-xl px-3 py-3 text-left text-sm font-semibold text-[#71877f] hover:bg-[#f3eee3]">Sign out</button>
        </> : <Link onClick={closeMenus} href="/account" className="rounded-xl px-3 py-3 text-sm font-semibold text-[#123a35] hover:bg-[#f3eee3]">Sign in or create account</Link>}
        <Link onClick={closeMenus} href="/planner" className="mt-3 rounded-full bg-[#123a35] px-4 py-3.5 text-center text-sm font-semibold text-white">Plan a trip</Link>
      </nav>
    </div>
  </>}
  </>;
}
