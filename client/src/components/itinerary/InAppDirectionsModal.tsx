import { useEffect, useMemo, useState } from "react";
import {
  Bike,
  Car,
  Check,
  ExternalLink,
  Footprints,
  Languages,
  LocateFixed,
  MapPin,
  Navigation,
  Plus,
  X,
} from "lucide-react";
import { MapView, type MapMarker } from "@/components/Map";
import type { MapRouteLine } from "@/components/Map";
import { ShowToDriverModal } from "@/components/itinerary/ShowToDriverModal";
import { buildTransferGuidance, type GeoPoint } from "@/lib/placeIntelligence";
import {
  buildRideOptions,
  detectTravelRegion,
} from "@/lib/transportHandoff";
import type { DayPlan } from "@/lib/tripData";
import { trpc } from "@/lib/trpc";

export type DirectionsTarget = {
  title: string;
  location: GeoPoint;
  address?: string;
  localName?: string;
  localAddress?: string;
  fromLocation?: GeoPoint;
  fromTitle?: string;
};

type TravelMode = "walking" | "bicycling" | "driving";

const isValidPoint = (point?: GeoPoint): point is GeoPoint =>
  Boolean(
    point &&
      Number.isFinite(point.lat) &&
      Number.isFinite(point.lng) &&
      (point.lat !== 0 || point.lng !== 0),
  );

export function InAppDirectionsModal({
  target,
  cityName,
  cityCenter,
  itineraryDays = [],
  currency,
  onLogTransportCost,
  onClose,
}: {
  target: DirectionsTarget;
  cityName: string;
  cityCenter: GeoPoint;
  itineraryDays?: DayPlan[];
  currency?: string;
  onLogTransportCost?: (amount: number, label: string) => void;
  onClose: () => void;
}) {
  const initialMode: TravelMode = useMemo(() => {
    const start = isValidPoint(target.fromLocation) ? target.fromLocation : cityCenter;
    const est = buildTransferGuidance(start, target.location);
    return est && est.distanceKm <= 1.5 ? "walking" : "driving";
  }, [cityCenter, target.fromLocation, target.location]);

  const [mode, setMode] = useState<TravelMode>(initialMode);
  const [originKey, setOriginKey] = useState<string>(
    isValidPoint(target.fromLocation) && target.fromTitle ? "preset" : "center",
  );
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);
  const [geoStatus, setGeoStatus] = useState<"idle" | "locating" | "error">("idle");
  const [showDriverCard, setShowDriverCard] = useState(false);
  const [costDraft, setCostDraft] = useState("");
  const [costLogged, setCostLogged] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !showDriverCard) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, showDriverCard]);

  const originOptions = useMemo(() => {
    const options: Array<{ key: string; label: string; point: GeoPoint }> = [];
    if (isValidPoint(target.fromLocation) && target.fromTitle) {
      options.push({
        key: "preset",
        label: target.fromTitle,
        point: target.fromLocation,
      });
    }
    if (isValidPoint(cityCenter)) {
      options.push({
        key: "center",
        label: `Central ${cityName || "city"}`,
        point: cityCenter,
      });
    }
    if (userLocation && isValidPoint(userLocation)) {
      options.push({
        key: "me",
        label: "My current location",
        point: userLocation,
      });
    }
    itineraryDays.forEach(day => {
      day.activities.forEach(activity => {
        if (
          isValidPoint(activity.location) &&
          activity.title.toLowerCase() !== target.title.toLowerCase()
        ) {
          options.push({
            key: `stop-${activity.id}`,
            label: `Day ${day.day} · ${activity.title}`,
            point: activity.location,
          });
        }
      });
    });
    return options;
  }, [cityCenter, cityName, itineraryDays, target.fromLocation, target.fromTitle, target.title, userLocation]);

  const selectedOrigin =
    originOptions.find(opt => opt.key === originKey) ?? originOptions[0] ?? null;

  const canRoute = Boolean(selectedOrigin && isValidPoint(target.location));

  const routeQuery = trpc.route.preview.useQuery(
    {
      destination: cityName.trim().length >= 2 ? cityName : "Destination",
      mode,
      stops: canRoute
        ? [
            {
              title: selectedOrigin!.label.slice(0, 180),
              location: selectedOrigin!.point,
            },
            {
              title: target.title.slice(0, 180),
              location: target.location,
            },
          ]
        : [],
      alternatives: false,
    },
    {
      enabled: canRoute,
      retry: false,
      staleTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  );

  const fallbackEstimate = useMemo(
    () =>
      selectedOrigin
        ? buildTransferGuidance(selectedOrigin.point, target.location)
        : null,
    [selectedOrigin, target.location],
  );

  const markers = useMemo<MapMarker[]>(() => {
    const built: MapMarker[] = [];
    if (selectedOrigin && isValidPoint(selectedOrigin.point)) {
      built.push({
        id: "dir-origin",
        label: selectedOrigin.label,
        position: selectedOrigin.point,
        color: "#355469",
        badge: "Start",
        order: 1,
      });
    }
    if (isValidPoint(target.location)) {
      built.push({
        id: "dir-dest",
        label: target.title,
        position: target.location,
        color: "#17312b",
        badge: "Destination",
        description: target.address,
        order: 2,
      });
    }
    return built;
  }, [selectedOrigin, target.address, target.location, target.title]);

  const fallbackLines = useMemo<MapRouteLine[]>(() => {
    if (routeQuery.data?.available && routeQuery.data.geometry) return [];
    if (selectedOrigin && isValidPoint(selectedOrigin.point) && isValidPoint(target.location)) {
      return [{ points: [selectedOrigin.point, target.location], color: "#17312b", dashed: true }];
    }
    return [];
  }, [routeQuery.data, selectedOrigin, target.location]);

  const requestMyLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("error");
      return;
    }
    setGeoStatus("locating");
    navigator.geolocation.getCurrentPosition(
      position => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setOriginKey("me");
        setGeoStatus("idle");
      },
      () => setGeoStatus("error"),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  const liveRoute = routeQuery.data?.available ? routeQuery.data : null;
  const liveAvailable = Boolean(liveRoute && liveRoute.distanceKm !== undefined);
  const displayDistance = liveRoute
    ? `${liveRoute.distanceKm} km`
    : fallbackEstimate?.distanceLabel ?? "—";
  const displayDuration = liveRoute
    ? liveRoute.duration || "Routed"
    : fallbackEstimate?.durationLabel ?? "—";

  const region = useMemo(
    () => detectTravelRegion(cityName, target.location),
    [cityName, target.location],
  );
  const rideOptions = useMemo(
    () =>
      buildRideOptions({
        region,
        origin: selectedOrigin?.point,
        originLabel: selectedOrigin?.label,
        destination: target.location,
        destinationLabel: target.title,
      }),
    [region, selectedOrigin?.label, selectedOrigin?.point, target.location, target.title],
  );

  const handleLogCost = () => {
    if (!onLogTransportCost) return;
    const numeric = Number(costDraft.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    const originLabel = selectedOrigin?.label ?? `Central ${cityName}`;
    onLogTransportCost(Math.round(numeric * 100) / 100, `${originLabel} → ${target.title}`);
    setCostDraft("");
    setCostLogged(true);
    window.setTimeout(() => setCostLogged(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-[1500] flex items-end justify-center bg-[#0b1f1b]/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Directions to ${target.title}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#faf9f6] shadow-2xl sm:rounded-3xl"
        onClick={event => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#202b28]/10 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.12em] text-[#52645b]">
              <Navigation className="h-3.5 w-3.5" /> In-app route
            </p>
            <h3 className="mt-0.5 truncate font-display text-2xl tracking-[-.03em] text-[#202b28]">
              {target.title}
            </h3>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDriverCard(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#17312b]/20 bg-[#eef3ef] px-3.5 text-xs font-semibold text-[#17312b] transition-colors hover:bg-[#17312b] hover:text-[#faf9f6]"
            >
              <Languages className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Show to driver</span>
              <span className="sm:hidden">Driver</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close directions"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#202b28]/14 bg-[#fdfcf9] text-[#202b28] hover:border-[#17312b]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Origin & mode controls */}
          <div className="space-y-3 border-b border-[#202b28]/10 bg-[#fdfcf9] px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-full border border-[#202b28]/16 bg-[#faf9f6] px-3.5 py-2 text-xs text-[#52645b]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#355469]" />
                <span className="sr-only">Starting point</span>
                <select
                  value={selectedOrigin?.key ?? "center"}
                  onChange={event => setOriginKey(event.target.value)}
                  className="w-full min-w-0 bg-transparent text-xs font-semibold text-[#202b28] outline-none"
                >
                  {originOptions.map(opt => (
                    <option key={opt.key} value={opt.key}>
                      From: {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={requestMyLocation}
                disabled={geoStatus === "locating"}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#202b28]/16 bg-[#faf9f6] px-3.5 text-xs font-semibold text-[#202b28] hover:border-[#17312b] disabled:opacity-50"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {geoStatus === "locating" ? "Locating…" : "Use my location"}
              </button>
            </div>

            {geoStatus === "error" && (
              <p className="text-xs text-[#9f3a2b]">
                Couldn’t access device location. You can still route from central {cityName} or any itinerary stop.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-full bg-[#efeee8] p-0.5 text-xs font-semibold" role="group" aria-label="Travel mode">
                {(
                  [
                    ["walking", "Walk", Footprints],
                    ["bicycling", "Cycle", Bike],
                    ["driving", "Drive", Car],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setMode(value)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${
                      mode === value
                        ? "bg-[#17312b] text-[#faf9f6]"
                        : "text-[#52645b] hover:text-[#202b28]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </div>

              <div className="text-right">
                {routeQuery.isFetching ? (
                  <span className="text-xs font-medium text-[#66766e]">Calculating route…</span>
                ) : (
                  <span className="text-sm font-semibold text-[#202b28]">
                    {displayDuration}{" "}
                    <span className="font-normal text-[#52645b]">· {displayDistance}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Embedded Leaflet route map */}
          <div className="relative bg-[#e6ece8]">
            <MapView
              key={`dir-${mode}-${selectedOrigin?.key ?? "none"}-${target.title}`}
              initialCenter={target.location}
              initialZoom={13}
              markers={markers}
              routeGeometry={routeQuery.data?.available ? routeQuery.data.geometry : null}
              routeLines={fallbackLines}
              selectedMarkerId="dir-dest"
              className="h-[260px] sm:h-[320px]"
            />
          </div>

          {/* Bottom route summary + ride handoffs + optional cost tracker */}
          <div className="space-y-4 border-t border-[#202b28]/10 bg-[#faf9f6] px-5 py-4 sm:px-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52645b]">
                <span>
                  <strong className="font-semibold text-[#202b28]">1.</strong>{" "}
                  {selectedOrigin?.label ?? `Central ${cityName}`} →{" "}
                  <strong className="font-semibold text-[#202b28]">2.</strong> {target.title}
                </span>
                {!liveAvailable && !routeQuery.isFetching && (
                  <span className="text-[11px] text-[#66766e]">Direct distance estimate</span>
                )}
              </div>
              {fallbackEstimate?.tip && (
                <p className="mt-1.5 text-xs leading-5 text-[#52645b]">{fallbackEstimate.tip}</p>
              )}
            </div>

            {rideOptions.length > 0 && (
              <div className="border-t border-[#202b28]/10 pt-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-xs font-semibold text-[#202b28]">Book a ride for this leg</p>
                  <p className="text-[11px] text-[#66766e]">
                    {region === "japan"
                      ? "Or hail a local taxi and tap Driver above."
                      : "Route pre-filled · live fare shown in app"}
                  </p>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {rideOptions.map(option => (
                    <a
                      key={option.id}
                      href={option.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-[#202b28]/16 bg-[#fdfcf9] px-3.5 py-2 text-xs font-semibold text-[#202b28] transition-colors hover:border-[#17312b] hover:bg-[#efeee8]"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: option.accent }}
                        aria-hidden="true"
                      />
                      <span>{option.name}</span>
                      <span className="hidden text-[11px] font-normal text-[#66766e] sm:inline">
                        {option.subtitle}
                      </span>
                      <ExternalLink className="h-3 w-3 text-[#66766e]" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {onLogTransportCost && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[#202b28]/10 pt-3.5">
                <label className="flex min-w-[170px] flex-1 items-center gap-2 rounded-full border border-[#202b28]/16 bg-[#fdfcf9] px-3.5 py-1.5 text-xs">
                  <span className="font-semibold text-[#52645b]">{currency || "Cost"}</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={costDraft}
                    onChange={event => setCostDraft(event.target.value)}
                    onKeyDown={event => {
                      if (event.key === "Enter") handleLogCost();
                    }}
                    placeholder="Enter fare to track"
                    className="w-full min-w-0 bg-transparent text-xs font-medium text-[#202b28] placeholder:text-[#86938c] outline-none"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleLogCost}
                  disabled={!costDraft.trim() || Number(costDraft) <= 0}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                    costLogged
                      ? "bg-[#e7efe9] text-[#2f5d47]"
                      : "bg-[#17312b] text-[#faf9f6] hover:bg-[#24483f] disabled:opacity-40"
                  }`}
                >
                  {costLogged ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {costLogged ? "Added to budget" : "Add transport cost"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {showDriverCard && (
        <ShowToDriverModal
          target={{
            title: target.title,
            localName: target.localName,
            address: target.address,
            localAddress: target.localAddress,
            location: target.location,
          }}
          cityName={cityName}
          onClose={() => setShowDriverCard(false)}
        />
      )}
    </div>
  );
}
