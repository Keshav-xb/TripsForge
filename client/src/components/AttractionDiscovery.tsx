import { useMemo, useState } from "react";
import { Clock3, Compass, MapPin, Plus, RefreshCw, ExternalLink } from "lucide-react";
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
  const validLocation = Number.isFinite(location.lat) && Number.isFinite(location.lng) &&
    (location.lat !== 0 || location.lng !== 0);
  const result = trpc.places.nearby.useQuery(
    { lat: location.lat, lng: location.lng, category, radius: 20000 },
    { enabled: validLocation, retry: false, staleTime: 15 * 60 * 1000, refetchOnWindowFocus: false, placeholderData: previous => previous }
  );
  const places = useMemo(() => (result.data?.places ?? []) as Place[], [result.data?.places]);
  const addPlace = (place: Place) => {
    if (added.includes(place.id)) return;
    onAdd(place, Math.min(targetDay, Math.max(0, days.length - 1)));
    setAdded(current => [...current, place.id]);
  };

  return (
    <section id="discover-attractions" className="mt-8 scroll-mt-24 border-y border-[#123a35]/15 py-7" aria-labelledby="attraction-discovery-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="atlas-label text-[#a84c1b]">Build your days</p>
          <h2 id="attraction-discovery-title" className="mt-2 font-display text-3xl tracking-[-.05em] sm:text-4xl">Find places worth your time.</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#627a72]">Browse nearby experiences, choose a day and add only the places you want.</p>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-[#647d75]">
          Add selected places to
          <select value={targetDay} onChange={event => setTargetDay(Number(event.target.value))} className="h-10 max-w-[190px] rounded-xl border border-[#123a35]/15 bg-white px-3 text-xs text-[#123a35]">
            {days.map((day, index) => <option key={day.day} value={index}>Day {day.day}: {day.title}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-5 flex gap-2 overflow-x-auto border-b border-[#123a35]/15 pb-2" role="tablist" aria-label="Place categories">
        {categories.map(item => <button key={item.id} type="button" role="tab" aria-selected={category === item.id} onClick={() => setCategory(item.id)} className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${category === item.id ? "bg-[#123a35] text-white" : "bg-white/70 text-[#71857e] hover:bg-[#e7eee8] hover:text-[#123a35]"}`}>{item.label}</button>)}
      </div>
      {!validLocation ? (
        <p className="py-7 text-sm text-[#6b8078]">A verified map location is not available for this destination yet.</p>
      ) : result.isLoading && places.length === 0 ? (
        <div className="flex items-center gap-3 py-8 text-sm text-[#627a72]"><RefreshCw className="h-4 w-4 animate-spin" />Finding places around {destination}…</div>
      ) : result.isError && places.length === 0 ? (
        <div className="py-7">
          <p className="font-semibold text-[#123a35]">Place discovery is temporarily unavailable.</p>
          <p className="mt-1 text-sm text-[#71857e]">Your itinerary is safe. Try again without losing your selected stops.</p>
          <button type="button" onClick={() => void result.refetch()} className="mt-3 inline-flex items-center gap-2 border-b border-[#a84c1b] pb-1 text-sm font-bold text-[#a84c1b]"><RefreshCw className="h-4 w-4" /> Try again</button>
        </div>
      ) : places.length === 0 ? (
        <div className="py-7">
          <p className="font-semibold text-[#123a35]">No matching places found in this category.</p>
          <p className="mt-1 text-sm text-[#71857e]">Try another interest. A category with no mapped results does not mean the destination has no experiences.</p>
        </div>
      ) : (
        <div className="mt-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#71857e]">{places.length} places · {destination}</p>
            {result.isFetching && <span className="inline-flex items-center gap-1.5 text-[11px] text-[#71857e]"><RefreshCw className="h-3 w-3 animate-spin" />Updating</span>}
          </div>
          <div className="grid max-h-[620px] gap-3 overflow-y-auto overscroll-contain pr-1 sm:grid-cols-2 xl:grid-cols-3">
            {places.map(place => {
              const alreadyAdded = added.includes(place.id);
              const hasImage = Boolean(place.image && !failedImages.includes(place.id));
              return (
                <article key={place.id} className="flex min-w-0 gap-3 rounded-2xl border border-[#123a35]/10 bg-[#fffdf8] p-3 transition-colors hover:border-[#a84c1b]/35">
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#e7ece5] sm:h-28 sm:w-28">
                    {hasImage ? <img src={place.image} alt={`${place.name} in ${destination}`} loading="lazy" className="h-full w-full object-cover" onError={() => setFailedImages(current => [...current, place.id])} /> : <div className="flex h-full flex-col items-center justify-center gap-1 text-[#70877e]"><Compass className="h-5 w-5" /><span className="text-[9px]">Photo unavailable</span></div>}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="text-[9px] font-bold uppercase tracking-[.13em] text-[#a84c1b]">{(place.kind ?? place.category).replaceAll("_", " ")}</p>
                    <h3 className="mt-1 line-clamp-2 font-display text-lg leading-tight tracking-[-.03em] text-[#123a35]">{place.name}</h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#647d75]">{place.description || "Local place listing. Visitor details have not been independently verified."}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-2">
                      {place.openingHours && <span className="inline-flex items-center gap-1 text-[10px] text-[#71857e]"><Clock3 className="h-3 w-3" />Hours listed</span>}
                      {place.website && <a href={place.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#45645b]">Website <ExternalLink className="h-3 w-3" /></a>}
                      {place.wikipediaUrl && <a href={place.wikipediaUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#45645b]">Details <ExternalLink className="h-3 w-3" /></a>}
                    </div>
                    {place.address && <p className="mt-1 flex items-start gap-1 text-[10px] text-[#87958f]"><MapPin className="mt-0.5 h-3 w-3 shrink-0" /><span className="line-clamp-1">{place.address}</span></p>}
                    <button type="button" disabled={alreadyAdded || days.length === 0} onClick={() => addPlace(place)} className="mt-2 inline-flex min-h-8 items-center justify-center gap-1.5 self-start rounded-full border border-[#a84c1b]/40 px-3 py-1.5 text-[10px] font-bold text-[#a84c1b] transition-colors hover:bg-[#fff3e8] disabled:cursor-not-allowed disabled:opacity-50">{alreadyAdded ? "Added to trip" : <><Plus className="h-3 w-3" /> Add to Day {days[Math.min(targetDay, Math.max(0, days.length - 1))]?.day ?? 1}</>}</button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
