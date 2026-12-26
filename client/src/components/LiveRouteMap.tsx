import { useCallback, useMemo, useState } from "react";
import { Car, Footprints, Navigation, RefreshCw, Train, X } from "lucide-react";
import { MapView, type MapMarker } from "@/components/Map";
import type { MapRouteLine } from "@/components/Map";
import { InAppDirectionsModal, type DirectionsTarget } from "@/components/itinerary/InAppDirectionsModal";
import { splitDestinationName } from "@/lib/destinationFormat";
import type { Activity, DayPlan, Destination } from "@/lib/tripData";

export type MapPreviewPlace = {
  id: string;
  title: string;
  location: { lat: number; lng: number };
  description?: string;
  category?: string;
};

const DAY_COLORS = ["#17312b", "#8c5a3c", "#355469", "#6b4c6e", "#5c6f3e"];

const isValidPoint = (point?: { lat: number; lng: number }) =>
  Boolean(
    point &&
      Number.isFinite(point.lat) &&
      Number.isFinite(point.lng) &&
      (point.lat !== 0 || point.lng !== 0),
  );

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * sinLng * sinLng;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function getLegGuidance(km: number, exactDuration?: string) {
  if (km <= 1.2) {
    return {
      mode: "Walk",
      duration: exactDuration || `${Math.max(4, Math.ceil((km / 4.5) * 60))} min`,
      Icon: Footprints,
    };
  }
  if (km <= 12) {
    return {
      mode: "Transit / cab",
      duration: exactDuration || `${Math.ceil((km / 20) * 60 + 6)} min`,
      Icon: Train,
    };
  }
  return {
    mode: "Drive",
    duration: exactDuration || `${Math.ceil((km / 38) * 60 + 10)} min`,
    Icon: Car,
  };
}

type LiveRouteMapProps = {
  destination: Destination;
  activities: Activity[];
  allDays?: DayPlan[];
  activeDayIndex?: number;
  selectedId?: string;
  previewPlace?: MapPreviewPlace | null;
  onClearPreview?: () => void;
  onSelect: (activityId: string, dayIndex?: number) => void;
  isResolvingLocation?: boolean;
  currency?: string;
  onLogTransportCost?: (amount: number, label: string) => void;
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
  allDays,
  activeDayIndex = 0,
  selectedId,
  previewPlace,
  onClearPreview,
  onSelect,
  isResolvingLocation = false,
  currency,
  onLogTransportCost,
  route,
}: LiveRouteMapProps) {
  const [mapError, setMapError] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  const [scope, setScope] = useState<"all" | "day">("all");
  const [directionsTarget, setDirectionsTarget] = useState<DirectionsTarget | null>(null);
  const { title: cityName } = splitDestinationName(destination.name);

  const hasMultipleDaysWithStops = useMemo(
    () => (allDays ?? []).filter(d => d.activities.some(a => isValidPoint(a.location))).length >= 2,
    [allDays],
  );
  const totalStopsCount = useMemo(
    () => (allDays ?? []).reduce((sum, d) => sum + d.activities.filter(a => isValidPoint(a.location)).length, 0),
    [allDays],
  );

  const showAllDays = scope === "all" && Boolean(allDays?.length) && totalStopsCount > 0 && !previewPlace;

  const { markers, routeLines, listedStops } = useMemo(() => {
    const builtMarkers: MapMarker[] = [];
    const builtLines: MapRouteLine[] = [];
    const listed: Array<{
      id: string;
      dayIndex: number;
      dayNumber: number;
      order: number;
      color: string;
      title: string;
      time: string;
      address?: string;
      localName?: string;
      localAddress?: string;
      position?: { lat: number; lng: number };
      previousPosition?: { lat: number; lng: number };
      previousTitle?: string;
      legKm?: number;
      legDuration?: string;
    }> = [];

    if (showAllDays && allDays) {
      let runningOrder = 1;
      allDays.forEach((dayItem, dayIdx) => {
        const color = DAY_COLORS[dayIdx % DAY_COLORS.length];
        const dayPoints: Array<{ lat: number; lng: number }> = [];
        let prevPos: { lat: number; lng: number } | undefined;
        let prevTitle: string | undefined;

        dayItem.activities.forEach(activity => {
          const valid = isValidPoint(activity.location);
          const pos = valid ? activity.location! : undefined;
          const legKm = pos && prevPos ? haversineKm(prevPos, pos) : undefined;
          const order = runningOrder++;

          if (pos) {
            dayPoints.push(pos);
            builtMarkers.push({
              id: activity.id,
              label: activity.title,
              position: pos,
              color,
              order,
              badge: `Day ${dayItem.day}`,
              description: [activity.time, activity.address].filter(Boolean).join(" · "),
            });
          }
          listed.push({
            id: activity.id,
            dayIndex: dayIdx,
            dayNumber: dayItem.day,
            order,
            color,
            title: activity.title,
            time: activity.time || "Unscheduled",
            address: activity.address,
            localName: activity.localName,
            localAddress: activity.localAddress,
            position: pos,
            previousPosition: prevPos,
            previousTitle: prevTitle,
            legKm,
          });
          if (pos) {
            prevPos = pos;
            prevTitle = `Day ${dayItem.day} · ${activity.title}`;
          }
        });

        if (dayPoints.length >= 2) {
          builtLines.push({ points: dayPoints, color, dashed: true });
        }
      });
    } else {
      const color = DAY_COLORS[activeDayIndex % DAY_COLORS.length];
      let prevPos: { lat: number; lng: number } | undefined;
      let prevTitle: string | undefined;
      activities.forEach((activity, index) => {
        const resolved = route?.resolvedStops?.find(
          stop => stop.id === activity.id || (!stop.id && stop.title === activity.title),
        );
        const position = resolved?.location ?? activity.location;
        const pos = isValidPoint(position) ? position : undefined;
        const leg = index > 0 && route?.available && route.legs ? route.legs[index - 1] : undefined;
        const legKm = leg?.distanceKm ?? (pos && prevPos ? haversineKm(prevPos, pos) : undefined);

        if (pos) {
          builtMarkers.push({
            id: activity.id,
            label: activity.title,
            position: pos,
            color,
            order: index + 1,
            badge: `Day ${(allDays?.[activeDayIndex]?.day ?? activeDayIndex + 1)}`,
            description: [activity.time, activity.address || resolved?.formattedAddress].filter(Boolean).join(" · "),
          });
        }
        listed.push({
          id: activity.id,
          dayIndex: activeDayIndex,
          dayNumber: allDays?.[activeDayIndex]?.day ?? activeDayIndex + 1,
          order: index + 1,
          color,
          title: activity.title,
          time: activity.time || "Unscheduled",
          address: activity.address || resolved?.formattedAddress,
          localName: activity.localName,
          localAddress: activity.localAddress,
          position: pos,
          previousPosition: prevPos,
          previousTitle: prevTitle,
          legKm,
          legDuration: leg?.duration,
        });
        if (pos) {
          prevPos = pos;
          prevTitle = activity.title;
        }
      });

      if (!route?.available && builtMarkers.length >= 2) {
        builtLines.push({ points: builtMarkers.map(m => m.position), color, dashed: true });
      }
    }

    if (previewPlace && isValidPoint(previewPlace.location) && !builtMarkers.some(m => m.id === previewPlace.id)) {
      builtMarkers.push({
        id: previewPlace.id,
        label: previewPlace.title,
        position: previewPlace.location,
        color: "#b45309",
        badge: "Preview",
        description: previewPlace.description || previewPlace.category || "Selected place",
      });
    }

    return { markers: builtMarkers, routeLines: builtLines, listedStops: listed };
  }, [activities, activeDayIndex, allDays, previewPlace, route, showAllDays]);

  const markerDayLookup = useMemo(() => {
    const map = new Map<string, number>();
    listedStops.forEach(stop => map.set(stop.id, stop.dayIndex));
    return map;
  }, [listedStops]);

  const handleMarkerClick = useCallback(
    (id: string) => {
      if (previewPlace?.id === id) return;
      onSelect(id, markerDayLookup.get(id));
    },
    [markerDayLookup, onSelect, previewPlace?.id],
  );

  const handleMapError = useCallback(() => setMapError(true), []);
  const activeCenter = isValidPoint(previewPlace?.location)
    ? previewPlace!.location
    : isValidPoint(destination.location)
      ? destination.location
      : markers[0]?.position;
  const hasCenter = Boolean(activeCenter);
  const activeMarkerId = previewPlace?.id ?? selectedId;

  return (
    <section
      id="itinerary-map"
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#202b28]/12 bg-[#fdfcf9] shadow-[0_18px_45px_-28px_rgba(23,49,43,0.3)]"
      aria-label={`Route map for ${cityName}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#202b28]/10 px-5 py-4">
        <div className="min-w-0">
          <h2 className="font-display text-xl tracking-[-.03em] text-[#202b28]">
            {cityName} map
          </h2>
          <p className="mt-0.5 text-xs text-[#66766e]">
            {showAllDays
              ? `${markers.length} stops across ${(allDays ?? []).filter(d => d.activities.length > 0).length} days`
              : route?.available && route.distanceKm
                ? `${route.distanceKm} km · ${route.duration ?? "routed"}`
                : markers.length > 0
                  ? `${markers.length} ${markers.length === 1 ? "pin" : "pins"} mapped`
                  : hasCenter
                    ? `${cityName} overview · Add stops to trace your route`
                    : "Locating destination…"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {totalStopsCount > 0 && !previewPlace && (
            <div className="inline-flex rounded-full bg-[#efeee8] p-0.5 text-xs font-medium" role="group" aria-label="Map view scope">
              <button
                type="button"
                onClick={() => setScope("all")}
                className={`rounded-full px-3 py-1 transition-colors ${
                  scope === "all" ? "bg-[#17312b] text-[#faf9f6]" : "text-[#52645b] hover:text-[#202b28]"
                }`}
              >
                All days
              </button>
              <button
                type="button"
                onClick={() => setScope("day")}
                className={`rounded-full px-3 py-1 transition-colors ${
                  scope === "day" ? "bg-[#17312b] text-[#faf9f6]" : "text-[#52645b] hover:text-[#202b28]"
                }`}
              >
                Day {allDays?.[activeDayIndex]?.day ?? activeDayIndex + 1}
              </button>
            </div>
          )}
          {previewPlace && onClearPreview && (
            <button
              type="button"
              onClick={onClearPreview}
              className="inline-flex items-center gap-1 rounded-full border border-[#202b28]/16 px-3 py-1 text-xs font-medium text-[#52645b] hover:text-[#202b28]"
            >
              <X className="h-3.5 w-3.5" /> Clear preview
            </button>
          )}
        </div>
      </div>

      {showAllDays && hasMultipleDaysWithStops && allDays && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[#202b28]/8 bg-[#faf9f6] px-5 py-2.5 text-[11px] font-medium text-[#52645b]">
          {allDays.map((dayItem, idx) =>
            dayItem.activities.some(a => isValidPoint(a.location)) ? (
              <span key={dayItem.day} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: DAY_COLORS[idx % DAY_COLORS.length] }}
                />
                Day {dayItem.day}
              </span>
            ) : null,
          )}
        </div>
      )}

      {!hasCenter ? (
        <div className="grid h-[320px] place-items-center bg-[#eef2ef] px-6 text-center sm:h-[400px]">
          <div className="max-w-xs">
            <p className="font-display text-xl text-[#202b28]">
              {isResolvingLocation ? `Locating ${cityName}…` : `Map coordinates unavailable`}
            </p>
            <p className="mt-1.5 text-sm leading-6 text-[#52645b]">
              {isResolvingLocation
                ? "Finding the exact city center so pins load accurately."
                : `We couldn’t pinpoint ${cityName} right now. Check the spelling in trip details or try again.`}
            </p>
          </div>
        </div>
      ) : (
        <MapView
          key={`${cityName}-${mapAttempt}-${scope}-${previewPlace?.id ?? activeDayIndex}`}
          initialCenter={activeCenter!}
          initialZoom={previewPlace ? 15 : 12}
          markers={markers}
          routeGeometry={route?.available ? route.geometry : null}
          routeLines={routeLines}
          selectedMarkerId={activeMarkerId}
          onMarkerClick={handleMarkerClick}
          onMapError={handleMapError}
          className="h-[340px] sm:h-[420px] lg:h-[500px]"
        />
      )}

      {mapError && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#202b28]/12 bg-[#fbf5eb] px-5 py-3 text-sm text-[#7a5322]">
          <span>Map tiles couldn’t load right now.</span>
          <button
            type="button"
            onClick={() => {
              setMapError(false);
              setMapAttempt(value => value + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-3.5 py-1.5 text-xs font-semibold text-[#202b28]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      {listedStops.length > 0 && (
        <ol className="max-h-[340px] divide-y divide-[#202b28]/8 overflow-y-auto border-t border-[#202b28]/10">
          {listedStops.map(stop => {
            const selected = !previewPlace && selectedId === stop.id;
            const guidance = stop.legKm !== undefined ? getLegGuidance(stop.legKm, stop.legDuration) : null;
            return (
              <li key={stop.id} className={selected ? "bg-[#f3f1ea]" : "bg-[#fdfcf9]"}>
                {guidance && (
                  <div className="flex items-center gap-2 border-b border-dashed border-[#202b28]/10 bg-[#faf9f6] px-5 py-1.5 text-[11px] font-medium text-[#52645b]">
                    <guidance.Icon className="h-3 w-3 shrink-0" />
                    <span>
                      {guidance.mode} · {guidance.duration} ({stop.legKm!.toFixed(1)} km from previous)
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-3 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClearPreview?.();
                      onSelect(stop.id, stop.dayIndex);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums text-[#faf9f6]"
                      style={{ backgroundColor: stop.color }}
                    >
                      {stop.order}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-[#202b28]">{stop.title}</span>
                      <span className="block text-[11px] text-[#66766e]">
                        {showAllDays ? `Day ${stop.dayNumber} · ` : ""}
                        {stop.time}
                        {!stop.position ? " · No pin" : ""}
                      </span>
                    </span>
                  </button>
                  {stop.position && (
                    <button
                      type="button"
                      onClick={() =>
                        setDirectionsTarget({
                          title: stop.title,
                          location: stop.position!,
                          address: stop.address,
                          localName: stop.localName,
                          localAddress: stop.localAddress,
                          fromLocation: stop.previousPosition,
                          fromTitle: stop.previousTitle,
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#202b28]/16 bg-[#faf9f6] px-3 py-1.5 text-[11px] font-semibold text-[#17312b] transition-colors hover:bg-[#17312b] hover:text-[#faf9f6]"
                    >
                      <Navigation className="h-3 w-3" /> Route
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {directionsTarget && (
        <InAppDirectionsModal
          target={directionsTarget}
          cityName={cityName}
          cityCenter={destination.location}
          itineraryDays={allDays}
          currency={currency}
          onLogTransportCost={onLogTransportCost}
          onClose={() => setDirectionsTarget(null)}
        />
      )}
    </section>
  );
}
