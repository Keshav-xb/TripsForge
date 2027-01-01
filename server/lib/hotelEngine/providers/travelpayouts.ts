import { buildHotellookUrl, isAllowedAffiliateUrl } from "../affiliateLinks.js";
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

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function mapAgencyToProvider(rawAgency: string): HotelRateSnapshot["provider"] {
  const lower = rawAgency.toLowerCase();
  if (lower.includes("booking")) return "booking";
  if (lower.includes("agoda")) return "agoda";
  if (lower.includes("expedia")) return "expedia";
  return "travelpayouts";
}

function sanitizeOfferUrl(rawUrl: string | null, fallbackUrl: string): string {
  if (rawUrl && isAllowedAffiliateUrl(rawUrl)) return rawUrl;
  return fallbackUrl;
}

/**
 * Extracts real Travelpayouts / Hotellook rates — including per-agency quotes
 * mapped directly to booking, agoda, expedia, or travelpayouts when present.
 */
export function parseTravelpayoutsRatesPayload(
  payload: unknown,
  args: {
    checkIn: string;
    checkOut: string;
    guests: number;
    currency: string;
    deepLinkUrl: string;
    fetchedAt: string;
  }
): HotelRateSnapshot[] {
  const rows = Array.isArray(payload) ? payload : payload ? [payload] : [];
  const rates: HotelRateSnapshot[] = [];
  const seenProviders = new Set<string>();

  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;

    // 1. Check for real multi-agency quote arrays/maps if provided by Hotellook
    const nestedQuotes: unknown[] = [];
    for (const field of ["rooms", "offers", "rates", "agencies"]) {
      const value = r[field];
      if (Array.isArray(value)) {
        nestedQuotes.push(...value);
      } else if (value && typeof value === "object") {
        for (const [agencyKey, entry] of Object.entries(value as Record<string, unknown>)) {
          if (entry && typeof entry === "object") {
            nestedQuotes.push({ agencyName: agencyKey, ...(entry as Record<string, unknown>) });
          } else {
            const numeric = asNumber(entry);
            if (numeric && numeric > 0) {
              nestedQuotes.push({ agencyName: agencyKey, price: numeric });
            }
          }
        }
      }
    }

    for (const q of nestedQuotes) {
      if (!q || typeof q !== "object") continue;
      const qo = q as Record<string, unknown>;
      const rawAgency =
        asString(qo.agencyName) ||
        asString(qo.agency) ||
        asString(qo.provider) ||
        asString(qo.gateName) ||
        "";
      const totalPrice =
        asNumber(qo.total) ??
        asNumber(qo.price) ??
        asNumber(qo.priceFrom) ??
        asNumber(qo.amount);

      if (!rawAgency || !totalPrice || totalPrice <= 0) continue;

      const provider = mapAgencyToProvider(rawAgency);
      const roomName =
        asString(qo.desc) ||
        asString(qo.roomName) ||
        asString(qo.name) ||
        "Standard Room";
      const dedupeKey = `${provider}:${roomName}:${totalPrice.toFixed(2)}`;
      if (seenProviders.has(dedupeKey)) continue;
      seenProviders.add(dedupeKey);

      const rawUrl = asString(qo.url) || asString(qo.deepLinkUrl) || asString(qo.fullBookingURL);
      rates.push({
        provider,
        roomName,
        boardBasis: asString(qo.boardBasis) || asString(qo.meal),
        refundable: typeof qo.refundable === "boolean" ? qo.refundable : null,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        guests: args.guests,
        currency: (asString(qo.currency) || args.currency).slice(0, 3).toUpperCase(),
        basePrice: null,
        taxesAndFees: null,
        totalPrice: Number(totalPrice.toFixed(2)),
        deepLinkUrl: sanitizeOfferUrl(rawUrl, args.deepLinkUrl),
        isVerified: true,
        fetchedAt: args.fetchedAt,
      });
    }

    // 2. Always include the top-level Hotellook comparison price if present and not duplicated
    const topLevelPrice = asNumber(r.priceFrom) ?? asNumber(r.priceAvg);
    if (topLevelPrice && topLevelPrice > 0) {
      const hasHotellookQuote = rates.some((item) => item.provider === "travelpayouts");
      if (!hasHotellookQuote) {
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
          totalPrice: Number(topLevelPrice.toFixed(2)),
          deepLinkUrl: args.deepLinkUrl,
          isVerified: true,
          fetchedAt: args.fetchedAt,
        });
      }
    }
  }

  return rates;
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

    const rates = parseTravelpayoutsRatesPayload(payload, {
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      guests: args.guests,
      currency: args.currency,
      deepLinkUrl,
      fetchedAt,
    });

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
