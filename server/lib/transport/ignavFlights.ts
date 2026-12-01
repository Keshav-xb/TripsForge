import { resolveAirportCode } from "./serpApiFlights.js";

export type IgnavFlightOffer = {
  id: string;
  amount: string;
  currency: string;
  owner: string;
  fareStatus: "verified" | "unverified";
  bookingId: string;
  totalDurationMinutes?: number;
  segments: Array<{
    from: string;
    to: string;
    departure: string;
    arrival: string;
    carrier: string;
    flightNumber?: string;
    duration?: string;
  }>;
};

export type IgnavFlightSearchResult =
  | { status: "provider_not_configured"; provider: "Ignav"; environment: "unknown"; message: string; offers: [] }
  | { status: "no_offers"; provider: "Ignav"; environment: "live"; checkedAt: string; originCode: string; destinationCode: string; offers: [] }
  | { status: "offers_found"; provider: "Ignav"; environment: "live"; checkedAt: string; originCode: string; destinationCode: string; totalOffersReturned: number; hasMoreOffers: false; offers: IgnavFlightOffer[] };

type IgnavSegment = {
  marketing_carrier_code?: string | null;
  flight_number?: string | null;
  operating_carrier_name?: string | null;
  departure_airport?: string;
  departure_time_local?: string;
  departure_time_utc?: string | null;
  arrival_airport?: string;
  arrival_time_local?: string;
  arrival_time_utc?: string | null;
  duration_minutes?: number;
};
type IgnavItinerary = {
  price?: { amount?: number | string; currency?: string; status?: "verified" | "unverified" | string };
  outbound?: { carrier?: string; duration_minutes?: number; segments?: IgnavSegment[] };
  ignav_id?: string;
};
type IgnavResponse = { itineraries?: IgnavItinerary[]; observed_at?: string | null };

function durationLabel(minutes?: number): string | undefined {
  if (!Number.isFinite(minutes) || !minutes || minutes < 0) return undefined;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours}h` : "", remainder ? `${remainder}m` : ""].filter(Boolean).join(" ");
}

export async function searchIgnavFlights(input: {
  origin: string; destination: string; departureDate: string; adults?: number; currency?: string;
}): Promise<IgnavFlightSearchResult> {
  const apiKey = process.env.IGNAV_API_KEY?.trim();
  if (!apiKey) return {
    status: "provider_not_configured", provider: "Ignav", environment: "unknown",
    message: "Ignav flight search is not configured. Add IGNAV_API_KEY to the server environment.", offers: [],
  };
  if (input.origin.trim().length < 2 || input.destination.trim().length < 2) throw new Error("INVALID_FLIGHT_LOCATIONS");
  const date = new Date(input.departureDate + "T00:00:00Z");
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(input.departureDate) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input.departureDate) {
    throw new Error("INVALID_FLIGHT_DATE");
  }
  const originCode = resolveAirportCode(input.origin);
  const destinationCode = resolveAirportCode(input.destination);
  if (originCode === destinationCode) throw new Error("FLIGHT_ORIGIN_EQUALS_DESTINATION");
  const currency = (input.currency ?? "INR").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("INVALID_DISPLAY_CURRENCY");
  const adults = Math.min(9, Math.max(1, Math.floor(input.adults ?? 1)));
  const market = (process.env.IGNAV_MARKET ?? "IN").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(market)) throw new Error("INVALID_IGNAV_MARKET");

  const response = await fetch("https://ignav.com/api/fares/one-way", {
    method: "POST",
    headers: { "X-Api-Key": apiKey, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ origin: originCode, destination: destinationCode, departure_date: input.departureDate, adults, market }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    // Do not retry authentication, billing, or provider errors. This keeps
    // user searches bounded and prevents accidental duplicate paid requests.
    throw new Error(`IGNAV_HTTP_${response.status}`);
  }
  const body = await response.json() as IgnavResponse;
  const offers = (body.itineraries ?? []).flatMap((itinerary, index) => {
    const price = itinerary.price;
    const segments = itinerary.outbound?.segments;
    const bookingId = itinerary.ignav_id;
    if (price?.amount === undefined || !price.currency || !bookingId || !Array.isArray(segments) || !segments.length) return [];
    const amount = Number(price.amount);
    if (!Number.isFinite(amount) || amount < 0) return [];
    const mappedSegments = segments.map(segment => ({
      from: segment.departure_airport ?? "",
      to: segment.arrival_airport ?? "",
      departure: segment.departure_time_local ?? segment.departure_time_utc ?? "",
      arrival: segment.arrival_time_local ?? segment.arrival_time_utc ?? "",
      carrier: segment.operating_carrier_name ?? segment.marketing_carrier_code ?? itinerary.outbound?.carrier ?? "Airline details unavailable",
      ...(segment.flight_number ? { flightNumber: segment.flight_number } : {}),
      ...(durationLabel(segment.duration_minutes) ? { duration: durationLabel(segment.duration_minutes) } : {}),
    }));
    return [{
      id: `ignav-${bookingId}-${index}`,
      amount: String(amount),
      currency: price.currency.toUpperCase(),
      owner: itinerary.outbound?.carrier ?? "Ignav flight offer",
      fareStatus: price.status === "verified" ? "verified" as const : "unverified" as const,
      bookingId,
      ...(Number.isFinite(itinerary.outbound?.duration_minutes) ? { totalDurationMinutes: itinerary.outbound!.duration_minutes } : {}),
      segments: mappedSegments,
    }];
  });
  offers.sort((a, b) => Number(a.amount) - Number(b.amount));
  const checkedAt = body.observed_at ?? new Date().toISOString();
  if (!offers.length) return { status: "no_offers", provider: "Ignav", environment: "live", checkedAt, originCode, destinationCode, offers: [] };
  return {
    status: "offers_found", provider: "Ignav", environment: "live", checkedAt, originCode, destinationCode,
    totalOffersReturned: offers.length, hasMoreOffers: false, offers: offers.slice(0, 30),
  };
}
