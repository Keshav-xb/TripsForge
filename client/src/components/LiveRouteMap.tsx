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
  route?: { available: boolean; distanceKm?: number; duration?: string; geometry?: string | null; mode?: "driving"; resolvedStops?: Array<{ id?: string; title: string; location?: { lat: number; lng: number }; geocoded?: boolean; formattedAddress?: string }> };
};

export default function LiveRouteMap({ destination, activities, selectedId, onSelect, onPlacesDiscovered, route }: LiveRouteMapProps) {
  const [selectedPlaces, setSelectedPlaces] = useState<string[]>([]);
  const nearby = trpc.places.nearby.useQuery({ lat: destination.location.lat, lng: destination.location.lng, category: "attraction", radius: 5000 }, { staleTime: 1000 * 60 * 15, retry: false });
  const discoveredPlaces: DiscoveredPlace[] = (nearby.data?.places ?? []).map(place => ({ id: place.id, name: place.name, category: "Local pick", location: place.location, sourceUrl: place.sourceUrl }));
  const addSelectedPlaces = () => { const chosen = discoveredPlaces.filter(place => selectedPlaces.includes(place.id))¶»§q«^tğ½Í•Ñ¥½¸ø(€€¤ì)ô