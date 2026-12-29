import { getVerifiedHotelBundle } from "../../server/lib/hotelEngine/hotelAggregator.js";
import { checkRateLimit, getClientIp } from "../../server/lib/hotelEngine/rateLimit.js";
import { IsoDateSchema } from "../../server/lib/hotelEngine/schemas.js";
import { readQueryParam, type ApiRequest, type ApiResponse } from "../_http.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`hotel-detail:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    res.status(429).json({ ok: false, error: "Rate limit exceeded" });
    return;
  }

  const slug = readQueryParam(req, "slug")?.trim().toLowerCase();
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    res.status(400).json({ ok: false, error: "Invalid hotel slug" });
    return;
  }

  const rawCheckIn = readQueryParam(req, "checkIn");
  const rawCheckOut = readQueryParam(req, "checkOut");
  const checkIn = rawCheckIn && IsoDateSchema.safeParse(rawCheckIn).success ? rawCheckIn : undefined;
  const checkOut = rawCheckOut && IsoDateSchema.safeParse(rawCheckOut).success ? rawCheckOut : undefined;
  const guestsRaw = Number(readQueryParam(req, "guests") || "");
  const guests = Number.isInteger(guestsRaw) && guestsRaw >= 1 && guestsRaw <= 16 ? guestsRaw : undefined;
  const currency = readQueryParam(req, "currency")?.toUpperCase().slice(0, 3) || undefined;

  try {
    const bundle = await getVerifiedHotelBundle({
      slug,
      checkIn,
      checkOut,
      guests,
      currency,
    });

    if (!bundle) {
      res.status(404).json({ ok: false, error: "Hotel not found" });
      return;
    }

    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    res.status(200).json(bundle);
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Failed to load hotel",
    });
  }
}
