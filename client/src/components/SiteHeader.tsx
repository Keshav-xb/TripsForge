import { Link, useLocation } from "wouter";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { userFacingError } from "@/lib/userFacingError";

const links = [
  { label: "Explore", href: "/explore" },
  { label: "Flights", href: "/flights" },
  { label: "Hotels", href: "/hotels" },
  { label: "Travel Guides", href: "/guides" },
  { label: "Routes", href: "/routes" },
  { label: "My Itinerary", href: "/itinerary" },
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
  return <div role="status" aria-live="polite" className="fixed inset-0 z-[100] grid place-items-center bg-[#17312b]/40 px-5 animate-[signout-fade-in_180ms_ease-out]">
    <div className="w-full max-w-xs rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] px-7 py-8 text-center shadow-[0_20px_60px_rgba(23,49,43,.18)]">
      <p className="font-display text-2xl text-[#17312b]">Signing out</p>
      <p className="mt-2 text-sm text-[#52645b]">Closing your TripsForge session</p>
      <div className="mt-6 h-1 overflow-hidden rounded-full bg-[#efeee8]">
        <div className="h-full w-1/3 rounded-full bg-[#17312b] animate-[signout-progress_520ms_ease-in-out_forwards]" />
      </div>
    </div>
    <style>{`@keyframes signout-fade-in{from{opacity:0}to{opacity:1}}@keyframes signout-progress{from{transform:translateX(-110%)}to{transform:translateX(310%)}}`}</style>
  </div>;
}

export function BrandMark() {
  return <img src="https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/Untitled%20design_20261224_094321_0000.png" alt="TripsForge" className="h-10 w-10 shrink-0 object-contain sm:h-11 sm:w-11" decoding="async" />;
}

export default function SiteHeader() {
  const [location, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [menuMounted, setMenuMounted] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { user, isAuthenticated, loading, logout } = useAuth();
  const closeMenus = () => { setOpen(false); setAccountOpen(false); };
  const isActiveLink = (href: string) => location === href || (href !== "/" && location.startsWith(`${href}/`));

  useEffect(() => {
    if (open) {
      setMenuMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setMenuMounted(false), 230);
    return () => window.clearTimeout(timer);
  }, [open]);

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
      await Promise.all([wait(480), Promise.race([logout(), wait(1200)])]);
    } catch (error) {
      toast.error(userFacingError(error, "We closed this session locally. Sign in again if needed."));
    } finally {
      setSigningOut(false);
      navigate("/");
    }
  };

  return <>{signingOut && <SigningOutOverlay />}<header className="sticky top-0 z-[1200] border-b border-[#202b28]/14 bg-[#faf9f6]">
    <div className="mx-auto flex w-full max-w-[1440px] min-w-0 items-center gap-3 px-4 py-3 sm:px-6 lg:gap-4 lg:px-7 xl:px-8">
      <Link href="/" aria-label="TripsForge home" onClick={closeMenus} className="flex shrink-0 items-center gap-2">
        <BrandMark /><span className="brand-wordmark whitespace-nowrap text-[#17312b]">TripsForge</span>
      </Link>
      <nav aria-label="Main navigation" className="hidden min-w-0 flex-1 items-center justify-center gap-4 lg:flex xl:gap-6">
        {links.map(link => {
          const active = isActiveLink(link.href);
          return <Link key={link.label} href={link.href} aria-current={active ? "page" : undefined} className={`shrink-0 whitespace-nowrap text-xs font-semibold transition-colors hover:text-[#17312b] xl:text-[13px] ${active ? "text-[#17312b] underline decoration-[#17312b] decoration-[1.5px] underline-offset-[6px]" : "text-[#4b5b53]"}`}>{link.label}</Link>;
        })}
      </nav>
      <div className="ml-auto hidden shrink-0 items-center gap-2 lg:flex">
        {!loading && (isAuthenticated ? <div className="relative">
          <button type="button" onClick={() => setAccountOpen(v => !v)} aria-haspopup="menu" aria-expanded={accountOpen} className="whitespace-nowrap rounded-md border border-[#202b28]/18 px-3 py-2 text-xs font-semibold text-[#202b28] transition hover:border-[#17312b] hover:text-[#17312b] xl:px-3.5">My account <span aria-hidden="true" className="ml-1">{accountOpen ? "−" : "+"}</span></button>
          {accountOpen && <div role="menu" className="absolute right-0 top-full mt-2 w-60 overflow-hidden rounded-lg border border-[#202b28]/14 bg-[#fdfcf9] p-1.5 shadow-[0_18px_45px_-20px_rgba(23,49,43,.28)]">
            <div className="border-b border-[#202b28]/10 px-3 py-2.5"><p className="truncate text-sm font-semibold text-[#17312b]">{user?.name || "Traveller"}</p><p className="mt-0.5 truncate text-xs text-[#66766e]">{user?.email}</p></div>
            {accountLinks.map(item => <Link key={item.href} href={item.href} onClick={closeMenus} role="menuitem" className="block rounded-md px-3 py-2 text-sm font-medium text-[#202b28] hover:bg-[#efeee8]">{item.label}</Link>)}
            <button type="button" onClick={() => void signOut()} role="menuitem" disabled={signingOut} className="mt-1 w-full border-t border-[#202b28]/10 px-3 py-2.5 text-left text-sm font-medium text-[#52645b] hover:bg-[#efeee8] hover:text-[#17312b]">Sign out</button>
          </div>}
        </div> : <Link href="/account" className="whitespace-nowrap rounded-md border border-[#202b28]/18 px-3.5 py-2 text-xs font-semibold text-[#202b28] transition hover:border-[#17312b] hover:text-[#17312b]">Sign in</Link>)}
        <Link href="/planner" className="whitespace-nowrap rounded-md bg-[#17312b] px-3.5 py-2 text-xs font-semibold text-[#faf9f6] transition hover:bg-[#21423a] xl:px-4">Plan a trip</Link>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
        {!loading && <Link href={isAuthenticated ? "/my-account" : "/account"} onClick={closeMenus} className="hidden rounded-md border border-[#202b28]/18 px-3 py-2 text-xs font-semibold text-[#202b28] hover:border-[#17312b] sm:inline-flex">{isAuthenticated ? "My account" : "Sign in"}</Link>}
        <button type="button" onClick={() => { setOpen(v => !v); setAccountOpen(false); }} className="inline-flex h-10 items-center rounded-md border border-[#202b28]/18 px-4 text-sm font-semibold text-[#17312b] transition-colors hover:border-[#17312b]" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
    </div>
  </header>
  {menuMounted && <>
    <button type="button" aria-label="Close navigation" onClick={closeMenus} tabIndex={open ? 0 : -1} className={`fixed inset-x-0 top-[64px] bottom-0 z-[1100] bg-[#123a35]/12 transition-opacity duration-150 ease-out motion-reduce:transition-none lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
    <div aria-hidden={!open} className={`fixed inset-x-0 top-[64px] bottom-0 z-[1110] overflow-y-auto overscroll-contain border-t border-[#173e3a]/10 bg-[#fffdf8] px-4 pb-[env(safe-area-inset-bottom)] pt-3 sm:px-6 lg:hidden transition-[transform,opacity] duration-150 ease-out motion-reduce:transition-none ${open ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0 pointer-events-none"}`}>
      <nav aria-label="Mobile navigation" className="mx-auto grid max-w-5xl gap-0.5">
        {links.map((link, index) => <Link onClick={closeMenus} key={link.label} href={link.href} tabIndex={open ? 0 : -1} style={{ transitionDelay: open ? `${index * 22}ms` : "0ms" }} className={`rounded-xl px-3 py-2.5 text-[15px] font-semibold text-[#123a35] transition-[background-color,opacity,transform] duration-150 hover:bg-[#f3eee3] motion-reduce:transition-none ${open ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}>{link.label}</Link>)}
        <div className="my-2 border-t border-[#173e3a]/10" />
        {isAuthenticated ? <>
          <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[.16em] text-[#8b9b91]">Your account</p>
          {accountLinks.map(item => <Link onClick={closeMenus} key={item.href} href={item.href} tabIndex={open ? 0 : -1} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#123a35] hover:bg-[#f3eee3]">{item.label}</Link>)}
          <button type="button" onClick={() => void signOut()} disabled={signingOut} tabIndex={open ? 0 : -1} className="rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#71877f] hover:bg-[#f3eee3]">Sign out</button>
        </> : <Link onClick={closeMenus} href="/account" tabIndex={open ? 0 : -1} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#123a35] hover:bg-[#f3eee3]">Sign in or create account</Link>}
        <Link onClick={closeMenus} href="/planner" tabIndex={open ? 0 : -1} className="mt-3 rounded-full bg-[#123a35] px-4 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:bg-[#1d514a]">Plan a trip</Link>
      </nav>
    </div>
  </>}
  </>;
}
