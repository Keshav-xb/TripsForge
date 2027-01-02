import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

type Point = { lat: number; lng: number };
const EMPTY_MARKERS: MapMarker[] = [];
const EMPTY_LINES: MapRouteLine[] = [];

export type MapMarker = {
  id: string;
  label: string;
  position: Point;
  description?: string;
  color?: string;
  order?: number;
  badge?: string;
};

export type MapRouteLine = {
  points: Point[];
  color?: string;
  dashed?: boolean;
};

type LeafletMap = {
  setView: (center: [number, number], zoom: number) => LeafletMap;
  invalidateSize?: () => LeafletMap;
  fitBounds: (bounds: unknown, options?: { padding?: [number, number]; maxZoom?: number }) => LeafletMap;
  remove: () => void;
};
type LeafletLayer = {
  addTo: (map: LeafletMap) => LeafletLayer;
  bindPopup: (content: string) => LeafletLayer;
  on: (event: string, callback: () => void) => LeafletLayer;
};
type LeafletApi = {
  map: (element: HTMLElement, options?: Record<string, unknown>) => LeafletMap;
  tileLayer: (url: string, options: Record<string, unknown>) => LeafletLayer;
  circleMarker: (point: [number, number], options: Record<string, unknown>) => LeafletLayer;
  marker?: (point: [number, number], options: Record<string, unknown>) => LeafletLayer;
  divIcon?: (options: Record<string, unknown>) => unknown;
  polyline: (points: [number, number][], options: Record<string, unknown>) => LeafletLayer;
  latLngBounds: (points: [number, number][]) => unknown;
};
declare global {
  interface Window {
    L?: LeafletApi;
  }
}

interface MapViewProps {
  className?: string;
  initialCenter?: Point;
  initialZoom?: number;
  markers?: MapMarker[];
  routeGeometry?: string | null;
  routeLines?: MapRouteLine[];
  selectedMarkerId?: string;
  onMarkerClick?: (id: string) => void;
  onMapError?: () => void;
  tone?: "default" | "warm";
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));

let leafletLoader: Promise<void> | null = null;
function loadLeaflet() {
  if (typeof window === "undefined") return Promise.reject(new Error("Map requires a browser"));
  if (window.L) return Promise.resolve();
  if (!leafletLoader) {
    leafletLoader = new Promise<void>((resolve, reject) => {
      if (!document.querySelector("link[data-leaflet-css]")) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.dataset.leafletCss = "true";
        document.head.appendChild(link);
      }
      const existing = document.querySelector<HTMLScriptElement>("script[data-leaflet-js]");
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Leaflet failed to load")), { once: true });
        if (window.L) resolve();
        return;
      }
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.dataset.leafletJs = "true";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Leaflet failed to load"));
      document.body.appendChild(script);
    }).catch(error => {
      leafletLoader = null;
      throw error;
    });
  }
  return leafletLoader;
}

function decodePolyline(encoded: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let result = 0, shift = 0, byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

/** Interactive Leaflet map using OpenStreetMap tiles. No Google key or billing account required. */
export function MapView({
  className,
  initialCenter = { lat: 20, lng: 0 },
  initialZoom = 3,
  markers = EMPTY_MARKERS,
  routeGeometry,
  routeLines = EMPTY_LINES,
  selectedMarkerId,
  onMarkerClick,
  onMapError,
  tone = "default",
}: MapViewProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const timers: number[] = [];

    loadLeaflet()
      .then(() => {
        const element = elementRef.current;
        const L = window.L;
        if (cancelled || !element || !L) return;

        const validMarkers = markers.filter(
          marker =>
            Number.isFinite(marker.position.lat) &&
            Number.isFinite(marker.position.lng) &&
            (marker.position.lat !== 0 || marker.position.lng !== 0),
        );
        const safeCenter: [number, number] =
          Number.isFinite(initialCenter.lat) &&
          Number.isFinite(initialCenter.lng) &&
          (initialCenter.lat !== 0 || initialCenter.lng !== 0)
            ? [initialCenter.lat, initialCenter.lng]
            : validMarkers.length > 0
              ? [validMarkers[0].position.lat, validMarkers[0].position.lng]
              : [20, 0];

        const activeMap = L.map(element, {
          scrollWheelZoom: false,
          zoomControl: true,
        }).setView(safeCenter, initialZoom);
        map = activeMap;
        mapRef.current = activeMap;

        let tileErrors = 0;
        const tiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        });
        tiles.on("tileerror", () => {
          tileErrors += 1;
          if (tileErrors >= 6 && !cancelled) onMapError?.();
        });
        tiles.addTo(activeMap);

        const bounds: [number, number][] = [];

        if (routeGeometry) {
          const routePoints = decodePolyline(routeGeometry);
          if (routePoints.length > 1) {
            L.polyline(routePoints, {
              color: "#17312b",
              weight: 4,
              opacity: 0.85,
              lineJoin: "round",
            }).addTo(activeMap);
            bounds.push(...routePoints);
          }
        }

        routeLines.forEach(line => {
          const pts = line.points
            .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng) && (p.lat !== 0 || p.lng !== 0))
            .map(p => [p.lat, p.lng] as [number, number]);
          if (pts.length > 1) {
            L.polyline(pts, {
              color: line.color ?? "#52645b",
              weight: 3,
              opacity: line.dashed ? 0.65 : 0.82,
              dashArray: line.dashed ? "6 8" : undefined,
              lineJoin: "round",
            }).addTo(activeMap);
            bounds.push(...pts);
          }
        });

        validMarkers.forEach((marker, index) => {
          const point: [number, number] = [marker.position.lat, marker.position.lng];
          bounds.push(point);
          const selected = marker.id === selectedMarkerId;
          const pinColor = marker.color ?? (selected ? "#17312b" : "#35544b");
          const labelNumber = marker.order ?? index + 1;

          const pin =
            L.marker && L.divIcon
              ? L.marker(point, {
                  zIndexOffset: selected ? 500 : 100,
                  icon: L.divIcon({
                    className: "tripsforge-map-pin",
                    html: `<span style="display:grid;place-items:center;width:${selected ? 34 : 28}px;height:${selected ? 34 : 28}px;border-radius:9999px;background:${pinColor};color:#faf9f6;font-family:system-ui,-apple-system,sans-serif;font-size:${selected ? 13 : 11}px;font-weight:700;border:${selected ? "3px" : "2px"} solid #faf9f6;box-shadow:0 6px 16px rgba(15,28,24,0.28);transition:transform .15s ease;">${escapeHtml(String(labelNumber))}</span>`,
                    iconSize: [selected ? 34 : 28, selected ? 34 : 28],
                    iconAnchor: [selected ? 17 : 14, selected ? 17 : 14],
                  }),
                }).addTo(activeMap)
              : L.circleMarker(point, {
                  radius: selected ? 10 : 8,
                  color: "#fffdf8",
                  weight: 3,
                  fillColor: pinColor,
                  fillOpacity: 1,
                }).addTo(activeMap);

          const popupParts = [
            `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.45;">`,
            marker.badge
              ? `<div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:${pinColor};margin-bottom:2px;">${escapeHtml(marker.badge)}</div>`
              : "",
            `<strong style="font-size:13px;color:#202b28;">${escapeHtml(marker.label)}</strong>`,
            marker.description
              ? `<div style="font-size:11px;color:#52645b;margin-top:3px;">${escapeHtml(marker.description)}</div>`
              : "",
            `</div>`,
          ].join("");
          pin.bindPopup(popupParts);
          pin.on("click", () => onMarkerClick?.(marker.id));
        });

        if (bounds.length > 1) {
          activeMap.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 15 });
        } else if (bounds.length === 1) {
          activeMap.setView(bounds[0], Math.max(initialZoom, 13));
        }

        // Handle layout settling and responsive container changes cleanly on mobile & desktop.
        [0, 160, 420].forEach(delay => {
          timers.push(window.setTimeout(() => activeMap.invalidateSize?.(), delay));
        });
        if (typeof ResizeObserver !== "undefined") {
          resizeObserver = new ResizeObserver(() => activeMap.invalidateSize?.());
          resizeObserver.observe(element);
        }
      })
      .catch(() => {
        if (!cancelled) onMapError?.();
      });

    return () => {
      cancelled = true;
      timers.forEach(id => window.clearTimeout(id));
      resizeObserver?.disconnect();
      map?.remove();
      mapRef.current = null;
    };
  }, [
    initialCenter.lat,
    initialCenter.lng,
    initialZoom,
    markers,
    routeGeometry,
    routeLines,
    selectedMarkerId,
    onMarkerClick,
    onMapError,
  ]);

  return (
    <div
      ref={elementRef}
      role="application"
      aria-label="Interactive OpenStreetMap map"
      className={cn(
        "h-[500px] w-full bg-[#e6ece8]",
        tone === "warm" && "bg-[#f2efe9] [&_.leaflet-tile-pane]:brightness-[1.01] [&_.leaflet-tile-pane]:contrast-[0.94] [&_.leaflet-tile-pane]:grayscale-[0.38] [&_.leaflet-tile-pane]:sepia-[0.18]",
        className,
      )}
    />
  );
}
