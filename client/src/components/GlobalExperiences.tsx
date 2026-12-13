import { useCallback, useEffect, useState } from "react";
import { ExternalLink, MapPin, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useTrip } from "@/contexts/TripContext";
import { buildTrip, defaultPlan, type Activity, type Interest } from "@/lib/tripData";

type ExperienceCategory = "attraction" | "culture" | "heritage" | "nature" | "adventure" | "food" | "nightlife" | "shopping" | "family" | "beach" | "wellness" | "photo";
type Experience = {
  id: string; name: string; category: ExperienceCategory; kind?: string; address?: string;
  location: { lat: number; lng: number }; website?: string; openingHours?: string; phone?: string;
  source: string; priceStatus: "not_listed";
};
const categories: Array<{ id: ExperienceCategory; label: string; interest: Interest }> = [
  { id: "attraction", label: "Top attractions", interest: "Culture" },
  { id: "culture", label: "Culture & arts", interest: "Culture" },
  { id: "heritage", label: "History & heritage", interest: "History" },
  { id: "nature", label: "Nature & outdoors", interest: "Nature" },
  { id: "adventure", label: "Adventure & sport", interest: "Adventure" },
  { id: "food", label: "Food experiences", interest: "Food" },
  { id: "nightlife", label: "Nightlife & music", interest: "Nightlife" },
  { id: "shopping", label: "Markets & shopping", interest: "Shopping" },
  { id: "family", label: "Family activities", interest: "Family" },
  { id: "beach", label: "Beaches", interest: "Beaches" },
  { id: "wellness", label: "Wellness", interest: "Nature" },
  { id: "photo", label: "Photo spots", interest: "Photography" },
];

export default function GlobalExperiences({ destination, lat, lng }: { destination: string; lat: number; lng: number }) {
  const { trip, updateTrip } = useTrip();
  const [category, setCategory] = useState<ExperienceCategory>("attraction");
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const input = encodeURIComponent(JSON.stringify({ json: { lat, lng, category, radius: 12000 } }));
      const response = await fetch(`/api/trpc/places.nearby?input=${input}`);
      if (!response.ok) throw new Error("EXPERIENCES_UNAVAILABLE");
      const payload = await response.json();
      if (payload.error) throw new Error(payload.error.json?.message ?? "EXPERIENCES_UNAVAILABLE");
      setExperiences(payload.result?.data?.json?.places ?? []);
    } catch {
      setExperiences([]);
      setError("Experiences could not be loaded right now. Try again in a moment.");
    } finally { setLoading(false); }
  }, [lat, lng, category]);
  useEffect(() => { void load(); }, [load]);

  const addToItinerary = (place: Experience) => {
    const matchingTrip = trip.destination.name.trim().toLowerCase() === destination.trim().toLowerCase();
    const baseTrip = matchingTrip ? trip : buildTrip({
      ...defaultPlan, destination, destinationLocation: { lat, lng },
    });
    const selected = categories.find(item => item.id === place.category);
    const activity: Activity = {
      id: `experience-${place.id}`, time: "", title: place.name,
      description: [
        place.address || "Location details not listed",
        place.openingHours ? `Opening hours: ${place.openingHours}` : "Check opening hours before visiting",
        "Admission or activity price is not listed by the map source. Confirm directly with the venue.",
      ].join(" · "),
      category: selected?.interest ?? "Culture", cost: 0,
      duration: "1-2 hr (planning estimate)", distance: "To be routed",
      marker: 1, location: place.location,
    };
    const days = baseTrip.days.length ? baseTrip.days.map(day => ({ ...day, activities: [...day.activities] })) : [];
    const targetDay = days[0] ?? { day: 1, title: "Day 1", subtitle: "Your experiences", activities: [] };
    if (!days.length) days.push(targetDay);
    if (days.some(day => day.activities.some(item => item.id === activity.id))) {
      toast.message("This experience is already in your itinerary"); return;
    }
    days[0] = { ...targetDay, activities: [...targetDay.activities, { ...activity, marker: targetDay.activities.length + 1 }] };
    updateTrip({ ...baseTrip, days, budget: { ...baseTrip.budget, activities: baseTrip.budget.activities + activity.cost } });
    toast.success("Added to Day 1 of your itinerary");
  };

  return <section className="border-y border-[#123a35]/10 bg-[#f7f7f4] px-5 py-9 sm:px-8 lg:px-10 lg:py-12">
    <div className="mx-auto max-w-[1440px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#55736a]">Discover this destination</p><h2 className="mt-2 font-display text-3xl tracking-[-.04em] sm:text-4xl">Experiences in {destination}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#637e76]">Real mapped places and things to do, grouped by what you want to experience.</p></div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 border-b border-[#123a35]/20 py-2 text-sm font-semibold"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
      </div>
      <div className="mt-6 flex gap-2 overflow-x-auto overflow-y-hidden pb-2 scrollbar-hidden" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
        {categories.map(item => <button key={item.id} type="button" onClick={() => setCategory(item.id)} aria-pressed={category === item.id} className={`shrink-0 border px-4 py-2.5 text-sm font-semibold transition ${category === item.id ? "border-[#244b40] bg-[#244b40] text-white" : "border-[#123a35]/15 bg-white text-[#38564d] hover:border-[#244b40]"}`}>{item.label}</button>)}
      </div>
      {loading && <p className="py-8 text-sm text-[#637e76]">Finding mapped experiences…</p>}
      {error && <p role="alert" className="py-8 text-sm text-[#8a4f3d]">{error}</p>}
      {!loading && !error && experiences.length === 0 && <p className="py-8 text-sm text-[#637e76]">No mapped results in this category yet. Try a nearby category or refresh.</p>}
      {!loading && experiences.length > 0 && <div className="mt-5 divide-y divide-[#123a35]/10 border-y border-[#123a35]/10">
        {experiences.map(place => <article key={place.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="min-w-0 flex-1"><h3 className="font-semibold text-[#243b35]">{place.name}</h3><p className="mt-1 flex items-center gap-1 text-xs text-[#637e76]"><MapPin className="h-3 w-3 shrink-0" />{place.address || place.kind || "Address not listed"}{place.openingHours ? ` · ${place.openingHours}` : ""}</p><p className="mt-1 text-[11px] text-[#7a8982]">Source: OpenStreetMap · Price and live availability not supplied</p></div>
          <div className="flex items-center gap-3"><a aria-label={`View ${place.name} on map`} href={`https://www.openstreetmap.org/?mlat=${place.location.lat}&mlon=${place.location.lng}#map=17/${place.location.lat}/${place.location.lng}`} target="_blank" rel="noreferrer" className="p-2 text-[#45645a]"><ExternalLink className="h-4 w-4" /></a><button type="button" onClick={() => addToItinerary(place)} className="inline-flex items-center gap-2 bg-[#243b35] px-4 py-2.5 text-sm font-semibold text-white"><Plus className="h-4 w-4" /> Add to itinerary</button></div>
        </article>)}
      </div>}
      <p className="mt-4 text-[11px] leading-5 text-[#7a8982]">Mapped discovery is not a booking confirmation. Venue details, opening hours and prices should be verified before travel.</p>
    </div>
  </section>;
}
