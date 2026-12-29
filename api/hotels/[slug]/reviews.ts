import { buildOutboundReviewLinks } from "../../../server/lib/hotelEngine/affiliateLinks.js";
import { checkRateLimit, getClientIp } from "../../../server/lib/hotelEngine/rateLimit.js";
import { getHotelEnginePublicClient } from "../../../server/lib/hotelEngine/supabaseAdmin.js";
import { readQueryParam, type ApiRequest, type ApiResponse } from "../../_http.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`hotel-reviews:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    res.status(429).json({ ok: false, error: "Rate limit exceeded" });
    return;
  }

  const slug = readQueryParam(req, "slug")?.trim().toLowerCase();
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    res.status(400).json({ ok: false, error: "Invalid hotel slug" });
    return;
  }

  const supabase = getHotelEnginePublicClient();
  if (!supabase) {
    res.status(503).json({ ok: false, error: "Database connection unavailable" });
    return;
  }

  const { data: hotel } = await supabase
    .from("hotels")
    .select("id, name, city, booking_hotel_url")
    .eq("slug", slug)
    .maybeSingle();

  if (!hotel) {
    res.status(404).json({ ok: false, error: "Hotel not found" });
    return;
  }

  const { data: reviewRows } = await supabase
    .from("hotel_reviews")
    .select("*")
    .eq("hotel_id", hotel.id)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(50);

  const reviews = (reviewRows || []).map((row) => ({
    id: row.id,
    sourcePlatform: row.source_platform,
    externalReviewId: row.external_review_id,
    authorName: row.author_name,
    authorAvatarUrl: row.author_avatar_url,
    rating: Number(row.rating),
    title: row.title,
    body: row.body,
    travelerType: row.traveler_type,
    publishedAt: row.published_at,
    sourceUrl: row.source_url,
    helpfulCount: Number(row.helpful_count || 0),
    isVerified: Boolean(row.is_verified),
  }));

  const outboundReviewLinks = buildOutboundReviewLinks({
    hotelName: String(hotel.name),
    city: String(hotel.city),
    bookingHotelUrl: typeof hotel.booking_hotel_url === "string" ? hotel.booking_hotel_url : null,
  });

  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  res.status(200).json({ ok: true, reviews, outboundReviewLinks });
}
