import { checkRateLimit, getClientIp } from "../../server/lib/hotelEngine/rateLimit.js";
import { AdminHotelUpsertSchema } from "../../server/lib/hotelEngine/schemas.js";
import { getHotelEngineAdminClient } from "../../server/lib/hotelEngine/supabaseAdmin.js";
import { parseJsonBody, readHeader, type ApiRequest, type ApiResponse } from "../_http.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const configuredKey = process.env.ADMIN_API_KEY?.trim();
  const providedKey = readHeader(req, "x-admin-key")?.trim();
  if (!configuredKey || !providedKey || providedKey !== configuredKey) {
    res.status(401).json({ ok: false, error: "Unauthorized" });
    return;
  }

  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`admin-hotels:${ip}`, 30, 60_000);
  if (!limit.allowed) {
    res.status(429).json({ ok: false, error: "Rate limit exceeded" });
    return;
  }

  const parsed = AdminHotelUpsertSchema.safeParse(parseJsonBody(req));
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: "Invalid hotel payload",
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
    return;
  }

  const admin = getHotelEngineAdminClient();
  if (!admin) {
    res.status(503).json({ ok: false, error: "Supabase service role is not configured" });
    return;
  }

  const { data, error } = await admin
    .from("hotels")
    .upsert(parsed.data, { onConflict: "slug" })
    .select("*")
    .single();

  if (error) {
    res.status(500).json({ ok: false, error: error.message });
    return;
  }

  res.status(200).json({ ok: true, hotel: data });
}
