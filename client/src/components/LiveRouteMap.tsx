import { useCallback, useMemo, useState } from "react";
import { MapPinned, RefreshCw } from "lucide-react";
import { MapView, type MapMarker } from "@/components/Map";
import type { Activity, Destination } from "@/lib/tripData";

type LiveRouteMapProps = {
  destination: Destination;
  activities: Activity[];
  selectedId?: string;
  onSelect: (activityId: string) => void;
  route?: { available: boolean; distanceKm?: number; duration?: string; geometry?: string | null; legs?: Array<{ distanceKm: number; durationMinutes: number; duration?: string }>; resolvedStops?: Array<{ id?: string; title: string; location?: { lat: number; lng: number }; geocoded?: boolean; formattedAddress?: string }> };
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
          <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#a84c1b]">Your trip map</p>
          <h2 className="mt-1 font-display text-2xl tracking-[-.03em] text-[#123a35]">{destination.name}, mapped by day</h2>
          <p className="mt-1 text-xs leading-5 text-[#698078]">Stops are numbered in itinerary order. Select a stop here or on the map to sync the route and day plan.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-[#e8f0e9] px-3 py-2 text-xs font-bold text-[#123a35]">
          <MapPinned className="h-4 w-4 text-[#a84c1b]" /> {mappedCount} of {activities.length} stops mapped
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
      <div className="border-t border-[#123a35]/10 bg-[#fffdf8] px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.16em] text-[#a84c1b]">Your day, stop by stop</p>
            <p className="mt-1 font-display text-xl text-[#123a35]">The route in order</p>
          </div>
          <p className="text-xs text-[#698078]">{routeReady ? "Road geometry from OSRM" : mappedCount > 1 ? "Places mapped · road route unavailable" : "Add mapped places to build a route"}</p>
        </div>
        {activities.length ? (
          <ol className="mt-5">
            {activities.map((activity, index) => {
              const mapped = mappedIds.has(activity.id);
              const selected = selectedId === activity.id;
              const mappedBefore = activities.slice(0, index).filter(item => mappedIds.has(item.id)).length;
              const leg = route?.legs?.[mappedBefore - 1];
              return (
                <li key={activity.id} className="relative">
                  {index > 0 && mapped && leg && (
                    <div className="ml-[13px] flex min-h-10 items-center gap-3 border-l border-dashed border-[#aab9af] pl-7 py-2">
                      <span className="text-[11px] font-semibold text-[#647d76]">{leg.distanceKm} km</span>
                      <span className="text-[11px] text-[#8a978f]">·</span>
                      <span className="text-[11px] font-semibold text-[#647d76]">{leg.duration || (leg.durationMinutes + " min")} drive</span>
                    </div>
                  )}
                  <button type="button" onClick={() => onSelect(activity.id)} aria-pressed={selected}
                    className={`group flex w-full items-start gap-4 border-b border-[#123a35]/10 py-4 text-left transition-colors ${selected ? "bg-[#edf3ed]" : "hover:bg-[#f7f6ef]"}`}>
                    <span className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-bold ${selected ? "border-[#123a35] bg-[#123a35] text-white" : mapped ? "border-[#123a35] bg-white text-[#123a35]" : "border-[#c9c8bb] bg-[#f2efe5] text-[#8a9188]"}`}>{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="font-semibold text-[#123a35]">{activity.title}</span>
                        <span className="text-xs tabular-nums text-[#647d76]">{activity.time || "Time to confirm"}</span>
                      </span>
                      <span className="mt-1 block text-xs text-[#849087]">{mapped ? "Mapped location" : "No verified map coordinates"}</span>
                    </span>
                    {selected && <span className="self-center text-[10px] font-bold uppercase tracking-wider text-[#a84c1b]">Selected</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-[#698078]">This day has no stops yet. Add places from discovery to start the route.</p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#123a35]/10 bg-[#fffdf8] px-4 py-3 text-xs text-[#698078] sm:px-5">
        <span>{route?.available && route.distanceKm ? `${route.distanceKm} km · ${route.duration ?? "route estimate"} for the selected day` : mappedCount > 1 ? "The stops are mapped, but a road route could not be calculated. Straight-line distances are not shown as road travel." : "A route needs at least two stops with valid coordinates."}</span>
        <span>Map data © OpenStreetMap contributors</span>
      </div>
    </section>
  );
}
