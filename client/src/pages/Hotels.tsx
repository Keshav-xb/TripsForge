import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, Check, ChevronDown, Hotel, MapPin, Minus, Plus, Search, SlidersHorizontal, Star } from "lucide-react";
import { useLocation } from "wouter";
import SiteHeader from "@/components/SiteHeader";
import LocationSearch from "@/components/LocationSearch";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";

type HotelOffer = { hotelId: string; name: string; address: string; image: string; rating: number | null; reviewScore: number | null; price: number | null; currency: string; roomName: string; boardType: string; refundable: boolean; rateId?: string; supplier: string };
type HotelSearchResponse = { status: string; hotels: HotelOffer[]; provider: string; retrievedAt?: string; checkin?: string; checkout?: string; currency?: string };
const today = new Date().toISOString().slice(0, 10);
const addDays = (date: string, days: number) => { const value = new Date(date + "T00:00:00"); value.setDate(value.getDate() + days); return value.toISOString().slice(0, 10); };
const countryCodes: Record<string,string> = { "india":"IN", "united states":"US", "usa":"US", "united kingdom":"GB", "uk":"GB", "united arab emirates":"AE", "france":"FR", "italy":"IT", "spain":"ES", "thailand":"TH", "japan":"JP", "singapore":"SG", "indonesia":"ID", "australia":"AU", "canada":"CA", "germany":"DE", "switzerland":"CH", "nepal":"NP", "sri lanka":"LK", "maldives":"MV", "south africa":"ZA", "new zealand":"NZ", "turkey":"TR", "turkiye":"TR" };
const getPlaceParts = (place: string) => place.split(/[·,]/).map(part=>part.trim()).filter(Boolean);
const getCityName = (place: string) => getPlaceParts(place)[0] ?? place.trim();
const getCountryCode = (place: string) => { const parts = getPlaceParts(place).map(part=>part.toLowerCase()); return countryCodes[parts[parts.length-1] ?? ""] ?? ""; };
const countryNames: Record<string,string> = { IN:"India", JP:"Japan", US:"United States", GB:"United Kingdom", AE:"United Arab Emirates", FR:"France", IT:"Italy", ES:"Spain", TH:"Thailand", SG:"Singapore", ID:"Indonesia", AU:"Australia", CA:"Canada", DE:"Germany", CH:"Switzerland", NP:"Nepal", LK:"Sri Lanka", MV:"Maldives", ZA:"South Africa", NZ:"New Zealand", TR:"Türkiye" };
function TripsForgeSelect({ label, value, options, onChange, compact=false }: { label?:string; value:string; options:{value:string;label:string;hint?:string}[]; onChange:(value:string)=>void; compact?:boolean }) {
 const [open,setOpen]=useState(false);
 const selected=options.find(option=>option.value===value) ?? options[0];
 return <Popover open={open} onOpenChange={setOpen}>
  <PopoverTrigger asChild><button type="button" aria-label={label ?? "Choose option"} aria-expanded={open} className={compact ? "inline-flex h-10 min-w-[190px] items-center justify-between gap-4 border-b border-[#123a35]/20 px-1 text-sm font-semibold text-[#123a35] hover:border-[#a85b32]" : "flex h-11 w-28 items-center justify-between gap-2 border-b border-[#123a35]/25 bg-transparent px-1 text-sm font-semibold text-[#123a35] outline-none hover:border-[#a85b32]"}>{!compact&&label&&<span className="sr-only">{label}</span>}<span>{selected?.label ?? value}</span><ChevronDown className={`h-4 w-4 shrink-0 text-[#a85b32] transition-transform ${open?"rotate-180":""}`}/></button></PopoverTrigger>
  <PopoverContent align="end" sideOffset={8} className="z-[1500] w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#123a35]/15 bg-[#fffdf8] p-0 text-[#123a35] shadow-[0_18px_50px_rgba(18,58,53,.18)]">
   <div className="border-b border-[#123a35]/10 px-4 py-3"><p className="text-[9px] font-bold uppercase tracking-[.18em] text-[#a85b32]">{label ?? "Sort stays"}</p><p className="mt-1 text-xs text-[#718078]">Choose your preference</p></div>
   <div className="p-1.5">{options.map(option=><button type="button" key={option.value} onClick={()=>{onChange(option.value);setOpen(false);}} className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-3 text-left transition-colors ${value===option.value?"bg-[#e9eee7] text-[#123a35]":"text-[#526a61] hover:bg-[#f2efe6]"}`}><span><span className="block text-sm font-semibold">{option.label}</span>{option.hint&&<span className="mt-0.5 block text-[11px] text-[#819087]">{option.hint}</span>}</span><span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${value===option.value?"border-[#a85b32] bg-[#a85b32] text-white":"border-[#b9c1b9] text-transparent"}`}>{value===option.value&&<Check className="h-3 w-3"/>}</span></button>)}</div>
  </PopoverContent>
 </Popover>;
}

function StayDateField({ label, value, min, onChange }: { label:string; value:string; min?:string; onChange:(value:string)=>void }) {
 const [open,setOpen]=useState(false); const selected = value ? new Date(value + "T12:00:00") : undefined; const minimum = min ? new Date(min + "T00:00:00") : undefined;
 return <div className="min-w-0"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[.14em] text-[#718078]">{label}</span><Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><button type="button" className="flex h-12 w-full items-center gap-2 border-b border-[#123a35]/20 text-left hover:border-[#a85b32]"><CalendarDays className="h-4 w-4 shrink-0 text-[#a85b32]"/><span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#123a35]">{selected ? selected.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}) : "Choose date"}</span></button></PopoverTrigger><PopoverContent align="start" className="z-[1400] w-[min(21rem,calc(100vw-2rem))] rounded-xl border-[#123a35]/10 bg-[#fffdf8] p-2 shadow-xl"><Calendar mode="single" selected={selected} onSelect={date=>{if(date){onChange(new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10));setOpen(false);}}} disabled={date=>!!minimum&&date<minimum} initialFocus className="mx-auto [--cell-size:2.35rem]"/></PopoverContent></Popover></div>;
}

export default function Hotels() {
  useEffect(() => setPageSEO({ title: "Hotels | TripsForge", description: "Search live hotel availability and rates for your destination.", path: "/hotels", indexable: false }), []);
  const [, navigate] = useLocation();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const [cityName, setCityName] = useState(params.get("destination") ?? "");
  const [countryCode, setCountryCode] = useState(params.get("countryCode") ?? "IN");
  const [checkin, setCheckin] = useState(params.get("checkin") ?? addDays(today, 14));
  const [checkout, setCheckout] = useState(params.get("checkout") ?? addDays(today, 16));
  const [adults, setAdults] = useState(Number(params.get("adults") ?? 2));
  const [children, setChildren] = useState(Number(params.get("children") ?? 0));
  const [currency, setCurrency] = useState(params.get("currency") ?? "INR");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<HotelSearchResponse | null>(null);
  const [sort, setSort] = useState("recommended");
  const [imageFailures, setImageFailures] = useState<string[]>([]);
  const nights = Math.max(1, Math.round((new Date(checkout + "T00:00:00").getTime() - new Date(checkin + "T00:00:00").getTime()) / 86400000));
  const orderedHotels = useMemo(() => {
    const items = [...(result?.hotels ?? [])];
    if (sort === "price-low") items.sort((a,b)=>(a.price ?? Number.MAX_SAFE_INTEGER)-(b.price ?? Number.MAX_SAFE_INTEGER));
    if (sort === "price-high") items.sort((a,b)=>(b.price ?? -1)-(a.price ?? -1));
    if (sort === "rating") items.sort((a,b)=>(b.rating ?? 0)-(a.rating ?? 0));
    return items;
  }, [result, sort]);
  const search = async (event: React.FormEvent) => {
    event.preventDefault(); setError(""); setResult(null); setImageFailures([]); setLoading(true);
    try {
      const resolvedCountryCode = getCountryCode(cityName) || countryCode;
      const resolvedCityName = getCityName(cityName);
      if (!resolvedCountryCode) throw new Error("Choose a destination from the location suggestions so we can identify its country.");
      const query = new URLSearchParams({ input: JSON.stringify({ json: { cityName: resolvedCityName, countryCode: resolvedCountryCode, checkin, checkout, adults, children, currency, guestNationality: "IN" } }) });
      const response = await fetch(`/api/trpc/hotels.search?${query.toString()}`);
      const body = await response.json();
      const data = body.result?.data?.json as HotelSearchResponse | undefined;
      if (!response.ok || !data) throw new Error(body.error?.json?.message ?? "Hotel search could not be completed.");
      setCountryCode(resolvedCountryCode);
      setResult(data);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Hotel search could not be completed.";
      setError(message === "HOTEL_PROVIDER_NOT_CONFIGURED" ? "Hotel search is not configured on this deployment yet." : message === "HOTEL_PROVIDER_AUTH_FAILED" ? "Nuitée rejected the API key. Check the NUTIEE_API_KEY environment variable." : message === "INVALID_HOTEL_DATES" ? "Choose a valid check-in and check-out date." : message.startsWith("Choose a destination") ? message : "Nuitée could not return hotel rates right now. Try again in a moment.");
    } finally { setLoading(false); }
  };
  const continuePlanning = () => {
    const query = new URLSearchParams({ destination: cityName, startDate: checkin, endDate: checkout, adults: String(adults), currency });
    navigate(`/planner?${query.toString()}`);
  };
  const externalSearch = (hotel: HotelOffer) => {
    const query = [hotel.name, cityName, "hotel booking"].filter(Boolean).join(" ");
    window.open(`https://www.google.com/travel/search?q=${encodeURIComponent(query)}`, "_blank", "noopener,noreferrer");
  };
  return <div className="min-h-screen bg-[#f7f4eb] text-[#123a35]">
    <SiteHeader />
    <main className="mx-auto max-w-6xl px-5 pb-16 pt-7 sm:px-8 sm:pt-12">
      <div className="mb-8 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-[#a85b32]"><span>TripsForge</span><span className="text-[#c7b9a4]">/</span><span>Stays</span></div>
      <section className="relative overflow-hidden border-y border-[#123a35]/15 py-8 sm:py-11">
        <div className="pointer-events-none absolute -right-10 -top-12 hidden h-64 w-64 rounded-full border border-[#d8cbb8] sm:block"/><div className="pointer-events-none absolute -right-1 -top-3 hidden h-44 w-44 rounded-full border border-[#d8cbb8] sm:block"/>
        <div className="relative max-w-3xl">
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a85b32]">Stay somewhere worth the journey</p>
          <h1 className="mt-3 font-display text-4xl leading-[1.02] tracking-[-.05em] sm:text-6xl">A better stay starts<br className="hidden sm:block"/> with the right place.</h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-[#65766e] sm:text-base">Compare real availability and live rates around your destination. No made-up listings or estimated hotel prices.</p>
        </div>
      </section>
      <form onSubmit={search} className="relative z-10 border-y border-[#123a35]/15 bg-[#fffdf8] p-4 sm:p-6">
        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="sm:col-span-2 lg:col-span-5"><LocationSearch label="Destination" value={cityName} placeholder="Search city or country" onChange={value=>{setCityName(value);setResult(null);}} onSelect={place=>{setCityName(getCityName(place.label));setCountryCode(getCountryCode(place.label));setResult(null);}} required minLength={2}/></div>
          <div className="lg:col-span-2"><StayDateField label="Check in" value={checkin} min={today} onChange={value=>{setCheckin(value);if(checkout<=value)setCheckout(addDays(value,1));}}/></div>
          <div className="lg:col-span-2"><StayDateField label="Check out" value={checkout} min={addDays(checkin,1)} onChange={setCheckout}/></div>
          <div className="grid grid-cols-2 gap-4 sm:col-span-2 lg:col-span-3">
            <div><span className="mb-2 block text-[10px] font-bold uppercase tracking-[.14em] text-[#718078]">Adults</span><div className="flex h-12 items-center justify-between border-b border-[#123a35]/20"><button type="button" aria-label="Remove adult" onClick={()=>setAdults(v=>Math.max(1,v-1))} className="grid h-8 w-8 place-items-center text-[#718078]"><Minus className="h-4 w-4"/></button><span className="text-sm font-semibold tabular-nums">{adults}</span><button type="button" aria-label="Add adult" onClick={()=>setAdults(v=>Math.min(9,v+1))} className="grid h-8 w-8 place-items-center text-[#a85b32]"><Plus className="h-4 w-4"/></button></div></div>
            <div><span className="mb-2 block text-[10px] font-bold uppercase tracking-[.14em] text-[#718078]">Children</span><div className="flex h-12 items-center justify-between border-b border-[#123a35]/20"><button type="button" aria-label="Remove child" onClick={()=>setChildren(v=>Math.max(0,v-1))} className="grid h-8 w-8 place-items-center text-[#718078]"><Minus className="h-4 w-4"/></button><span className="text-sm font-semibold tabular-nums">{children}</span><button type="button" aria-label="Add child" onClick={()=>setChildren(v=>Math.min(6,v+1))} className="grid h-8 w-8 place-items-center text-[#a85b32]"><Plus className="h-4 w-4"/></button></div></div>
          </div>
          <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-12"><div className="grid gap-2"><span className="text-[10px] font-bold uppercase tracking-[.14em] text-[#718078]">Currency</span><TripsForgeSelect label="Currency" value={currency} onChange={setCurrency} options={[{value:"INR",label:"INR",hint:"Indian rupee"},{value:"USD",label:"USD",hint:"US dollar"},{value:"EUR",label:"EUR",hint:"Euro"},{value:"GBP",label:"GBP",hint:"Pound sterling"},{value:"AED",label:"AED",hint:"UAE dirham"}]}/></div><button disabled={loading} className="inline-flex h-11 flex-1 items-center justify-center gap-2 bg-[#123a35] px-6 text-sm font-bold text-white transition hover:bg-[#24584f] disabled:opacity-60 sm:flex-none">{loading ? "Finding available stays…" : <><Search className="h-4 w-4"/> Find stays</>}</button></div>
        </div>
        <p className="mt-4 text-[11px] text-[#819087]">{countryNames[countryCode] ? `Searching in ${countryNames[countryCode]} · ` : ""}{nights} night{nights===1?"":"s"} · {adults+children} guest{adults+children===1?"":"s"} · Prices shown in {currency}</p>
      </form>
      {error && <p role="alert" className="mt-6 border-l-2 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {result && <section className="mt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#123a35]/15 pb-5"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a85b32]">Live availability · {result.provider}</p><h2 className="mt-2 font-display text-3xl sm:text-4xl">{result.hotels.length ? `${result.hotels.length} places to stay` : "No stays available"}</h2><p className="mt-2 text-sm text-[#65766e]">{cityName} · {checkin} to {checkout} · {nights} nights · {adults + children} guests</p></div><div className="flex items-center gap-2 text-sm"><SlidersHorizontal className="h-4 w-4 text-[#a85b32]"/><TripsForgeSelect compact label="Sort stays" value={sort} onChange={setSort} options={[{value:"recommended",label:"Recommended",hint:"Best match first"},{value:"price-low",label:"Price: low to high"},{value:"price-high",label:"Price: high to low"},{value:"rating",label:"Star rating",hint:"Highest rated first"}]}/></div></div>
        {result.hotels.length === 0 ? <p className="border-y border-[#123a35]/15 py-8 text-sm text-[#65766e]">Nuitée returned no available rates for these dates and guests. Try nearby dates or another destination.</p> :
          <div className="divide-y divide-[#123a35]/15">{orderedHotels.map((hotel,index)=><article key={hotel.hotelId || hotel.name+index} className="grid gap-4 py-6 sm:grid-cols-[minmax(220px,34%)_1fr_auto] sm:gap-6 sm:py-7">
            <div className="relative aspect-[16/10] overflow-hidden bg-[#e8e4da] sm:aspect-[4/3]">{hotel.image && !imageFailures.includes(hotel.hotelId) ? <img src={hotel.image} alt={hotel.name} loading={index<4?"eager":"lazy"} onError={()=>setImageFailures(items=>[...items,hotel.hotelId])} className="h-full w-full object-cover"/> : <div className="grid h-full place-items-center text-[#819087]"><Hotel className="h-9 w-9"/></div>}<span className="absolute bottom-3 left-3 bg-[#fffdf8]/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#123a35]">Available stay</span></div>
            <div className="flex min-w-0 flex-col justify-center"><h3 className="font-display text-2xl leading-tight">{hotel.name}</h3>{hotel.address && <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-[#65766e]"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0"/>{hotel.address}</p>}<div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#526a61]">{hotel.rating && <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-[#b77b3b] text-[#b77b3b]"/>{hotel.rating} star property</span>}{hotel.roomName && <span>{hotel.roomName}</span>}{hotel.boardType && <span>{hotel.boardType==="BI"?"Breakfast included":hotel.boardType==="RO"?"Room only":hotel.boardType}</span>}{hotel.refundable && <span className="text-[#34745d]">Refundable rate</span>}</div></div>
            <div className="flex items-end justify-between gap-4 border-t border-[#123a35]/10 pt-4 sm:min-w-[155px] sm:flex-col sm:items-end sm:justify-center sm:border-0 sm:pt-0"><div className="sm:text-right">{hotel.price ? <><p className="text-xl font-bold tabular-nums">{new Intl.NumberFormat(undefined,{style:"currency",currency:hotel.currency,maximumFractionDigits:0}).format(hotel.price)}</p><p className="mt-1 text-xs text-[#65766e]">Total for {nights} nights</p><p className="mt-1 text-[10px] text-[#8b9890]">Provider rate · taxes may vary</p></> : <p className="text-sm text-[#65766e]">Price not returned</p>}</div><button type="button" onClick={()=>externalSearch(hotel)} className="inline-flex items-center gap-2 border-b border-[#a85b32]/60 pb-1 text-xs font-bold text-[#123a35] hover:border-[#123a35]">Compare externally <ArrowUpRight className="h-3.5 w-3.5"/></button></div>
          </article>)}</div>}
        <p className="mt-5 text-xs leading-5 text-[#7a8981]">Rates are live search results, not a reservation. Final price and availability must be rechecked with the booking provider.</p>
      </section>}
      <section className="mt-14 flex flex-col gap-4 border-t border-[#123a35]/15 py-7 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a85b32]">Keep planning</p><h2 className="mt-2 font-display text-2xl">Add your stay to the bigger journey.</h2><p className="mt-1 text-sm text-[#65766e]">Continue to Journey Studio with your destination, dates and travellers.</p></div><button type="button" onClick={continuePlanning} className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#123a35] px-5 text-sm font-bold text-white hover:bg-[#24584f]">Continue planning <ArrowUpRight className="h-4 w-4"/></button></section>
    </main>
    <SiteFooter/>
  </div>;
}
