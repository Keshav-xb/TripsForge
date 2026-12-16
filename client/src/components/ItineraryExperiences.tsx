import { useCallback, useEffect, useState } from "react";
import { ExternalLink, MapPin, Plus, RefreshCw, ImageOff } from "lucide-react";
import { toast } from "sonner";
import { useTrip } from "@/contexts/TripContext";
import type { Activity, DayPlan, Interest } from "@/lib/tripData";

type ExperienceCategory = "attraction" | "culture" | "heritage" | "nature" | "adventure" | "food" | "nightlife" | "shopping" | "family" | "beach" | "wellness" | "photo";
type Experience = {
  id: string; name: string; category: ExperienceCategory; kind?: string; address?: string;
  location: { lat: number; lng: number }; website?: string; openingHours?: string; phone?: string;
  description?: string; imageUrl?: string; source: string; priceStatus: "not_listed";
};
const categories: Array<{ id: ExperienceCategory; label: string; interest: Interest }> = [
  { id: "attraction", label: "Attractions", interest: "Culture" },
  { id: "culture", label: "Culture", interest: "Culture" },
  { id: "heritage", label: "Heritage", interest: "History" },
  { id: "nature", label: "Nature", interest: "Nature" },
  { id: "adventure", label: "Adventure", interest: "Adventure" },
  { id: "food", label: "Food", interest: "Food" },
  { id: "nightlife", label: "Nightlife", interest: "Nightlife" },
  { id: "shopping", label: "Markets", interest: "Shopping" },
  { id: "family", label: "Family", interest: "Family" },
  { id: "beach", label: "Beaches", interest: "Beaches" },
  { id: "photo", label: "Viewpoints", interest: "Photography" },
];
const safeImage = (value?: string) => {
  if (!value) return "";
  try { const url = new URL(value); return url.protocol === "https:" ? url.toString() : ""; } catch { return ""; }
};

export default function ItineraryExperiences({ destination, lat, lng, days, activeDay, onDayChange }: {
  destination: string; lat: number; lng: number; days: DayPlan[]; activeDay: number; onDayChange: (index: number) => void;
}) {
  const { trip, updateTrip } = useTrip();
  const [category, setCategory] = useState<ExperienceCategory>("attraction");
  const [places, setPlaces] = useState<Experience[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      setPlaces([]); setError("A verified destination location is needed to find nearby places."); return;
    }
    setLoading(true); setError("");
    try {
      const input = encodeURIComponent(JSON.stringify({ json: { lat, lng, category, radius: 12000 } }));
      const response = await fetch(`/api/trpc/places.nearby?input=${input}`);
      if (!response.ok) throw new Error("Places provider is temporarily unavailable.");
      const payload = await response.json();
      if (payload.error) throw new Error("Places could not be retrieved from the map provider.");
      setPlaces(Array.isArray(payload.result?.data?.json?.places) ? payload.result.data.json.places : []);
    } catch {
      setPlaces([]);
      setError("Nearby places are unavailable right now. Your itinerary is safe. Try again shortly.");
    } finally { setLoading(false); }
  }, [lat, lng, category]);
  useEffect(() => { void load(); }, [load]);

  const addToDay = (place: Experience) => {
    const target = days[activeDay];
    if (!target) { toast.error("Create a day before adding places."); return; }
    const id = `osm-${place.id}`;
    if (days.some(day => day.activities.some(activity => activity.id === id))) {
      toast.message("This place is already in your itinerary."); return;
    }
    const interest = categories.find(item => item.id === place.category)?.interest ?? "Culture";
    const activity: Activity = {
      id, time: "", title: place.name,
      description: place.description || `Mapped as ${place.kind || place.category} in OpenStreetMap. A venue description is not available in the source record.`,
      category: interest, cost: 0, duration: "Visit duration not provided",
      distance: "Route distance not calculated", marker: target.activities.length + 1, location: place.location,
    };
    const nextDays = days.map((day, index) => index === activeDay
      ? { ...day, activities: [...day.activities, activity] } : day);
    updateTrip({ ...trip, days: nextDays });
    toast.success(`Added ${place.name} to Day ${target.day}`);
  };

  return <section className="mt-7 border-y border-[#123a35]/12 py-6" aria-label="Discover attractions for your itinerary">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="atlas-label text-[#a84c1b]">Build your days</p><h3 className="mt-1 font-display text-3xl tracking-[-.05em]">Find places worth your time</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-[#617a72]">Browse mapped places near {destination}. Open a place for its published details, then add it to the day you choose.</p></div>
      <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex min-h-10 items-center gap-2 border-b border-[#123a35]/20 text-sm font-semibold text-[#355752]"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh places</button>
    </div>
    <div className="mt-5 flex gap-5 overflow-x-auto border-b border-[#123a35]/10 pb-3" role="group" aria-label="Place categories">
      {categories.map(item => <button key={item.id} type="button" onClick={() => setCategory(item.id)} aria-pressed={category === item.id} className={`shrink-0 border-b-2 pb-2 text-sm font-semibold transition ${category === item.id ? "border-[#a84c1b] text-[#a84c1b]" : "border-transparent text-[#607a72] hover:text-[#123a35]"}`}>{item.label}</button>)}
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <label htmlFor="experience-day" className="text-xs font-bold uppercase tracking-wider text-[#698179]">Add places to</label>
      <select id="experience-day" value={activeDay} onChange={event => onDayChange(Number(event.target.value))} className="min-h-10 border-b border-[#123a35]/25 bg-transparent px-2 text-sm font-bold text-[#123a35]">
        {days.map((day, index) => <option key={day.day} value={index}>Day {day.day}: {day.title}</option>)}
      </select>
    </div>
    {loading && <p className="py-8 text-sm text-[#637e76]">Searching OpenStreetMap for places…</p>}
    {error && <div className="py-7 text-sm text-[#8a4f3d]" role="status">{error} <button type="button" onClick={() => void load()} className="ml-2 font-bold underline">Retry</button></div>}
    {!loading && !error && places.length === 0 && <p className="py-8 text-sm text-[#637e76]">No mapped places found in this category. Try another category or expand your search later.</p>}
    {!loading && places.length > 0 && <div className="divide-y divide-[#123a35]/10">
      {places.map(place => {
        const imageUrl = safeImage(place.imageUrl);
        const isOpen = expanded === place.id;
        const alreadyAdded = days.some(day => day.activities.some(activity => activity.id === `osm-${place.id}`));
        const directions = `https://www.google.com/maps/dir/?api=1&destination=${place.location.lat},${place.location.lng}`;
        return <article key={place.id} className="py-4">
          <div className="grid gap-4 sm:grid-cols-[116px_minmax(0,1fr)_auto] sm:items-center">
            <div className="aspect-[4/3] overflow-hidden bg-[#e9eee8] sm:w-[116px]">
              {imageUrl ? <img src={imageUrl} alt={place.name} loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-[#83958d]"><ImageOff className="h-5 w-5" /><span className="text-[10px]">No source photo</span></div>}
            </div>
            <div className="min-w-0">
              <button type="button" onClick={() => setExpanded(isOpen ? null : place.id)} aria-expanded={isOpen} className="text-left font-semibold text-[#203b34] hover:underline">{place.name}</button>
              <p className="mt-1 flex items-center gap-1 text-xs text-[#637e76]"><MapPin className="h-3 w-3 shrink-0" />{place.address || place.kind || "Address not listed"}</p>
              <p className="mt-1 text-[11px] text-[#7a8982]">OpenStreetMap · {place.openingHours ? "Hours listed, not live-verified" : "Hours not listed"} · Price not listed</p>
            </div>
            <button type="button" disabled={alreadyAdded} onClick={() => addToDay(place)} className="inline-flex min-h-10 items-center justify-center gap-2 border border-[#123a35]/20 px-3 text-xs font-bold text-[#244b40] disabled:opacity-50"><Plus className="h-4 w-4" />{alreadyAdded ? "Added" : `Add to Day ${days[activeDay]?.day ?? activeDay + 1}`}</button>
          </div>
          {isOpen && <div className="mt-4 grid gap-4 border-l-2 border-[#b66a3b]/45 pl-4 sm:grid-cols-[1fr_auto]">
            <div><p className="text-sm leading-6 text-[#49675e]">{place.description || "The map record does not include a published description for this place."}</p>
              <dl className="mt-3 grid gap-2 text-xs text-[#617a72] sm:grid-cols-2">
                <div><dt className="font-bold text-[#35564c]">Visiting hours</dt><dd>{place.openingHours || "Not listed. Confirm with the venue before visiting."}</dd></div>
                <div><dt className="font-bold text-[#35564c]">Admission</dt><dd>Price not listed by the map source.</dd></div>
                <div><dt className="font-bold text-[#35564c]">Getting there</dt><dd>Open directions to this mapped location. Travel time and route depend on your starting point and mode.</dd></div>
                <div><dt className="font-bold text-[#35564c]">Source</dt><dd>OpenStreetMap place record. Details may be incomplete.</dd></div>
              </dl>
            </div>
            <a href={directions} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 self-start border-b border-[#123a35]/20 text-sm font-semibold text-[#355752]">Directions <ExternalLink className="h-4 w-4" /></a>
          </div>}
        </article>;
      })}
    </div>}
    <p className="mt-4 text-[11px] leading-5 text-[#7a8982]">Map data © OpenStreetMap contributors. Photos and descriptions appear only when included in the source record. Verify venue details before travel.</p>
  </section>;
}
