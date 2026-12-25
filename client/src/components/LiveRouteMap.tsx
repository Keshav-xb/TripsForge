import { useCallback, useMemo, useState } from "react";
import { MapPinned, RefreshCw } from "lucide-react";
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
  const [mapError, setMapError] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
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
  const handleMapError = useCallback(() => setMapError(true), []);
  const mappedIds = useMemo(() => new Set(markers.map(marker => marker.id)), [markers]);
  const mappedCount = markers.length;
  const routeReady = Boolean(route?.available && route.geometry);

  return (
    <section id="itinerary-map" className="scroll-mt-24 overflow-hidden rounded-[1.5rem] border border-[#123a35]/10 bg-[#eaf1ed] shadow-[0_18px_35px_-30px_rgba(18,58,53,.45)]" aria-label={`Interactive route map for ${destination.name}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#fffdf8] px-4 py-4 sm:px-5">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#52645b]">Your trip map</p>
          <h2 className="mt-1 font-display text-2xl tracking-[-.03em] text-[#123a35]">{destination.name}, mapped by day</h2>
          <p className="mt-1 text-xs leading-5 text-[#698078]">Stops are numbered in itinerary order. Select a stop here or on the map to sync the route and day plan.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-[#e8f0e9] px-3 py-2 text-xs font-bold text-[#123a35]">
          <MapPinned className="h-4 w-4 text-[#52645b]" /> {mappedCount} of {activities.length} stops mapped
        </div>
      </div>
      <MapView
        key={`${destination.name}-${mapAttempt}`}
        initialCenter={destination.location}
        initialZoom={destination.name === "Kerala" ? 9 : 12}
        markers={markers}
        routeGeometry={route?.available ? route.geometry : null}
        selectedMarkerId={selectedId}
        onMarkerClick={handleMarkerClick}
        onMapError={handleMapError}
        className="h-[340px] sm:h-[500px]"
      />
      {mapError && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#123a35]/10 bg-[#fff7e8] px-4 py-3 text-sm text-[#6f5635] sm:px-5">
          <span>The interactive map could not load. Your ordered stop list remains available below.</span>
          <button type="button" onClick={() => { setMapError(false); setMapAttempt(value => value + 1); }} className="inline-flex items-center gap-2 rounded-full border border-[#123a35]/15 px-3 py-2 text-xs font-bold text-[#123a35]"><RefreshCw className="h-3.5 w-3.5" /> Retry map</button>
        </div>
      )}
      <div className="border-t border-[#123a35]/10 bg-[#fffdf8] px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#52645b]">Day route sequence</p>
          <p className="text-xs text-[#698078]">{routeReady ? "Road route returned by the routing service" : mappedCount > 1 ? "Mapped stops · road route not available" : "Add mapped places to build a route"}</p>
        </div>
        {activities.length ? (
          <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {activities.map((activity, index) => {
              const mapped = mappedIds.has(activity.id);
              const selected = selectedId === activity.id;
              return (
                <li key={activity.id}>
                  <button type="button" onClick={() => onSelect(activity.id)} aria-pressed={selected} className={`flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition-colors ${selected ? "border-[#123a35] bg-[#e8f0e9]" : "border-[#123a35]/10 bg-white hover:border-[#17312b]/45"}`}>
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black ${selected ? "bg-[#123a35] text-white" : "bg-[#f4e8d8] text-[#52645b]"}`}>{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-[#123a35]">{activity.title}</span>
                      <span className="mt-1 block text-[11px] text-[#698078]">{activity.time || "Time to confirm"} · {mapped ? "Mapped stop" : "Location unavailable"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-[#698078]">This day has no stops yet. Add places from discovery to start the route.</p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#123a35]/10 bg-[#fffdf8] px-4 py-3 text-xs text-[#698078] sm:px-5">
        <span>{route?.available && route.distanceKm ? `${route.distanceKm} km · ${route.duration ?? "route estimate"} for the selected day` : mappedCount > 1 ? "The stops are mapped, but a road route could not be calculated. Straight-line distances are not shown as road travel." : "A route needs at least two stops with valid coordinates."}</span>
        <span>Map data © OpenStreetMap contributors</span>
      </div>
    </section>
  );
}
