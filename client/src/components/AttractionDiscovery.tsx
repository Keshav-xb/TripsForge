import { useMemo, useState } from "react";
import { ArrowUpRight, Clock3, Compass, MapPin, Plus, RefreshCw } from "lucide-react";
import { trpc } from "@/lib/trpc";

type Category = "attraction" | "culture" | "nature" | "food" | "family" | "heritage" | "adventure";
export type AttractionPlace = {
  id: string;
  name: string;
  category: string;
  kind?: string;
  address?: string;
  description?: string;
  location: { lat: number; lng: number };
  image?: string;
  website?: string;
  openingHours?: string;
  phone?: string;
  wikipedia?: string;
  wikipediaUrl?: string;
  source?: string;
  sourceUrl?: string;
  priceStatus?: string;
};
type Place = AttractionPlace;
type DayOption = { day: number; title: string };
const categories: Array<{ id: Category; label: string }> = [
  { id: "attraction", label: "Attractions" },
  { id: "culture", label: "Culture" },
  { id: "nature", label: "Nature" },
  { id: "heritage", label: "Heritage" },
  { id: "food", label: "Food" },
  { id: "family", label: "Family" },
  { id: "adventure", label: "Adventure" },
];

export default function AttractionDiscovery({
  destination,
  location,
  days,
  onAdd,
}: {
  destination: string;
  location: { lat: number; lng: number };
  days: DayOption[];
  onAdd: (place: Place, dayIndex: number) => void;
}) {
  const [category, setCategory] = useState<Category>("attraction");
  const [radius, setRadius] = useState(5000);
  const [targetDay, setTargetDay] = useState(0);
  const [added, setAdded] = useState<string[]>([]);
  const validLocation = Number.isFinite(location.lat) && Number.isFinite(location.lng) &&
    (location.lat !== 0 || location.lng !== 0);
  const result = trpc.places.nearby.useQuery(
    { lat: location.lat, lng: location.lng, category, radius },
    { enabled: validLocation, retry: false, staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false }
  );
  const places = useMemo(() => (result.data?.places ?? []) as Place[], [result.data?.places]);
  const addPlace = (place: Place) => {
    if (added.includes(place.id)) return;
    onAdd(place, Math.min(targetDay, Math.max(0, days.length - 1)));
    setAdded(current => [...current, place.id]);
  };

  return (
    <section id="discover-attractions" className="mt-12 border-y border-[#123a35]/15 py-8" aria-labelledby="attraction-discovery-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="atlas-label text-[#a84c1b]">Build your days</p>
          <h2 id="attraction-discovery-title" className="mt-2 font-display text-3xl tracking-[-.05em] sm:text-4xl">Find places worth your time.</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#627a72]">Explore mapped places around {destination}. Open a place, check its details and add it to the day that suits you.</p>
        </div>
        <label className="flex items-center gap-3 text-xs font-semibold text-[#526b63]">
          Search radius
          <select value={radius} onChange={event => setRadius(Number(event.target.value))} className="h-10 rounded-lg border border-[#123a35]/20 bg-[#fffdf8] px-3 text-sm text-[#123a35]">
            <option value={2000}>2 km</option><option value={5000}>5 km</option><option value={10000}>10 km</option><option value={15000}>15 km</option>
          </select>
        </label>
      </div>
      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-b border-[#123a35]/15" role="group" aria-label="Filter places">
        {categories.map(item => <button key={item.id} type="button" onClick={() => setCategory(item.id)} className={`border-b-2 px-1 py-3 text-sm font-semibold transition-colors ${category === item.id ? "border-[#a84c1b] text-[#123a35]" : "border-transparent text-[#71857e] hover:text-[#123a35]"}`}>{item.label}</button>)}
      </div>
      {!validLocation ? (
        <p className="py-8 text-sm text-[#6b8078]">A verified map location is not available for this destination yet. Search by destination in Explore to set its location.</p>
      ) : result.isLoading ? (
        <div className="flex items-center gap-3 py-9 text-sm text-[#627a72]"><RefreshCw className="h-4 w-4 animate-spin" />Finding mapped places around {destination}…</div>
      ) : result.isError ? (
        <div className="py-8">
          <p className="font-semibold text-[#123a35]">Place discovery is temporarily unavailable.</p>
          <p className="mt-1 text-sm text-[#71857e]">Your itinerary is safe. Try again in a moment, or continue planning with the places already added.</p>
          <button type="button" onClick={() => void result.refetch()} className="mt-3 inline-flex items-center gap-2 border-b border-[#a84c1b] pb-1 text-sm font-bold text-[#a84c1b]"><RefreshCw className="h-4 w-4" /> Try again</button>
        </div>
      ) : places.length === 0 ? (
        <div className="py-8">
          <p className="font-semibold text-[#123a35]">No mapped places found in this area.</p>
          <p className="mt-1 text-sm text-[#71857e]">Try a wider radius or another category. This does not mean the destination has no attractions.</p>
        </div>
      ) : (
        <div className="divide-y divide-[#123a35]/12">
          {places.map(place => {
            const alreadyAdded = added.includes(place.id);
            const directions = `https://www.google.com/maps/dir/?api=1&destination=${place.location.lat},${place.location.lng}`;
            return (
              <article key={place.id} className="grid gap-4 py-6 sm:grid-cols-[minmax(130px,220px)_1fr] sm:gap-6">
                <div className="relative min-h-[150px] overflow-hidden bg-[#e7ece5] sm:min-h-[170px]">
                  {place.image ? <img src={place.image} alt={`${place.name} in ${destination}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#70877e]"><Compass className="h-7 w-7" /><span className="text-xs">No sourced photo</span></div>}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#a84c1b]">{(place.kind ?? place.category).replaceAll("_", " ")}</p>
                    <span className="text-xs text-[#87958f]">OpenStreetMap listing</span>
                  </div>
                  <h3 className="mt-1 font-display text-2xl tracking-[-.04em] text-[#123a35]">{place.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#5e766e]">{place.description || `OpenStreetMap lists this place as a ${(place.kind ?? place.category).replaceAll("_", " ")}. A fuller editorial description is not available from the source yet.`}</p>
                  {place.address && <p className="mt-2 flex items-start gap-2 text-xs text-[#71857e]"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{place.address}</p>}
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#71857e]">
                    <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{place.openingHours || "Hours not listed"}</span>
                    <span>{place.priceStatus === "not_listed" ? "Price not listed" : ""}</span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
                    <a href={directions} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 border-b border-[#123a35]/30 pb-1 text-xs font-bold text-[#123a35]">How to get there <ArrowUpRight className="h-3.5 w-3.5" /></a>
                    {place.website && <a href={place.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 border-b border-[#123a35]/30 pb-1 text-xs font-bold text-[#123a35]">Official website <ArrowUpRight className="h-3.5 w-3.5" /></a>}
                    {place.wikipediaUrl && <a href={place.wikipediaUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 border-b border-[#123a35]/30 pb-1 text-xs font-bold text-[#123a35]">Read more <ArrowUpRight className="h-3.5 w-3.5" /></a>}
                    <a href={place.sourceUrl} target="_blank" rel="noreferrer" className="text-[11px] text-[#87958f] underline underline-offset-2">Source</a>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#123a35]/10 pt-3">
                    <label className="text-xs font-semibold text-[#647d75]">Add to</label>
                    <select value={targetDay} onChange={event => setTargetDay(Number(event.target.value))} className="h-9 max-w-[190px] rounded-lg border border-[#123a35]/15 bg-white px-2 text-xs text-[#123a35]">
                      {days.map((day, index) => <option key={day.day} value={index}>Day {day.day}: {day.title}</option>)}
                    </select>
                    <button type="button" disabled={alreadyAdded || days.length === 0} onClick={() => addPlace(place)} className="inline-flex h-9 items-center gap-2 border-b border-[#a84c1b] px-1 text-xs font-bold text-[#a84c1b] disabled:cursor-not-allowed disabled:opacity-50">{alreadyAdded ? "Added to trip" : <><Plus className="h-3.5 w-3.5" /> Add to day</>}</button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
