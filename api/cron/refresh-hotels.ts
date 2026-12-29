import { getVerifiedHotelBundle } from "../../server/lib/hotelEngine/hotelAggregator.js";
import { getHotelEngineAdminClient } from "../../server/lib/hotelEngine/supabaseAdmin.js";
import { readHeader, type ApiRequest, type ApiResponse } from "../_http.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const secret = process.env.CRON_SECRET?.trim();
  const authHeader = readHeader(req, "authorization")?.trim();
  if (!secret || authHeader !== `Bearer ${secret}`) {
    res.status(401).json({ ok: false, error: "Unauthorized" });
    return;
  }

  const admin = getHotelEngineAdminClient();
  if (!admin) {
    res.status(503).json({ ok: false, error: "Supabase service role not configured" });
    return;
  }

  const { data: hotels, error } = await admin
    .from("hotels")
    .select("slug")
    .order("metadata_fetched_at", { ascending: true, nullsFirst: true })
    .limit(20);

  if (error) {
    res.status(500).json({ ok: false, error: error.message });
    return;
  }

  const refreshed: string[] = [];
  const failed: Array<{ slug: string; error: string }> = [];

  for (const row of hotels || []) {
    const slug = String(row.slug);
    try {
      await getVerifiedHotelBundle({ slug, forceRefresh: true });
      refreshed.push(slug);
    } catch (err) {
      failed.push({
        slug,
        error: err instanceof Error ? err.message : "Refresh failed",
      });
    }
  }

  res.status(200).json({
    ok: true,
    refreshedCount: refreshed.length,
    failedCount: failed.length,
    refreshed,
    failed,
  });
}
