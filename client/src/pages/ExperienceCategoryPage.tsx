import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Clock3, MapPin, Plus, ShieldCheck } from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { toast } from "sonner";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { useTrip } from "@/contexts/TripContext";
import { buildTrip, defaultPlan, type Activity } from "@/lib/tripData";
import { setPageSEO } from "@/lib/seo";

const catalog: Record<string, { title: string; intro: string; image: string; description: string }> = {
  attraction: { title: "Top attractions", intro: "The landmarks and signature sights that help define a destination.", description: "Explore well-known sights, public landmarks and visitor highlights.", image: "https://images.unsplash.com/photo-1540959733332-eab4de8f0f1b?auto=format&fit=crop&w=1800&q=90" },
  culture: { title: "Culture & arts", intro: "Museums, galleries, performance spaces and local creativity.", description: "Find places to experience the creative life of the city, from galleries to cultural venues.", image: "https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=1800&q=90" },
  heritage: { title: "History & heritage", intro: "Historic districts, monuments and places shaped by the past.", description: "Explore historic sites and landmarks that reveal the character and history of the destination.", image: "https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=1800&q=90" },
  nature: { title: "Nature & outdoors", intro: "Gardens, trails, viewpoints and open-air escapes.", description: "Find outdoor spaces and natural places for a slower day or an active adventure.", image: "https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1800&q=90" },
  adventure: { title: "Adventure & sport", intro: "Active days, outdoor challenges and sport.", description: "Discover mapped outdoor activity locations and sports venues around the destination.", image: "https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=1800&q=90" },
  food: { title: "Food experiences", intro: "Markets, food halls and places to explore local flavours.", description: "Browse food-related places and markets. Check menus and availability directly before visiting.", image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1800&q=90" },
  nightlife: { title: "Nightlife & music", intro: "Live music, evening districts and after-dark culture.", description: "Explore mapped music, nightlife and evening venues across the city.", image: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1800&q=90" },
  shopping: { title: "Markets & shopping", intro: "Street markets, design stores and local makers.", description: "Find shopping areas, markets and places to discover local products and design.", image: "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1800&q=90" },
  family: { title: "Family activities", intro: "Easy-going attractions and activities for all ages.", description: "Browse family-oriented attractions and places to spend time together.", image: "https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=1800&q=90" },
  beach: { title: "Beaches", intro: "Coastlines, waterfronts and places to slow down.", description: "Discover beaches and waterfront locations around the destination.", image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1800&q=90" },
  wellness: { title: "Wellness", intro: "Quiet spaces and restorative experiences.", description: "Find wellness-related venues and calm spaces for a restorative break.", image: "https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1800&q=90" },
  photo: { title: "Photo spots", intro: "Scenic viewpoints and memorable city angles.", description: "Explore mapped viewpoints and scenic places worth adding to your route.", image: "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1800&q=90" },
};
type Place = { id: string; name: string; category: string; kind?: string; address?: string; location: { lat: number; lng: number }; website?: string; openingHours?: string; phone?: string; imageUrl?: string; description?: string; sourceUrl?: string };
export default function ExperienceCategoryPage() {
  const [, params] = useRoute("/experiences/:category");
  const [, navigate] = useLocation();
  const category = params?.category ?? "attraction";
  const info = catalog[category] ?? catalog.attraction;
  const searchParams = new URLSearchParams(window.location.search);
  const destination = searchParams.get("destination") ?? "your destination";
  const destinationLat = Number(searchParams.get("lat"));
  const destinationLng = Number(searchParams.get("lng"));
  const [places, setPlaces] = useState<Place[]>([]);
  const [failedImageIds, setFailedImageIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { trip, updateTrip } = useTrip();
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true); setError("");
      try {
        let point = Number.isFinite(destinationLat) && Number.isFinite(destinationLng) && Math.abs(destinationLat) <= 90 && Math.abs(destinationLng) <= 180
          ? { lat: destinationLat, lng: destinationLng } : null;
        if (!point) {
          const search = await fetch(`/api/trpc/location.search?input=${encodeURIComponent(JSON.stringify({ json: { query: destination } }))}`);
          if (!search.ok) throw new Error("We could not locate this destination right now.");
          const searchData = await search.json();
          const candidate = searchData?.result?.data?.json?.results?.[0];
          if (!candidate?.placeId) throw new Error("Choose a recognised destination to explore places.");
          const resolvedResponse = await fetch(`/api/trpc/location.resolve?input=${encodeURIComponent(JSON.stringify({ json: { placeId: candidate.placeId, query: candidate.description } }))}`);
          if (!resolvedResponse.ok) throw new Error("Destination coordinates are unavailable.");
          const resolved = await resolvedResponse.json();
          point = resolved?.result?.data?.json?.location;
        }
        if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) throw new Error("Destination coordinates are unavailable.");
        const input = encodeURIComponent(JSON.stringify({ json: { lat: point.lat, lng: point.lng, category, radius: 25000 } }));
        const response = await fetch(`/api/trpc/places.nearby?input=${input}`);
        if (!response.ok) throw new Error("Places are temporarily unavailable. Please try again.");
        const payload = await response.json();
        const result = payload?.result?.data?.json?.places;
        if (!Array.isArray(result)) throw new Error("Place information could not be read.");
        if (active) setPlaces(result);
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : "Places could not be loaded."); }
      finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [category, destination, destinationLat, destinationLng]);
  const addPlace = (place: Place) => {
    const matching = trip.destination.name.trim().toLowerCase() === destination.trim().toLowerCase();
    const base = matching ? trip : buildTrip({ ...defaultPlan, destination });
    const activity: Activity = { id: `experience-${place.id}`, time: "", title: place.name, description: [place.address || "Location details not listed", place.openingHours ? `Listed hours: ${place.openingHours}` : "Opening hours not listed", "Check current details with the venue before visiting."].join(" · "), category: "Culture", cost: 0, priceStatus: "not_listed", duration: "1-2 hr (planning estimate)", distance: "To be routed", marker: 1, location: place.location };
    const days = base.days.map(day => ({ ...day, activities: [...day.activities] }));
    if (days.some(day => day.activities.some(item => item.id === activity.id))) { toast.message("Already added to your itinerary"); return; }
    if (!days.length) days.push({ day: 1, title: "Day 1", subtitle: "Your experiences", activities: [] });
    days[0] = { ...days[0], activities: [...days[0].activities, { ...activity, marker: days[0].activities.length + 1 }] };
    updateTrip({ ...base, days }); toast.success("Added to your itinerary");
  };
  const features = useMemo(() => places.length ? Array.from(new Set(places.map(place => place.kind).filter(Boolean))).slice(0, 4) : [], [places]);
  return <div className="min-h-screen bg-[#f7f4eb] text-[#173c34]"><SiteHeader /><main>
    <section className="relative isolate min-h-[340px] overflow-hidden bg-[#173c34] sm:min-h-[430px]">{places.find(place => place.imageUrl && !failedImageIds.includes(place.id))?.imageUrl && <img src={places.find(place => place.imageUrl && !failedImageIds.includes(place.id))?.imageUrl} alt={destination + " " + info.title} className="absolute inset-0 -z-20 h-full w-full object-cover" onError={event => { event.currentTarget.style.display = "none"; }} />}<div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071d19]/90 via-[#071d19]/65 to-[#071d19]/35" /><div className="mx-auto flex min-h-[340px] max-w-[1440px] flex-col justify-end px-5 pb-10 pt-24 sm:min-h-[430px] sm:px-10 sm:pb-14"><button onClick={() => navigate(`/itinerary`)} className="mb-auto inline-flex w-fit items-center gap-2 rounded-full border border-white/30 px-4 py-2 text-sm font-semibold text-white"><ArrowLeft className="h-4 w-4" /> Back to itinerary</button><p className="text-xs font-bold uppercase tracking-[.2em] text-white/75">Explore {destination}</p><h1 className="mt-3 max-w-3xl font-display text-4xl tracking-[-.05em] text-white sm:text-6xl">{info.title}</h1><p className="mt-3 max-w-xl text-sm leading-6 text-white/85 sm:text-base">{info.intro}</p></div></section>
    <section className="mx-auto max-w-[1440px] px-5 py-10 sm:px-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-[#b65e32]">A closer look</p><h2 className="mt-2 font-display text-3xl tracking-[-.04em] sm:text-4xl">Places worth exploring</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#657a72]">{info.description}</p></div><span className="text-xs font-semibold text-[#657a72]">{places.length} places found</span></div>
      {features.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{features.map(feature => <span key={feature} className="rounded-full border border-[#173c34]/15 bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#45645a]">{feature}</span>)}</div>}
      {loading && <p className="py-12 text-sm text-[#657a72]">Finding places in {destination}…</p>}
      {error && <div className="mt-8 rounded-2xl border border-[#a55d42]/20 bg-white p-6"><p className="text-sm text-[#8a4f3d]">{error}</p><button onClick={() => window.location.reload()} className="mt-4 rounded-full bg-[#173c34] px-5 py-2.5 text-sm font-semibold text-white">Try again</button></div>}
      {!loading && !error && places.length === 0 && <p className="py-12 text-sm text-[#657a72]">No mapped places found in this category yet.</p>}
      {!loading && places.length > 0 && <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{places.map(place => <article key={place.id} className="overflow-hidden rounded-[1.25rem] border border-[#173c34]/10 bg-[#fffdf8] shadow-[0_12px_30px_-28px_rgba(10,40,34,.5)]"><div className="relative h-48 overflow-hidden">{place.imageUrl && !failedImageIds.includes(place.id) ? <img src={place.imageUrl} alt={place.name} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedImageIds(current => [...current, place.id])} className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,#dce7d8,#9eafa2_55%,#36594f)] px-6 text-center"><span className="font-display text-2xl text-white/90">{place.name}</span></div>}<span className="absolute bottom-3 left-3 rounded-full bg-[#fffdf2]/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#31564b]">{place.kind || info.title}</span></div><div className="p-5"><h3 className="font-display text-2xl leading-tight">{place.name}</h3><p className="mt-2 flex items-start gap-2 text-xs leading-5 text-[#657a72]"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{place.address || "Location mapped"}</p><p className="mt-3 text-sm leading-6 text-[#526b62]">{place.description || (place.openingHours ? `Listed hours: ${place.openingHours}` : "Opening hours have not been listed. Check current details before visiting.")}</p><div className="mt-4 flex flex-wrap gap-2">{place.openingHours && <span className="inline-flex items-center gap-1 rounded-full bg-[#e9f0e8] px-2.5 py-1 text-[10px] font-semibold text-[#426b50]"><Clock3 className="h-3 w-3" /> Hours listed</span>}{place.website && <span className="inline-flex items-center gap-1 rounded-full bg-[#edf0f4] px-2.5 py-1 text-[10px] font-semibold text-[#4c627b]"><ShieldCheck className="h-3 w-3" /> Website listed</span>}</div><div className="mt-5 flex items-center justify-between gap-3 border-t border-[#173c34]/10 pt-4"><a href={`https://www.openstreetmap.org/?mlat=${place.location.lat}&mlon=${place.location.lng}#map=17/${place.location.lat}/${place.location.lng}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#45645a]">View location <ArrowUpRight className="h-3.5 w-3.5" /></a><button onClick={() => addPlace(place)} className="inline-flex items-center gap-2 rounded-full bg-[#173c34] px-4 py-2.5 text-xs font-bold text-white"><Plus className="h-3.5 w-3.5" /> Add to trip</button></div></div></article>)}</div>}
      <p className="mt-8 text-[11px] leading-5 text-[#78877f]">Descriptions are category guidance, not venue endorsements. Confirm opening hours, admission and availability directly before travel. Map data © OpenStreetMap contributors.</p>
    </section>
  </main><SiteFooter /></div>;
}
