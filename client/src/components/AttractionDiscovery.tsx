import { useMemo, useState } from "react";
import { Clock3, Compass, MapPin, Plus, RefreshCw, ExternalLink, MapPinned } from "lucide-react";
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
  const [targetDay, setTargetDay] = useState(0);
  const [added, setAdded] = useState<string[]>([]);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const [placeType, setPlaceType] = useState("all");
  const validLocation = Number.isFinite(location.lat) && Number.isFinite(location.lng) &&
    (location.lat !== 0 || location.lng !== 0);
  const result = trpc.places.nearby.useQuery(
    { lat: location.lat, lng: location.lng, category, radius: 20000 },
    { enabled: validLocation, retry: false, staleTime: 15 * 60 * 1000, refetchOnWindowFocus: false, placeholderData: previous => previous }
  );
  const places = useMemo(() => (result.data?.places ?? []) as Place[], [result.data?.places]);
  const placeTypes = useMemo(() => Array.from(new Set(places.map(place => (place.kind ?? place.category).toLowerCase().replaceAll("_", " ").trim()).filter(Boolean))).sort(), [places]);
  const visiblePlaces = placeType === "all" ? places : places.filter(place => (place.kind ?? place.category).toLowerCase().replaceAll("_", " ").trim() === placeType);
  const addPlace = (place: Place) => {
    if (added.includes(place.id)) return;
    onAdd(place, Math.min(targetDay, Math.max(0, days.length - 1)));
    setAdded(current => [...current, place.id]);
  };

  return (
    <section id="discover-attractions" className="mt-8 scroll-mt-24 border-y border-[#123a35]/15 py-7" aria-labelledby="attraction-discovery-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="atlas-label text-[#52645b]">Explore the destination</p>
          <h2 id="attraction-discovery-title" className="mt-2 font-display text-3xl tracking-[-.05em] sm:text-4xl">Discover by interest, then by place type.</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#627a72]">Explore nearby places, preview them on your trip map and add selected stops to a day.</p>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-[#647d75]">
          Add selected places to
          <select value={targetDay} onChange={event => setTargetDay(Number(event.target.value))} className="h-10 max-w-[190px] rounded-xl border border-[#123a35]/15 bg-white px-3 text-xs text-[#123a35]">
            {days.map((day, index) => <option key={day.day} value={index}>Day {day.day}: {day.title}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-6"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#71857e]">01 · Choose an experience</p><div className="mt-2 flex gap-2 overflow-x-auto border-b border-[#123a35]/15 pb-2" role="tablist" aria-label="Place categories">
        {categories.map(item => <button key={item.id} type="button" role="tab" aria-selected={category === item.id} onClick={() => { setCategory(item.id); setPlaceType("all"); }} className={`shrink-0 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${category === item.id ? "border-[#17312b] text-[#123a35]" : "border-transparent text-[#71857e] hover:text-[#123a35]"}`}>{item.label}</button>)}
      </div></div>
      {!validLocation ? (
        <p className="py-7 text-sm text-[#6b8078]">A verified map location is not available for this destination yet.</p>
      ) : result.isLoading && places.length === 0 ? (
        <div className="flex items-center gap-3 py-8 text-sm text-[#627a72]"><RefreshCw className="h-4 w-4 animate-spin" />Finding places around {destination}…</div>
      ) : result.isError && places.length === 0 ? (
        <div className="py-7">
          <p className="font-semibold text-[#123a35]">Place discovery is temporarily unavailable.</p>
          <p className="mt-1 text-sm text-[#71857e]">Your itinerary is safe. Try again without losing your selected stops.</p>
          <button type="button" onClick={() => void result.refetch()} className="mt-3 inline-flex items-center gap-2 border-b border-[#17312b] pb-1 text-sm font-bold text-[#52645b]"><RefreshCw className="h-4 w-4" /> Try again</button>
        </div>
      ) : places.length === 0 ? (
        <div className="py-7">
          <p className="font-semibold text-[#123a35]">No matching places found in this category.</p>
          <p className="mt-1 text-sm text-[#71857e]">Try another interest. A category with no mapped results does not mean the destination has no experiences.</p>
        </div>
      ) : (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#71857e]">02 · Explore place types</p><p className="mt-1 text-xs font-semibold text-[#71857e]">{visiblePlaces.length} places · {destination}</p></div>
            {result.isFetching && <span className="inline-flex items-center gap-1.5 text-[11px] text-[#71857e]"><RefreshCw className="h-3 w-3 animate-spin" />Updating</span>}
          </div>
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by place type"><button type="button" onClick={() => setPlaceType("all")} className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${placeType === "all" ? "bg-[#123a35] text-white" : "bg-[#e9eee8] text-[#567068]"}`}>All types</button>{placeTypes.map(type => <button key={type} type="button" onClick={() => setPlaceType(type)} className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold capitalize ${placeType === type ? "bg-[#123a35] text-white" : "bg-[#e9eee8] text-[#567068]"}`}>{type}</button>)}</div>
          <div className="max-h-[440px] divide-y divide-[#123a35]/10 overflow-y-auto overscroll-contain border-y border-[#123a35]/10 pr-1">
            {visiblePlaces.map(place => {
              const alreadyAdded = added.includes(place.id);
              const hasImage = Boolean(place.image && !failedImages.includes(place.id));
              return (
                <article key={place.id} className="flex min-w-0 items-center gap-3 py-3">
                  <div className="relative h-[76px] w-[88px] shrink-0 overflow-hidden rounded-lg bg-[#e7ece5]">
                    {hasImage ? <img src={place.image} alt={`${place.name} in ${destination}`} loading="lazy" className="h-full w-full object-cover" onError={() => setFailedImages(current => [...current, place.id])} /> : <div className="flex h-full flex-col items-center justify-center gap-1 text-[#70877e]"><Compass className="h-5 w-5" /><span className="text-[9px]">No photo</span></div>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <p className="text-[9px] font-bold uppercase tracking-[.13em] text-[#52645b]">{(place.kind ?? place.category).replaceAll("_", " ")}</p>
                      {place.openingHours && <span className="inline-flex items-center gap-1 text-[10px] text-[#71857e]"><Clock3 className="h-3 w-3" />Hours listed</span>}
                    </div>
                    <h3 className="mt-0.5 line-clamp-1 font-display text-lg leading-tight tracking-[-.03em] text-[#123a35]">{place.name}</h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#647d75]">{place.description || "Local map listing. Visitor details have not been independently verified."}</p>
                    {place.address && <p className="mt-1 flex items-start gap-1 text-[10px] text-[#87958f]"><MapPin className="mt-0.5 h-3 w-3 shrink-0" /><span className="line-clamp-1">{place.address}</span></p>}
                    <details className="mt-2">
                      <summary className="w-fit cursor-pointer text-[10px] font-bold text-[#45645b] underline decoration-[#45645b]/35 underline-offset-4">Place details & how to get there</summary>
                      <div className="mt-2 space-y-2 border-l-2 border-[#d9e3d9] pl-3">
                        <p className="text-xs leading-5 text-[#536d64]">{place.description || `${place.name} is listed in OpenStreetMap. A detailed visitor description is not currently available.`}</p>
                        {place.address && <p className="text-[11px] leading-5 text-[#71857e]">{place.address}</p>}
                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                          <a href={`https://www.openstreetmap.org/?mlat=${place.location.lat}&mlon=${place.location.lng}#map=16/${place.location.lat}/${place.location.lng}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#52645b]"><MapPinned className="h-3 w-3" />Open exact location</a>
                          {place.website && <a href={place.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#45645b]">Official site <ExternalLink className="h-3 w-3" /></a>}
                          {place.wikipediaUrl && <a href={place.wikipediaUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#45645b]">Background <ExternalLink className="h-3 w-3" /></a>}
                          {place.sourceUrl && <a href={place.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#45645b]">Listing source <ExternalLink className="h-3 w-3" /></a>}
                        </div>
                        <p className="text-[10px] text-[#87958f]">Map pin shows the mapped place location. Confirm opening hours and access conditions with the venue before visiting.</p>
                      </div>
                    </details>
                  </div>
                  <button type="button" disabled={alreadyAdded || days.length === 0} onClick={() => addPlace(place)} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-[#202b28]/24 px-3 py-2 text-[10px] font-bold text-[#52645b] transition-colors hover:bg-[#fff3e8] disabled:cursor-not-allowed disabled:opacity-50">{alreadyAdded ? "Added" : <><Plus className="h-3 w-3" /> Add</>}</button>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
