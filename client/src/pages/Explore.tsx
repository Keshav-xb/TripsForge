import { ArrowRight, Compass, Globe2, MapPin } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import LocationSearch from "@/components/LocationSearch";
import { MapView, type MapMarker } from "@/components/Map";
import { useTrip } from "@/contexts/TripContext";
import { defaultPlan } from "@/lib/tripData";
import { setPageSEO } from "@/lib/seo";

type SelectedPlace = {
  label: string;
  lat: number;
  lng: number;
  placeId?: string;
};

const WORLD_CENTER = { lat: 20, lng: 0 };
const FEATURED_PLACES: SelectedPlace[] = [
  { label: "Tokyo, Japan", lat: 35.6762, lng: 139.6503, placeId: "featured:tokyo" },
  { label: "Paris, France", lat: 48.8566, lng: 2.3522, placeId: "featured:paris" },
  { label: "Bali, Indonesia", lat: -8.4095, lng: 115.1889, placeId: "featured:bali" },
  { label: "New York, United States", lat: 40.7128, lng: -74.006, placeId: "featured:new-york" },
];

export default function Explore() {
  useEffect(() => {
    setPageSEO({
      title: "Explore Destinations Worldwide | TripsForge",
      description: "Search cities, countries and landmarks around the world, see them on the map and start building a personalized travel itinerary.",
      path: "/explore",
    });
  }, []);
  const [searchValue, setSearchValue] = useState("");
  const [selectedPlace, setSelectedPlace] = useState<SelectedPlace | null>(null);
  const [mapError, setMapError] = useState(false);
  const { forgeTrip } = useTrip();
  const [, setLocation] = useLocation();

  const markers = useMemo<MapMarker[]>(
    () => selectedPlace ? [{
      id: selectedPlace.placeId ?? selectedPlace.label,
      label: selectedPlace.label,
      position: { lat: selectedPlace.lat, lng: selectedPlace.lng },
      description: "Selected destination",
    }] : [],
    [selectedPlace]
  );

  const handleMapError = useCallback(() => setMapError(true), []);

  const selectPlace = (place: SelectedPlace) => {
    setSelectedPlace(place);
    setSearchValue(place.label);
    setMapError(false);
  };

  const planDestination = () => {
    if (!selectedPlace) return;
    forgeTrip({
      ...defaultPlan,
      destination: selectedPlace.label,
      destinationLocation: { lat: selectedPlace.lat, lng: selectedPlace.lng },
    });
    setLocation(`/journey?name=${encodeURIComponent(selectedPlace.label)}&lat=${selectedPlace.lat}&lng=${selectedPlace.lng}`);
  };

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#123a35]">
      <SiteHeader />
      <main>
        <section className="relative overflow-visible border-b border-[#123a35]/10 bg-[#f2eddf] px-5 pb-12 pt-12 sm:px-8 sm:pb-16 sm:pt-16 lg:px-10 lg:pb-20 lg:pt-20">
          <div className="pointer-events-none absolute right-0 top-0 hidden h-full w-[38%] bg-[radial-gradient(ellipse_at_80%_20%,rgba(230,101,27,.10),transparent_60%)] lg:block" />
          <div className="relative mx-auto max-w-[1320px]">
            <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[.2em] text-[#a84c1b] sm:text-xs">
              <Globe2 className="h-4 w-4" /> TripsForge / World explorer
            </p>
            <h1 className="mt-5 max-w-4xl font-display text-[3.35rem] leading-[.94] tracking-[-.07em] sm:text-7xl lg:text-[5.6rem]">
              The world is your <em>starting point.</em>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[#5d7771] sm:text-lg sm:leading-8">
              Find a place. See where it sits in the world. Build a journey around it.
            </p>

            <div className="mt-9 max-w-[920px]">
              <LocationSearch
                variant="editorial"
                label="Where would you like to go?"
                value={searchValue}
                placeholder="Search a city, country or landmark"
                onChange={value => {
                  setSearchValue(value);
                  setSelectedPlace(null);
                }}
                onSelect={selectPlace}
              />
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="text-[10px] font-bold uppercase tracking-[.14em] text-[#71857e]">Popular places</span>
                {FEATURED_PLACES.map(place => (
                  <button key={place.placeId} type="button" onClick={() => selectPlace(place)} className="text-xs font-semibold text-[#355b53] underline decoration-[#a84c1b]/35 underline-offset-4 transition hover:text-[#a84c1b]">
                    {place.label.split(",")[0]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="px-5 py-10 sm:px-8 sm:py-14 lg:px-10 lg:py-16">
          <div className="mx-auto max-w-[1320px]">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#123a35]/15 pb-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a84c1b]">Explore the world</p>
                <h2 className="mt-2 font-display text-3xl tracking-[-.05em] sm:text-4xl">Find your place on the map.</h2>
              </div>
              <p className="max-w-xs text-xs leading-5 text-[#71857e]">Choose a destination above to zoom in and see its location.</p>
            </div>

            <div className="grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,.55fr)] lg:gap-12">
              <div className="min-w-0">
                <div className="flex items-center justify-between border-b border-[#123a35]/15 pb-3">
                  <div className="flex items-center gap-2 text-sm font-semibold"><Compass className="h-4 w-4 text-[#a84c1b]" /> Interactive world map</div>
                  <span className="text-[9px] font-bold uppercase tracking-[.16em] text-[#71857e]">OpenStreetMap</span>
                </div>
                {mapError ? (
                  <div className="grid min-h-[360px] place-items-center border-b border-[#123a35]/15 px-6 text-center sm:min-h-[520px]">
                    <div>
                      <MapPin className="mx-auto h-7 w-7 text-[#a84c1b]" />
                      <p className="mt-3 font-semibold">The map could not load.</p>
                      <p className="mt-1 text-sm text-[#71857e]">Check your connection and try refreshing this page.</p>
                    </div>
                  </div>
                ) : (
                  <MapView
                    initialCenter={selectedPlace ? { lat: selectedPlace.lat, lng: selectedPlace.lng } : WORLD_CENTER}
                    initialZoom={selectedPlace ? 11 : 2}
                    markers={markers}
                    onMapError={handleMapError}
                    className="h-[360px] border-b border-[#123a35]/15 sm:h-[520px]"
                  />
                )}
                <p className="pt-3 text-[10px] leading-5 text-[#87978f]">Map data © OpenStreetMap contributors. Select a place to focus the map.</p>
              </div>

              <aside className="flex min-w-0 flex-col border-t border-[#123a35]/15 pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
                {selectedPlace ? (
                  <>
                    <p className="text-[10px] font-bold uppercase tracking-[.17em] text-[#a84c1b]">Selected destination</p>
                    <h3 className="mt-3 break-words font-display text-3xl leading-tight tracking-[-.05em]">{selectedPlace.label}</h3>
                    <p className="mt-4 text-sm leading-6 text-[#637e76]">This place is ready to add to your journey. Explore the destination or start planning your route.</p>
                    <div className="mt-5 border-y border-[#123a35]/15 py-4">
                      <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#71857e]">Coordinates</p>
                      <p className="mt-2 font-mono text-xs text-[#355b53]">{selectedPlace.lat.toFixed(5)}, {selectedPlace.lng.toFixed(5)}</p>
                    </div>
                    <button type="button" onClick={() => setLocation(`/destination?name=${encodeURIComponent(selectedPlace.label)}&lat=${selectedPlace.lat}&lng=${selectedPlace.lng}`)} className="mt-6 inline-flex items-center justify-between border-b border-[#123a35]/20 py-3 text-sm font-semibold hover:text-[#a84c1b]">
                      Explore destination <ArrowRight className="h-4 w-4 text-[#a84c1b]" />
                    </button>
                    <button type="button" onClick={planDestination} className="mt-3 inline-flex items-center justify-between bg-[#123a35] px-5 py-4 text-sm font-semibold text-white transition hover:bg-[#1d514a]">
                      Plan this destination <ArrowRight className="h-4 w-4 text-[#ffb34b]" />
                    </button>
                    <button type="button" onClick={() => { setSelectedPlace(null); setSearchValue(""); }} className="mt-3 self-start py-2 text-xs font-semibold text-[#71857e] underline underline-offset-4 hover:text-[#a84c1b]">Clear selection</button>
                  </>
                ) : (
                  <div className="flex flex-1 flex-col justify-center py-8 lg:py-0">
                    <p className="text-[10px] font-bold uppercase tracking-[.17em] text-[#a84c1b]">Your next stop</p>
                    <h3 className="mt-3 font-display text-3xl leading-tight tracking-[-.05em]">Every journey begins somewhere.</h3>
                    <p className="mt-4 text-sm leading-7 text-[#637e76]">Search for a place or choose one of the popular destinations above. We’ll locate it on the map and let you carry it into Journey Studio.</p>
                  </div>
                )}
              </aside>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
