/**
 * Zero-API-cost, region-aware transport handoffs for TripsForge.
 *
 * All links use official provider URL formats with exact coordinates or city
 * queries — never fake live prices, fake discounts, or invented availability.
 * Partner affiliate IDs are read from optional Vite env vars when configured.
 */

export type GeoCoords = { lat: number; lng: number };

export type TravelRegion =
  | "india"
  | "japan"
  | "sea"
  | "korea"
  | "china"
  | "middle_east"
  | "europe"
  | "uk"
  | "north_america"
  | "oceania"
  | "global";

export type RideHandoffOption = {
  id: "uber" | "ola" | "rapido" | "grab" | "lyft" | "bolt";
  name: string;
  subtitle: string;
  url: string;
  accent: string;
};

export type IntercityHandoffOption = {
  id: "12go" | "redbus" | "omio" | "rome2rio";
  name: string;
  modes: string;
  bestFor: string;
  description: string;
  accent: string;
  url: string;
  isAffiliateConfigured: boolean;
};

export type OutsideRecommendation = {
  id: string;
  name: string;
  tag: string;
  description: string;
  url: string;
};

export type DriverPhrase = {
  language: string;
  nativeText: string;
  romanized: string;
  english: string;
};

const env =
  typeof import.meta !== "undefined" && import.meta.env
    ? (import.meta.env as Record<string, string | undefined>)
    : {};

const isValidCoords = (point?: GeoCoords | null): point is GeoCoords =>
  Boolean(
    point &&
      Number.isFinite(point.lat) &&
      Number.isFinite(point.lng) &&
      (point.lat !== 0 || point.lng !== 0),
  );

/** Detects travel region from destination label first, with coordinate fallback. */
export function detectTravelRegion(destination?: string, coords?: GeoCoords | null): TravelRegion {
  const text = (destination ?? "").toLowerCase();

  if (/\b(india|jaipur|delhi|new delhi|mumbai|bombay|goa|bengaluru|bangalore|chennai|kolkata|hyderabad|pune|udaipur|jodhpur|varanasi|agra|kochi|munnar|manali|shimla|rishikesh|amritsar|mysore|mysuru|darjeeling|leh|ladakh|pondicherry|puducherry|hampi|srinagar|guwahati|shillong|ahmedabad|surat|indore|bhopal|lucknow)\b/.test(text)) {
    return "india";
  }
  if (/\b(japan|tokyo|kyoto|osaka|hiroshima|nara|fukuoka|sapporo|yokohama|hakone|kanazawa|takayama|nikko|okinawa|kobe|nagoya|kamakura|miyajima)\b/.test(text)) {
    return "japan";
  }
  if (/\b(thailand|bangkok|chiang mai|phuket|krabi|koh samui|pattaya|singapore|malaysia|kuala lumpur|penang|langkawi|vietnam|hanoi|ho chi minh|saigon|da nang|hoi an|indonesia|bali|ubud|jakarta|yogyakarta|philippines|manila|cebu|palawan|cambodia|siem reap|laos)\b/.test(text)) {
    return "sea";
  }
  if (/\b(south korea|korea|seoul|busan|jeju|incheon|gyeongju)\b/.test(text)) {
    return "korea";
  }
  if (/\b(china|beijing|shanghai|chengdu|xian|xi'an|hangzhou|guilin|shenzhen|guangzhou|hong kong|macau|taiwan|taipei)\b/.test(text)) {
    return "china";
  }
  if (/\b(uae|dubai|abu dhabi|sharjah|qatar|doha|oman|muscat|saudi|riyadh|jeddah|jordan|amman|petra|israel|tel aviv|jerusalem|egypt|cairo|luxor|morocco|marrakech|casablanca)\b/.test(text)) {
    return "middle_east";
  }
  if (/\b(usa|united states|america|new york|nyc|los angeles|san francisco|chicago|miami|seattle|boston|austin|las vegas|washington|orlando|denver|san diego|new england|canada|toronto|vancouver|montreal|banff|quebec|calgary|mexico|mexico city|cancun|tulum|oaxaca)\b/.test(text)) {
    return "north_america";
  }
  if (/\b(uk|united kingdom|(?<!new\s)england|scotland|wales|london|edinburgh|manchester|oxford|cambridge|bath|(?<!new\s)york|belfast|glasgow|liverpool)\b/.test(text)) {
    return "uk";
  }
  if (/\b(france|paris|nice|lyon|marseille|italy|rome|venice|florence|milan|naples|spain|barcelona|madrid|seville|granada|portugal|lisbon|porto|germany|berlin|munich|hamburg|frankfurt|netherlands|amsterdam|belgium|brussels|bruges|switzerland|zurich|geneva|interlaken|austria|vienna|salzburg|greece|athens|santorini|mykonos|czech|prague|hungary|budapest|poland|krakow|warsaw|croatia|dubrovnik|split|ireland|dublin|norway|oslo|sweden|stockholm|denmark|copenhagen|finland|helsinki|iceland|reykjavik|turkey|turkiye|istanbul|cappadocia|europe)\b/.test(text)) {
    return "europe";
  }
  if (/\b(australia|sydney|melbourne|brisbane|perth|adelaide|cairns|gold coast|new zealand|auckland|queenstown|wellington|christchurch)\b/.test(text)) {
    return "oceania";
  }

  if (isValidCoords(coords)) {
    const { lat, lng } = coords;
    if (lat >= 6 && lat <= 37 && lng >= 68 && lng <= 98) return "india";
    if (lat >= 24 && lat <= 46 && lng >= 122 && lng <= 146) return "japan";
    if (lat >= -11 && lat <= 23 && lng >= 95 && lng <= 127) return "sea";
    if (lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132) return "korea";
    if (lat >= 18 && lat <= 54 && lng >= 73 && lng <= 135) return "china";
    if (lat >= 49 && lat <= 61 && lng >= -8 && lng <= 2) return "uk";
    if (lat >= 35 && lat <= 71 && lng >= -11 && lng <= 32) return "europe";
    if (lat >= 14 && lat <= 72 && lng >= -170 && lng <= -50) return "north_america";
    if (lat >= -48 && lat <= -10 && lng >= 110 && lng <= 180) return "oceania";
  }

  return "global";
}

function buildUberUrl(input: {
  origin?: GeoCoords | null;
  originLabel?: string;
  destination: GeoCoords;
  destinationLabel: string;
}): string {
  const params = new URLSearchParams({
    action: "setPickup",
    "dropoff[latitude]": input.destination.lat.toFixed(6),
    "dropoff[longitude]": input.destination.lng.toFixed(6),
    "dropoff[nickname]": input.destinationLabel.slice(0, 80),
  });
  if (isValidCoords(input.origin)) {
    params.set("pickup[latitude]", input.origin.lat.toFixed(6));
    params.set("pickup[longitude]", input.origin.lng.toFixed(6));
    if (input.originLabel) params.set("pickup[nickname]", input.originLabel.slice(0, 80));
  } else {
    params.set("pickup", "my_location");
  }
  return `https://m.uber.com/ul/?${params.toString()}`;
}

function buildOlaUrl(input: {
  origin?: GeoCoords | null;
  destination: GeoCoords;
  destinationLabel: string;
}): string {
  const params = new URLSearchParams({
    drop_lat: input.destination.lat.toFixed(6),
    drop_lng: input.destination.lng.toFixed(6),
    drop_name: input.destinationLabel.slice(0, 80),
    category: "compact",
  });
  if (isValidCoords(input.origin)) {
    params.set("lat", input.origin.lat.toFixed(6));
    params.set("lng", input.origin.lng.toFixed(6));
  }
  return `https://book.olacabs.com/?${params.toString()}`;
}

function buildLyftUrl(input: {
  origin?: GeoCoords | null;
  destination: GeoCoords;
}): string {
  const params = new URLSearchParams({
    id: "lyft",
    "destination[latitude]": input.destination.lat.toFixed(6),
    "destination[longitude]": input.destination.lng.toFixed(6),
  });
  if (isValidCoords(input.origin)) {
    params.set("pickup[latitude]", input.origin.lat.toFixed(6));
    params.set("pickup[longitude]", input.origin.lng.toFixed(6));
  }
  return `https://ride.lyft.com/?${params.toString()}`;
}

function buildGrabUrl(input: {
  origin?: GeoCoords | null;
  destination: GeoCoords;
  destinationLabel: string;
}): string {
  const params = new URLSearchParams({
    screenType: "BOOKING",
    dropOffLatLng: `${input.destination.lat.toFixed(6)},${input.destination.lng.toFixed(6)}`,
    dropOffAddress: input.destinationLabel.slice(0, 80),
  });
  if (isValidCoords(input.origin)) {
    params.set("pickUpLatLng", `${input.origin.lat.toFixed(6)},${input.origin.lng.toFixed(6)}`);
  }
  return `https://grab.onelink.me/2695613898?${params.toString()}`;
}

function buildBoltUrl(input: {
  origin?: GeoCoords | null;
  destination: GeoCoords;
}): string {
  const params = new URLSearchParams({
    destination_lat: input.destination.lat.toFixed(6),
    destination_lng: input.destination.lng.toFixed(6),
  });
  if (isValidCoords(input.origin)) {
    params.set("pickup_lat", input.origin.lat.toFixed(6));
    params.set("pickup_lng", input.origin.lng.toFixed(6));
  }
  return `https://m.bolt.eu/?${params.toString()}`;
}

/**
 * Returns region-appropriate ride-hailing handoffs pre-filled with exact
 * pickup and drop-off coordinates. Zero API key required.
 */
export function buildRideOptions(input: {
  region: TravelRegion;
  origin?: GeoCoords | null;
  originLabel?: string;
  destination: GeoCoords;
  destinationLabel: string;
}): RideHandoffOption[] {
  if (!isValidCoords(input.destination)) return [];

  const uber: RideHandoffOption = {
    id: "uber",
    name: "Uber",
    subtitle: input.region === "japan" ? "Major cities · cab/car" : "Route pre-filled",
    url: buildUberUrl(input),
    accent: "#111111",
  };

  switch (input.region) {
    case "india":
      return [
        uber,
        {
          id: "ola",
          name: "Ola",
          subtitle: "Auto, cab & bike",
          url: buildOlaUrl(input),
          accent: "#2d6a4f",
        },
        {
          id: "rapido",
          name: "Rapido",
          subtitle: "Bike & auto booking",
          url: "https://www.rapido.bike/Home",
          accent: "#b58315",
        },
      ];
    case "sea":
      return [
        {
          id: "grab",
          name: "Grab",
          subtitle: "Top local ride app",
          url: buildGrabUrl(input),
          accent: "#00873c",
        },
        uber,
      ];
    case "north_america":
      return [
        uber,
        {
          id: "lyft",
          name: "Lyft",
          subtitle: "Route pre-filled",
          url: buildLyftUrl(input),
          accent: "#8f2162",
        },
      ];
    case "europe":
    case "uk":
      return [
        uber,
        {
          id: "bolt",
          name: "Bolt",
          subtitle: "Lower-fee city rides",
          url: buildBoltUrl(input),
          accent: "#1e6e48",
        },
      ];
    case "japan":
      return [uber];
    default:
      return [uber];
  }
}

function slugifyCity(value: string): string {
  return value
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function withAffiliateParam(url: string, key: string, value?: string): { url: string; configured: boolean } {
  const cleaned = value?.trim();
  if (!cleaned) return { url, configured: false };
  try {
    const parsed = new URL(url);
    parsed.searchParams.set(key, cleaned);
    return { url: parsed.toString(), configured: true };
  } catch {
    return { url, configured: false };
  }
}

/**
 * Returns region-appropriate intercity booking handoffs (trains, buses, ferries)
 * ready for affiliate IDs via VITE_12GO_AFF_ID, VITE_REDBUS_AFF_ID, or VITE_OMIO_AFF_ID.
 */
export function buildIntercityLinks(input: {
  origin: string;
  destination: string;
  travelDate?: string;
  mode?: string;
}): IntercityHandoffOption[] {
  const fromSlug = slugifyCity(input.origin);
  const toSlug = slugifyCity(input.destination);
  if (!fromSlug || !toSlug) return [];

  const region = detectTravelRegion(`${input.origin} ${input.destination}`);
  const mode = (input.mode ?? "").toLowerCase();
  const options: IntercityHandoffOption[] = [];

  if (region === "india" || region === "japan" || region === "sea" || region === "korea" || region === "china") {
    const dateSuffix = input.travelDate ? `?date=${encodeURIComponent(input.travelDate)}` : "";
    const base12Go = `https://12go.asia/en/travel/${fromSlug}/${toSlug}${dateSuffix}`;
    const aff12Go = withAffiliateParam(base12Go, "z", env.VITE_12GO_AFF_ID);
    options.push({
      id: "12go",
      name: "12Go",
      modes: region === "india" ? "Trains, buses & cabs" : "Trains, buses & ferries",
      bestFor: region === "japan" ? "Rail & highway buses" : "Multi-mode booking",
      description:
        region === "japan"
          ? "Compare Shinkansen, limited express trains, and highway buses in one English checkout."
          : region === "india"
            ? "Compare intercity trains, sleeper buses, and private transfers side by side."
            : "Popular across Asia for booking trains, ferries, and intercity buses in English.",
      accent: "#0d7377",
      url: aff12Go.url,
      isAffiliateConfigured: aff12Go.configured,
    });
  }

  if (region === "india" && (mode === "" || mode === "bus" || mode === "unverified" || mode === "other")) {
    const baseRedbus = `https://www.redbus.in/bus-tickets/${fromSlug}-to-${toSlug}`;
    const affRedbus = withAffiliateParam(baseRedbus, "aff", env.VITE_REDBUS_AFF_ID);
    options.push({
      id: "redbus",
      name: "redBus",
      modes: "Intercity buses",
      bestFor: "AC sleeper & Volvo",
      description: "Widest seat inventory for Indian state and private intercity buses with live boarding points.",
      accent: "#c0392b",
      url: affRedbus.url,
      isAffiliateConfigured: affRedbus.configured,
    });
  }

  if (region === "europe" || region === "uk" || region === "north_america") {
    const baseOmio = `https://www.omio.com/search-frontend/results/from/${fromSlug}/to/${toSlug}`;
    const affOmio = withAffiliateParam(baseOmio, "partner", env.VITE_OMIO_AFF_ID);
    options.push({
      id: "omio",
      name: "Omio",
      modes: "Trains, buses & flights",
      bestFor: "Single-ticket compare",
      description: "Compare rail carriers, long-distance coaches, and short flights on a single mobile ticket.",
      accent: "#1e4b8f",
      url: affOmio.url,
      isAffiliateConfigured: affOmio.configured,
    });
  }

  options.push({
    id: "rome2rio",
    name: "Rome2Rio",
    modes: "All routes & transfers",
    bestFor: "Door-to-door overview",
    description: "See every possible train, bus, flight, ferry, or driving option with rough travel times.",
    accent: "#4a3f6b",
    url: `https://www.rome2rio.com/s/${encodeURIComponent(input.origin.split(",")[0].trim())}/${encodeURIComponent(input.destination.split(",")[0].trim())}`,
    isAffiliateConfigured: false,
  });

  return options;
}

/**
 * Recommends trusted direct / outside booking options tailored by region so
 * travellers can compare official carrier fares, rail passes, and flights.
 */
export function getOutsideTransportRecommendations(input: {
  origin: string;
  destination: string;
}): OutsideRecommendation[] {
  const region = detectTravelRegion(`${input.origin} ${input.destination}`);
  const fromCity = input.origin.split(",")[0]?.trim() || "";
  const toCity = input.destination.split(",")[0]?.trim() || "";
  const flightQuery = encodeURIComponent(`flights from ${fromCity} to ${toCity}`);

  switch (region) {
    case "japan":
      return [
        {
          id: "smartex",
          name: "SmartEX (Official)",
          tag: "Shinkansen direct",
          description: "Official JR app for booking Tokaido–Sanyo bullet train seats directly with zero agency markup.",
          url: "https://smart-ex.jp/en/index.php",
        },
        {
          id: "jrpass",
          name: "Japan Rail Pass",
          tag: "Multi-city pass",
          description: "Check whether a 7-, 14-, or 21-day pass saves money when combining Tokyo, Kyoto, and Osaka.",
          url: "https://japanrailpass.net/en/",
        },
        {
          id: "klook-jp",
          name: "Klook",
          tag: "Passes & airport rail",
          description: "Handy for IC cards, regional rail passes, Haruka/Narita Express tickets, and luggage forwarding.",
          url: `https://www.klook.com/search/result/?query=${encodeURIComponent(toCity || "Japan rail pass")}`,
        },
      ];
    case "india":
      return [
        {
          id: "irctc",
          name: "IRCTC (Official)",
          tag: "Trains at base fare",
          description: "Official Indian Railways portal for reserved train tickets without third-party convenience fees.",
          url: "https://www.irctc.co.in/",
        },
        {
          id: "ixigo",
          name: "ixigo",
          tag: "PNR & seat alerts",
          description: "Track live train running status, PNR confirmation predictions, and domestic flight deals.",
          url: "https://www.ixigo.com/trains",
        },
        {
          id: "gflights-in",
          name: "Google Flights",
          tag: "Compare flights",
          description: "Quickly compare IndiGo, Air India, and Akasa Air fares across flexible departure dates.",
          url: `https://www.google.com/travel/flights?q=${flightQuery}`,
        },
      ];
    case "europe":
    case "uk":
      return [
        {
          id: "raileurope",
          name: "Trainline",
          tag: "Official rail fares",
          description: "Direct UK & European rail tickets including Eurostar, TGV, Trenitalia, and DB with mobile passes.",
          url: "https://www.thetrainline.com/",
        },
        {
          id: "flixbus",
          name: "FlixBus",
          tag: "Budget coaches",
          description: "Low-cost intercity buses connecting major European cities when trains sell out or run expensive.",
          url: "https://global.flixbus.com/",
        },
        {
          id: "gflights-eu",
          name: "Google Flights",
          tag: "Budget airlines",
          description: "Compare Ryanair, easyJet, Vueling, and legacy carriers with baggage fee transparency.",
          url: `https://www.google.com/travel/flights?q=${flightQuery}`,
        },
      ];
    case "sea":
      return [
        {
          id: "klook-sea",
          name: "Klook",
          tag: "Airport & ferries",
          description: "Pre-booked airport transfers, island ferries, rail passes, and SIM/eSIM pickup in one place.",
          url: `https://www.klook.com/search/result/?query=${encodeURIComponent(toCity || "transfer")}`,
        },
        {
          id: "gflights-sea",
          name: "Google Flights",
          tag: "Short-haul flights",
          description: "Compare AirAsia, Scoot, VietJet, and full-service flights across Southeast Asia.",
          url: `https://www.google.com/travel/flights?q=${flightQuery}`,
        },
      ];
    case "north_america":
      return [
        {
          id: "amtrak",
          name: "Amtrak (Official)",
          tag: "Intercity rail",
          description: "Book Northeast Corridor and scenic US rail routes directly for the best change flexibility.",
          url: "https://www.amtrak.com/",
        },
        {
          id: "gflights-na",
          name: "Google Flights",
          tag: "Airfare calendar",
          description: "Track lowest nonstop fares and flexible departure dates across US & Canadian carriers.",
          url: `https://www.google.com/travel/flights?q=${flightQuery}`,
        },
      ];
    default:
      return [
        {
          id: "gflights-global",
          name: "Google Flights",
          tag: "Compare airfares",
          description: "Fast date-grid airfare comparison across airlines worldwide with direct carrier booking.",
          url: `https://www.google.com/travel/flights?q=${flightQuery}`,
        },
        {
          id: "klook-global",
          name: "Klook",
          tag: "Transfers & passes",
          description: "Check airport express trains, private pickups, and city transit passes.",
          url: `https://www.klook.com/search/result/?query=${encodeURIComponent(toCity || "airport transfer")}`,
        },
      ];
  }
}

/** Polite local-language phrase for showing a destination card to a taxi driver. */
export function getDriverPhrase(region: TravelRegion, destination?: string): DriverPhrase {
  const lower = (destination ?? "").toLowerCase();
  if (region === "japan") {
    return {
      language: "Japanese",
      nativeText: "こちらまでお願いします",
      romanized: "Kochira made onegai shimasu",
      english: "Please take me here",
    };
  }
  if (region === "india") {
    return {
      language: "Hindi",
      nativeText: "कृपया मुझे यहाँ ले चलिए",
      romanized: "Kripya mujhe yahaan le chaliye",
      english: "Please take me here",
    };
  }
  if (region === "korea") {
    return {
      language: "Korean",
      nativeText: "여기까지 가 주세요",
      romanized: "Yeogikkaji ga juseyo",
      english: "Please take me here",
    };
  }
  if (region === "china") {
    return {
      language: "Chinese",
      nativeText: "请带我去这里",
      romanized: "Qǐng dài wǒ qù zhèlǐ",
      english: "Please take me here",
    };
  }
  if (region === "sea") {
    if (/thailand|bangkok|chiang mai|phuket|krabi|samui|pattaya/.test(lower)) {
      return {
        language: "Thai",
        nativeText: "กรุณาพาไปที่นี่ครับ",
        romanized: "Karuna pha pai thi ni khrap",
        english: "Please take me here",
      };
    }
    if (/vietnam|hanoi|ho chi minh|saigon|da nang|hoi an/.test(lower)) {
      return {
        language: "Vietnamese",
        nativeText: "Vui lòng đưa tôi đến đây",
        romanized: "Vui long dua toi den day",
        english: "Please take me here",
      };
    }
    if (/indonesia|bali|ubud|jakarta|yogyakarta/.test(lower)) {
      return {
        language: "Indonesian",
        nativeText: "Tolong antar saya ke sini",
        romanized: "Tolong antar saya ke sini",
        english: "Please take me here",
      };
    }
  }
  if (region === "middle_east" && !/israel|tel aviv|jerusalem/.test(lower)) {
    return {
      language: "Arabic",
      nativeText: "من فضلك خذني إلى هنا",
      romanized: "Min fadlak khudhni ila huna",
      english: "Please take me here",
    };
  }
  if (region === "europe") {
    if (/france|paris|nice|lyon|marseille/.test(lower)) {
      return {
        language: "French",
        nativeText: "Emmenez-moi ici, s’il vous plaît",
        romanized: "",
        english: "Please take me here",
      };
    }
    if (/spain|barcelona|madrid|seville|granada/.test(lower)) {
      return {
        language: "Spanish",
        nativeText: "Lléveme aquí, por favor",
        romanized: "",
        english: "Please take me here",
      };
    }
    if (/italy|rome|venice|florence|milan|naples/.test(lower)) {
      return {
        language: "Italian",
        nativeText: "Per favore, mi porti qui",
        romanized: "",
        english: "Please take me here",
      };
    }
    if (/germany|berlin|munich|hamburg|frankfurt|austria|vienna|salzburg/.test(lower)) {
      return {
        language: "German",
        nativeText: "Bitte bringen Sie mich hierher",
        romanized: "",
        english: "Please take me here",
      };
    }
  }

  return {
    language: "English",
    nativeText: "Please take me here",
    romanized: "",
    english: "Show the address or pin below",
  };
}
