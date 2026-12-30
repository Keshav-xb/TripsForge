import { checkRateLimit, getClientIp } from "../../server/lib/hotelEngine/rateLimit.js";
import { getHotelEnginePublicClient } from "../../server/lib/hotelEngine/supabaseAdmin.js";
import { readQueryParam, type ApiRequest, type ApiResponse } from "../_http.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`hotels-list:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    res.status(429).json({ ok: false, error: "Rate limit exceeded" });
    return;
  }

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
    res.status(500).json({ ok: false, error: "Unable to load verified hotels" });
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
