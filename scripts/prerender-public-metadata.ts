import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { SAMPLE_ROUTES } from "../client/src/lib/routeData";

const ORIGIN = "https://www.tripsforge.com";
const SOCIAL_IMAGE = "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/tripsforge-social-og-final.jpg";

type PublicPage = {
  path: string;
  title: string;
  description: string;
  schema?: Record<string, unknown>[];
};

const pages: PublicPage[] = [
  { path: "/", title: "TripsForge | Global Trip Planning & Travel Routes", description: "Plan multi-stop journeys with TripsForge. Explore destinations and curated routes, compare ways to travel, and shape an itinerary around your time, interests and budget." },
  { path: "/explore", title: "Explore Destinations Worldwide | TripsForge", description: "Search cities, countries and landmarks around the world, see them on the map and start building a personalized travel itinerary." },
  { path: "/routes", title: "Worldwide Multi-Destination Travel Routes | TripsForge", description: "Explore curated multi-stop travel routes across continents. Compare destinations, trip length, travel styles and budget ranges before planning your itinerary." },
  { path: "/guides", title: "City Travel Guides | TripsForge", description: "Detailed city handbooks for planning, arrival, local experiences and practical travel." },
  { path: "/blog", title: "Travel Planning Journal | TripsForge", description: "Practical travel planning notes from TripsForge on multi-stop routes, destination choices, realistic travel days and building more flexible itineraries." },
  { path: "/about", title: "About TripsForge | Thoughtful Multi-stop Travel Planning", description: "TripsForge helps travellers shape connected, realistic multi-stop journeys with transparent route and transport research." },
  { path: "/pricing", title: "Pricing | TripsForge", description: "TripsForge is free during early access. Preview capabilities being considered for a future Pro plan." },
  { path: "/contact", title: "Contact TripsForge", description: "Contact the TripsForge team with questions, feedback or product suggestions." },
  { path: "/privacy", title: "Privacy Policy | TripsForge", description: "How TripsForge handles account and trip information." },
  { path: "/terms", title: "Terms and Conditions | TripsForge", description: "Terms for using TripsForge travel planning." },
];

const handbooks = [
  { slug: "udaipur-india", city: "Udaipur", country: "India", region: "Rajasthan", summary: "A practical starting point for exploring Udaipur’s lakeside setting, historic quarters and palace architecture at an unhurried pace.", lat: 24.5854, lng: 73.7125 },
  { slug: "rishikesh-india", city: "Rishikesh", country: "India", region: "Uttarakhand", summary: "A planning handbook for the Ganges riverfront, bridge crossings, foothill scenery and outdoor experiences around Rishikesh.", lat: 30.0869, lng: 78.2676 },
  { slug: "tokyo-japan", city: "Tokyo", country: "Japan", region: "Kanto", summary: "A city-planning starting point for neighbourhoods, rail connections, food districts and a first-time visit to Tokyo.", lat: 35.6762, lng: 139.6503 },
  { slug: "paris-france", city: "Paris", country: "France", region: "Île-de-France", summary: "A practical city handbook for arranging Paris neighbourhoods, museums, river walks and public transport into a connected visit.", lat: 48.8566, lng: 2.3522 },
];

for (const route of SAMPLE_ROUTES) {
  const title = route.name + " Itinerary | TripsForge";
  const description = "Plan a " + route.durationDays + "-day itinerary through " + route.country + ", from " + route.startDestination + " to " + route.endDestination + ". Explore the route with TripsForge.";
  const url = new URL("/routes/" + route.slug, ORIGIN).toString();
  pages.push({
    path: "/routes/" + route.slug,
    title,
    description,
    schema: [{
      "@type": "TouristTrip",
      "@id": url + "#trip",
      name: route.name,
      description,
      url,
    }],
  });
}

for (const guide of handbooks) {
  const title = guide.city + " Travel Handbook | TripsForge";
  const description = guide.summary + " Practical travel planning notes for " + guide.city + ", " + guide.country + ".";
  const url = new URL("/guides/" + guide.slug, ORIGIN).toString();
  pages.push({
    path: "/guides/" + guide.slug,
    title,
    description,
    schema: [{
      "@type": "TouristDestination",
      name: guide.city,
      description,
      url,
      touristType: ["Cultural tourism", "Independent travel"],
      geo: { "@type": "GeoCoordinates", latitude: guide.lat, longitude: guide.lng },
      containedInPlace: { "@type": "AdministrativeArea", name: guide.region + ", " + guide.country },
    }],
  });
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function replaceMeta(html: string, attribute: "name" | "property", key: string, value: string) {
  const attributePattern = attribute === "name"
    ? /\bname\s*=\s*"([^"]+)"/i
    : /\bproperty\s*=\s*"([^"]+)"/i;
  const tag = "<meta " + attribute + "=\"" + key + "\" content=\"" + escapeHtml(value) + "\" />";

  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const existingKey = match[0].match(attributePattern)?.[1];
    if (existingKey === key && match.index !== undefined) {
      return html.slice(0, match.index) + tag + html.slice(match.index + match[0].length);
    }
  }

  return html.replace("</head>", "    " + tag + "\n  </head>");
}

function renderPage(template: string, page: PublicPage) {
  const canonical = new URL(page.path, ORIGIN).toString();
  let html = template.replace(new RegExp("<title>[\\s\\S]*?</title>", "i"), "<title>" + escapeHtml(page.title) + "</title>");
  html = replaceMeta(html, "name", "description", page.description);
  html = replaceMeta(html, "property", "og:site_name", "TripsForge");
  html = replaceMeta(html, "property", "og:type", "website");
  html = replaceMeta(html, "property", "og:url", canonical);
  html = replaceMeta(html, "property", "og:title", page.title);
  html = replaceMeta(html, "property", "og:description", page.description);
  html = replaceMeta(html, "property", "og:image", SOCIAL_IMAGE);
  html = replaceMeta(html, "name", "twitter:card", "summary_large_image");
  html = replaceMeta(html, "name", "twitter:url", canonical);
  html = replaceMeta(html, "name", "twitter:title", page.title);
  html = replaceMeta(html, "name", "twitter:description", page.description);
  html = replaceMeta(html, "name", "twitter:image", SOCIAL_IMAGE);
  html = html.replace(new RegExp('<link\\s+rel="canonical"[^>]*>', "i"), '<link rel="canonical" href="' + canonical + '" />');

  const segments = page.path.split("/").filter(Boolean);
  const schemaGraph: Record<string, unknown>[] = [{
    "@type": "WebPage",
    "@id": canonical + "#webpage",
    url: canonical,
    name: page.title,
    description: page.description,
    isPartOf: { "@id": ORIGIN + "/#website" },
    publisher: { "@id": ORIGIN + "/#organization" },
  }];
  if (segments.length) {
    const items = [{ "@type": "ListItem", position: 1, name: "Home", item: ORIGIN + "/" }];
    segments.forEach((segment, index) => {
      const name = index === segments.length - 1
        ? page.title.replace(" | TripsForge", "").replace(" Itinerary", "")
        : segment.replace(/-/g, " ").replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());
      items.push({
        "@type": "ListItem",
        position: index + 2,
        name,
        item: new URL("/" + segments.slice(0, index + 1).join("/"), ORIGIN).toString(),
      });
    });
    schemaGraph[0].breadcrumb = { "@id": canonical + "#breadcrumb" };
    schemaGraph.push({ "@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", itemListElement: items });
  }
  if (page.schema) schemaGraph.push(...page.schema);

  const jsonLd = JSON.stringify({ "@context": "https://schema.org", "@graph": schemaGraph }).replace(/</g, "\\u003c");
  const script = '<script type="application/ld+json">' + jsonLd + "</script>";
  return html.replace("</head>", "    " + script + "\n  </head>");
}

const outputRoot = path.resolve("dist/public");
const template = await readFile(path.join(outputRoot, "index.html"), "utf8");
const seen = new Set<string>();

for (const page of pages) {
  if (seen.has(page.path)) throw new Error("Duplicate public SEO path: " + page.path);
  seen.add(page.path);
  const destination = path.join(outputRoot, page.path.slice(1), "index.html");
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, renderPage(template, page), "utf8");
}

const sitemap = await readFile(path.join(outputRoot, "sitemap.xml"), "utf8");
for (const page of pages) {
  if (!sitemap.includes("<loc>" + new URL(page.path, ORIGIN).toString() + "</loc>")) {
    throw new Error("Public SEO page is missing from sitemap.xml: " + page.path);
  }
}
console.log("Generated " + pages.length + " public HTML entry points with route-specific metadata and JSON-LD.");
