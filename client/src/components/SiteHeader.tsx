import { Menu, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";

const links = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Explore", href: "/explore" },
  { label: "Flights", href: "/flights" },
  { label: "Explore routes", href: "/routes" },
  { label: "My itinerary", href: "/itinerary" },
];
const accountLinks = [
  { label: "My account", href: "/my-account" },
  { label: "My trips", href: "/trips" },
  { label: "My itinerary", href: "/itinerary" },
  { label: "Transportation", href: "/transportation" },
  { label: "Change password", href: "/account?mode=reset" },
];

export function BrandMark() {
  return <img src="https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/tripforge-mark-hightech-premium-768.png" alt="TripsForge" className="h-9 w-9 shrink-0 object-contain" decoding="async" />;
}

export default function SiteHeader() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { user, isAuthenticated, loading, logout } = useAuth();
  const closeMenus = () => { setOpen(false); setAccountOpen(false); };
  const signOut = async () => { closeMenus(); await logout(); };

  return <header className="sticky top-0 z-40 border-b border-[#173e3a]/10 bg-[#fffdf8]/95 backdrop-blur-xl">
    <div className="mx-auto flex w-full max-w-[1440px] min-w-0 items-center gap-3 px-4 py-3 sm:px-6 lg:gap-4 lg:px-7 xl:px-8">
      <Link href="/" aria-label="TripsForge home" onClick={closeMenus} className="flex shrink-0 items-center gap-2">
        <BrandMark /><span className="brand-wordmark whitespace-nowrap text-[#123a35]">TripsForge</span>
      </Link>

      <nav aria-label="Main navigation" className="hidden min-w-0 flex-1 items-center justify-center gap-3 lg:flex xl:gap-4">
        {links.map(link => <Link key={link.label} href={link.href} className={`shrink-0 whitespace-nowrap text-xs font-semibold transition-colors hover:text-[#e65d16] xl:text-[13px] ${location === link.href ? "text-[#e65d16]" : "text-[#355752]"}`}>{link.label}</Link>)}
      </nav>

      <div className="ml-auto hidden shrink-0 items-center gap-2 lg:flex">
        {!loading && (isAuthenticated ? <div className="relative">
          <button type="button" onClick={() => setAccountOpen(v => !v)} aria-haspopup="menu" aria-expanded={accountOpen} className="whitespace-nowrap rounded-full border border-[#173e3a]/15 px-3 py-2.5 text-xs font-bold text-[#355752] transition hover:border-[#e6651b] hover:text-[#e6651b] xl:px-3.5">My account <span aria-hidden="true" className="ml-1">{accountOpen ? "−" : "+"}</span></button>
          {accountOpen && <div role="menu" className="absolute right-0 top-full mt-3 w-60 overflow-hidden rounded-2xl border border-[#173e3a]/10 bg-[#fffdf8] p-2 shadow-[0_20px_55px_-24px_rgba(18,58,53,.35)]">
            <div className="border-b border-[#173e3a]/10 px-3 py-3"><p className="truncate text-sm font-bold text-[#123a35]">{user?.name || "Traveller"}</p><p className="mt-1 truncate text-xs text-[#71877f]">{user?.email}</p></div>
            {accountLinks.map(item => <Link key={item.href} href={item.href} onClick={closeMenus} role="menuitem" className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-[#355752] hover:bg-[#f3eee3] hover:text-[#e6651b]">{item.label}</Link>)}
            <button type="button" onClick={() => void signOut()} role="menuitem" className="mt-1 w-full border-t border-[#173e3a]/10 px-3 py-3 text-left text-sm font-semibold text-[#71877f] hover:text-[#e6651b]">Sign out</button>
          </div>}
        </div> : <Link href="/account" className="whitespace-nowrap rounded-full border border-[#173e3a]/15 px-3.5 py-2.5 text-xs font-bold text-[#355752] hover:border-[#e6651b] hover:text-[#e6651b]">Sign in</Link>)}
        <Link href="/planner" className="whitespace-nowrap rounded-full bg-[#123a35] px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-[#1d514a] xl:px-4">Plan a trip</Link>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
        {!loading && <Link href={isAuthenticated ? "/my-account" : "/account"} onClick={closeMenus} className="hidden rounded-full border border-[#173e3a]/15 px-3 py-2.5 text-xs font-bold text-[#355752] hover:border-[#e6651b] sm:inline-flex">{isAuthenticated ? "My account" : "Sign in"}</Link>}
        <button type="button" onClick={() => { setOpen(v => !v); setAccountOpen(false); }} className="inline-flex h-10 items-center gap-2 rounded-full border border-[#173e3a]/15 px-3 text-xs font-semibold text-[#123a35]" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open}>
          {open ? <><X className="h-4 w-4" /> Close</> : <><Menu className="h-4 w-4" /> Menu</>}
        </button>
      </div>
    </div>

    {open && <div className="border-t border-[#173e3a]/10 bg-[#fffdf8] px-4 py-4 sm:px-6 lg:hidden">
      <nav aria-label="Mobile navigation" className="mx-auto grid max-w-5xl gap-1">
        {links.map(link => <Link onClick={closeMenus} key={link.label} href={link.href} className="rounded-xl px-3 py-3 text-sm font-bold text-[#123a35] hover:bg-[#f3eee3]">{link.label}</Link>)}
        <div className="my-2 border-t border-[#173e3a]/10" />
        {isAuthenticated ? <>
          {accountLinks.map(item => <Link onClick={closeMenus} key={item.href} href={item.href} className="rounded-xl px-3 py-3 text-sm font-bold text-[#123a35] hover:bg-[#f3eee3]">{item.label}</Link>)}
          <button type="button" onClick={() => void signOut()} className="rounded-xl px-3 py-3 text-left text-sm font-bold text-[#71877f] hover:bg-[#f3eee3]">Sign out</button>
        </> : <Link onClick={closeMenus} href="/account" className="rounded-xl px-3 py-3 text-sm font-bold text-[#123a35] hover:bg-[#f3eee3]">Sign in or create account</Link>}
        <Link onClick={closeMenus} href="/planner" className="mt-2 rounded-full bg-[#123a35] px-4 py-3 text-center text-sm font-bold text-white">Plan a trip</Link>
      </nav>
    </div>}
  </header>;
}
