import type { HotelPhoto, HotelRateSnapshot } from "../schemas.js";
import type { NuiteeHotelMetadata, NuiteeProviderResult, ProviderFetchOutcome } from "./types.js";

const NUITEE_API_BASE = "https://api.liteapi.travel/v3.0";
const REQUEST_TIMEOUT_MS = 8000;

function getNuiteeApiKey(): string | null {
  const key = (process.env.NUITEE_API_KEY || process.env.NUTIEE_API_KEY)?.trim();
  return key || null;
}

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

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit
): Promise<{ ok: boolean; status: number; body: Record<string, unknown> | null; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let body: Record<string, unknown> | null = null;
    try {
      body = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      body = null;
    }
    return { ok: res.ok, status: res.status, body };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      body: null,
      error: err instanceof Error ? err.message : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchNuiteeHotelBundle(args: {
  nuiteeHotelId: string | null;
  checkIn: string;
  checkOut: string;
  guests: number;
  currency: string;
  includeMetadata?: boolean;
}): Promise<ProviderFetchOutcome<NuiteeProviderResult>> {
  const apiKey = getNuiteeApiKey();
  if (!apiKey || !args.nuiteeHotelId) {
    return {
      status: "unconfigured",
      data: { rates: [], metadata: null },
      sourceUrl: null,
      httpStatus: null,
      errorMessage: null,
    };
  }

  const headers: Record<string, string> = {
    "X-API-Key": apiKey,
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  const ratesUrl = `${NUITEE_API_BASE}/hotels/rates`;
  const ratePayload = {
    hotelIds: [args.nuiteeHotelId],
    occupancies: [{ adults: args.guests }],
    currency: args.currency,
    guestNationality: args.currency === "INR" ? "IN" : "US",
    checkin: args.checkIn,
    checkout: args.checkOut,
    roomMapping: true,
    maxRatesPerHotel: 10,
  };

  const [ratesRes, metaRes] = await Promise.all([
    fetchJsonWithTimeout(ratesUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(ratePayload),
    }),
    args.includeMetadata
      ? fetchJsonWithTimeout(
          `${NUITEE_API_BASE}/data/hotel?hotelId=${encodeURIComponent(args.nuiteeHotelId)}`,
          { method: "GET", headers }
        )
      : Promise.resolve(null),
  ]);

  if (!ratesRes.ok && (!metaRes || !metaRes.ok)) {
    return {
      status: "error",
      data: { rates: [], metadata: null },
      sourceUrl: ratesUrl,
      httpStatus: ratesRes.status || null,
      errorMessage: ratesRes.error || `Nuitée HTTP ${ratesRes.status}`,
    };
  }

  const fetchedAt = new Date().toISOString();
  const rates: HotelRateSnapshot[] = [];

  if (ratesRes.ok && ratesRes.body) {
    const dataArr = Array.isArray(ratesRes.body.data) ? ratesRes.body.data : [];
    for (const hotelEntry of dataArr) {
      if (!hotelEntry || typeof hotelEntry !== "object") continue;
      const roomTypes = Array.isArray((hotelEntry as Record<string, unknown>).roomTypes)
        ? ((hotelEntry as Record<string, unknown>).roomTypes as Array<Record<string, unknown>>)
        : [];
      for (const roomType of roomTypes) {
        const roomRates = Array.isArray(roomType.rates)
          ? (roomType.rates as Array<Record<string, unknown>>)
          : [];
        for (const r of roomRates) {
          const retail = r.retailRate as Record<string, unknown> | undefined;
          const totalArr = Array.isArray(retail?.total)
            ? (retail?.total as Array<Record<string, unknown>>)
            : [];
          const totalEntry = totalArr[0];
          const totalPrice = asNumber(totalEntry?.amount);
          if (!totalPrice || totalPrice <= 0) continue;

          const taxesArr = Array.isArray(retail?.taxesAndFees)
            ? (retail?.taxesAndFees as Array<Record<string, unknown>>)
            : [];
          let taxesAndFees = 0;
          let hasTaxes = false;
          for (const tax of taxesArr) {
            const amt = asNumber(tax?.amount);
            if (amt !== null) {
              taxesAndFees += amt;
              hasTaxes = true;
            }
          }

          const cancelPolicies = r.cancellationPolicies as Record<string, unknown> | undefined;
          const refundableTag = asString(cancelPolicies?.refundableTag);
          const refundable =
            refundableTag === "RFN"
              ? true
              : refundableTag === "NRFN"
                ? false
                : null;

          const currency = asString(totalEntry?.currency) || args.currency;
          rates.push({
            provider: "nuitee",
            roomName: asString(r.name) || asString(roomType.name) || "Standard Room",
            boardBasis: asString(r.boardName) || asString(r.boardType),
            refundable,
            checkIn: args.checkIn,
            checkOut: args.checkOut,
            guests: args.guests,
            currency: currency.slice(0, 3).toUpperCase(),
            basePrice: hasTaxes ? Math.max(0, Number((totalPrice - taxesAndFees).toFixed(2))) : null,
            taxesAndFees: hasTaxes ? Number(taxesAndFees.toFixed(2)) : null,
            totalPrice: Number(totalPrice.toFixed(2)),
            deepLinkUrl: null,
            isVerified: true,
            fetchedAt,
          });
        }
      }
    }
  }

  let metadata: NuiteeHotelMetadata | null = null;
  if (metaRes?.ok && metaRes.body && metaRes.body.data && typeof metaRes.body.data === "object") {
    const d = metaRes.body.data as Record<string, unknown>;
    const rawImages = Array.isArray(d.hotelImages)
      ? (d.hotelImages as Array<Record<string, unknown>>)
      : [];
    const photos: HotelPhoto[] = rawImages
      .map((img) => {
        const url = asString(img.url) || asString(img.urlHd);
        if (!url) return null;
        try {
          const parsed = new URL(url);
          if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
          return {
            url: parsed.toString(),
            caption: asString(img.caption),
            source: "nuitee" as const,
          };
        } catch {
          return null;
        }
      })
      .filter((p): p is NonNullable<typeof p> => p !== null)
      .slice(0, 12);

    const rawAmenities = Array.isArray(d.hotelFacilities)
      ? d.hotelFacilities
      : Array.isArray(d.facilities)
        ? d.facilities
        : [];
    const amenities = rawAmenities
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          return asString((item as Record<string, unknown>).name) || "";
        }
        return "";
      })
      .filter(Boolean)
      .slice(0, 40);

    const checkInOut = d.checkinCheckoutTimes as Record<string, unknown> | undefined;
    metadata = {
      address: asString(d.address),
      latitude: asNumber(d.latitude),
      longitude: asNumber(d.longitude),
      phone: asString(d.phone),
      checkInTime: asString(checkInOut?.checkin),
      checkOutTime: asString(checkInOut?.checkout),
      ratingValue: asNumber(d.rating) ?? asNumber(d.starRating),
      ratingCount: asNumber(d.reviewCount) !== null ? Math.round(asNumber(d.reviewCount)!) : null,
      amenities,
      photos,
    };
  }

  return {
    status: rates.length > 0 || metadata !== null ? "ok" : "empty",
    data: { rates, metadata },
    sourceUrl: ratesUrl,
    httpStatus: ratesRes.status || metaRes?.status || null,
    errorMessage: ratesRes.ok ? null : ratesRes.error || `Nuitée HTTP ${ratesRes.status}`,
  };
}
