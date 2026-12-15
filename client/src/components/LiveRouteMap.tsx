import { useCallback, useMemo, useState } from "react";
import { MapPinned, Plus, LoaderCircle, ExternalLink } from "lucide-react";
import { MapView, type MapMarker } from "@/components/Map";
import type { Activity, Destination, DiscoveredPlace } from "@/lib/tripData";
import { trpc } from "@/lib/trpc";

type LiveRouteMapProps = {
  destination: Destination;
  activities: Activity[];
  selectedId?: string;
  onSelect: (activityId: string) => void;
  onPlacesDiscovered?: (places: DiscoveredPlace[]) => void;
  route?: { available: boolean; distanceKm?: number; duration?: string; geometry?: string | null; mode?: "driving" | "walking" | "bicycling"; resolvedStops?: Array<{ id?: string; title: string; location?: { lat: number; lng: number }; geocoded?: boolean; formattedAddress?: string }> };
  mode?: "driving" | "walking" | "bicycling";
  onModeChange?: (mode: "driving" | "walking" | "bicycling") => void;
};

export default function LiveRouteMap({ destination, activities, selectedId, onSelect, onPlacesDiscovered, route, mode = "driving", onModeChange }: LiveRouteMapProps) {
  const [selectedPlaces, setSelectedPlaces] = useState<string[]>([]);
  const nearby = trpc.places.nearby.useQuery({ lat: destination.location.lat, lng: destination.location.lng, radiusMeters: 5000, limit: 30 }, { staleTime: 1000 * 60 * 15, retry: false });
  const discoveredPlaces: DiscoveredPlace[] = (nearby.data?.results ?? []).map(place => ({ id: place.id, name: place.name, category: "Local pick", location: place.location, sourceUrl: place.sourceUrl }));
  const addSelectedPlaces = () => { const chosen = discoveredPlaces.filter(place => selectedPlaces.includes(place.id)); if (chosen.length) onPlacesDiscovered?.(chosen); setSelectedPlaces([]); };
  const markers = useMemo<MapMarker[]>(() => activities.flatMap(activity => {
    const resolved = route?.resolvedStops?.find(stop => stop.id === activity.id || (!stop.id && stop.title === activity.title));
    const position = resolved?.location ?? activity.location;
    return position ? [{
      id: activity.id,
      label: activity.title,
      position,
      description: [activity.time, activity.description, resolved?.formattedAddress].filter(Boolean).join(" · "),
    }] : [];
  }), [activities, route?.resolvedStops]);
  const handleMarkerClick = useCallback((id: string) => onSelect(id), [onSelect]);

  return (
    <section className="relative mt-0 overflow-hidden rounded-[1.5rem] border border-[#123a35]/10 bg-[#eaf1ed] shadow-[0_18px_35px_-30px_rgba(18,58,53,.45)]" aria-label={`Map for ${destination.name}`}>
      <MapView
        key={destination.name}
        initialCenter={destination.location}
        initialZoom={destination.name === "Kerala" ? 9 : 12}
        markers={markers}
        routeGeometry={route?.available ? route.geometry : null}
        selectedMarkerId={selectedId}
        onMarkerClick={handleMarkerClick}
        className="h-[560px] sm:h-[620px]"
      />
      <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-[#fffdf8]/95 px-3 py-2 text-xs font-bold text-[#123a35] shadow-sm">
        <MapPinned className="h-3.5 w-3.5 text-[#e6651b]" /> Interactive map · {destination.name}
      </div>
      <div className="absolute right-3 top-3 flex gap-1 rounded-full bg-[#fffdf8]/95 p-1 shadow-sm">
        {(["driving", "walking", "bicycling"] as const).map(item => (
          <button key={item} type="button" onClick={() => onModeChange?.(item)} className={`rounded-full px-3 py-1.5 text-[11px] font-black capitalize ${mode === item ? "bg-[#123a35] text-white" : "text-[#55736b]"}`}>{item}</button>
        ))}
      </div>
      <div className="absolute bottom-3 left-3 rounded-xl bg-[#123a35]/95 px-3 py-2 text-xs font-bold text-white shadow-sm">
        {route?.available && route.distanceKm ? `${route.distanceKm} km · ${route.duration ?? "route estimate"}` : markers.length ? `${markers.length} itinerary stops · select a pin for details` : "Map view · no mapped itinerary stops yet"}
      </div>
      <div className="border-t border-[#123a35]/10 bg-[#fffdf8] p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[10px] font-black uppercase tracking-[.16em] text-[#a84c1b]">OpenStreetMap discovery</p><h3 className="mt-1 font-display text-xl tracking-[-.03em] text-[#123a35]">Places around {destination.name}</h3><p className="mt-1 text-xs leading-5 text-[#698078]">Real mapped places within 5 km. Opening hours, prices and availability are not verified.</p></div>
          <button type="button" disabled={!selectedPlaces.length} onClick={addSelectedPlaces} className="inline-flex items-center gap-2 rounded-full bg-[#123a35] px-4 py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"><Plus className="h-3.5 w-3.5" /> Add selected ({selectedPlaces.length})</button>
        </div>
        {nearby.isLoading ? <p className="mt-4 flex items-center gap-2 text-sm text-[#698078]"><LoaderCircle className="h-4 w-4 animate-spin" /> Finding mapped places…</p> : nearby.isError ? <p role="status" className="mt-4 text-sm text-[#698078]">Place discovery is temporarily unavailable. Your existing itinerary is unchanged.</p> : discoveredPlaces.length === 0 ? <p role="status" className="mt-4 text-sm text-[#698078]">No named places were returned for this area.</p> :
          <div className="mt-4 grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">{discoveredPlaces.map(place => <label key={place.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#123a35]/10 px-3 py-3 transition-colors hover:border-[#a84c1b]/40">
            <input type="checkbox" checked={selectedPlaces.includes(place.id)} onChange={event => setSelectedPlaces(current => event.target.checked ? [...current, place.id] : current.filter(id => id !== place.id))} className="mt-1 accent-[#123a35]" />
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-[#123a35]">{place.name}</span><span className="mt-1 block text-[11px] text-[#71857e]">{place.category}</span>{place.sourceUrl && <a href={place.sourceUrl} target="_blank" rel="noreferrer" onClick={event => event.stopPropagation()} className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#a84c1b]">OSM source <ExternalLink className="h-3 w-3" /></a>}</span>
          </label>)}</div>
        }
        <p className="mt-3 text-[10px] leading-4 text-[#89978f]">Data © OpenStreetMap contributors. Map data may be incomplete or outdated.</p>
      </div>
    </section>
  );
}
