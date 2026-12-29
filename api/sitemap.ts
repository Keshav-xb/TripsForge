import { getHotelEnginePublicClient } from "../server/lib/hotelEngine/supabaseAdmin.js";
import type { ApiRequest, ApiResponse } from "./_http.js";

const STATIC_PATHS = [
  "/",
  "/explore",
  "/guides",
  "/routes",
  "/blog",
  "/hotels",
  "/about",
  "/pricing",
  "/contact",
  "/privacy",
  "/terms",
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).send("Method not allowed");
    return;
  }

  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.VITE_APP_URL ||
    "https://www.tripsforge.com"
  ).replace(/\/$/, "");

  const urls: Array<{ loc: string; lastmod?: string; changefreq: string; priority: string }> =
    STATIC_PATHS.map((path) => ({
      loc: `${baseUrl}${path}`,
      changefreq: path === "/" ? "daily" : "weekly",
      priority: path === "/" ? "1.0" : "0.7",
    }));

  const supabase = getHotelEnginePublicClient();
  if (supabase) {
    try {
      const { data: hotels } = await supabase
        .from("hotels")
        .select("slug, updated_at")
        .order("updated_at", { ascending: false })
        .limit(1000);

      for (const h of hotels || []) {
        if (!h.slug) continue;
        urls.push({
          loc: `${baseUrl}/hotels/${encodeURIComponent(String(h.slug))}`,
          lastmod: typeof h.updated_at === "string" ? h.updated_at.slice(0, 10) : undefined,
          changefreq: "daily",
          priority: "0.8",
        });
      }
    } catch {
      // Keep static entries valid if Supabase is temporarily unreachable
    }
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((u) => {
      const lastmod = u.lastmod ? `<lastmod>${escapeXml(u.lastmod)}</lastmod>` : "";
      return `  <url><loc>${escapeXml(u.loc)}</loc>${lastmod}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`;
    }),
    "</urlset>",
  ].join("\n");

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(xml);
}
