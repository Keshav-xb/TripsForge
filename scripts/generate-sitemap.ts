import { writeFile } from "node:fs/promises";
import { SAMPLE_ROUTES } from "../client/src/lib/routeData";
import { JOURNAL_STORIES } from "../client/src/lib/journalStories";

const origin = "https://www.tripsforge.com";
const introImages = [
  { loc: "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_000000008df49211b3458fb5f12e7162.jpg", title: "TripsForge trip planning experience", caption: "Connect destinations and travel legs into one multi-stop journey." },
  { loc: "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_00000000650492119beb968ad48d8092.jpg", title: "TripsForge destination discovery", caption: "Discover destinations and places worth connecting around the world." },
  { loc: "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_0000000090c092119b8cc05cada77dd5.jpg", title: "TripsForge curated journey ideas", caption: "Explore ready-made multi-stop journey ideas and shape your own route." },
  { loc: "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_00000000b4bc9211bc88e9c057f6eaf0.jpg", title: "TripsForge route library", caption: "Browse multi-stop travel routes with destinations and planning estimates." },
];
const staticPaths = [
  "/", "/explore", "/routes", "/guides", "/guides/udaipur-india",
  "/guides/rishikesh-india", "/guides/tokyo-japan", "/guides/paris-france",
  "/blog", ...JOURNAL_STORIES.map((story) => `/blog/${story.slug}`), "/about", "/pricing", "/contact", "/privacy", "/terms",
];
const routePaths = SAMPLE_ROUTES.map((route) => `/routes/${route.slug}`);
const paths = [...new Set([...staticPaths, ...routePaths])];
const urls = paths.map((path) => {
  const images = path === "/" ? introImages.map((image) =>
    "<image:image><image:loc>" + image.loc + "</image:loc><image:title>" + image.title + "</image:title><image:caption>" + image.caption + "</image:caption></image:image>"
  ).join("") : "";
  return "  <url><loc>" + origin + (path === "/" ? "/" : path) + "</loc>" + images + "</url>";
}).join("\n");
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + urls + "\n</urlset>\n";
await writeFile(new URL("../client/public/sitemap.xml", import.meta.url), xml, "utf8");
console.log(`Generated sitemap.xml with ${paths.length} canonical public URLs.`);