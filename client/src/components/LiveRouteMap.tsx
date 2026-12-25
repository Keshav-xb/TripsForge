import { useCallback, useMemo, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { MapView, type MapMarker } from "@/components/Map";
import { splitDestinationName } from "@/lib/destinationFormat";
import type { Activity, Destination } from "@/lib/tripData";

export type MapPreviewPlace = {
  id: string;
  title: string;
  location: { lat: number; lng: number };
  description?: string;
  category?: string;
};

type LiveRouteMapProps = {
  destination: Destination;
  activities: Activity[];
  selectedId?: string;
  previewPlace?: MapPreviewPlace | null;
  onClearPreview?: () => void;
  onSelect: (activityId: string) => void;
  route?: {
    available: boolean;
    distanceKm?: number;
    duration?: string;
    geometry?: string | null;
    legs?: Array<{ distanceKm: number; durationMinutes: number; duration: string }>;
    resolvedStops?: Array<{ id?: string; title: string; location?: { lat: number; lng: number }; geocoded?: boolean; formattedAddress?: string }>;
  };
};

export default function LiveRouteMap({
  destination,
  activities,
  selectedId,
  previewPlace,
  onClearPreview,
  onSelect,
  route,
}: LiveRouteMapProps) {
  const [mapError, setMapError] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  const { title: cityName } = splitDestinationName(destination.name);

  const markers = useMemo<MapMarker[]>(() => {
    const dayMarkers = activities.flatMap(activity => {
      const resolved = route?.resolvedStops?.find(
        stop => stop.id === activity.id || (!stop.id && stop.title === activity.title),
      );
      const position = resolved?.location ?? activity.location;
      return position && Number.isFinite(position.lat) && Number.isFinite(position.lng)
        ? [{
            id: activity.id,
            label: activity.title,
            position,
            description: [activity.time, activity.address || resolved?.formattedAddress].filter(Boolean).join(" · "),
          }]
        : [];
    });
    if (previewPlace && !dayMarkers.some(marker => marker.id === previewPlace.id)) {
      dayMarkers.push({
        id: previewPlace.id,
        label: previewPlace.title,
        position: previewPlace.location,
        description: previewPlace.description || previewPlace.category || "Selected place",
      });
    }
    return dayMarkers;
  }, [activities, previewPlace, route?.resolvedStops]);

  const handleMarkerClick = useCallback((id: string) => {
    if (previewPlace?.id === id) return;
    onSelect(id);
  }, [onSelect, previewPlace?.id]);

  const handleMapError = useCallback(() => setMapError(true), []);
  const mappedIds = useMemo(() => new Set(markers.map(marker => marker.id)), [markers]);
  const center = previewPlace?.location ?? destination.location;
  const activeMarkerId = previewPlace?.id ?? selectedId;

  return (
    <section
      id="itinerary-map"
      className="scroll-mt-24 overflow-hidden rounded-lg border border-[#202b28]/14 bg-[#fdfcf9]"
      aria-label={`Route map for ${cityName}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#202b28]/12 px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg tracking-[-.025em] text-[#202b28]">
            {cityName} map
          </h2>
          <p className="text-xs text-[#66766e]">
            {route?.available && route.distanceKm
              ? `${route.distanceKm} km · ${route.duration ?? "route"}`
              : `${markers.length} ${markers.length === 1 ? "pin" : "pins"} on map`}
          </p>
        </div>
        {previewPlace && onClearPreview && (
          <button
            type="button"
            onClick={onClearPreview}
            className="inline-flex items-center gap-1 rounded-md border border-[#202b28]/16 px-2.5 py-1 text-xs font-medium text-[#52645b] hover:text-[#202b28]"
          >
            <X className="h-3.5 w-3.5" /> Clear preview
          </button>
        )}
      </div>

      <MapView
        key={`${cityName}-${mapAttempt}-${previewPlace?.id ?? "day"}`}
        initialCenter={center}
        initialZoom={previewPlace ? 15 : destination.name === "Kerala" ? 9 : 12}
        markers={markers}
        routeGeometry={route?.available ? route.geometry : null}
        selectedMarkerId={activeMarkerId}
        onMarkerClick={handleMarkerClick}
        onMapError={handleMapError}
        className="h-[320px] sm:h-[400px] lg:h-[460px]"
      />

      {mapError && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#202b28]/12 bg-[#fbf5eb] px-4 py-3 text-sm text-[#7a5322]">
          <span>Map tiles couldn’t load right now.</span>
          <button
            type="button"
            onClick={() => { setMapError(false); setMapAttempt(value => value + 1); }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#202b28]/18 bg-[#fdfcf9] px-3 py-1.5 text-xs font-semibold text-[#202b28]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      {activities.length > 0 && (
        <ol className="divide-y divide-[#202b28]/10 border-t border-[#202b28]/12">
          {activities.map((activity, index) => {
            const mapped = mappedIds.has(activity.id);
            const selected = !previewPlace && selectedId === activity.id;
            const leg = index > 0 && route?.available && route.legs ? route.legs[index - 1] : undefined;
            return (
              <li key={activity.id}>
                <button
                  type="button"
                  onClick={() => { onClearPreview?.(); onSelect(activity.id); }}
                  aria-pressed={selected}
                  className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                    selected ? "bg-[#efeee8]" : "hover:bg-[#faf9f6]"
                  }`}
                >
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums ${
                      selected ? "bg-[#17312b] text-[#faf9f6]" : "bg-[#e8e6de] text-[#40534b]"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-[#202b28]">{activity.title}</span>
                    <span className="block text-[11px] text-[#66766e]">
                      {activity.time || "Unscheduled"}
                      {leg ? ` · ${leg.distanceKm} km, ${leg.duration} from previous` : !mapped ? " · No pin" : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

