import { isAllowedAffiliateUrl } from "../../server/lib/hotelEngine/affiliateLinks.js";
import { checkRateLimit, getClientIp } from "../../server/lib/hotelEngine/rateLimit.js";
import { getHotelEngineAdminClient } from "../../server/lib/hotelEngine/supabaseAdmin.js";
import { readHeader, readQueryParam, type ApiRequest, type ApiResponse } from "../_http.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`affiliate:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    res.status(429).json({ ok: false, error: "Too many redirect requests" });
    return;
  }

  const targetUrl = readQueryParam(req, "url");
  const provider = (readQueryParam(req, "provider") || "unknown").slice(0, 40);

  if (!targetUrl || !isAllowedAffiliateUrl(targetUrl)) {
    res.status(403).json({
      ok: false,
      error: "Redirect host is not on the TripsForge partner allowlist",
    });
    return;
  }

  const hotelId = readQueryParam(req, "hotelId") || null;
  const checkIn = readQueryParam(req, "checkIn") || null;
  const checkOut = readQueryParam(req, "checkOut") || null;
  const guestsRaw = readQueryParam(req, "guests");
  const guests = guestsRaw ? Number(guestsRaw) : null;
  const roomName = readQueryParam(req, "roomName") || null;
  const quotedRaw = readQueryParam(req, "quotedTotal");
  const quotedTotal = quotedRaw ? Number(quotedRaw) : null;
  const currency = readQueryParam(req, "currency")?.slice(0, 3).toUpperCase() || null;

  const admin = getHotelEngineAdminClient();
  if (admin) {
    try {
      await admin.from("affiliate_clicks").insert({
        hotel_id: hotelId && /^[0-9a-f-]{36}$/i.test(hotelId) ? hotelId : null,
        provider,
        check_in: checkIn && /^\d{4}-\d{2}-\d{2}$/.test(checkIn) ? checkIn : null,
        check_out: checkOut && /^\d{4}-\d{2}-\d{2}$/.test(checkOut) ? checkOut : null,
        guests: guests && Number.isInteger(guests) && guests >= 1 && guests <= 16 ? guests : null,
        room_name: roomName ? roomName.slice(0, 200) : null,
        quoted_total: quotedTotal && Number.isFinite(quotedTotal) && quotedTotal > 0 ? quotedTotal : null,
        currency,
        destination_url: targetUrl,
        referrer: readHeader(req, "referer")?.slice(0, 500) || null,
        user_agent: readHeader(req, "user-agent")?.slice(0, 500) || null,
      });
    } catch {
      // Never block a valid user redirect if analytics logging fails
    }
  }

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Location", targetUrl);
  res.status(302).end();
}
