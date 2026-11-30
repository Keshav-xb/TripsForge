export type SerpApiFlightOffer = {
  id: string;
  amount: string;
  currency: string;
  owner: string;
  totalDurationMinutes?: number;
  connectionNote?: string;
  segments: Array<{
    from: string;
    to: string;
    departure: string;
    arrival: string;
    carrier: string;
    flightNumber?: string;
    duration?: string;
    baggage?: string[];
  }>;
};

export type SerpApiFlightSearchResult =
  | { status: "provider_not_configured"; provider: "SerpApi"; environment: "unknown"; message: string; offers: [] }
  | { status: "no_offers"; provider: "SerpApi"; environment: "live"; checkedAt: string; originCode: string; destinationCode: string; offers: [] }
  | { status: "offers_found"; provider: "SerpApi"; environment: "live"; checkedAt: string; originCode: string; destinationCode: string; totalOffersReturned: number; hasMoreOffers: false; offers: SerpApiFlightOffer[] };

type GoogleFlightLeg = {
  departure_airport?: { name?: string; id?: string; time?: string };
  arrival_airport?: { name?: string; id?: string; time?: string };
  airline?: string;
  flight_number?: string;
  duration?: number;
  extensions?: string[];
};

type GoogleFlightItinerary = {
  flights?: GoogleFlightLeg[];
  price?: number | string;
  total_duration?: number;
  layovers?: Array<{ name?: string; id?: string; duration?: number }>;
  extensions?: string[];
};

const AIRPORT_CODES: Array<{ aliases: string[]; code: string }> = [
  { aliases: ["jammu", "jammu airport"], code: "IXJ" }, { aliases: ["srinagar", "srinagar airport"], code: "SXR" },
  { aliases: ["manali", "kullu", "bhuntar", "kullu manali", "kullu manali airport"], code: "KUU" },
  { aliases: ["kangra", "gaggal", "dharamshala", "kangra airport"], code: "DHM" },
  { aliases: ["kullu manali airport", "bhuntar airport"], code: "KUU" },
  // Meghalaya has no dependable scheduled commercial service at Shillong Airport; Guwahati (GAU) is the practical regional gateway.
  { aliases: ["meghalaya", "shillong", "meghalaya state"], code: "GAU" },
  { aliases: ["delhi", "new delhi"], code: "DEL" }, { aliases: ["mumbai", "bombay"], code: "BOM" },
  { aliases: ["bengaluru", "bangalore"], code: "BLR" }, { aliases: ["chennai", "madras"], code: "MAA" },
  { aliases: ["kolkata", "calcutta"], code: "CCU" }, { aliases: ["hyderabad"], code: "HYD" },
  { aliases: ["ahmedabad"], code: "AMD" }, { aliases: ["pune"], code: "PNQ" },
  { aliases: ["goa", "dabolim"], code: "GOI" }, { aliases: ["mopa"], code: "GOX" },
  { aliases: ["leh"], code: "IXL" }, { aliases: ["amritsar"], code: "ATQ" },
  { aliases: ["jaipur"], code: "JAI" }, { aliases: ["lucknow"], code: "LKO" },
  { aliases: ["varanasi"], code: "VNS" }, { aliases: ["kochi", "cochin"], code: "COK" },
  { aliases: ["thiruvananthapuram", "trivandrum"], code: "TRV" },
  { aliases: ["patna"], code: "PAT" }, { aliases: ["indore"], code: "IDR" },
  { aliases: ["bhopal"], code: "BHO" }, { aliases: ["nagpur"], code: "NAG" },
  { aliases: ["chandigarh"], code: "IXC" }, { aliases: ["dehradun"], code: "DED" },
  { aliases: ["dhaka"], code: "DAC" }, { aliases: ["kathmandu"], code: "KTM" },
  { aliases: ["dubai"], code: "DXB" }, { aliases: ["abu dhabi"], code: "AUH" },
  { aliases: ["singapore"], code: "SIN" }, { aliases: ["london"], code: "LHR" },
  { aliases: ["paris"], code: "CDG" }, { aliases: ["new york"], code: "JFK" },
  { aliases: ["tokyo"], code: "HND" }, { aliases: ["osaka"], code: "KIX" },
  { aliases: ["seoul"], code: "ICN" }, { aliases: ["hong kong"], code: "HKG" },
  { aliases: ["bangkok"], code: "BKK" }, { aliases: ["kuala lumpur"], code: "KUL" },
  { aliases: ["jakarta"], code: "CGK" }, { aliases: ["manila"], code: "MNL" },
  { aliases: ["sydney"], code: "SYD" }, { aliases: ["melbourne"], code: "MEL" },
  { aliases: ["auckland"], code: "AKL" }, { aliases: ["toronto"], code: "YYZ" },
  { aliases: ["vancouver"], code: "YVR" }, { aliases: ["chicago"], code: "ORD" },
  { aliases: ["los angeles"], code: "LAX" }, { aliases: ["san francisco"], code: "SFO" },
  { aliases: ["atlanta"], code: "ATL" }, { aliases: ["miami"], code: "MIA" },
  { aliases: ["dallas"], code: "DFW" }, { aliases: ["doha"], code: "DOH" },
  { aliases: ["istanbul"], code: "IST" }, { aliases: ["frankfurt"], code: "FRA" },
  { aliases: ["amsterdam"], code: "AMS" }, { aliases: ["madrid"], code: "MAD" },
  { aliases: ["zurich"], code: "ZRH" }, { aliases: ["rome"], code: "FCO" },
  { aliases: ["johannesburg"], code: "JNB" }, { aliases: ["nairobi"], code: "NBO" },
  { aliases: ["addis ababa"], code: "ADD" }, { aliases: ["cairo"], code: "CAI" },
  { aliases: ["sao paulo"], code: "GRU" }, { aliases: ["mexico city"], code: "MEX" },
];

export function resolveAirportCode(value: string): string {
  const normalized = value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (/^[a-z]{3}$/i.test(value.trim())) return value.trim().toUpperCase();
  const match = AIRPORT_CODES.find(({ aliases }) => aliases.some(alias => normalized === alias || normalized.startsWith(alias + " ")));
  if (!match) throw new Error("FLIGHT_LOCATION_UNSUPPORTED:Enter a three-letter airport code or a supported city name.");
  return match.code;
}

function durationLabel(minutes?: number): string | undefined {
  if (!Number.isFinite(minutes) || !minutes || minutes < 0) return undefined;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours}h` : "", remainder ? `${remainder}m` : ""].filter(Boolean).join(" ");
}

function baggageDetails(extensions: string[] = []): string[] {
  return extensions.filter(item => /baggage|carry.?on|checked bag/i.test(item));
}

async function serpApiRequest(params: URLSearchParams, apiKey: string) {
  params.set("engine", "google_flights");
  params.set("api_key", apiKey);
  const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(25000),
  });
  const body = await response.json() as {
    error?: string;
    best_flights?: GoogleFlightItinerary[];
    other_flights?: GoogleFlightItinerary[];
  };
  if (!response.ok || body.error) throw new Error(body.error || `SERPAPI_HTTP_${response.status}`);
  return body;
}

export async function searchSerpApiFlights(input: {
  origin: string; destination: string; departureDate: string; adults?: number; currency?: string; allowConnections?: boolean; deepSearch?: boolean;
}): Promise<SerpApiFlightSearchResult> {
  const apiKey = process.env.SERPAPI_API_KEY?.trim();
  if (!apiKey) return {
    status: "provider_not_configured", provider: "SerpApi", environment: "unknown",
    message: "Flight search is not configured yet.", offers: [],
  };
  if (input.origin.trim().length < 2 || input.destination.trim().length < 2) throw new Error("INVALID_FLIGHT_LOCATIONS");
  const date = new Date(input.departureDate + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.departureDate) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input.departureDate) {
    throw new Error("INVALID_FLIGHT_DATE");
  }
  const originCode = resolveAirportCode(input.origin);
  const destinationCode = resolveAirportCode(input.destination);
  if (originCode === destinationCode) throw new Error("FLIGHT_ORIGIN_EQUALS_DESTINATION");
  const currency = (input.currency ?? "INR").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("INVALID_DISPLAY_CURRENCY");
  const adults = Math.min(9, Math.max(1, Math.floor(input.adults ?? 1)));
  const params = new URLSearchParams({
    departure_id: originCode,
    arrival_id: destinationCode,
    type: "2",
    outbound_date: input.departureDate,
    adults: String(adults),
    travel_class: "1",
    sort_by: "2",
    show_hidden: "true",
    deep_search: input.deepSearch === false ? "false" : "true",
    currency,
    gl: "in",
    hl: "en",
  });
  const result = await serpApiRequest(params, apiKey);
  const itineraries = [...(result.best_flights ?? []), ...(result.other_flights ?? [])];
  const offers = itineraries.flatMap((itinerary, index) => {
    if (itinerary.price === undefined || !Array.isArray(itinerary.flights) || !itinerary.flights.length) return [];
    const segments = itinerary.flights.map(leg => ({
      from: [leg.departure_airport?.name, leg.departure_airport?.id].filter(Boolean).join(" (") + (leg.departure_airport?.name && leg.departure_airport?.id ? ")" : ""),
      to: [leg.arrival_airport?.name, leg.arrival_airport?.id].filter(Boolean).join(" (") + (leg.arrival_airport?.name && leg.arrival_airport?.id ? ")" : ""),
      departure: leg.departure_airport?.time ?? "",
      arrival: leg.arrival_airport?.time ?? "",
      carrier: leg.airline ?? "Airline details unavailable",
      ...(leg.flight_number ? { flightNumber: leg.flight_number } : {}),
      ...(durationLabel(leg.duration) ? { duration: durationLabel(leg.duration) } : {}),
      ...(baggageDetails([...(leg.extensions ?? []), ...(itinerary.extensions ?? [])]).length
        ? { baggage: baggageDetails([...(leg.extensions ?? []), ...(itinerary.extensions ?? [])]) } : {}),
    }));
    return [{
      id: `serpapi-${index}-${segments.map(segment => segment.flightNumber ?? segment.carrier).join("-")}`,
      amount: String(itinerary.price),
      currency,
      owner: "Google Flights via SerpApi",
      ...(itinerary.total_duration ? { totalDurationMinutes: itinerary.total_duration } : {}),
      segments,
    }];
  });
  offers.sort((a, b) => Number(a.amount) - Number(b.amount));
  if (offers.length && input.allowConnections === false) {
    return { status: "offers_found", provider: "SerpApi", environment: "live", checkedAt: new Date().toISOString(), originCode, destinationCode, totalOffersReturned: offers.length, hasMoreOffers: false, offers: offers.slice(0, 30) };
  }

  if (input.allowConnections === false) return { status: "no_offers", provider: "SerpApi", environment: "live", checkedAt: new Date().toISOString(), originCode, destinationCode, offers: [] };

  // Keep direct offers, then augment them with separately verified gateway legs.
  // Connection search runs even when direct flights exist: direct-only results
  // should not hide a cheaper or more useful connecting itinerary.
  const directOffers = offers;

  // Route builder: use a globally distributed transfer-airport network for every origin/destination.
  // This network is not tied to a particular city pair. Search each candidate independently and
  // combine only provider-returned legs whose airport and timing data form a valid connection.
  // Bounded global transfer network keeps provider requests controlled and never assumes a departure city.
  // Keep connection discovery within a strict request budget. The former
  // twelve-hub fan-out followed by multiple onward-date and third-leg searches
  // could consume dozens of SerpApi searches for one traveller action.
  const hubGroups: Record<string, string[]> = {
    southAsia: ["DEL", "DXB", "DOH", "SIN", "HKG"],
    eastAsia: ["HKG", "ICN", "SIN", "DOH", "DXB"],
    southeastAsia: ["SIN", "KUL", "HKG", "BKK", "DOH"],
    europe: ["IST", "DOH", "DXB", "FRA", "LHR"],
    americas: ["DOH", "IST", "DXB", "LHR", "FRA"],
    oceania: ["SIN", "KUL", "HKG", "DOH", "DXB"],
    africa: ["DOH", "DXB", "IST", "ADD", "NBO"],
  };
  const southAsiaCodes = new Set(["DEL", "BOM", "BLR", "HYD", "MAA", "CCU", "AMD", "PNQ", "IXJ", "SXR", "ATQ", "IXC", "KUU", "DHM", "DED", "GOI", "GOX", "COK", "TRV", "LKO", "JAI", "PAT", "IDR", "BHO", "NAG", "VNS"]);
  const eastAsiaCodes = new Set(["HND", "NRT", "KIX", "ICN", "PUS", "PEK", "PVG", "CAN", "TPE", "HKG"]);
  const southeastAsiaCodes = new Set(["SIN", "KUL", "BKK", "CGK", "MNL", "SGN", "HAN"]);
  const europeCodes = new Set(["LHR", "CDG", "FRA", "AMS", "MAD", "ZRH", "FCO", "IST", "MUC", "VIE", "CPH"]);
  const americasCodes = new Set(["JFK", "EWR", "ORD", "LAX", "SFO", "YYZ", "YVR", "ATL", "MIA", "DFW", "GRU", "MEX"]);
  const oceaniaCodes = new Set(["SYD", "MEL", "AKL", "BNE", "PER"]);
  const africaCodes = new Set(["JNB", "NBO", "ADD", "CAI", "CPT", "LOS"]);
  const region = (code: string) => southAsiaCodes.has(code) ? "southAsia"
    : eastAsiaCodes.has(code) ? "eastAsia"
      : southeastAsiaCodes.has(code) ? "southeastAsia"
        : europeCodes.has(code) ? "europe"
          : americasCodes.has(code) ? "americas"
            : oceaniaCodes.has(code) ? "oceania"
              : africaCodes.has(code) ? "africa" : "southAsia";
  const originRegion = region(originCode);
  const routeHubs = hubGroups[originRegion] ?? hubGroups.southAsia;
  const preferredHubs = routeHubs.filter(code => code !== originCode && code !== destinationCode);
  // Select a hub using both endpoints, not only the origin region.
  const destinationRegion = region(destinationCode);
  const routePreferredHub = originRegion === "southAsia" && destinationRegion !== "southAsia" ? "DEL"
    : originRegion === "americas" && destinationRegion === "southeastAsia" ? "FRA"
      : preferredHubs[0];
  const hub = routePreferredHub && routePreferredHub !== originCode && routePreferredHub !== destinationCode
    ? routePreferredHub : preferredHubs[0];
  const recovered: SerpApiFlightOffer[] = [];
  const mapItineraryLegs = (item: GoogleFlightItinerary) => (item.flights ?? []).map(leg => ({
    from: [leg.departure_airport?.name, leg.departure_airport?.id].filter(Boolean).join(" (") + (leg.departure_airport?.name && leg.departure_airport?.id ? ")" : ""),
    to: [leg.arrival_airport?.name, leg.arrival_airport?.id].filter(Boolean).join(" (") + (leg.arrival_airport?.name && leg.arrival_airport?.id ? ")" : ""),
    departure: leg.departure_airport?.time ?? "",
    arrival: leg.arrival_airport?.time ?? "",
    carrier: leg.airline ?? "Airline details unavailable",
    ...(leg.flight_number ? { flightNumber: leg.flight_number } : {}),
    ...(durationLabel(leg.duration) ? { duration: durationLabel(leg.duration) } : {}),
    ...(baggageDetails([...(leg.extensions ?? []), ...(item.extensions ?? [])]).length
      ? { baggage: baggageDetails([...(leg.extensions ?? []), ...(item.extensions ?? [])]) } : {}),
  }));

  if (hub && hub !== destinationCode) {
    try {
      // Request 2: one candidate first leg from origin to the selected hub.
      const firstParams = new URLSearchParams(params);
      firstParams.set("arrival_id", hub);
      const firstResponse = await serpApiRequest(firstParams, apiKey);
      const firstOptions = [...(firstResponse.best_flights ?? []), ...(firstResponse.other_flights ?? [])]
        .filter(item => item.price !== undefined && item.flights?.length
          && item.flights[0]?.departure_airport?.id === originCode
          && item.flights[item.flights.length - 1]?.arrival_airport?.id === hub)
        .slice(0, 1);

      for (const first of firstOptions) {
        const firstLeg = first.flights![first.flights!.length - 1];
        const arrivalText = firstLeg.arrival_airport?.time ?? "";
        const arrivalDate = arrivalText.slice(0, 10);
        const arrivalMs = Date.parse(arrivalText.replace(" ", "T"));
        if (!/^\d{4}-\d{2}-\d{2}$/.test(arrivalDate) || !Number.isFinite(arrivalMs)) continue;

        // Request 3: onward flight on the actual first-leg arrival date.
        const onwardParams = new URLSearchParams(params);
        onwardParams.set("departure_id", hub);
        onwardParams.set("outbound_date", arrivalDate);
        const onwardResponse = await serpApiRequest(onwardParams, apiKey);
        const onwardOptions = [...(onwardResponse.best_flights ?? []), ...(onwardResponse.other_flights ?? [])]
          .filter(item => item.price !== undefined && item.flights?.length
            && item.flights[0]?.departure_airport?.id === hub
            && item.flights[item.flights.length - 1]?.arrival_airport?.id === destinationCode);
        const validOnward = onwardOptions.filter(item => {
          const departureText = item.flights![0].departure_airport?.time ?? "";
          const departureMs = Date.parse(departureText.replace(" ", "T"));
          return Number.isFinite(departureMs)
            && departureMs >= arrivalMs + 2 * 60 * 60 * 1000
            && departureMs <= arrivalMs + 24 * 60 * 60 * 1000;
        }).slice(0, 2);

        for (const second of validOnward) {
          const segments = [...mapItineraryLegs(first), ...mapItineraryLegs(second)];
          const startMs = Date.parse(segments[0].departure.replace(" ", "T"));
          const endMs = Date.parse(segments[segments.length - 1].arrival.replace(" ", "T"));
          recovered.push({
            id: "serpapi-route-" + hub + "-" + recovered.length,
            amount: String(Number(first.price) + Number(second.price)),
            currency, owner: "Google Flights via SerpApi",
            ...(Number.isFinite(startMs) && Number.isFinite(endMs)
              ? { totalDurationMinutes: Math.round((endMs - startMs) / 60000) } : {}),
            connectionNote: "Suggested connection via " + hub + ". These separately searched flight legs may be separate tickets; confirm baggage, terminal transfers, visa/transit rules and ticket conditions before travel.",
            segments,
          });
        }
      }
    } catch {
      // A failed transfer lookup must not discard direct offers already found.
    }
  }

  recovered.sort((a, b) => Number(a.amount) - Number(b.amount));
  const combinedOffers = [...directOffers, ...recovered]
    .sort((a, b) => Number(a.amount) - Number(b.amount));
  if (combinedOffers.length) {
    return { status: "offers_found", provider: "SerpApi", environment: "live", checkedAt: new Date().toISOString(), originCode, destinationCode, totalOffersReturned: combinedOffers.length, hasMoreOffers: false, offers: combinedOffers.slice(0, 30) };
  }

  // No origin-specific nearby-airport fallback. Any alternate departure
  // gateway must be discovered from the user's selected location and shown
  // as a separate ground-access candidate, never silently substituted.
  return { status: "no_offers", provider: "SerpApi", environment: "live", checkedAt: new Date().toISOString(), originCode, destinationCode, offers: [] };
}
