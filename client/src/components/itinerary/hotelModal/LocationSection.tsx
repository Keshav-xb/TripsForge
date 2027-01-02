import { MapPin, Navigation, TrainFront } from "lucide-react";
import type { GeoPoint } from "@/lib/placeIntelligence";
import type { HotelNearbyPlace } from "./types";

function buildGoogleMapsUrl({
  name,
  address,
  cityName,
  location,
}: {
  name: string;
  address?: string;
  cityName?: string;
  location?: GeoPoint;
}): string {
  if (location && Number.isFinite(location.lat) && Number.isFinite(location.lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${location.lat},${location.lng}`,
    )}`;
  }
  const query = [name, address, cityName].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function buildOsmEmbedUrl(location: GeoPoint): string {
  const deltaLat = 0.008;
  const deltaLng = 0.012;
  const bbox = [
    location.lng - deltaLng,
    location.lat - deltaLat,
    location.lng + deltaLng,
    location.lat + deltaLat,
  ].join("%2C");
  const marker = `${location.lat}%2C${location.lng}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${marker}`;
}

export function LocationSection({
  hotelName,
  address,
  neighborhood,
  cityName,
  country,
  location,
  nearbyPlaces,
  onOpenDirections,
}: {
  hotelName: string;
  address?: string;
  neighborhood?: string;
  cityName?: string;
  country?: string;
  location?: GeoPoint;
  nearbyPlaces: HotelNearbyPlace[];
  onOpenDirections?: () => void;
}) {
  const mapsUrl = buildGoogleMapsUrl({ name: hotelName, address, cityName, location });
  const hasLocation = Boolean(location && Number.isFinite(location.lat) && Number.isFinite(location.lng));
  const locationParts = [address, neighborhood, cityName, country].filter(
    (v, i, arr): v is string => Boolean(v && v.trim()) && arr.indexOf(v) === i,
  );
  const fullFormattedAddress = locationParts.join(", ");

  if (!fullFormattedAddress && !hasLocation && nearbyPlaces.length === 0) {
    return null;
  }

  return (
    <section id="section-location" className="scroll-mt-28 border-b border-[#e4e2da] py-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#171d1b]">
          Location &amp; nearby
        </h2>
        {neighborhood && (
          <span className="text-[12.5px] font-medium text-[#5c6662]">{neighborhood}</span>
        )}
      </div>

      {hasLocation && location && (
        <div className="mt-4 overflow-hidden rounded-xl border border-[#e4e2da] bg-[#f6f5f0]">
          <iframe
            title={`Map showing ${hotelName}`}
            src={buildOsmEmbedUrl(location)}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-[220px] w-full border-0 sm:h-[260px]"
          />
        </div>
      )}

      {fullFormattedAddress && (
        <div className="mt-4 flex items-start gap-2.5 text-[14px] leading-relaxed text-[#2b3330]">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#163a31]" strokeWidth={1.8} />
          <div>
            <p className="font-medium text-[#171d1b]">{fullFormattedAddress}</p>
            {neighborhood && address && !address.toLowerCase().includes(neighborhood.toLowerCase()) && (
              <p className="mt-0.5 text-[12.5px] text-[#5c6662]">District: {neighborhood}</p>
            )}
          </div>
        </div>
      )}

      {nearbyPlaces.length > 0 && (
        <div className="mt-5">
          <h3 className="text-[13.5px] font-semibold text-[#171d1b]">Nearby landmarks &amp; transit</h3>
          <ul className="mt-2.5 divide-y divide-[#e4e2da] border-y border-[#e4e2da]">
            {nearbyPlaces.slice(0, 10).map((place, idx) => (
              <li key={`${place.name}-${idx}`} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                <div className="flex min-w-0 items-center gap-2 text-[#171d1b]">
                  <TrainFront className="h-4 w-4 shrink-0 text-[#5c6662]" strokeWidth={1.6} />
                  <span className="truncate">{place.name}</span>
                  {place.category && (
                    <span className="hidden shrink-0 rounded bg-[#f6f5f0] px-1.5 py-0.5 text-[11px] text-[#5c6662] sm:inline">
                      {place.category}
                    </span>
                  )}
                </div>
                {place.distanceText && (
                  <span className="shrink-0 text-[13px] font-medium text-[#5c6662] tabular-nums">
                    {place.distanceText}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2.5">
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#163a31] bg-white px-4 text-[13.5px] font-semibold text-[#163a31] transition-colors hover:bg-[#ebf1ee]"
        >
          Open in Google Maps
        </a>
        {onOpenDirections && (
          <button
            type="button"
            onClick={onOpenDirections}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#e4e2da] bg-[#f6f5f0] px-4 text-[13.5px] font-medium text-[#171d1b] transition-colors hover:bg-[#ebf1ee]"
          >
            <Navigation className="h-4 w-4" strokeWidth={1.6} />
            <span>See directions on TripsForge map</span>
          </button>
        )}
      </div>
    </section>
  );
}
