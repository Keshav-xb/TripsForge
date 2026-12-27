import { detectTravelRegion } from "./transportHandoff";

export type StayPartnerId = "tripsforge" | "booking" | "agoda" | "expedia";

export type StayPartnerOption = {
  id: StayPartnerId;
  name: string;
  tagline: string;
  href: string;
  isInternal?: boolean;
  isAffiliateActive: boolean;
  badgeText: string;
  brandBg: string;
  brandText: string;
};

export type FlightPartnerId = "skyscanner" | "google_flights" | "tripcom" | "kayak" | "makemytrip";

export type FlightPartnerOption = {
  id: FlightPartnerId;
  name: string;
  tagline: string;
  href: string;
  isAffiliateActive: boolean;
  badgeText: string;
  brandBg: string;
  brandText: string;
};

export type CleanedRoomInfo = {
  title: string;
  notes: string[];
  smokeLabel: "Non-smoking" | "Smoking" | "";
};

const ENV = (typeof import.meta !== "undefined" ? (import.meta.env ?? {}) : {}) as Record<string, string | undefined>;

export function hasActiveAffiliateLinks(): boolean {
  return Boolean(
    ENV.VITE_BOOKING_AFFILIATE_AID?.trim() ||
      ENV.VITE_AGODA_AFFILIATE_CID?.trim() ||
      ENV.VITE_EXPEDIA_AFFILIATE_ID?.trim() ||
      ENV.VITE_SKYSCANNER_AFFILIATE_ID?.trim() ||
      ENV.VITE_TRIPCOM_AFFILIATE_ID?.trim() ||
      ENV.VITE_KAYAK_AFFILIATE_ID?.trim(),
  );
}

/**
 * Strips raw supplier marketing spam (e.g. "[Rakuten Super SALE]", "【Multi-night...】",
 * duplicate "(Room only) [Room only]", and trailing exclamation ad copy) into clean room text.
 */
export function cleanRoomName(raw?: string): CleanedRoomInfo {
  if (!raw?.trim()) return { title: "", notes: [], smokeLabel: "" };

  let text = raw
    // Remove Japanese/CJK full-width promotional brackets (and unclosed trailing ones)
    .replace(/【[^】]*】?/g, " ")
    // Remove English promotional square brackets like [Rakuten Super SALE], [Room only]
    .replace(/\[[^\]]*\]/g, " ")
    // Remove redundant meal tags repeated inside parentheses
    .replace(/\(\s*(room only|breakfast included|non-refundable|free cancellation|standard plan|special offer)[^)]*\)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Detect smoking preference before stripping from title
  let smokeLabel: "Non-smoking" | "Smoking" | "" = "";
  if (/\bnon[-\s]?smoking\b/i.test(text)) smokeLabel = "Non-smoking";
  else if (/\bsmoking\b/i.test(text)) smokeLabel = "Smoking";

  // Extract concise parenthetical room details (e.g. "Compact shower booth only")
  const notes: string[] = [];
  text = text.replace(/\(([^)]{2,48})\)/g, (_, inner: string) => {
    const clean = inner.trim();
    if (clean && !/^(room only|bb|ro|standard|plan|promo|sale|deal|multi-night)/i.test(clean)) {
      notes.push(clean);
    }
    return " ";
  });

  // Drop supplier sales copy appended right after an exclamation mark or dash pitch
  text = text
    .replace(/\s*(adjacent to|perfectly located|ideal as a base|limited[-\s]?time|special plan|best rate|flash sale).*$/i, "")
    .replace(/\s*!.*$/, "")
    .replace(/\bnon[-\s]?smoking\b/gi, "")
    .replace(/\bsmoking\b/gi, "")
    .replace(/\s*,\s*,+/g, ", ")
    .replace(/^[\s,.\-–—/|]+|[\s,.\-–—/|]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length > 68) {
    const cut = text.slice(0, 68);
    const lastSpace = cut.lastIndexOf(" ");
    text = `${(lastSpace > 36 ? cut.slice(0, lastSpace) : cut).replace(/[,.\s-]+$/, "")}…`;
  }

  return {
    title: text || "Standard room",
    notes: notes.slice(0, 2),
    smokeLabel,
  };
}

export function formatGuestScoreLabel(score?: number | null): string {
  if (!score || score <= 0) return "";
  if (score >= 9.2) return "Exceptional";
  if (score >= 8.6) return "Superb";
  if (score >= 8.0) return "Very good";
  if (score >= 7.0) return "Good";
  return "Reviewed";
}

export function formatBoardLabel(boardType?: string): string {
  const upper = (boardType ?? "").trim().toUpperCase();
  if (!upper || upper === "RO" || upper === "ROOM_ONLY") return "Room only";
  if (upper === "BB" || upper === "BI" || upper.includes("BREAKFAST")) return "Breakfast included";
  if (upper === "HB" || upper.includes("HALF")) return "Half board";
  if (upper === "FB" || upper.includes("FULL")) return "Full board";
  if (upper === "AI" || upper.includes("ALL")) return "All inclusive";
  return "";
}

/** Rejects bare numeric or broken OSM address strings such as "1" or "2-3". */
export function sanitizeDisplayAddress(address?: string): string {
  const trimmed = (address ?? "").trim();
  if (!trimmed || trimmed.length < 4) return "";
  if (/^[\d\s\-/,.:#]+$/.test(trimmed)) return "";
  return trimmed;
}

/**
 * Selects a self-hosted editorial cuisine photograph when a restaurant lacks a
 * verified venue photo. Transparently labeled in detail views as a style photo.
 */
export function getDiningPhotoFallback(input: {
  kind?: string;
  cuisine?: string;
  name?: string;
}): { src: string; label: string } {
  const text = `${input.kind ?? ""} ${input.cuisine ?? ""} ${input.name ?? ""}`.toLowerCase();
  if (/\b(cake|bakery|patisserie|pastry|dessert|sweet|donut|tart|waffle|ice cream|gelato|confection)\b/.test(text)) {
    return { src: "/assets/dining-bakery.jpg", label: "Bakery & sweets" };
  }
  if (/\b(cafe|coffee|espresso|roaster|tea|matcha|kissaten|barista)\b/.test(text)) {
    return { src: "/assets/dining-cafe.jpg", label: "Café & coffee" };
  }
  if (/\b(street|takoyaki|okonomiyaki|yakitori|stall|market|food_court|food court|izakaya|kushikatsu|chaat|dhaba|hawker)\b/.test(text)) {
    return { src: "/assets/dining-street.jpg", label: "Local eats" };
  }
  if (/\b(japanese|ramen|sushi|udon|soba|tempura|tonkatsu|donburi|kaiseki|bento|noodle|washoku|teppanyaki|yakiniku|curry|asian|thai|vietnamese|korean|chinese)\b/.test(text)) {
    return { src: "/assets/dining-japanese.jpg", label: "Asian dining" };
  }
  return { src: "/assets/dining-bistro.jpg", label: "Dining" };
}

/**
 * Builds affiliate-ready partner booking URLs. When official partner IDs are configured
 * via VITE_* env vars, partner tracking params are attached automatically.
 */
export function buildStayPartnerOptions(input: {
  hotelName?: string;
  cityName: string;
  fullDestination?: string;
  startDate?: string;
  endDate?: string;
  adults?: number;
  nights?: number;
}): StayPartnerOption[] {
  const adults = Math.max(1, input.adults ?? 2);
  const nights = Math.max(1, input.nights ?? 1);
  const queryText = [input.hotelName, input.cityName].filter(Boolean).join(" ").trim();

  const bookingParams = new URLSearchParams({
    ss: queryText || input.cityName,
    group_adults: String(adults),
  });
  if (input.startDate) bookingParams.set("checkin", input.startDate);
  if (input.endDate) bookingParams.set("checkout", input.endDate);
  const bookingAid = ENV.VITE_BOOKING_AFFILIATE_AID?.trim();
  if (bookingAid) bookingParams.set("aid", bookingAid);

  const agodaParams = new URLSearchParams({
    textToSearch: queryText || input.cityName,
    los: String(nights),
    adults: String(adults),
  });
  if (input.startDate) agodaParams.set("checkIn", input.startDate);
  const agodaCid = ENV.VITE_AGODA_AFFILIATE_CID?.trim();
  if (agodaCid) agodaParams.set("cid", agodaCid);

  const expediaParams = new URLSearchParams({
    destination: queryText || input.cityName,
    adults: String(adults),
  });
  if (input.startDate) expediaParams.set("startDate", input.startDate);
  if (input.endDate) expediaParams.set("endDate", input.endDate);
  const expediaId = ENV.VITE_EXPEDIA_AFFILIATE_ID?.trim();
  if (expediaId) expediaParams.set("affcid", expediaId);

  const tripsForgeParams = new URLSearchParams({
    destination: input.fullDestination || input.cityName,
    checkin: input.startDate || "",
    checkout: input.endDate || "",
    adults: String(adults),
  });

  return [
    {
      id: "tripsforge",
      name: "TripsForge",
      tagline: "Live search in app",
      href: `/hotels?${tripsForgeParams.toString()}`,
      isInternal: true,
      isAffiliateActive: false,
      badgeText: "TF",
      brandBg: "bg-[#17312b]",
      brandText: "text-[#faf9f6]",
    },
    {
      id: "booking",
      name: "Booking.com",
      tagline: "Free-cancel filters",
      href: `https://www.booking.com/searchresults.html?${bookingParams.toString()}`,
      isAffiliateActive: Boolean(bookingAid),
      badgeText: "B.",
      brandBg: "bg-[#003580]",
      brandText: "text-white",
    },
    {
      id: "agoda",
      name: "Agoda",
      tagline: "Strong Asia rates",
      href: `https://www.agoda.com/search?${agodaParams.toString()}`,
      isAffiliateActive: Boolean(agodaCid),
      badgeText: "a",
      brandBg: "bg-[#1d2b3a]",
      brandText: "text-[#ff6b4a]",
    },
    {
      id: "expedia",
      name: "Expedia",
      tagline: "Stay + bundle deals",
      href: `https://www.expedia.com/Hotel-Search?${expediaParams.toString()}`,
      isAffiliateActive: Boolean(expediaId),
      badgeText: "E",
      brandBg: "bg-[#1c2b4a]",
      brandText: "text-[#facc15]",
    },
  ];
}

export function getRegionDiningPartner(input: {
  name: string;
  cityName: string;
  localName?: string;
}): { label: string; shortMark: string; badgeBg: string; badgeText: string; url: string } {
  const region = detectTravelRegion(input.cityName);
  const query = encodeURIComponent(`${input.localName || input.name} ${input.cityName}`);

  if (region === "japan") {
    return {
      label: "Tabelog",
      shortMark: "T",
      badgeBg: "bg-[#ff9600]",
      badgeText: "text-white",
      url: `https://www.google.com/search?q=${query}+tabelog+menu+price`,
    };
  }
  if (region === "india") {
    return {
      label: "Zomato",
      shortMark: "Z",
      badgeBg: "bg-[#cb202d]",
      badgeText: "text-white",
      url: `https://www.google.com/search?q=${query}+zomato+menu+price`,
    };
  }
  return {
    label: "Menu & Reviews",
    shortMark: "M",
    badgeBg: "bg-[#17312b]",
    badgeText: "text-[#faf9f6]",
    url: `https://www.google.com/search?q=${query}+menu+price+reviews`,
  };
}

/**
 * Builds affiliate-ready flight booking partner links pre-filled with the exact
 * route, airport codes, date, passenger count, and airline selected by the traveler.
 */
export function buildFlightPartnerOptions(input: {
  originCode?: string;
  destinationCode?: string;
  originLabel: string;
  destinationLabel: string;
  departureDate: string;
  adults?: number;
  airline?: string;
  currency?: string;
}): FlightPartnerOption[] {
  const fromCode = (input.originCode ?? "").trim().toUpperCase();
  const toCode = (input.destinationCode ?? "").trim().toUpperCase();
  const from = fromCode || input.originLabel.trim();
  const to = toCode || input.destinationLabel.trim();
  const adults = Math.max(1, Math.min(9, input.adults ?? 1));
  const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(input.departureDate) ? input.departureDate : "";
  const compactDate = isoDate ? isoDate.slice(2).replace(/-/g, "") : "";
  const currency = (input.currency ?? "INR").toUpperCase();
  const isIndia =
    detectTravelRegion(input.originLabel) === "india" ||
    detectTravelRegion(input.destinationLabel) === "india" ||
    ["DEL", "BOM", "BLR", "MAA", "CCU", "HYD", "GOI", "GOX", "COK", "JAI", "AMD", "PNQ"].includes(fromCode) ||
    ["DEL", "BOM", "BLR", "MAA", "CCU", "HYD", "GOI", "GOX", "COK", "JAI", "AMD", "PNQ"].includes(toCode);

  const skyscannerAff = ENV.VITE_SKYSCANNER_AFFILIATE_ID?.trim();
  const skyscannerUrl =
    fromCode && toCode && compactDate
      ? `https://www.skyscanner.co.in/transport/flights/${fromCode.toLowerCase()}/${toCode.toLowerCase()}/${compactDate}/?adultsv2=${adults}&currency=${encodeURIComponent(currency)}${skyscannerAff ? `&associateid=${encodeURIComponent(skyscannerAff)}` : ""}`
      : `https://www.skyscanner.co.in/flights-from/${encodeURIComponent(from.toLowerCase().replace(/\s+/g, "-"))}/`;

  const googleQuery = [
    `Flights from ${from} to ${to}`,
    isoDate ? `on ${isoDate}` : "",
    input.airline ? `with ${input.airline}` : "",
    adults > 1 ? `for ${adults} adults` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const googleFlightsUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(googleQuery)}&curr=${encodeURIComponent(currency)}`;

  const tripAff = ENV.VITE_TRIPCOM_AFFILIATE_ID?.trim();
  const tripParams = new URLSearchParams({
    dcity: fromCode.toLowerCase() || from,
    acity: toCode.toLowerCase() || to,
    ddate: isoDate,
    quantity: String(adults),
    curr: currency,
    triptype: "ow",
    class: "y",
  });
  if (tripAff) tripParams.set("Allianceid", tripAff);
  const tripComUrl = `https://www.trip.com/flights/showfarefirst?${tripParams.toString()}`;

  const kayakAff = ENV.VITE_KAYAK_AFFILIATE_ID?.trim();
  const kayakBase =
    fromCode && toCode && isoDate
      ? `https://www.kayak.co.in/flights/${fromCode}-${toCode}/${isoDate}/${adults}adults`
      : `https://www.kayak.co.in/flights`;
  const kayakUrl = kayakAff ? `${kayakBase}?a=${encodeURIComponent(kayakAff)}` : kayakBase;

  const partners: FlightPartnerOption[] = [
    {
      id: "skyscanner",
      name: "Skyscanner",
      tagline: "Fast fare compare",
      href: skyscannerUrl,
      isAffiliateActive: Boolean(skyscannerAff),
      badgeText: "S",
      brandBg: "bg-[#0770e3]",
      brandText: "text-white",
    },
    {
      id: "google_flights",
      name: "Google Flights",
      tagline: "Direct airline fares",
      href: googleFlightsUrl,
      isAffiliateActive: false,
      badgeText: "G",
      brandBg: "bg-[#1a73e8]",
      brandText: "text-white",
    },
    {
      id: "tripcom",
      name: "Trip.com",
      tagline: "Global e-tickets",
      href: tripComUrl,
      isAffiliateActive: Boolean(tripAff),
      badgeText: "T",
      brandBg: "bg-[#287dfa]",
      brandText: "text-white",
    },
    {
      id: "kayak",
      name: "Kayak",
      tagline: "Flexible date grid",
      href: kayakUrl,
      isAffiliateActive: Boolean(kayakAff),
      badgeText: "K",
      brandBg: "bg-[#ff690f]",
      brandText: "text-white",
    },
  ];

  if (isIndia && fromCode && toCode && isoDate) {
    const [yyyy, mm, dd] = isoDate.split("-");
    const mmtDate = `${dd}/${mm}/${yyyy}`;
    partners.splice(2, 0, {
      id: "makemytrip",
      name: "MakeMyTrip",
      tagline: "UPI & India fares",
      href: `https://www.makemytrip.com/flight/search?itinerary=${fromCode}-${toCode}-${mmtDate}&tripType=O&paxType=A-${adults}_C-0_I-0&cabinClass=E`,
      isAffiliateActive: false,
      badgeText: "MM",
      brandBg: "bg-[#eb2226]",
      brandText: "text-white",
    });
  }

  return partners;
}
