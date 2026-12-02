import { ChevronDown, LogOut, Menu, Plane, Sparkles, UserRound, X } from "lucide-react";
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
  { label: "My account", href: "/account" },
  { label: "My trips", href: "/trips" },
  { label: "My itinerary", href: "/itinerary" },
  { label: "Transportation", href: "/transportation" },
  { label: "Change password", href: "/account?mode=reset" },
];

export function BrandMark() {
  return <img src="https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/tripforge-mark-hightech-premium-768.png" alt="TripsForge compass mark" className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_4px_6px_rgba(18,58,53,.2)]" decoding="async" />;
}

export default function SiteHeader() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { user, isAuthenticated, loading, logout } = useAuth();

  const closeMenus = () => {
    setOpen(false);
    setAccountOpen(false);
  };

  const signOut = async () => {
    closeMenus();
    await logout();
  };

  return <header className="sticky top-0 z-40 border-b border-[#173e3a]/10 bg-[#fffdf8]/95 backdrop-blur-xl">
    <div className="mx-auto flex w-full max-w-[1440px] min-w-0 items-center gap-3 px-4 py-3 sm:px-6 lg:px-8 xl:gap-5">
      <Link href="/" aria-label="TripsForge home" onClick={closeMenus} className="flex shrink-0 items-center gap-2.5">
        <BrandMark />
        <span className="brand-wordmark whitespace-nowrap text-[#123a35]">TripsForge</span>
      </Link>

      <nav aria-label="Main navigation" className="hidden min-w-0 flex-1 items-center justify-center gap-4 xl:flex 2xl:gap-6">
        {links.map((link) => <Link key={link.label} href={link.href} className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold transition-colors hover:text-[#e65d16] ${location === link.href ? "text-[#e65d16]" : "text-[#355752]"}`}>
          {link.label === "Flights" && <Plane className="h-3.5 w-3.5" />}
          {link.label}
        </Link>)}
      </nav>

      <div className="ml-auto hidden shrink-0 items-center gap-2 xl:flex">
        {!loading && (isAuthenticated ? (
          <div className="relative">
            <button type="button" onClick={() => setAccountOpen((value) => !value)} aria-haspopup="menu" aria-expanded={accountOpen} className="inline-flex max-w-[170px] items-center gap-2 rounded-full border border-[#173e3a]/15 bg-white px-3.5 py-2.5 text-sm font-bold text-[#355752] transition hover:border-[#e6651b] hover:text-[#e6651b]">
              <UserRound className="h-4 w-4 shrink-0" />
              <span className="truncate">{user?.name?.split(" ")[0] || "My account"}</span>
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${accountOpen ? "rotate-180" : ""}`} />
            </button>
            {accountOpen && <div role="menu" className="absolute right-0 top-full mt-3 w-64 overflow-hidden rounded-2xl border border-[#173e3a]/10 bg-[#fffdf8] p-2 shadow-[0_20px_55px_-24px_rgba(18,58,53,.35)]">
              <div className="border-b border-[#173e3a]/10 px-3 py-3">
                <p className="truncate text-sm font-bold text-[#123a35]">{user?.name || "Traveller"}</p>
                <p className="mt-1 truncate text-xs text-[#71877f]">{user?.email}</p>
              </div>
              {accountLinks.map((item) => <Link key={item.href} href={item.href} onClick={closeMenus} role="menuitem" className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-[#355752] transition-colors hover:bg-[#f3eee3] hover:text-[#e6651b]">{item.label}</Link>)}
              <button type="button" onClick={() => void signOut()} role="menuitem" className="mt-1 flex w-full items-center gap-2 rounded-xl border-t border-[#173e3a]/10 px-3 py-3 text-left text-sm font-semibold text-[#71877f] transition-colors hover:text-[#e6651b]">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>}
          </div>
        ) : <Link href="/account" className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#173e3a]/15 px-4 py-2.5 text-sm font-bold text-[#355752] transition-colors hover:border-[#e6651b] hover:text-[#e6651b]">Sign in</Link>)}
        <Link href="/planner" className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#123a35] px-4 py-2.5 text-sm font-bold text-white transition-all hover:bg-[#1d514a] active:scale-[.97] 2xl:px-5">
          <Sparkles className="h-4 w-4 text-[#ffb34b]" /> Plan a trip
        </Link>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2 xl:hidden">
        {!loading && (isAuthenticated ? <Link href="/account" onClick={closeMenus} aria-label="My account" className="hidden h-10 items-center gap-2 rounded-full border border-[#173e3a]/15 px-3 text-sm font-bold text-[#355752] transition-colors hover:border-[#e6651b] hover:text-[#e6651b] sm:inline-flex"><UserRound className="h-4 w-4" /><span className="max-w-24 truncate">{user?.name?.split(" ")[0] || "Account"}</span></Link> : <Link href="/account" onClick={closeMenus} className="hidden rounded-full border border-[#173e3a]/15 px-3 py-2.5 text-sm font-bold text-[#355752] sm:inline-flex">Sign in</Link>)}
        <button type="button" onClick={() => { setOpen((value) => !value); setAccountOpen(false); }} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#173e3a]/15 text-[#123a35] transition-colors hover:border-[#e6651b]" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
    </div>

    {open && <div className="border-t border-[#173e3a]/10 bg-[#fffdf8] px-4 py-4 sm:px-6 xl:hidden">
      <nav aria-label="Mobile navigation" className="mx-auto grid max-w-5xl gap-1">
        {links.map((link) => <Link onClick={closeMenus} key={link.label} href={link.href} className="rounded-xl px-3 py-3 text-sm font-bold text-[#123a35] transition-colors hover:bg-[#f3eee3]">{link.label}</Link>)}
        {isAuthenticated ? <>
          <div className="my-2 border-t border-[#173e3a]/10" />
          {accountLinks.map((item) => <Link onClick={closeMenus} key={item.href} href={item.href} className="rounded-xl px-3 py-3 text-sm font-bold text-[#123a35] transition-colors hover:bg-[#f3eee3]">{item.label}</Link>)}
          <button type="button" onClick={() => void signOut()} className="flex items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-bold text-[#71877f] transition-colors hover:bg-[#f3eee3]"><LogOut className="h-4 w-4" /> Sign out</button>
        </> : <Link onClick={closeMenus} href="/account" className="rounded-xl px-3 py-3 text-sm font-bold text-[#123a35] transition-colors hover:bg-[#f3eee3]">Sign in or create account</Link>}
        <Link onClick={closeMenus} href="/planner" className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#123a35] px-4 py-3 text-sm font-bold text-white"><Sparkles className="h-4 w-4 text-[#ffb34b]" /> Plan a trip</Link>
      </nav>
    </div>}
  </header>;
}
