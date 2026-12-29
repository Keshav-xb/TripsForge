import { useEffect, useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";

type LocationValue = {
  label: string;
  lat: number;
  lng: number;
  placeId?: string;
  placeType?: string;
};

type SuggestionItem = {
  placeId: string;
  name: string;
  secondary: string;
  description: string;
  placeType?: string;
  population?: number;
  location?: { lat: number; lng: number };
};

const WORLDWIDE_SUGGESTIONS: SuggestionItem[] = [
  { placeId: "featured:new-york", name: "New York", secondary: "United States · North America", description: "New York, United States", placeType: "city", population: 8804190, location: { lat: 40.7128, lng: -74.006 } },
  { placeId: "featured:london", name: "London", secondary: "United Kingdom · Europe", description: "London, United Kingdom", placeType: "city", population: 8982000, location: { lat: 51.5072, lng: -0.1276 } },
  { placeId: "featured:tokyo", name: "Tokyo", secondary: "Japan · Asia", description: "Tokyo, Japan", placeType: "city", population: 13960000, location: { lat: 35.6762, lng: 139.6503 } },
  { placeId: "featured:paris", name: "Paris", secondary: "France · Europe", description: "Paris, France", placeType: "city", population: 2161000, location: { lat: 48.8566, lng: 2.3522 } },
  { placeId: "featured:delhi", name: "Delhi", secondary: "India · Asia", description: "Delhi, India", placeType: "city", population: 32941000, location: { lat: 28.6139, lng: 77.209 } },
  { placeId: "featured:mumbai", name: "Mumbai", secondary: "India · Asia", description: "Mumbai, India", placeType: "city", population: 20961000, location: { lat: 19.076, lng: 72.8777 } },
  { placeId: "featured:dubai", name: "Dubai", secondary: "United Arab Emirates · Middle East", description: "Dubai, United Arab Emirates", placeType: "city", population: 3550000, location: { lat: 25.2048, lng: 55.2708 } },
  { placeId: "featured:singapore", name: "Singapore", secondary: "Singapore · Southeast Asia", description: "Singapore", placeType: "city-state", population: 5686000, location: { lat: 1.3521, lng: 103.8198 } },
  { placeId: "featured:rome", name: "Rome", secondary: "Italy · Europe", description: "Rome, Italy", placeType: "city", population: 2873000, location: { lat: 41.9028, lng: 12.4964 } },
  { placeId: "featured:barcelona", name: "Barcelona", secondary: "Spain · Europe", description: "Barcelona, Spain", placeType: "city", population: 1620000, location: { lat: 41.3874, lng: 2.1686 } },
  { placeId: "featured:denpasar", name: "Bali", secondary: "Denpasar · Indonesia", description: "Denpasar, Bali, Indonesia", placeType: "city", population: 725314, location: { lat: -8.6705, lng: 115.2126 } },
  { placeId: "featured:cape-town", name: "Cape Town", secondary: "South Africa · Africa", description: "Cape Town, South Africa", placeType: "city", population: 4618000, location: { lat: -33.9249, lng: 18.4241 } },
  { placeId: "featured:sydney", name: "Sydney", secondary: "Australia · Oceania", description: "Sydney, Australia", placeType: "city", population: 5312000, location: { lat: -33.8688, lng: 151.2093 } },
  { placeId: "featured:jaipur", name: "Jaipur", secondary: "Rajasthan · India", description: "Jaipur, India", placeType: "city", population: 3046000, location: { lat: 26.9124, lng: 75.7873 } },
];

const MAJOR_NAMES = new Set(WORLDWIDE_SUGGESTIONS.map(item => item.name.toLowerCase()));

function scoreSuggestion(rawQuery: string, item: SuggestionItem): number {
  const q = rawQuery.trim().toLowerCase();
  const name = (item.name || "").trim().toLowerCase();
  const desc = (item.description || "").trim().toLowerCase();
  const type = (item.placeType ?? "").toLowerCase();
  let score = 0;

  if (name === q) score += 1000;
  else if (name.startsWith(q)) score += 450;
  else if (desc.startsWith(q)) score += 300;
  else if (name.includes(q)) score += 160;
  else if (desc.includes(q)) score += 40;

  if (MAJOR_NAMES.has(name)) score += 350;
  if (type === "pplc" || type === "city" || type === "city-state") score += 240;
  else if (type === "ppla" || type === "ppla2" || type === "airport" || type === "aerodrome") score += 180;
  else if (type === "county" || type === "hamlet") score -= 120;

  if (typeof item.population === "number" && item.population > 0) {
    score += Math.min(480, Math.log10(item.population + 1) * 75);
  }
  if (!q.includes("county") && /\bcounty\b/i.test(item.name)) score -= 200;
  if (!q.includes("township") && /\btownship\b/i.test(item.name)) score -= 200;
  return score;
}

type Props = {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onSelect: (value: LocationValue) => void;
  suggestionType?: "departure" | "destination";
  required?: boolean;
  minLength?: number;
  variant?: "default" | "editorial" | "field";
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
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [resolveError, setResolveError] = useState("");
  const query = trpc.location.search.useQuery(
    { query: search },
    { enabled: search.trim().length >= 2, staleTime: 5 * 60_000, gcTime: 10 * 60_000, refetchOnWindowFocus: false, retry: false },
  );
  const [fallbackResults, setFallbackResults] = useState<SuggestionItem[]>([]);
  const [fallbackLoading, setFallbackLoading] = useState(false);
  const [fallbackError, setFallbackError] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(value.trim()), 260);
    return () => window.clearTimeout(timer);
  }, [value]);

  // Close immediately on outside click so dropdowns never linger over date inputs
  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [open]);

  // Fallback to Open-Meteo directly if primary API errors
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
    url.searchParams.set("count", "20");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");
    fetch(url, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error("GEOCODING_UNAVAILABLE");
        return response.json() as Promise<{
          results?: Array<{
            id: number;
            name: string;
            latitude: number;
            longitude: number;
            country?: string;
            admin1?: string;
            admin2?: string;
            feature_code?: string;
            population?: number;
          }>;
        }>;
      })
      .then(data => {
        if (cancelled) return;
        setFallbackResults(
          (data.results ?? []).map(item => {
            const secondary = [item.admin2, item.admin1, item.country].filter(Boolean).join(", ");
            return {
              placeId: `geonames:${item.id}`,
              placeType: item.feature_code ?? "unknown",
              description: [item.name, secondary].filter(Boolean).join(", "),
              name: item.name,
              secondary,
              population: item.population,
              location: { lat: item.latitude, lng: item.longitude },
            };
          }),
        );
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

  const rankedResults = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (q.length < 2) return [];
    const apiList = (query.data?.results?.length ? query.data.results : fallbackResults) as SuggestionItem[];
    const featuredMatches = WORLDWIDE_SUGGESTIONS.filter(
      item =>
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q),
    );
    const seen = new Set<string>();
    const combined: SuggestionItem[] = [];
    for (const item of [...featuredMatches, ...apiList]) {
      const key = (item.description || item.name).trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
    }
    return combined
      .sort((a, b) => scoreSuggestion(q, b) - scoreSuggestion(q, a))
      .slice(0, 8);
  }, [fallbackResults, query.data?.results, value]);

  const choose = (item: SuggestionItem) => {
    setResolveError("");
    const placeType = String(item.placeType ?? "").toLowerCase();
    const knownNonCity =
      placeType &&
      !(["city", "town", "village", "municipality", "city-state", "airport", "aerodrome", "borough"].includes(placeType) ||
        placeType.startsWith("ppl") ||
        placeType === "unknown");
    if (knownNonCity) {
      setResolveError("Please choose a city, town, or airport hub.");
      return;
    }
    if (!item.location || !Number.isFinite(item.location.lat) || !Number.isFinite(item.location.lng)) {
      setResolveError("We could not resolve that place. Select another result.");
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
    <div
      ref={containerRef}
      onBlur={event => {
        if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
      className={`relative grid gap-2 text-sm font-bold ${variant === "editorial" ? "w-full" : ""}`}
    >
      <span
        className={
          variant === "editorial" || variant === "field"
            ? "text-xs font-semibold text-[#3f4a46]"
            : ""
        }
      >
        {label}
      </span>
      <div className="relative">
        <input
          value={value}
          onFocus={() => setOpen(suggestionType === "destination" || value.trim().length >= 2)}
          onKeyDown={event => {
            if (event.key === "Escape") {
              setOpen(false);
              (event.currentTarget as HTMLInputElement).blur();
            }
          }}
          onChange={event => {
            onChange(event.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          autoComplete="off"
          className={`w-full ${
            variant === "editorial"
              ? "border-0 border-b border-[#123a35]/25 bg-transparent py-4 pl-1 pr-16 text-base sm:text-lg focus:ring-2 focus:ring-[#17312b]/12"
              : variant === "field"
                ? "h-12 rounded-lg border border-[#18201e]/18 bg-[#faf9f6] px-3.5 pr-16 text-sm text-[#18201e] placeholder:text-[#7a8480] focus:border-[#18201e] focus:bg-white"
                : "rounded-2xl border border-[#123a35]/15 bg-[#fffdf8] px-4 py-4 pr-16 text-base focus:ring-2 focus:ring-[#17312b]/12"
          } font-medium outline-none transition-colors`}
        />
        {query.isFetching || fallbackLoading ? (
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase tracking-wider text-[#65766d]">
            Searching
          </span>
        ) : value ? (
          <button
            type="button"
            aria-label={`Clear ${label.toLowerCase()}`}
            onMouseDown={event => event.preventDefault()}
            onClick={() => {
              onChange("");
              setSearch("");
              setResolveError("");
              setFallbackResults([]);
              setOpen(true);
            }}
            className="absolute right-2 top-1/2 grid h-8 min-w-8 -translate-y-1/2 place-items-center px-2 text-xs font-semibold text-[#71857e] transition hover:text-[#263d36]"
          >
            Clear
          </button>
        ) : null}
      </div>

      {open && ((value.trim().length >= 2 && search.trim() === value.trim()) || (suggestionType === "destination" && value.trim().length === 0)) ? (
        <div
          className={`absolute inset-x-0 ${
            variant === "editorial" ? "top-[5.2rem]" : "top-[4.8rem]"
          } z-[60] max-h-80 overflow-y-auto rounded-2xl border border-[#123a35]/12 bg-[#fffdf8] shadow-[0_20px_40px_-24px_rgba(18,58,53,.6)]`}
        >
          {value.trim().length === 0 ? (
            <>
              <p className="px-4 pb-2 pt-3 text-xs font-medium text-[#52645b]">Popular cities</p>
              {WORLDWIDE_SUGGESTIONS.slice(0, 8).map(item => (
                <button
                  type="button"
                  key={item.placeId}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => choose(item)}
                  className="flex w-full items-start gap-3 border-b border-[#123a35]/8 px-4 py-2.5 text-left last:border-0 hover:bg-[#f2eddf]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-[#123a35]">{item.name}</span>
                    <span className="mt-0.5 block truncate text-xs font-medium text-[#6d847d]">{item.secondary}</span>
                  </span>
                </button>
              ))}
            </>
          ) : query.isFetching && rankedResults.length === 0 ? (
            <p className="p-4 text-xs font-semibold text-[#71857e]">Searching places…</p>
          ) : query.isError && fallbackLoading && rankedResults.length === 0 ? (
            <p className="p-4 text-xs font-semibold text-[#71857e]">Trying backup location search…</p>
          ) : rankedResults.length > 0 ? (
            rankedResults.map(item => (
              <button
                type="button"
                key={item.placeId}
                onMouseDown={event => event.preventDefault()}
                onClick={() => choose(item)}
                className="flex w-full items-start gap-3 border-b border-[#123a35]/8 px-4 py-3 text-left last:border-0 hover:bg-[#f2eddf]"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-[#123a35]">{item.name}</span>
                  <span className="mt-0.5 block truncate text-xs font-medium text-[#6d847d]">
                    {item.secondary || item.description}
                  </span>
                </span>
              </button>
            ))
          ) : query.isError && fallbackError ? (
            <p className="p-4 text-xs font-semibold leading-5 text-[#8a6a51]">
              Location search is unavailable right now. Check your connection and try again.
            </p>
          ) : (
            <p className="p-4 text-xs font-semibold text-[#71857e]">
              No matching places found. Try a city and country name.
            </p>
          )}
        </div>
      ) : null}
      {resolveError && (
        <p role="alert" className="text-xs font-semibold leading-5 text-[#8a4f3d]">
          {resolveError}
        </p>
      )}
    </div>
  );
}
