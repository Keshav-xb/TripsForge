import { buildHotellookUrl } from "../affiliateLinks.js";
import type { HotelRateSnapshot } from "../schemas.js";
import type { ProviderFetchOutcome } from "./types.js";

const HOTELLOOK_CACHE_URL = "https://engine.hotellook.com/api/v2/cache.json";
const REQUEST_TIMEOUT_MS = 7000;

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export async function fetchTravelpayoutsRates(args: {
  travelpayoutsHotelId: string | null;
  hotelName: string;
  city: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  currency: string;
}): Promise<ProviderFetchOutcome<HotelRateSnapshot[]>> {
  const token = process.env.TRAVELPAYOUTS_TOKEN?.trim();
  const marker = process.env.TRAVELPAYOUTS_MARKER?.trim();

  if (!token || !args.travelpayoutsHotelId) {
    return {
      status: "unconfigured",
      data: [],
      sourceUrl: null,
      httpStatus: null,
      errorMessage: null,
    };
  }

  const url = new URL(HOTELLOOK_CACHE_URL);
  url.searchParams.set("location", args.city);
  url.searchParams.set("hotelId", args.travelpayoutsHotelId);
  url.searchParams.set("checkIn", args.checkIn);
  url.searchParams.set("checkOut", args.checkOut);
  url.searchParams.set("adultsCount", String(args.guests));
  url.searchParams.set("currency", args.currency.toLowerCase());
  url.searchParams.set("limit", "5");
  url.searchParams.set("token", token);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        status: "error",
        data: [],
        sourceUrl: HOTELLOOK_CACHE_URL,
        httpStatus: res.status,
        errorMessage: `Travelpayouts HTTP ${res.status}`,
      };
    }

    const payload = (await res.json()) as unknown;
    const rows = Array.isArray(payload) ? payload : payload ? [payload] : [];
    const fetchedAt = new Date().toISOString();
    const deepLinkUrl = buildHotellookUrl({
      travelpayoutsHotelId: args.travelpayoutsHotelId,
      destination: `${args.hotelName}, ${args.city}`,
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      guests: args.guests,
      currency: args.currency,
      marker,
    });

    const rates: HotelRateSnapshot[] = [];
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const r = row as Record<string, unknown>;
      const totalPrice = asNumber(r.priceFrom) ?? asNumber(r.priceAvg);
      if (!totalPrice || totalPrice <= 0) continue;

      rates.push({
        provider: "travelpayouts",
        roomName: "Standard Room (partner comparison)",
        boardBasis: null,
        refundable: null,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        guests: args.guests,
        currency: args.currency.toUpperCase(),
        basePrice: null,
        taxesAndFees: null,
        totalPrice: Number(totalPrice.toFixed(2)),
        deepLinkUrl,
        isVerified: true,
        fetchedAt,
      });
    }

    return {
      status: rates.length > 0 ? "ok" : "empty",
      data: rates,
      sourceUrl: HOTELLOOK_CACHE_URL,
      httpStatus: res.status,
      errorMessage: null,
    };
  } catch (err) {
    return {
      status: "error",
      data: [],
      sourceUrl: HOTELLOOK_CACHE_URL,
      httpStatus: null,
      errorMessage: err instanceof Error ? err.message : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}
