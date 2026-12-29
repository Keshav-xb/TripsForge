import { getDestinationBudgetCurrency, greatCircleDistanceKm } from "./budgetEstimate";
import { countryFromLabel, isInternationalRoute } from "./routeCountry";

export type DietaryPreference = "Vegetarian" | "Non-vegetarian" | "Local";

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
  visaStat: string;
  visaLabel: string;
  visaLeadTime: string;
  esimStat: string;
  esimLabel: string;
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
    visaStat: "3–6+ mo",
    visaLabel: "B1/B2 visa lead",
    visaLeadTime: "B1/B2 interviews often book 3–6+ months out.",
    esimStat: "US eSIM",
    esimLabel: "Activate pre-flight",
    esimNote: "Activate before boarding; airport Wi-Fi handles pickup.",
    plugNote: "Type A/B (120V)",
    tippingNote: "18–20% dining",
  },
  "united kingdom": {
    visaStat: "3–6 wk",
    visaLabel: "Visitor visa lead",
    visaLeadTime: "Standard Visitor visa takes 3–6 weeks.",
    esimStat: "UK eSIM",
    esimLabel: "Works on landing",
    esimNote: "UK travel eSIM works reliably on arrival.",
    plugNote: "Type G (230V)",
  },
  france: {
    visaStat: "4–8 wk",
    visaLabel: "Schengen visa lead",
    visaLeadTime: "Schengen Type C: apply 4–8 weeks ahead.",
    esimStat: "EU eSIM",
    esimLabel: "Covers Schengen",
    esimNote: "EU regional eSIM covers France and neighbours.",
    plugNote: "Type C/E (230V)",
  },
  italy: {
    visaStat: "4–8 wk",
    visaLabel: "Schengen visa lead",
    visaLeadTime: "Schengen Type C: apply 4–8 weeks ahead.",
    esimStat: "EU eSIM",
    esimLabel: "Covers Schengen",
    esimNote: "EU regional eSIM covers rail and cities.",
    plugNote: "Type C/F/L (230V)",
  },
  spain: {
    visaStat: "4–8 wk",
    visaLabel: "Schengen visa lead",
    visaLeadTime: "Schengen Type C: apply 4–8 weeks ahead.",
    esimStat: "EU eSIM",
    esimLabel: "Covers Schengen",
    esimNote: "EU regional eSIM works across Spain.",
    plugNote: "Type C/F (230V)",
  },
  switzerland: {
    visaStat: "4–8 wk",
    visaLabel: "Schengen visa lead",
    visaLeadTime: "Schengen Type C: apply 4–8 weeks ahead.",
    esimStat: "Swiss eSIM",
    esimLabel: "Verify inclusion",
    esimNote: "Confirm Switzerland is covered by EU plans.",
    plugNote: "Type J (230V)",
  },
  germany: {
    visaStat: "4–8 wk",
    visaLabel: "Schengen visa lead",
    visaLeadTime: "Schengen Type C: apply 4–8 weeks ahead.",
    esimStat: "EU eSIM",
    esimLabel: "Covers Schengen",
    esimNote: "EU regional eSIM covers trains and transit.",
    plugNote: "Type C/F (230V)",
  },
  netherlands: {
    visaStat: "4–8 wk",
    visaLabel: "Schengen visa lead",
    visaLeadTime: "Schengen Type C: apply 4–8 weeks ahead.",
    esimStat: "EU eSIM",
    esimLabel: "Covers Schengen",
    esimNote: "EU regional eSIM covers Schiphol rail.",
    plugNote: "Type C/F (230V)",
  },
  japan: {
    visaStat: "2–4 wk",
    visaLabel: "Tourist visa lead",
    visaLeadTime: "Allow 2–4 weeks via VFS.",
    esimStat: "Japan eSIM",
    esimLabel: "Pre-load data",
    esimNote: "Pre-load eSIM; add Suica/PASMO to phone wallet.",
    plugNote: "Type A (100V)",
  },
  "united arab emirates": {
    visaStat: "3–7 days",
    visaLabel: "Tourist e-Visa",
    visaLeadTime: "Tourist e-Visa clears in 3–7 working days.",
    esimStat: "DXB SIM",
    esimLabel: "Free at arrival",
    esimNote: "Tourist SIM often issued at immigration.",
    plugNote: "Type G (230V)",
  },
  singapore: {
    visaStat: "3–5 days",
    visaLabel: "e-Visa + SGAC",
    visaLeadTime: "Apply 3–5 working days ahead; SGAC 3 days prior.",
    esimStat: "SG eSIM",
    esimLabel: "Instant 5G",
    esimNote: "Changi SIMs and travel eSIMs offer instant 5G.",
    plugNote: "Type G (230V)",
  },
  thailand: {
    visaStat: "Check",
    visaLabel: "Short-stay rule",
    visaLeadTime: "Verify short-stay exemption / TDAC card.",
    esimStat: "TH eSIM",
    esimLabel: "City & islands",
    esimNote: "Local tourist eSIMs work reliably nationwide.",
    plugNote: "Type A/B/C (220V)",
  },
  indonesia: {
    visaStat: "48+ hr",
    visaLabel: "Online e-VOA",
    visaLeadTime: "File e-VOA online 48+ hours before landing.",
    esimStat: "Bali eSIM",
    esimLabel: "Skip DPS queue",
    esimNote: "Pre-installed eSIM skips airport kiosk waits.",
    plugNote: "Type C/F (230V)",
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
    visaStat: "4–8 wk",
    visaLabel: "Visa lead check",
    visaLeadTime: "Check embassy processing 4–8 weeks prior.",
    esimStat: "Travel eSIM",
    esimLabel: "Pre-flight setup",
    esimNote: "Install a regional eSIM before departure.",
  };
}
