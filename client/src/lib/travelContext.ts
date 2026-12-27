import { getDestinationBudgetCurrency, greatCircleDistanceKm } from "./budgetEstimate";
import { countryFromLabel, isInternationalRoute } from "./routeCountry";

export type DietaryPreference = "Vegetarian" | "Halal" | "Local";

export type FlightContext = {
  distanceKm: number;
  estimatedHours: number;
  isLongHaul: boolean;
  flightTimeLabel: string;
  originTimeZone?: string;
  destinationTimeZone?: string;
  originAbbr?: string;
  destinationAbbr?: string;
  offsetHours: number | null;
  timezoneShiftLabel: string | null;
  recommendedFirstStopHour: number;
  arrivalAdvice: string | null;
};

export type OutboundRealityInfo = {
  destinationCountry: string;
  destinationCurrency: string;
  visaLeadTime: string;
  esimNote: string;
  plugNote?: string;
  tippingNote?: string;
};

const CITY_TIMEZONES: Array<[RegExp, string]> = [
  [/\b(new york|nyc|manhattan|brooklyn|boston|miami|washington|orlando|philadelphia|atlanta|toronto|montreal)\b/i, "America/New_York"],
  [/\b(chicago|dallas|houston|austin|new orleans|nashville|mexico city)\b/i, "America/Chicago"],
  [/\b(denver|salt lake|phoenix)\b/i, "America/Denver"],
  [/\b(los angeles|san francisco|seattle|las vegas|san diego|portland|vancouver)\b/i, "America/Los_Angeles"],
  [/\b(london|edinburgh|manchester|dublin)\b/i, "Europe/London"],
  [/\b(paris|nice|lyon|marseille|amsterdam|berlin|munich|zurich|geneva|rome|milan|florence|venice|barcelona|madrid|prague|vienna|brussels|stockholm|oslo|copenhagen)\b/i, "Europe/Paris"],
  [/\b(lisbon|porto)\b/i, "Europe/Lisbon"],
  [/\b(athens|helsinki|santorini)\b/i, "Europe/Athens"],
  [/\b(istanbul|cappadocia|antalya)\b/i, "Europe/Istanbul"],
  [/\b(dubai|abu dhabi|muscat)\b/i, "Asia/Dubai"],
  [/\b(doha|riyadh|jeddah)\b/i, "Asia/Riyadh"],
  [/\b(delhi|new delhi|mumbai|bengaluru|bangalore|chennai|kolkata|hyderabad|jaipur|udaipur|goa|kochi|varanasi|agra|rishikesh|manali|shimla|srinagar|pune|ahmedabad)\b/i, "Asia/Kolkata"],
  [/\b(kathmandu|pokhara)\b/i, "Asia/Kathmandu"],
  [/\b(colombo|kandy|galle)\b/i, "Asia/Colombo"],
  [/\b(bangkok|phuket|chiang mai|krabi|hanoi|ho chi minh|da nang)\b/i, "Asia/Bangkok"],
  [/\b(singapore|kuala lumpur|penang)\b/i, "Asia/Singapore"],
  [/\b(bali|denpasar|ubud|jakarta)\b/i, "Asia/Makassar"],
  [/\b(hong kong|taipei|beijing|shanghai)\b/i, "Asia/Hong_Kong"],
  [/\b(tokyo|kyoto|osaka|hiroshima|sapporo|fukuoka|nara)\b/i, "Asia/Tokyo"],
  [/\b(seoul|busan)\b/i, "Asia/Seoul"],
  [/\b(sydney|melbourne|brisbane)\b/i, "Australia/Sydney"],
  [/\b(auckland|queenstown)\b/i, "Pacific/Auckland"],
  [/\b(cape town|johannesburg)\b/i, "Africa/Johannesburg"],
  [/\b(lima|cusco|machu picchu)\b/i, "America/Lima"],
  [/\b(santiago|patagonia|el calafate|buenos aires)\b/i, "America/Argentina/Buenos_Aires"],
];

const COUNTRY_TIMEZONES: Record<string, string> = {
  india: "Asia/Kolkata",
  "united states": "America/New_York",
  canada: "America/Toronto",
  "united kingdom": "Europe/London",
  ireland: "Europe/Dublin",
  france: "Europe/Paris",
  germany: "Europe/Berlin",
  italy: "Europe/Rome",
  spain: "Europe/Madrid",
  netherlands: "Europe/Amsterdam",
  switzerland: "Europe/Zurich",
  austria: "Europe/Vienna",
  portugal: "Europe/Lisbon",
  greece: "Europe/Athens",
  turkey: "Europe/Istanbul",
  "united arab emirates": "Asia/Dubai",
  qatar: "Asia/Qatar",
  "saudi arabia": "Asia/Riyadh",
  nepal: "Asia/Kathmandu",
  "sri lanka": "Asia/Colombo",
  thailand: "Asia/Bangkok",
  vietnam: "Asia/Ho_Chi_Minh",
  singapore: "Asia/Singapore",
  malaysia: "Asia/Kuala_Lumpur",
  indonesia: "Asia/Makassar",
  china: "Asia/Shanghai",
  "hong kong": "Asia/Hong_Kong",
  taiwan: "Asia/Taipei",
  japan: "Asia/Tokyo",
  "south korea": "Asia/Seoul",
  australia: "Australia/Sydney",
  "new zealand": "Pacific/Auckland",
  "south africa": "Africa/Johannesburg",
  peru: "America/Lima",
  chile: "America/Santiago",
  argentina: "America/Argentina/Buenos_Aires",
};

const TZ_FRIENDLY_ABBR: Record<string, string> = {
  "Asia/Kolkata": "IST",
  "Asia/Dubai": "GST",
  "Asia/Tokyo": "JST",
  "Asia/Seoul": "KST",
  "Asia/Singapore": "SGT",
  "Asia/Bangkok": "ICT",
  "Asia/Kathmandu": "NPT",
  "Asia/Colombo": "IST",
  "Asia/Makassar": "WITA",
};

export function resolveTimeZone(label: string): string | undefined {
  const clean = label.trim();
  if (!clean) return undefined;
  const cityHit = CITY_TIMEZONES.find(([pattern]) => pattern.test(clean));
  if (cityHit) return cityHit[1];
  const country = countryFromLabel(clean) ?? clean.toLowerCase();
  return COUNTRY_TIMEZONES[country];
}

function getTimeZoneOffsetAndAbbr(timeZone: string, date: Date): { offsetMinutes: number; abbr: string } | null {
  try {
    const offsetParts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "shortOffset",
    }).formatToParts(date);
    const offsetToken = offsetParts.find(p => p.type === "timeZoneName")?.value ?? "";
    const match = offsetToken.match(/GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?/);
    if (!match) return null;
    const sign = match[1] === "-" ? -1 : 1;
    const hrs = match[2] ? Number(match[2]) : 0;
    const mins = match[3] ? Number(match[3]) : 0;
    const offsetMinutes = sign * (hrs * 60 + mins);

    const shortParts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "short",
    }).formatToParts(date);
    const rawAbbr = shortParts.find(p => p.type === "timeZoneName")?.value ?? "";
    const abbr =
      TZ_FRIENDLY_ABBR[timeZone] ??
      (/^[A-Z]{2,5}$/.test(rawAbbr) ? rawAbbr : offsetToken);

    return { offsetMinutes, abbr };
  } catch {
    return null;
  }
}

export function formatFlightDuration(hours: number): string {
  const roundedHalf = Math.round(hours * 2) / 2;
  const whole = Math.floor(roundedHalf);
  const mins = Math.round((roundedHalf - whole) * 60);
  return mins > 0 ? `~${whole} hr ${mins} min` : `~${whole} hr`;
}

export function formatOffsetHours(hours: number): string {
  if (hours === 0) return "Same time";
  const sign = hours > 0 ? "+" : "";
  const formatted = Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
  return `${sign}${formatted} hrs`;
}

export function computeFlightContext(input: {
  originLabel?: string;
  destinationLabel?: string;
  originPoint?: { lat: number; lng: number };
  destinationPoint?: { lat: number; lng: number };
  travelDate?: string;
}): FlightContext | null {
  const hasPoints = Boolean(input.originPoint && input.destinationPoint);
  const distanceKm = hasPoints
    ? Math.round(greatCircleDistanceKm(input.originPoint!, input.destinationPoint!))
    : 0;
  if (distanceKm < 120) return null;

  // Approximate nonstop block time (~780 km/h cruise + taxi/climb/descent buffer)
  const estimatedHours = Math.max(1.2, Math.min(20, distanceKm / 780 + 0.85));
  const isLongHaul = estimatedHours > 8;
  const dateObj = input.travelDate ? new Date(`${input.travelDate}T12:00:00Z`) : new Date();
  const safeDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;

  const originTz = input.originLabel ? resolveTimeZone(input.originLabel) : undefined;
  const destTz = input.destinationLabel ? resolveTimeZone(input.destinationLabel) : undefined;
  const originInfo = originTz ? getTimeZoneOffsetAndAbbr(originTz, safeDate) : null;
  const destInfo = destTz ? getTimeZoneOffsetAndAbbr(destTz, safeDate) : null;

  let offsetHours: number | null = null;
  let timezoneShiftLabel: string | null = null;
  if (originInfo && destInfo) {
    offsetHours = Math.round(((destInfo.offsetMinutes - originInfo.offsetMinutes) / 60) * 10) / 10;
    timezoneShiftLabel =
      offsetHours === 0
        ? `${originInfo.abbr} (no time shift)`
        : `${originInfo.abbr} → ${destInfo.abbr}, ${formatOffsetHours(offsetHours)}`;
  }

  return {
    distanceKm,
    estimatedHours,
    isLongHaul,
    flightTimeLabel: formatFlightDuration(estimatedHours),
    originTimeZone: originTz,
    destinationTimeZone: destTz,
    originAbbr: originInfo?.abbr,
    destinationAbbr: destInfo?.abbr,
    offsetHours,
    timezoneShiftLabel,
    recommendedFirstStopHour: isLongHaul ? 15 : 9,
    arrivalAdvice: isLongHaul
      ? "Plan a lighter Day 1 arrival schedule (afternoon walk, early dinner) rather than heavy morning sightseeing."
      : null,
  };
}

const OUTBOUND_INDIA_GUIDES: Record<string, Omit<OutboundRealityInfo, "destinationCountry" | "destinationCurrency">> = {
  "united states": {
    visaLeadTime: "B1/B2 interviews often book 3–6+ months out. Verify current wait times before locking non-refundable stays.",
    esimNote: "Activate a US travel eSIM before boarding; airport Wi-Fi handles rideshare pickup.",
    plugNote: "Type A/B (120V) — universal adapter needed.",
    tippingNote: "18–20% customary at sit-down restaurants.",
  },
  "united kingdom": {
    visaLeadTime: "Standard Visitor visa typically takes 3–6 weeks; priority options exist.",
    esimNote: "UK travel eSIM works reliably on arrival; Heathrow/Gatwick have free Wi-Fi.",
    plugNote: "Type G (230V) three-pin plug.",
  },
  france: {
    visaLeadTime: "Schengen Type C visa: apply 4–8 weeks before travel.",
    esimNote: "An EU regional eSIM covers France and neighbouring Schengen countries.",
    plugNote: "Type C/E (230V).",
  },
  italy: {
    visaLeadTime: "Schengen Type C visa: apply 4–8 weeks before travel.",
    esimNote: "An EU regional eSIM covers rail corridors and neighbouring countries.",
    plugNote: "Type C/F/L (230V).",
  },
  spain: {
    visaLeadTime: "Schengen Type C visa: apply 4–8 weeks before travel.",
    esimNote: "An EU regional eSIM works across Spain and wider Schengen.",
    plugNote: "Type C/F (230V).",
  },
  switzerland: {
    visaLeadTime: "Schengen Type C visa: apply 4–8 weeks before travel.",
    esimNote: "Confirm Switzerland is included—some budget EU eSIMs exclude it.",
    plugNote: "Type J (230V) — slim Type C fits most sockets.",
  },
  germany: {
    visaLeadTime: "Schengen Type C visa: apply 4–8 weeks before travel.",
    esimNote: "An EU regional eSIM covers trains and city transit.",
    plugNote: "Type C/F (230V).",
  },
  netherlands: {
    visaLeadTime: "Schengen Type C visa: apply 4–8 weeks before travel.",
    esimNote: "An EU regional eSIM covers Schiphol rail and city transit.",
    plugNote: "Type C/F (230V).",
  },
  japan: {
    visaLeadTime: "Allow 2–4 weeks for tourist visa processing through VFS.",
    esimNote: "Pre-load a Japan data eSIM; transit cards (Suica/PASMO) work best in Apple/Google Wallet.",
    plugNote: "Type A (100V) — dual-voltage chargers work with a flat-pin adapter.",
  },
  "united arab emirates": {
    visaLeadTime: "Tourist e-Visa usually clears in 3–7 working days.",
    esimNote: "Free tourist SIM is often handed out at DXB/AUH immigration, or buy an eSIM ahead.",
    plugNote: "Type G (230V).",
  },
  singapore: {
    visaLeadTime: "Apply 3–5 working days ahead via authorized visa agents; complete SG Arrival Card 3 days before landing.",
    esimNote: "Changi Airport pick-up SIMs and travel eSIMs both offer instant 5G.",
    plugNote: "Type G (230V).",
  },
  thailand: {
    visaLeadTime: "Check current short-stay exemption / TDAC arrival card requirements before departure.",
    esimNote: "Local tourist eSIMs are affordable and reliable across cities and islands.",
    plugNote: "Type A/B/C (220V).",
  },
  indonesia: {
    visaLeadTime: "e-VOA (Electronic Visa on Arrival) can be filed online 48+ hours prior to skip airport queues.",
    esimNote: "Pre-installed eSIM avoids kiosk waits at Ngurah Rai (DPS) airport.",
    plugNote: "Type C/F (230V).",
  },
};

export function getOutboundRealityInfo(originLabel: string, destinationLabel: string): OutboundRealityInfo | null {
  if (countryFromLabel(originLabel) !== "india") return null;
  if (!isInternationalRoute(originLabel, destinationLabel)) return null;
  const destinationCountry = countryFromLabel(destinationLabel);
  if (!destinationCountry) return null;
  const destinationCurrency = getDestinationBudgetCurrency(destinationLabel) ?? "USD";
  const matched = OUTBOUND_INDIA_GUIDES[destinationCountry];
  if (matched) {
    return {
      destinationCountry,
      destinationCurrency,
      ...matched,
    };
  }
  return {
    destinationCountry,
    destinationCurrency,
    visaLeadTime: "Check embassy processing lead times 4–8 weeks before booking non-refundable tickets.",
    esimNote: "Install a regional travel eSIM before departure so maps and transit apps work on landing.",
  };
}
