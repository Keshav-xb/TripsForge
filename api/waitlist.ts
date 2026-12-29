import { checkRateLimit, getClientIp } from "../server/lib/hotelEngine/rateLimit.js";
import { WaitlistPayloadSchema } from "../server/lib/hotelEngine/schemas.js";
import { getHotelEnginePublicClient } from "../server/lib/hotelEngine/supabaseAdmin.js";
import { parseJsonBody, type ApiRequest, type ApiResponse } from "./_http.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`waitlist:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    res.status(429).json({ ok: false, error: "Too many submissions. Please try again shortly." });
    return;
  }

  const parsed = WaitlistPayloadSchema.safeParse(parseJsonBody(req));
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: "Please enter a valid email address.",
    });
    return;
  }

  const supabase = getHotelEnginePublicClient();
  if (!supabase) {
    res.status(503).json({ ok: false, error: "Database connection unavailable" });
    return;
  }

  const { error } = await supabase.from("checkout_waitlist").upsert(
    {
      hotel_id: parsed.data.hotelId,
      email: parsed.data.email.toLowerCase(),
      check_in: parsed.data.checkIn ?? null,
      check_out: parsed.data.checkOut ?? null,
      guests: parsed.data.guests ?? null,
    },
    { onConflict: "email,hotel_id", ignoreDuplicates: true }
  );

  if (error) {
    res.status(500).json({ ok: false, error: "Unable to save waitlist signup right now." });
    return;
  }

  res.status(200).json({ ok: true });
}
