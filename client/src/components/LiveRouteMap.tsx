import { useCallback, useMemo } from "react";
import { MapPinned } from "lucide-react";
import { MapView, type MapMarker } from "@/components/Map";
import type { Activity, Destination } from "@/lib/tripData";

type LiveRouteMapProps = {
  destination: Destination;
  activities: Activity[];
  selectedId?: string;
  onSelect: (activityId: string) => void;
  route?: { available: boolean; distanceKm?: number; duration?: string; geometry?: string | null; resolvedStops?: Array<{ id?: string; title: string; location?: { lat: number; lng: number }; geocoded?: boolean; formattedAddress?: string }> };
};

export default function LiveRouteMap({ destination, activities, selectedId, onSelect, route }: LiveRouteMapProps) {
  const markers = useMemo<MapMarker[]>(() => activities.flatMap(activity => {
    const resolved = route?.resolvedStops?.find(stop => stop.id === activity.id || (!stop.id && stop.title === activity.title));
    const position = resolved?.location ?? activity.location;
    return position && Number.isFinite(position.lat) && Number.isFinite(position.lng)
      ? [{
          id: activity.id,
          label: activity.title,
          position,
          description: [activity.time, activity.description, resolved?.formattedAddress].filter(Boolean).join(" · "),
        }]
      : [];
  }), [activities, route?.resolvedStops]);
  const handleMarkerClick = useCallback((id: string) => onSelect(id), [onSelect]);

  return (
    <section id="itinerary-map" className="scroll-mt-24 overflow-hidden rounded-[1.5rem] border border-[#123a35]/10 bg-[#eaf1ed] shadow-[0_18px_35px_-30px_rgba(18,58,53,.45)]" aria-label={`Interactive route map for ${destination.name}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#fffdf8] px-4 py-4 sm:px-5">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#a84c1b]">Your trip map</p>
          <h2 className="mt-1 font-display text-2xl tracking-[-.03em] text-[#123a35]">{destination.name}, mapped by day</h2>
          <p className="mt-1 text-xs leading-5 text-[#698078]">Select a pin to highlight its stop in your itinerary. The map stays inside TripsForge.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-[#e8f0e9] px-3 py-2 text-xs font-bold text-[#123a35]">
          <MapPinned className="h-4 w-4 text-[#a84c1b]" /> {markers.length} mapped stop{markers.length === 1 ? "" : "s"}
        </div>
      </div>
      <MapView
        key={destination.name}
        initialCenter={destination.location}
        initialZoom={destination.name === "Kerala" ? 9 : 12}
        markers={markers}
        routeGeometry={route?.available ? route.geometry : null}
        selectedMarkerId={selectedId}
        onMarkerClick={handleMarkerClick}
        className="h-[340px] sm:h-[500px]"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#123a35]/10 bg-[#fffdf8] px-4 py-3 text-xs text-[#698078] sm:px-5">
        <span>{route?.available && route.distanceKm ? `${route.distanceKm} km · ${route.duration ?? "route estimate"} for the selected day` : "Select a day with mapped stops to view its route."}</span>
        <span>Map data © OpenStreetMap contributors</span>
      </div>
    </section>
  );
}
