import { useEffect, useState } from "react";
import { ArrowUpRight, CalendarDays, Hotel, MapPin, Search, Users } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";

type HotelOffer = { hotelId: string; name: string; address: string; image: string; rating: number | null; reviewScore: number | null; price: number | null; currency: string; roomName: string; boardType: string; refundable: boolean; rateId?: string; supplier: string };
type HotelSearchResponse = { status: string; hotels: HotelOffer[]; provider: string; retrievedAt?: string; checkin?: string; checkout?: string; currency?: string };
const today = new Date().toISOString().slice(0, 10);
const addDays = (date: string, days: number) => { const value = new Date(date + "T00:00:00"); value.setDate(value.getDate() + days); return value.toISOString().slice(0, 10); };

export default function Hotels() {
  useEffect(() => setPageSEO({ title: "Hotels | TripsForge", description: "Search live hotel availability and rates for your destination.", path: "/hotels", indexable: false }), []);
  const [cityName, setCityName] = useState("");
  const [countryCode, setCountryCode] = useState("IN");
  const [checkin, setCheckin] = useState(addDays(today, 14));
  const [checkout, setCheckout] = useState(addDays(today, 16));
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [currency, setCurrency] = useState("INR");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<HotelSearchResponse | null>(null);
  const nights = Math.max(1, Math.round((new Date(checkout + "T00:00:00").getTime() - new Date(checkin + "T00:00:00").getTime()) / 86400000));
  const search = async (event: React.FormEvent) => {
    event.preventDefault(); setError(""); setResult(null); setLoading(true);
    try {
      const query = new URLSearchParams({ input: JSON.stringify({ json: { cityName, countryCode, checkin, checkout, adults, children, currency, guestNationality: "IN" } }) });
      const response = await fetch(`/api/trpc/hotels.search?${query.toString()}`);
      const body = await response.json();
      const data = body.result?.data?.json as HotelSearchResponse | undefined;
      if (!response.ok || !data) throw new Error(body.error?.json?.message ?? "Hotel search could not be completed.");
      setResult(data);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Hotel search could not be completed.";
      setError(message === "HOTEL_PROVIDER_NOT_CONFIGURED" ? "Hotel search is not configured on this deployment yet." : message === "HOTEL_PROVIDER_AUTH_FAILED" ? "Nuitée rejected the API key. Check the NUTIEE_API_KEY environment variable." : message === "INVALID_HOTEL_DATES" ? "Choose a valid check-in and check-out date." : "Nuitée could not return hotel rates right now. Try again in a moment.");
    } finally { setLoading(false); }
  };
  const externalSearch = (hotel: HotelOffer) => {
    const query = [hotel.name, cityName, "hotel booking"].filter(Boolean).join(" ");
    window.open(`https://www.google.com/travel/search?q=${encodeURIComponent(query)}`, "_blank", "noopener,noreferrer");
  };
  return <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
    <SiteHeader />
    <main className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
      <header className="mb-9 max-w-3xl">
        <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#b65b2c]">TripsForge / Stays</p>
        <h1 className="mt-4 font-display text-4xl tracking-[-.045em] sm:text-6xl">Find a place to stay.</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-[#526a61]">Search live hotel rates for your destination and dates. Prices and availability come from Nuitée Connect, not estimates.</p>
      </header>
      <form onSubmit={search} className="grid gap-4 border-y border-[#123a35]/15 py-6 md:grid-cols-12 md:items-end">
        <label className="grid gap-2 text-xs font-bold md:col-span-4">Destination<input required minLength={2} maxLength={100} value={cityName} onChange={e=>setCityName(e.target.value)} placeholder="e.g. Manali" className="h-12 border-b border-[#123a35]/25 bg-transparent px-1 text-base font-medium outline-none focus:border-[#123a35]"/></label>
        <label className="grid gap-2 text-xs font-bold md:col-span-2">Country code<input required value={countryCode} maxLength={2} onChange={e=>setCountryCode(e.target.value.toUpperCase())} className="h-12 border-b border-[#123a35]/25 bg-transparent px-1 text-base font-medium uppercase outline-none focus:border-[#123a35]"/></label>
        <label className="grid gap-2 text-xs font-bold md:col-span-2">Check in<input required type="date" min={today} value={checkin} onChange={e=>{setCheckin(e.target.value); if(checkout<=e.target.value)setCheckout(addDays(e.target.value,1));}} className="h-12 border-b border-[#123a35]/25 bg-transparent px-1 text-sm outline-none"/></label>
        <label className="grid gap-2 text-xs font-bold md:col-span-2">Check out<input required type="date" min={addDays(checkin,1)} value={checkout} onChange={e=>setCheckout(e.target.value)} className="h-12 border-b border-[#123a35]/25 bg-transparent px-1 text-sm outline-none"/></label>
        <div className="grid grid-cols-3 gap-3 md:col-span-12 md:grid-cols-12">
          <label className="grid gap-2 text-xs font-bold md:col-span-2">Adults<input type="number" min="1" max="9" value={adults} onChange={e=>setAdults(Number(e.target.value))} className="h-11 border-b border-[#123a35]/25 bg-transparent px-1 text-sm"/></label>
          <label className="grid gap-2 text-xs font-bold md:col-span-2">Children<input type="number" min="0" max="6" value={children} onChange={e=>setChildren(Number(e.target.value))} className="h-11 border-b border-[#123a35]/25 bg-transparent px-1 text-sm"/></label>
          <label className="grid gap-2 text-xs font-bold md:col-span-2">Currency<select value={currency} onChange={e=>setCurrency(e.target.value)} className="h-11 border-b border-[#123a35]/25 bg-transparent px-1 text-sm"><option>INR</option><option>USD</option><option>EUR</option><option>GBP</option><option>AED</option></select></label>
          <div className="flex items-end md:col-span-6"><button disabled={loading} className="inline-flex h-12 w-full items-center justify-center gap-2 bg-[#123a35] px-6 text-sm font-bold text-white transition hover:bg-[#24584f] disabled:opacity-60 md:w-auto">{loading ? "Searching live rates…" : <><Search className="h-4 w-4"/> Search hotels</>}</button></div>
        </div>
      </form>
      {error && <p role="alert" className="mt-6 border-l-2 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {result && <section className="mt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#b65b2c]">Live inventory · {result.provider}</p><h2 className="mt-2 font-display text-3xl">{result.hotels.length ? `${result.hotels.length} stays found` : "No available stays returned"}</h2><p className="mt-2 text-sm text-[#637e76]">{cityName} · {checkin} to {checkout} · {nights} nights · {adults + children} guests</p></div><span className="text-xs text-[#637e76]">{result.retrievedAt ? new Date(result.retrievedAt).toLocaleTimeString() : ""}</span></div>
        {result.hotels.length === 0 ? <p className="border-y border-[#123a35]/15 py-8 text-sm text-[#637e76]">Nuitée returned no available rates for these dates and guests. Try nearby dates or another destination.</p> :
          <div className="divide-y divide-[#123a35]/15">{result.hotels.map((hotel,index)=><article key={hotel.hotelId || hotel.name+index} className="grid gap-4 py-6 sm:grid-cols-[180px_1fr_auto] sm:items-center">
            {hotel.image ? <img src={hotel.image} alt={hotel.name} loading="lazy" className="h-36 w-full object-cover sm:h-32 sm:w-44"/> : <div className="grid h-36 w-full place-items-center bg-[#e8e6dc] text-[#73847a] sm:h-32 sm:w-44"><Hotel className="h-8 w-8"/></div>}
            <div><h3 className="font-display text-xl">{hotel.name}</h3>{hotel.address && <p className="mt-1 flex items-start gap-1.5 text-xs text-[#637e76]"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0"/>{hotel.address}</p>}<div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#526a61]">{hotel.rating && <span>{hotel.rating} star property</span>}{hotel.roomName && <span>{hotel.roomName}</span>}{hotel.boardType && <span>{hotel.boardType}</span>}{hotel.refundable && <span>Refundable rate</span>}</div></div>
            <div className="sm:text-right">{hotel.price ? <><p className="text-xl font-bold tabular-nums">{new Intl.NumberFormat(undefined,{style:"currency",currency:hotel.currency,maximumFractionDigits:0}).format(hotel.price)}</p><p className="mt-1 text-xs text-[#637e76]">Total rate shown by provider</p></> : <p className="text-sm text-[#637e76]">Price not returned</p>}<button type="button" onClick={()=>externalSearch(hotel)} className="mt-3 inline-flex items-center gap-2 border-b border-[#123a35]/30 pb-1 text-xs font-bold hover:border-[#123a35]">Compare externally <ArrowUpRight className="h-3.5 w-3.5"/></button></div>
          </article>)}</div>}
        <p className="mt-5 text-xs leading-5 text-[#7a8981]">Rates are live search results, not a reservation. Final price and availability must be rechecked with the booking provider. “Compare externally” opens a separate hotel search and does not carry the selected rate.</p>
      </section>}
    </main>
    <SiteFooter/>
  </div>;
}
