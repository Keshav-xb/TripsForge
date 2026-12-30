import type { ApiRequest, ApiResponse } from "./_http.js";

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    ok: true,
    providers: {
      nuitee: Boolean(
        process.env.NUITEE_API_KEY?.trim() || process.env.NUTIEE_API_KEY?.trim()
      ),
      travelpayouts: Boolean(process.env.TRAVELPAYOUTS_TOKEN?.trim()),
      travelpayoutsMarker: Boolean(process.env.TRAVELPAYOUTS_MARKER?.trim()),
      firecrawlOptional: Boolean(process.env.FIRECRAWL_API_KEY?.trim()),
    },
  });
}
