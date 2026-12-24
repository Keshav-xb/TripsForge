import { writeFile } from "node:fs/promises";
import { SAMPLE_ROUTES } from "../client/src/lib/routeData";
import { JOURNAL_STORIES } from "../client/src/lib/journalStories";

const origin = "https://www.tripsforge.com";
const staticPaths = [
  "/", "/explore", "/routes", "/guides", "/guides/udaipur-india",
  "/guides/rishikesh-india", "/guides/tokyo-japan", "/guides/paris-france",
  "/blog", ...JOURNAL_STORIES.map((story) => `/blog/${story.slug}`), "/about", "/pricing", "/contact", "/privacy", "/terms",
];
const routePaths = SAMPLE_ROUTES.map((route) => `/routes/${route.slug}`);
const paths = [...new Set([...staticPaths, ...routePaths])];
const urls = paths.map((path) => "  <url><loc>" + origin + (path === "/" ? "/" : path) + "</loc></url>").join("\n");
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "\n</urlset>\n";
await writeFile(new URL("../client/public/sitemap.xml", import.meta.url), xml, "utf8");
console.log(`Generated sitemap.xml with ${paths.length} canonical public URLs.`);