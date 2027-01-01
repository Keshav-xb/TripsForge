import { randomUUID } from "node:crypto";
import { z } from "zod";
import { buildOutboundReviewLinks } from "../../../server/lib/hotelEngine/affiliateLinks.js";
import { checkRateLimit, getClientIp } from "../../../server/lib/hotelEngine/rateLimit.js";
import {
  getHotelEngineAdminClient,
  getHotelEnginePublicClient,
} from "../../../server/lib/hotelEngine/supabaseAdmin.js";
import {
  parseJsonBody,
  readQueryParam,
  type ApiRequest,
  type ApiResponse,
} from "../../_http.js";

const CreateReviewSchema = z.object({
  authorName: z.string().trim().min(2).max(80),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().nullable(),
  body: z.string().trim().min(10).max(2000),
  travelerType: z.string().trim().max(40).optional().nullable(),
});

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(
    `hotel-reviews:${req.method}:${ip}`,
    req.method === "POST" ? 10 : 60,
    60_000
  );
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

  if (req.method === "POST") {
    const parsed = CreateReviewSchema.safeParse(parseJsonBody(req));
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error: "Please fill in your name, rating (1–5), and a short review (at least 10 characters).",
      });
      return;
    }

    const admin = getHotelEngineAdminClient();
    if (!admin) {
      res.status(503).json({ ok: false, error: "Review submissions are temporarily unavailable." });
      return;
    }

    const { data: inserted, error: insertError } = await admin
      .from("hotel_reviews")
      .insert({
        hotel_id: hotel.id,
        source_platform: "tripsforge",
        external_review_id: `tf-${randomUUID()}`,
        author_name: parsed.data.authorName,
        rating: parsed.data.rating,
        title: parsed.data.title || null,
        body: parsed.data.body,
        traveler_type: parsed.data.travelerType || null,
        published_at: new Date().toISOString(),
        is_verified: false,
      })
      .select("*")
      .single();

    if (insertError || !inserted) {
      res.status(500).json({ ok: false, error: "Unable to save your review right now." });
      return;
    }

    res.status(201).json({
      ok: true,
      review: {
        id: inserted.id,
        sourcePlatform: inserted.source_platform,
        externalReviewId: inserted.external_review_id,
        authorName: inserted.author_name,
        authorAvatarUrl: inserted.author_avatar_url,
        rating: Number(inserted.rating),
        title: inserted.title,
        body: inserted.body,
        travelerType: inserted.traveler_type,
        publishedAt: inserted.published_at,
        sourceUrl: inserted.source_url,
        helpfulCount: Number(inserted.helpful_count || 0),
        isVerified: Boolean(inserted.is_verified),
      },
    });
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
