import type { OutboundReviewLink, PartnerLink } from "./schemas.js";

export const ALLOWED_AFFILIATE_HOSTS = new Set<string>([
  "agoda.com",
  "booking.com",
  "expedia.com",
  "expedia.co.in",
  "hotels.com",
  "hotellook.com",
  "search.hotellook.com",
]);

/**
 * Validates that an outbound affiliate redirect target uses https: and belongs
 * to the strict 7-host allowlist (exact match or subdomain of an allowed root).
 */
export function isAllowedAffiliateUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (ALLOWED_AFFILIATE_HOSTS.has(hostname)) return true;
    for (const allowed of Array.from(ALLOWED_AFFILIATE_HOSTS)) {
      if (hostname.endsWith(`.${allowed}`)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function buildAffiliateRedirectPath(params: {
  url: string;
  provider: string;
  hotelId?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  roomName?: string;
  quotedTotal?: number;
  currency?: string;
}): string {
  const qs = new URLSearchParams();
  qs.set("url", params.url);
  qs.set("provider", params.provider);
  if (params.hotelId) qs.set("hotelId", params.hotelId);
  if (params.checkIn) qs.set("checkIn", params.checkIn);
  if (params.checkOut) qs.set("checkOut", params.checkOut);
  if (params.guests) qs.set("guests", String(params.guests));
  if (params.roomName) qs.set("roomName", params.roomName);
  if (typeof params.quotedTotal === "number" && Number.isFinite(params.quotedTotal)) {
    qs.set("quotedTotal", String(params.quotedTotal));
  }
  if (params.currency) qs.set("currency", params.currency);
  return `/api/affiliate/redirect?${qs.toString()}`;
}

export function buildPartnerLinks(input: {
  hotelId: string;
  hotelName: string;
  city: string;
  country: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  currency: string;
  agodaHotelUrl: string | null;
  bookingHotelUrl: string | null;
  expediaHotelUrl: string | null;
  travelpayoutsHotelId: string | null;
}): PartnerLink[] {
  const queryText = encodeURIComponent(`${input.hotelName} ${input.city}`);
  const bookingAid = process.env.BOOKING_AID?.trim();
  const agodaCid = process.env.AGODA_CID?.trim();
  const expediaAff = process.env.EXPEDIA_AFFILIATE_ID?.trim();
  const tpMarker = process.env.TRAVELPAYOUTS_MARKER?.trim();

  const agodaUrl = buildAgodaUrl({
    baseUrl: input.agodaHotelUrl,
    queryText,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    guests: input.guests,
    cid: agodaCid,
  });

  const bookingUrl = buildBookingUrl({
    baseUrl: input.bookingHotelUrl,
    queryText,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    guests: input.guests,
    aid: bookingAid,
  });

  const expediaUrl = buildExpediaUrl({
    baseUrl: input.expediaHotelUrl,
    queryText,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    guests: input.guests,
    affId: expediaAff,
  });

  const hotellookUrl = buildHotellookUrl({
    travelpayoutsHotelId: input.travelpayoutsHotelId,
    destination: `${input.hotelName}, ${input.city}`,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    guests: input.guests,
    currency: input.currency,
    marker: tpMarker,
  });

  const entries: Array<{ provider: PartnerLink["provider"]; label: string; rawUrl: string }> = [
    { provider: "agoda", label: "Agoda", rawUrl: agodaUrl },
    { provider: "booking", label: "Booking.com", rawUrl: bookingUrl },
    { provider: "expedia", label: "Expedia", rawUrl: expediaUrl },
  ];

  if (tpMarker || input.travelpayoutsHotelId) {
    entries.push({ provider: "hotellook", label: "Hotellook", rawUrl: hotellookUrl });
  }

  return entries
    .filter((item) => isAllowedAffiliateUrl(item.rawUrl))
    .map((item) => ({
      provider: item.provider,
      label: item.label,
      rawUrl: item.rawUrl,
      redirectUrl: buildAffiliateRedirectPath({
        url: item.rawUrl,
        provider: item.provider,
        hotelId: input.hotelId,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        guests: input.guests,
        currency: input.currency,
      }),
    }));
}

function buildAgodaUrl(args: {
  baseUrl: string | null;
  queryText: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  cid?: string;
}): string {
  const url = args.baseUrl && isAllowedAffiliateUrl(args.baseUrl)
    ? new URL(args.baseUrl)
    : new URL(`https://www.agoda.com/search?text=${args.queryText}`);
  url.searchParams.set("checkIn", args.checkIn);
  url.searchParams.set("checkOut", args.checkOut);
  url.searchParams.set("adults", String(args.guests));
  url.searchParams.set("rooms", "1");
  if (args.cid) url.searchParams.set("cid", args.cid);
  return url.toString();
}

function buildBookingUrl(args: {
  baseUrl: string | null;
  queryText: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  aid?: string;
}): string {
  const url = args.baseUrl && isAllowedAffiliateUrl(args.baseUrl)
    ? new URL(args.baseUrl)
    : new URL(`https://www.booking.com/searchresults.html?ss=${args.queryText}`);
  url.searchParams.set("checkin", args.checkIn);
  url.searchParams.set("checkout", args.checkOut);
  url.searchParams.set("group_adults", String(args.guests));
  url.searchParams.set("no_rooms", "1");
  if (args.aid) url.searchParams.set("aid", args.aid);
  return url.toString();
}

function buildExpediaUrl(args: {
  baseUrl: string | null;
  queryText: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  affId?: string;
}): string {
  const url = args.baseUrl && isAllowedAffiliateUrl(args.baseUrl)
    ? new URL(args.baseUrl)
    : new URL(`https://www.expedia.co.in/Hotel-Search?destination=${args.queryText}`);
  url.searchParams.set("startDate", args.checkIn);
  url.searchParams.set("endDate", args.checkOut);
  url.searchParams.set("adults", String(args.guests));
  if (args.affId) url.searchParams.set("affcid", args.affId);
  return url.toString();
}

export function buildHotellookUrl(args: {
  travelpayoutsHotelId: string | null;
  destination: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  currency: string;
  marker?: string;
}): string {
  const url = new URL("https://search.hotellook.com/hotels");
  if (args.travelpayoutsHotelId) {
    url.searchParams.set("hotelId", args.travelpayoutsHotelId);
  } else {
    url.searchParams.set("destination", args.destination);
  }
  url.searchParams.set("checkIn", args.checkIn);
  url.searchParams.set("checkOut", args.checkOut);
  url.searchParams.set("adults", String(args.guests));
  url.searchParams.set("currency", args.currency);
  if (args.marker) url.searchParams.set("marker", args.marker);
  return url.toString();
}

/**
 * Generates direct outbound links to external review platforms (no paid APIs).
 */
export function buildOutboundReviewLinks(input: {
  hotelName: string;
  city: string;
  bookingHotelUrl: string | null;
}): OutboundReviewLink[] {
  const q = encodeURIComponent(`${input.hotelName} ${input.city} reviews`);
  const bookingUrl =
    input.bookingHotelUrl && isAllowedAffiliateUrl(input.bookingHotelUrl)
      ? `${input.bookingHotelUrl.split("#")[0]}#tab-reviews`
      : `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${input.hotelName} ${input.city}`)}`;

  return [
    {
      platform: "google",
      label: "Google Reviews",
      url: `https://www.google.com/search?q=${q}`,
    },
    {
      platform: "tripadvisor",
      label: "TripAdvisor",
      url: `https://www.tripadvisor.com/Search?q=${encodeURIComponent(`${input.hotelName} ${input.city}`)}`,
    },
    {
      platform: "booking",
      label: "Booking.com",
      url: bookingUrl,
    },
  ];
}
