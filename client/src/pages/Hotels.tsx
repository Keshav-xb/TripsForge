import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, Check, ChevronDown, Hotel, MapPin, Minus, Plus, Search, SlidersHorizontal, Star } from "lucide-react";
import { useLocation } from "wouter";
import SiteHeader from "@/components/SiteHeader";
import LocationSearch from "@/components/LocationSearch";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";
import { addLocalDays, detectBrowserCountryCode, diffLocalDays, isValidLocalIsoDate, localDateString } from "@/lib/localDate";
import { cleanRoomName, formatBoardLabel, sanitizeDisplayAddress } from "@/lib/bookingPartners";

type HotelOffer = { hotelId: string; name: string; address: string; image: string; rating: number | null; reviewScore: number | null; price: number | null; currency: string; roomName: string; boardType: string; refundable: boolean; rateId?: string; supplier: string };
type HotelSearchResponse = { status: string; hotels: HotelOffer[]; provider: string; retrievedAt?: string; checkin?: string; checkout?: string; currency?: string };
const countryCodes: Record<string,string> = {
  "india":"IN", "united states":"US", "usa":"US", "united kingdom":"GB", "uk":"GB", "united arab emirates":"AE", "uae":"AE",
  "france":"FR", "italy":"IT", "spain":"ES", "portugal":"PT", "netherlands":"NL", "belgium":"BE", "austria":"AT", "greece":"GR",
  "ireland":"IE", "czech republic":"CZ", "czechia":"CZ", "poland":"PL", "hungary":"HU", "croatia":"HR", "sweden":"SE", "norway":"NO",
  "denmark":"DK", "finland":"FI", "iceland":"IS", "switzerland":"CH", "germany":"DE", "turkey":"TR", "turkiye":"TR", "türkiye":"TR",
  "thailand":"TH", "japan":"JP", "singapore":"SG", "indonesia":"ID", "vietnam":"VN", "malaysia":"MY", "philippines":"PH",
  "south korea":"KR", "korea":"KR", "china":"CN", "hong kong":"HK", "taiwan":"TW", "cambodia":"KH", "laos":"LA", "oman":"OM",
  "qatar":"QA", "saudi arabia":"SA", "jordan":"JO", "israel":"IL", "egypt":"EG", "morocco":"MA", "kenya":"KE", "tanzania":"TZ",
  "mauritius":"MU", "seychelles":"SC", "south africa":"ZA", "australia":"AU", "new zealand":"NZ", "fiji":"FJ",
  "canada":"CA", "mexico":"MX", "brazil":"BR", "argentina":"AR", "chile":"CL", "peru":"PE", "colombia":"CO", "costa rica":"CR",
  "nepal":"NP", "bhutan":"BT", "sri lanka":"LK", "maldives":"MV", "bangladesh":"BD",
};
const getPlaceParts = (place: string) => place.split(/[·,]/).map(part=>part.trim()).filter(Boolean);
const getCityName = (place: string) => getPlaceParts(place)[0] ?? place.trim();
const getCountryCode = (place: string) => { const parts = getPlaceParts(place).map(part=>part.toLowerCase()); return countryCodes[parts[parts.length-1] ?? ""] ?? ""; };
const countryNames: Record<string,string> = {
  IN:"India", JP:"Japan", US:"United States", GB:"United Kingdom", AE:"United Arab Emirates", FR:"France", IT:"Italy", ES:"Spain",
  PT:"Portugal", NL:"Netherlands", BE:"Belgium", AT:"Austria", GR:"Greece", IE:"Ireland", CZ:"Czechia", PL:"Poland", HU:"Hungary",
  HR:"Croatia", SE:"Sweden", NO:"Norway", DK:"Denmark", FI:"Finland", IS:"Iceland", CH:"Switzerland", DE:"Germany", TR:"Türkiye",
  TH:"Thailand", SG:"Singapore", ID:"Indonesia", VN:"Vietnam", MY:"Malaysia", PH:"Philippines", KR:"South Korea", CN:"China",
  HK:"Hong Kong", TW:"Taiwan", KH:"Cambodia", LA:"Laos", OM:"Oman", QA:"Qatar", SA:"Saudi Arabia", JO:"Jordan", IL:"Israel",
  EG:"Egypt", MA:"Morocco", KE:"Kenya", TZ:"Tanzania", MU:"Mauritius", SC:"Seychelles", ZA:"South Africa", AU:"Australia",
  NZ:"New Zealand", FJ:"Fiji", CA:"Canada", MX:"Mexico", BR:"Brazil", AR:"Argentina", CL:"Chile", PE:"Peru", CO:"Colombia",
  CR:"Costa Rica", NP:"Nepal", BT:"Bhutan", LK:"Sri Lanka", MV:"Maldives", BD:"Bangladesh",
};
function TripsForgeSelect({ label, value, options, onChange, compact=false }: { label?:string; value:string; options:{value:string;label:string;hint?:string}[]; onChange:(value:string)=>void; compact?:boolean }) {
 const [open,setOpen]=useState(false);
 const selected=options.find(option=>option.value===value) ?? options[0];
 return <Popover open={open} onOpenChange={setOpen}>
  <PopoverTrigger asChild><button type="button" aria-label={label ?? "Choose option"} aria-expanded={open} className={compact ? "inline-flex h-10 min-w-[190px] items-center justify-between gap-4 border-b border-[#123a35]/20 px-1 text-sm font-semibold text-[#123a35] hover:border-[#17312b]" : "flex h-11 w-28 items-center justify-between gap-2 border-b border-[#123a35]/25 bg-transparent px-1 text-sm font-semibold text-[#123a35] outline-none hover:border-[#17312b]"}>{!compact&&label&&<span className="sr-only">{label}</span>}<span>{selected?.label ?? value}</span><ChevronDown className={`h-4 w-4 shrink-0 text-[#52645b] transition-transform ${open?"rotate-180":""}`}/></button></PopoverTrigger>
  <PopoverContent align="end" sideOffset={8} className="z-[1500] w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#123a35]/15 bg-[#fffdf8] p-0 text-[#123a35] shadow-[0_18px_50px_rgba(18,58,53,.18)]">
   <div className="border-b border-[#123a35]/10 px-4 py-3"><p className="text-xs font-semibold text-[#17312b]">{label ?? "Sort stays"}</p><p className="mt-0.5 text-xs text-[#66766e]">Choose your preference</p></div>
   <div className="p-1.5">{options.map(option=><button type="button" key={option.value} onClick={()=>{onChange(option.value);setOpen(false);}} className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-3 text-left transition-colors ${value===option.value?"bg-[#e9eee7] text-[#123a35]":"text-[#526a61] hover:bg-[#f2efe6]"}`}><span><span className="block text-sm font-semibold">{option.label}</span>{option.hint&&<span className="mt-0.5 block text-[11px] text-[#819087]">{option.hint}</span>}</span><span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${value===option.value?"border-[#17312b] bg-[#17312b] text-white":"border-[#b9c1b9] text-transparent"}`}>{value===option.value&&<Check className="h-3 w-3"/>}</span></button>)}</div>
  </PopoverContent>
 </Popover>;
}

function StayDateField({ label, value, min, onChange }: { label:string; value:string; min?:string; onChange:(value:string)=>void }) {
 const [open,setOpen]=useState(false); const selected = value ? new Date(value + "T12:00:00") : undefined; const minimum = min ? new Date(min + "T00:00:00") : undefined;
 return <div className="min-w-0"><span className="mb-2 block text-xs font-medium text-[#52645b]">{label}</span><Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><button type="button" className="flex h-12 w-full items-center gap-2 border-b border-[#123a35]/20 text-left hover:border-[#17312b]"><CalendarDays className="h-4 w-4 shrink-0 text-[#52645b]"/><span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#123a35]">{selected ? selected.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}) : "Choose date"}</span></button></PopoverTrigger><PopoverContent align="start" className="z-[1400] w-[min(21rem,calc(100vw-2rem))] rounded-xl border-[#123a35]/10 bg-[#fffdf8] p-2 shadow-xl"><Calendar mode="single" selected={selected} onSelect={date=>{if(date){onChange(localDateString(date));setOpen(false);}}} disabled={date=>!!minimum&&date<minimum} initialFocus className="mx-auto [--cell-size:2.35rem]"/></PopoverContent></Popover></div>;
}

export default function Hotels() {
  useEffect(() => setPageSEO({ title: "Hotels | TripsForge", description: "Search live hotel availability and rates for your destination.", path: "/hotels", indexable: false }), []);
  const [, navigate] = useLocation();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const today = useMemo(() => localDateString(), []);
  const guestNationality = useMemo(() => detectBrowserCountryCode("IN"), []);
  const [cityName, setCityName] = useState(params.get("destination") ?? "");
  const [countryCode, setCountryCode] = useState(params.get("countryCode") ?? "");
  const [checkin, setCheckin] = useState(params.get("checkin") ?? addLocalDays(today, 14));
  const [checkout, setCheckout] = useState(params.get("checkout") ?? addLocalDays(today, 16));
  const [adults, setAdults] = useState(Number(params.get("adults") ?? 2));
  const [children, setChildren] = useState(Number(params.get("children") ?? 0));
  const [currency, setCurrency] = useState(params.get("currency") ?? "INR");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<HotelSearchResponse | null>(null);
  const [sort, setSort] = useState("recommended");
  const [imageFailures, setImageFailures] = useState<string[]>([]);
  const nights = diffLocalDays(checkin, checkout);
  const orderedHotels = useMemo(() => {
    const items = [...(result?.hotels ?? [])];
    if (sort === "price-low") items.sort((a,b)=>(a.price ?? Number.MAX_SAFE_INTEGER)-(b.price ?? Number.MAX_SAFE_INTEGER));
    if (sort === "price-high") items.sort((a,b)=>(b.price ?? -1)-(a.price ?? -1));
    if (sort === "rating") items.sort((a,b)=>(b.rating ?? 0)-(a.rating ?? 0));
    return items;
  }, [result, sort]);
  const resolveCountryCode = async (query: string) => {
    try {
      const url = new URLSearchParams({ input: JSON.stringify({ json: { query } }) });
      const response = await fetch(`/api/trpc/location.resolve?${url.toString()}`);
      if (!response.ok) return "";
      const payload = await response.json() as { result?: { data?: { json?: { countryCode?: string } } } };
      return String(payload.result?.data?.json?.countryCode ?? "").toUpperCase();
    } catch {
      return "";
    }
  };
  const search = async (event: React.FormEvent) => {
    event.preventDefault(); setError(""); setResult(null); setImageFailures([]); setLoading(true);
    try {
      if (!isValidLocalIsoDate(checkin) || !isValidLocalIsoDate(checkout) || checkout <= checkin) {
        throw new Error("INVALID_HOTEL_DATES");
      }
      const resolvedCityName = getCityName(cityName);
      let resolvedCountryCode = getCountryCode(cityName) || countryCode;
      if (!resolvedCountryCode && resolvedCityName.length >= 2) {
        resolvedCountryCode = await resolveCountryCode(cityName);
      }
      if (!resolvedCountryCode) throw new Error("Choose a destination from the location suggestions so we can identify its country.");
      const query = new URLSearchParams({ input: JSON.stringify({ json: { cityName: resolvedCityName, countryCode: resolvedCountryCode, checkin, checkout, adults, children, currency, guestNationality } }) });
      const response = await fetch(`/api/trpc/hotels.search?${query.toString()}`);
      const body = await response.json();
      const data = body.result?.data?.json as HotelSearchResponse | undefined;
      if (!response.ok || !data) throw new Error(body.error?.json?.message ?? "Hotel search could not be completed.");
      setCountryCode(resolvedCountryCode);
      setResult(data);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Hotel search could not be completed.";
      setError(
        message === "HOTEL_PROVIDER_NOT_CONFIGURED"
          ? "Hotel search is not available on this deployment yet."
          : message === "HOTEL_PROVIDER_AUTH_FAILED"
            ? "Hotel pricing is temporarily unavailable. Please try again shortly."
            : message === "INVALID_HOTEL_DATES"
              ? "Choose valid check-in and check-out dates (check-out must be after check-in)."
              : message.startsWith("Choose a destination")
                ? message
                : "Could not load hotel rates right now. Please try again in a moment."
      );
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
  return <div className="min-h-screen bg-[#faf9f6] text-[#202b28]">
    <SiteHeader />
    <main className="mx-auto w-full max-w-6xl px-5 pb-16 pt-3 sm:px-8 sm:pt-8 lg:px-10">
      <section className="mb-5 max-w-4xl pb-0 pt-0 sm:mb-7 sm:pt-1">
        <div className="max-w-3xl">
          <h1 className="max-w-[18ch] font-display text-[2.55rem] leading-[1.08] tracking-[-.045em] sm:max-w-[20ch] sm:text-5xl sm:leading-[1.08] lg:text-6xl">Explore Hotels &amp; Stays Worldwide</h1>
          <p className="mt-3 max-w-[38rem] text-base leading-[1.55] text-[#65766e] sm:mt-4 sm:text-lg sm:leading-[1.55]">Search available stays and compare prices for your destination and dates.</p>
        </div>
      </section>
      <form onSubmit={search} className="relative z-10 border-y border-[#123a35]/15 py-5 sm:py-7">
        <div className="grid min-w-0 gap-x-7 gap-y-7 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="sm:col-span-2 lg:col-span-5"><LocationSearch label="Destination" value={cityName} placeholder="Search city or country" onChange={value=>{setCityName(value);setResult(null);}} onSelect={place=>{setCityName(getCityName(place.label));setCountryCode(getCountryCode(place.label));setResult(null);}} required minLength={2}/></div>
          <div className="grid min-w-0 grid-cols-2 gap-4 border-b border-[#123a35]/12 pb-3 sm:col-span-2 sm:gap-6 lg:col-span-4"><StayDateField label="Check in" value={checkin} min={today} onChange={value=>{setCheckin(value);if(checkout<=value)setCheckout(addLocalDays(value,1));}}/><StayDateField label="Check out" value={checkout} min={addLocalDays(checkin,1)} onChange={setCheckout}/></div>
          <div className="grid min-w-0 grid-cols-2 gap-4 border-b border-[#123a35]/12 pb-3 sm:col-span-2 sm:gap-6 lg:col-span-3">
            <div><span className="mb-2 block text-xs font-medium text-[#52645b]">Adults</span><div className="flex h-12 items-center justify-between border-b border-[#123a35]/20"><button type="button" aria-label="Remove adult" onClick={()=>setAdults(v=>Math.max(1,v-1))} className="grid h-8 w-8 place-items-center text-[#718078]"><Minus className="h-4 w-4"/></button><span className="text-sm font-semibold tabular-nums">{adults}</span><button type="button" aria-label="Add adult" onClick={()=>setAdults(v=>Math.min(9,v+1))} className="grid h-8 w-8 place-items-center text-[#52645b]"><Plus className="h-4 w-4"/></button></div></div>
            <div><span className="mb-2 block text-xs font-medium text-[#52645b]">Children</span><div className="flex h-12 items-center justify-between border-b border-[#123a35]/20"><button type="button" aria-label="Remove child" onClick={()=>setChildren(v=>Math.max(0,v-1))} className="grid h-8 w-8 place-items-center text-[#718078]"><Minus className="h-4 w-4"/></button><span className="text-sm font-semibold tabular-nums">{children}</span><button type="button" aria-label="Add child" onClick={()=>setChildren(v=>Math.min(6,v+1))} className="grid h-8 w-8 place-items-center text-[#52645b]"><Plus className="h-4 w-4"/></button></div></div>
          </div>
          <div className="flex w-full flex-col items-stretch gap-5 border-t border-[#123a35]/12 pt-5 sm:col-span-2 sm:flex-row sm:items-end lg:col-span-12"><div className="grid gap-2"><span className="text-xs font-medium text-[#52645b]">Currency</span><TripsForgeSelect label="Currency" value={currency} onChange={setCurrency} options={[{value:"INR",label:"INR",hint:"Indian rupee"},{value:"USD",label:"USD",hint:"US dollar"},{value:"EUR",label:"EUR",hint:"Euro"},{value:"GBP",label:"GBP",hint:"Pound sterling"},{value:"AED",label:"AED",hint:"UAE dirham"}]}/></div><button disabled={loading} className="inline-flex h-[52px] min-h-[52px] w-full flex-1 items-center justify-center gap-2 rounded-md bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#21423a] disabled:opacity-60 sm:w-auto">{loading ? "Finding available stays…" : <><Search className="h-4 w-4"/> Find stays</>}</button></div>
        </div>
        <p className="mt-5 text-xs leading-5 text-[#718078]">{countryNames[countryCode] ? `Searching in ${countryNames[countryCode]} · ` : ""}{nights} night{nights===1?"":"s"} · {adults+children} guest{adults+children===1?"":"s"} · Prices shown in {currency}</p>
      </form>
      {error && <p role="alert" className="mt-6 border-l-2 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {result && <section className="mt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#123a35]/15 pb-5"><div><p className="text-xs font-medium text-[#52645b]">Live availability</p><h2 className="mt-1.5 font-display text-3xl sm:text-4xl">{result.hotels.length ? `${result.hotels.length} places to stay` : "No stays available"}</h2><p className="mt-2 text-sm text-[#65766e]">{cityName} · {checkin} to {checkout} · {nights} nights · {adults + children} guests</p></div><div className="flex items-center gap-2 text-sm"><SlidersHorizontal className="h-4 w-4 text-[#52645b]"/><TripsForgeSelect compact label="Sort stays" value={sort} onChange={setSort} options={[{value:"recommended",label:"Recommended",hint:"Best match first"},{value:"price-low",label:"Price: low to high"},{value:"price-high",label:"Price: high to low"},{value:"rating",label:"Star rating",hint:"Highest rated first"}]}/></div></div>
        {result.hotels.length === 0 ? <p className="border-y border-[#123a35]/15 py-8 text-sm text-[#65766e]">No available rates were returned for these dates and guests. Try nearby dates or another destination.</p> :
          <div className="divide-y divide-[#123a35]/15">{orderedHotels.map((hotel,index)=>{const cleanedRoom=cleanRoomName(hotel.roomName);const boardLabel=formatBoardLabel(hotel.boardType);const cleanAddr=sanitizeDisplayAddress(hotel.address);const perNight=hotel.price?Math.round(hotel.price/Math.max(1,nights)):null;return <article key={hotel.hotelId || hotel.name+index} className="group grid min-w-0 gap-4 py-5 sm:grid-cols-[minmax(190px,28%)_1fr] sm:items-center sm:gap-7 sm:py-7">
            <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#e8e4da] sm:aspect-[4/3]">{hotel.image && !imageFailures.includes(hotel.hotelId) ? <img src={hotel.image} alt={hotel.name} loading={index<4?"eager":"lazy"} onError={()=>setImageFailures(items=>[...items,hotel.hotelId])} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025]"/> : <div className="grid h-full place-items-center text-[#819087]"><Hotel className="h-9 w-9"/></div>}</div>
            <div className="flex min-w-0 flex-col py-1">
              <div className="flex items-start justify-between gap-3"><h3 className="min-w-0 font-display text-xl leading-tight sm:text-2xl">{hotel.name}</h3>{hotel.rating && <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#f1eee5] px-2.5 py-1 text-xs font-semibold"><Star className="h-3 w-3 fill-[#b77b3b] text-[#b77b3b]"/>{hotel.rating}-star</span>}</div>
              {cleanAddr && <p className="mt-2 flex items-start gap-1.5 text-sm leading-5 text-[#65766e]"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0"/>{cleanAddr}</p>}
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#526a61]">{cleanedRoom.title && <span className="rounded-full bg-[#f2f0e8] px-3 py-1 font-medium text-[#17312b]">{cleanedRoom.title}</span>}{boardLabel && <span className="rounded-full bg-[#f2f0e8] px-3 py-1">{boardLabel}</span>}{hotel.refundable && <span className="rounded-full bg-[#e8f0e9] px-3 py-1 font-medium text-[#245940]">Free cancellation</span>}{cleanedRoom.smokeLabel === "Non-smoking" && <span className="rounded-full bg-[#f2f0e8] px-3 py-1">Non-smoking</span>}</div>
              <div className="mt-auto flex items-end justify-between gap-3 border-t border-[#123a35]/10 pt-4">
                <div>{hotel.price && perNight ? <><p className="font-display text-2xl leading-none tabular-nums">{new Intl.NumberFormat(undefined,{style:"currency",currency:hotel.currency,maximumFractionDigits:0}).format(perNight)}<span className="ml-1 font-sans text-xs font-medium text-[#65766e]">/ night</span></p><p className="mt-1 text-xs tabular-nums text-[#65766e]">{new Intl.NumberFormat(undefined,{style:"currency",currency:hotel.currency,maximumFractionDigits:0}).format(hotel.price)} total · {nights} {nights===1?"night":"nights"}</p></> : <p className="text-sm text-[#65766e]">Check availability</p>}</div>
                <button type="button" onClick={()=>externalSearch(hotel)} className="inline-flex h-10 items-center justify-center rounded-full bg-[#17312b] px-4 text-xs font-semibold text-[#faf9f6] hover:bg-[#24483f]">Check rates <ArrowUpRight className="ml-1 h-3.5 w-3.5"/></button>
              </div>
            </div>
          </article>;})}</div>}
        <p className="mt-5 text-xs leading-5 text-[#7a8981]">Rates are live search results, not a reservation. Final price and availability must be rechecked with the booking provider.</p>
      </section>}
      <section className="mt-9 flex flex-col gap-4 border-t border-[#202b28]/14 py-6 sm:mt-11 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-display text-2xl">Add your stay to the bigger journey.</h2><p className="mt-1 text-sm text-[#52645b]">Continue to Journey Studio with your destination, dates and travellers.</p></div><button type="button" onClick={continuePlanning} className="inline-flex h-[52px] min-h-[52px] w-full items-center justify-center gap-2 rounded-md bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#21423a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#556b60] sm:w-auto sm:min-w-[220px]">Continue planning <ArrowUpRight className="h-4 w-4"/></button></section>
    </main>
    <SiteFooter/>
  </div>;
}
