import { getVerifiedHotelBundle } from "../../server/lib/hotelEngine/hotelAggregator.js";
import { checkRateLimit, getClientIp } from "../../server/lib/hotelEngine/rateLimit.js";
import { IsoDateSchema } from "../../server/lib/hotelEngine/schemas.js";
import { getHotelEnginePublicClient } from "../../server/lib/hotelEngine/supabaseAdmin.js";
import { readQueryParam, type ApiRequest, type ApiResponse } from "../_http.js";

async function handleHotelList(req: ApiRequest, res: ApiResponse) {
  const supabase = getHotelEnginePublicClient();
  if (!supabase) {
    res.status(200).json({ ok: true, hotels: [] });
    return;
  }

  const city = readQueryParam(req, "city")?.trim();
  let query = supabase
    .from("hotels")
    .select("id, slug, name, city, country, address, rating_value, rating_count, photos, amenities, updated_at")
    .order("updated_at", { ascending: false })
    .limit(24);

  if (city) {
    query = query.ilike("city", `%${city.replace(/[%_]/g, "")}%`);
  }

  const { data, error } = await query;
  if (error) {
    console.error("[api/hotels] query failed:", error.code, error.message);
    res.status(500).json({
      ok: false,
      error: "Unable to load verified hotels",
      code: error.code ?? null,
      details: error.message ?? null,
    });
    return;
  }

  const hotels = (data || []).map((row) => {
    const photos = Array.isArray(row.photos)
      ? row.photos
          .filter(
            (p): p is { url: string; caption?: string | null } =>
              Boolean(p && typeof p === "object" && typeof (p as { url?: unknown }).url === "string")
          )
          .slice(0, 1)
      : [];
    const amenities = Array.isArray(row.amenities)
      ? row.amenities.filter((a): a is string => typeof a === "string" && a.trim().length > 0).slice(0, 4)
      : [];

    return {
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      city: String(row.city),
      country: String(row.country),
      address: typeof row.address === "string" ? row.address : null,
      ratingValue:
        row.rating_value !== null && row.rating_value !== undefined
          ? Number(row.rating_value)
          : null,
      ratingCount:
        row.rating_count !== null && row.rating_count !== undefined
          ? Number(row.rating_count)
          : null,
      photoUrl: photos[0]?.url || null,
      amenities,
    };
  });

  res.setHeader("Cache-Control", "public, s-maxage=120, stale-while-revalidate=300");
  res.status(200).json({ ok: true, hotels });
}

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
  if (slug === "__list__") {
    await handleHotelList(req, res);
    return;
  }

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
