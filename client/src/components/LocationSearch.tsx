import { MapPin, Loader2, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";

type LocationValue = {
  label: string;
  lat: number;
  lng: number;
  placeId?: string;
  placeType?: string;
};

const WORLDWIDE_SUGGESTIONS = [
  { placeId: "featured:tokyo", name: "Tokyo", secondary: "Japan · Asia", description: "Tokyo, Japan", placeType: "city", location: { lat: 35.6762, lng: 139.6503 } },
  { placeId: "featured:paris", name: "Paris", secondary: "France · Europe", description: "Paris, France", placeType: "city", location: { lat: 48.8566, lng: 2.3522 } },
  { placeId: "featured:new-york", name: "New York", secondary: "United States · North America", description: "New York, United States", placeType: "city", location: { lat: 40.7128, lng: -74.0060 } },
  { placeId: "featured:rome", name: "Rome", secondary: "Italy · Europe", description: "Rome, Italy", placeType: "city", location: { lat: 41.9028, lng: 12.4964 } },
  { placeId: "featured:denpasar", name: "Denpasar", secondary: "Bali · Indonesia", description: "Denpasar, Bali, Indonesia", placeType: "city", location: { lat: -8.6705, lng: 115.2126 } },
  { placeId: "featured:cape-town", name: "Cape Town", secondary: "South Africa · Africa", description: "Cape Town, South Africa", placeType: "city", location: { lat: -33.9249, lng: 18.4241 } },
  { placeId: "featured:sydney", name: "Sydney", secondary: "Australia · Oceania", description: "Sydney, Australia", placeType: "city", location: { lat: -33.8688, lng: 151.2093 } },
  { placeId: "featured:singapore", name: "Singapore", secondary: "Singapore · Southeast Asia", description: "Singapore", placeType: "city-state", location: { lat: 1.3521, lng: 103.8198 } },
  { placeId: "featured:jaipur", name: "Jaipur", secondary: "India · Asia", description: "Jaipur, India", placeType: "city", location: { lat: 26.9124, lng: 75.7873 } },
  { placeId: "featured:london", name: "London", secondary: "United Kingdom · Europe", description: "London, United Kingdom", placeType: "city", location: { lat: 51.5072, lng: -0.1276 } },
];

type Props = {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onSelect: (value: LocationValue) => void;
  suggestionType?: "departure" | "destination";
  required?: boolean;
  minLength?: number;
  variant?: "default" | "editorial";
};

export default function LocationSearch({
  label,
  value,
  placeholder,
  onChange,
  onSelect,
  suggestionType = "destination",
  required = false,
  minLength,
  variant = "default",
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [resolveError, setResolveError] = useState("");
  const query = trpc.location.search.useQuery(
    { query: search },
    { enabled: search.trim().length >= 2, staleTime: 5 * 60_000, gcTime: 10 * 60_000, refetchOnWindowFocus: false, retry: false }
  );
  const [fallbackResults, setFallbackResults] = useState<Array<{ placeId: string; placeType?: string; description: string; name: string; secondary: string; location: { lat: number; lng: number } }>>([]);
  const [fallbackLoading, setFallbackLoading] = useState(false);
  const [fallbackError, setFallbackError] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(value.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [value]);

  // If the TripsForge API or its primary geocoder is unavailable, query the
  // public Open-Meteo geocoder directly from the browser as a final fallback.
  useEffect(() => {
    if (!query.isError || search.trim().length < 2) {
      setFallbackResults([]);
      setFallbackError(false);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    setFallbackLoading(true);
    setFallbackError(false);
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.searchParams.set("name", search.trim());
    url.searchParams.set("count", "8");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");
    fetch(url, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error("GEOCODING_UNAVAILABLE");
        return response.json() as Promise<{ results?: Array<{ id: number; name: string; latitude: number; longitude: number; country?: string; admin1?: string; admin2?: string; feature_code?: string }> }>;
      })
      .then(data => {
        if (cancelled) return;
        setFallbackResults((data.results ?? []).map(item => {
          const secondary = [item.admin2, item.admin1, item.country].filter(Boolean).join(", ");
          return {
            placeId: `geonames:${item.id}`,
            placeType: item.feature_code ?? "unknown",
            description: [item.name, secondary].filter(Boolean).join(", "),
            name: item.name,
            secondary,
            location: { lat: item.latitude, lng: item.longitude },
          };
        }));
      })
      .catch(() => {
        if (!cancelled) setFallbackError(true);
      })
      .finally(() => {
        if (!cancelled) setFallbackLoading(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [query.isError, search]);

  const choose = (item: { description: string; placeId: string; placeType?: string; name?: string; location?: { lat: number; lng: number } }) => {
    setResolveError("");
    const placeType = String(item.placeType ?? "").toLowerCase();
    const knownNonCity = placeType && !(["city", "town", "village", "municipality", "city-state"].includes(placeType) || placeType.startsWith("ppl") || placeType === "unknown");
    if (knownNonCity) {
      setResolveError("City Guides are organised around cities. Please choose a city or town within this region.");
      return;
    }
    if (!item.location || !Number.isFinite(item.location.lat) || !Number.isFinite(item.location.lng)) {
      setResolveError("We could not resolve that place. Select another result or try again.");
      return;
    }
    onSelect({
      label: item.description || item.name || "Selected destination",
      lat: item.location.lat,
      lng: item.location.lng,
      placeId: item.placeId,
      placeType,
    });
    setOpen(false);
  };

  return (
    <div className={`relative grid gap-2 text-sm font-bold ${variant === "editorial" ? "w-full" : ""}`}>
      <span className={variant === "editorial" ? "text-[10px] font-bold uppercase tracking-[.16em] text-[#a84c1b]" : ""}>{label}</span>
      <div className="relative">
        {variant !== "editorial" && <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#e6651b]" />}
        <input
          value={value}
          onFocus={() => setOpen(suggestionType === "destination" || value.trim().length >= 2)}
          onChange={event => {
            onChange(event.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          autoComplete="off"
          className={`w-full ${variant === "editorial" ? "border-0 border-b border-[#123a35]/25 bg-transparent py-4 pl-1 pr-16 text-base sm:text-lg" : "rounded-2xl border border-[#123a35]/15 bg-[#fffdf8] py-4 pl-11 pr-10 text-base"} font-medium outline-none transition focus:border-[#e6651b] focus:ring-2 focus:ring-[#e6651b]/15` }
        />
        {query.isFetching || fallbackLoading ? (
          variant === "editorial" ? <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase tracking-wider text-[#a84c1b]">Searching</span> : <Loader2 className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#e6651b]" />
        ) : value ? (
          <button
            type="button"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => {
              onChange("");
              setSearch("");
              setResolveError("");
              setFallbackResults([]);
              setOpen(true);
            }}
            className="absolute right-2 top-1/2 grid h-8 min-w-8 -translate-y-1/2 place-items-center px-2 text-xs font-semibold text-[#71857e] transition hover:text-[#a84c1b]"
          >
            {variant === "editorial" ? "Clear" : <X className="h-4 w-4" />}
          </button>
        ) : variant !== "editorial" ? (
          <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9badA8]" />
        ) : null}
      </div>
      {open && ((value.trim().length >= 2 && search.trim() === value.trim()) || (suggestionType === "destination" && value.trim().length === 0)) ? (
        <div className={`absolute inset-x-0 ${variant === "editorial" ? "top-[5.2rem]" : "top-[4.8rem]"} z-[45] max-h-80 overflow-y-auto rounded-2xl border border-[#123a35]/12 bg-[#fffdf8] shadow-[0_20px_40px_-24px_rgba(18,58,53,.6)]` }>
          {value.trim().length === 0 ? (
            <>
              <p className="px-4 pb-2 pt-3 text-[10px] font-black uppercase tracking-[.14em] text-[#e6651b]">Explore destinations</p>
              {WORLDWIDE_SUGGESTIONS.map(item => (
                <button
                  type="button"
                  key={item.placeId}
                  onClick={() => void choose(item)}
                  className="flex w-full items-start gap-3 border-b border-[#123a35]/8 px-4 py-2.5 text-left last:border-0 hover:bg-[#f2eddf]"
                >
                  {variant !== "editorial" && <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#e6651b]" />}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-[#123a35]">{item.name}</span>
                    <span className="mt-0.5 block truncate text-xs font-medium text-[#6d847d]">{item.secondary}</span>
                  </span>
                </button>
              ))}
            </>
          ) : query.isFetching ? (
            <p className="p-4 text-xs font-semibold text-[#71857e]">Searching places…</p>
          ) : query.isError && fallbackLoading ? (
            <p className="p-4 text-xs font-semibold text-[#71857e]">Trying backup location search…</p>
          ) : (query.data?.results?.length || fallbackResults.length) ? (
            ((query.data?.results?.length ? query.data.results : fallbackResults) as Array<{ placeId: string; placeType?: string; description: string; name?: string; secondary?: string; location?: { lat: number; lng: number } }>).map(item => (
              <button
                type="button"
                key={item.placeId}
                onClick={() => void choose(item)}
                className="flex w-full items-start gap-3 border-b border-[#123a35]/8 px-4 py-3 text-left last:border-0 hover:bg-[#f2eddf]"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#e6651b]" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-[#123a35]">
                    {item.name}
                  </span>
                  <span className="mt-0.5 block truncate text-xs font-medium text-[#6d847d]">
                    {item.secondary || item.description}
                  </span>
                </span>
              </button>
            ))
          ) : query.isError && fallbackError ? (
            <p className="p-4 text-xs font-semibold leading-5 text-[#8a6a51]">Location search is unavailable right now. Check your connection and try again.</p>
          ) : (
            <p className="p-4 text-xs font-semibold text-[#71857e]">No matching places found. Try a city and country name.</p>
          )}
        </div>
      ) : null}
      {resolveError && <p role="alert" className="text-xs font-semibold leading-5 text-[#8a4f3d]">{resolveError}</p>}
    </div>
  );
}
