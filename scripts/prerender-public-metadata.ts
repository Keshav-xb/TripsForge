import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { SAMPLE_ROUTES } from "../client/src/lib/routeData";
import { JOURNAL_STORIES } from "../client/src/lib/journalStories";

const ORIGIN = "https://www.tripsforge.com";
const SOCIAL_IMAGE = "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/tripsforge-social-og-final.jpg";

type PublicPage = {
  path: string;
  title: string;
  description: string;
  schema?: Record<string, unknown>[];
  bodyHtml?: string;
  image?: string;
};

const pages: PublicPage[] = [
  {
    path: "/", title: "TripsForge",
    description: "Plan your next journey with TripsForge. Discover destinations, uncover inspiring places and create travel experiences shaped around you.",
    schema: [
      {
        "@type": "ImageObject",
        "@id": ORIGIN + "/#" + "trip-planning-experience",
        "name": "TripsForge trip planning experience",
        "caption": "Connect destinations and travel legs into one multi-stop journey.",
        "contentUrl": "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_000000008df49211b3458fb5f12e7162.jpg",
        "representativeOfPage": true
      },
      {
        "@type": "ImageObject",
        "@id": ORIGIN + "/#" + "destination-discovery",
        "name": "TripsForge destination discovery",
        "caption": "Discover destinations and places worth connecting around the world.",
        "contentUrl": "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_00000000650492119beb968ad48d8092.jpg",
        "representativeOfPage": true
      },
      {
        "@type": "ImageObject",
        "@id": ORIGIN + "/#" + "curated-journey-ideas",
        "name": "TripsForge curated journey ideas",
        "caption": "Explore ready-made multi-stop journey ideas and shape your own route.",
        "contentUrl": "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_0000000090c092119b8cc05cada77dd5.jpg",
        "representativeOfPage": true
      },
      {
        "@type": "ImageObject",
        "@id": ORIGIN + "/#" + "route-library",
        "name": "TripsForge route library",
        "caption": "Browse multi-stop travel routes with destinations and planning estimates.",
        "contentUrl": "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/file_00000000b4bc9211bc88e9c057f6eaf0.jpg",
        "representativeOfPage": true
      }
    ],
  },
  { path: "/explore", title: "Explore Destinations Worldwide | TripsForge", description: "Search cities, countries and landmarks around the world, see them on the map and start building a personalized travel itinerary." },
  { path: "/routes", title: "Worldwide Multi-Destination Travel Routes | TripsForge", description: "Explore curated multi-stop travel routes across continents. Compare destinations, trip length, travel styles and budget ranges before planning your itinerary." },
  { path: "/guides", title: "City Handbooks | TripsForge", description: "Detailed city handbooks for planning, arrival, local experiences and practical travel." },
  { path: "/blog", title: "Travel Planning Journal | TripsForge", description: "Practical travel planning notes from TripsForge on multi-stop routes, destination choices, realistic travel days and building more flexible itineraries." },
  { path: "/about", title: "About TripsForge | Thoughtful Multi-stop Travel Planning", description: "TripsForge helps travellers shape connected, realistic multi-stop journeys with transparent route and transport research." },
  { path: "/pricing", title: "Pricing | TripsForge", description: "TripsForge is free during early access. Preview capabilities being considered for a future Pro plan." },
  { path: "/contact", title: "Contact TripsForge", description: "Contact the TripsForge team with questions, feedback or product suggestions." },
  { path: "/privacy", title: "Privacy Policy | TripsForge", description: "How TripsForge handles account and trip information." },
  { path: "/terms", title: "Terms and Conditions | TripsForge", description: "Terms for using TripsForge travel planning." },
];


for (const story of JOURNAL_STORIES) {
  const title = story.title + " | TripsForge";
  const description = story.summary;
  const url = new URL("/blog/" + story.slug, ORIGIN).toString();
  const esc = escapeHtml;
  const sectionHtml = story.sections.map((section) =>
    "<section><h2>" + esc(section.heading) + "</h2><p>" + esc(section.body) + "</p>" +
    (section.bullets ? "<ul>" + section.bullets.map((item) => "<li>" + esc(item) + "</li>").join("") + "</ul>" : "") +
    (section.image ? '<figure><img src="' + esc(section.image) + '" alt="' + esc(section.imageAlt || section.heading) + '" loading="lazy"><figcaption>' + esc(section.imageAlt || section.heading) + "</figcaption></figure>" : "") +
    "</section>"
  ).join("");
  const comparisonHtml = story.comparison
    ? "<section><h2>At a glance</h2><div class=\"table-wrap\"><table><thead><tr>" +
      story.comparison.headers.map((h) => "<th>" + esc(h) + "</th>").join("") +
      "</tr></thead><tbody>" +
      story.comparison.rows.map((row) => "<tr>" + row.map((cell) => "<td>" + esc(cell) + "</td>").join("") + "</tr>").join("") +
      "</tbody></table></div><p class=\"note\">Indicative editorial reference values, not live fares or availability. Confirm current prices and timetables with operators.</p></section>"
    : "";
  const sources = story.sources ?? [];
  const sourcesHtml = sources.length
    ? '<section><h2>Official sources and current information</h2><p>Use these operator and destination sources to confirm timetables, fares and ticket conditions for your date.</p><ul>' +
      sources.map((source) => '<li><a href="' + esc(source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(source.label) + '</a></li>').join("") +
      "</ul></section>"
    : "";
  const relatedStory = story.relatedSlug ? JOURNAL_STORIES.find((item) => item.slug === story.relatedSlug) : undefined;
  const relatedHtml = relatedStory
    ? '<aside class="related"><p class="eyebrow">Continue the Japan route</p><h2>' + esc(relatedStory.title) + '</h2><p>' + esc(relatedStory.summary) + '</p><a href="/blog/' + esc(relatedStory.slug) + '">Read the next route guide →</a></aside>'
    : "";
  const bodyHtml =
    '<main class="journal-static"><nav aria-label="Breadcrumb"><a href="/">TripsForge</a> / <a href="/blog">Journal</a> / ' + esc(story.title) + "</nav>" +
    "<article><p class=\"eyebrow\">" + esc(story.category) + " · " + story.minutes + " min read</p>" +
    "<h1>" + esc(story.title) + "</h1><p class=\"lead\">" + esc(story.summary) + "</p>" +
    '<figure class="hero"><img src="' + esc(story.image) + '" alt="' + esc(story.imageAlt) + '"><figcaption>' + esc(story.imageAlt) + "</figcaption></figure>" +
    comparisonHtml + sectionHtml + sourcesHtml + relatedHtml +
    '<p class="note">Transport schedules, fares and ticket conditions can change. Confirm current details directly with the relevant operator before booking.</p>' +
    '<p><a href="/blog">All Journal articles</a> · <a href="/planner">Plan your next journey</a></p></article></main>' +
    "<style>.journal-static{max-width:900px;margin:0 auto;padding:28px 22px 72px;color:#123a35;font-family:Manrope,system-ui,sans-serif;line-height:1.75}.journal-static nav{font-size:13px;color:#71857e;margin-bottom:38px}.journal-static a{color:#123a35;text-underline-offset:4px}.journal-static .eyebrow{font-size:12px;text-transform:uppercase;letter-spacing:.16em;font-weight:800;color:#a84c1b}.journal-static h1{font-family:'DM Serif Display',Georgia,serif;font-size:clamp(38px,7vw,64px);line-height:1.04;letter-spacing:-.04em;margin:12px 0 18px}.journal-static .lead{font-size:20px;line-height:1.65;color:#526a62;max-width:760px}.journal-static figure{margin:28px 0 38px}.journal-static figure img{display:block;width:100%;height:auto;max-height:480px;aspect-ratio:16/9;object-fit:cover}.journal-static figcaption,.journal-static .note{font-size:13px;color:#71857e;margin-top:8px}.journal-static h2{font-family:'DM Serif Display',Georgia,serif;font-size:clamp(27px,4vw,36px);line-height:1.2;margin:48px 0 14px}.journal-static p,.journal-static li{font-size:16px;line-height:1.85;color:#365b53}.journal-static ul{padding-left:24px;margin:14px 0}.journal-static li{margin:7px 0}.journal-static .table-wrap{overflow-x:auto}.journal-static table{border-collapse:collapse;width:100%;min-width:620px;font-size:14px}.journal-static th,.journal-static td{padding:12px;text-align:left;vertical-align:top;border-bottom:1px solid #d8ded4}.journal-static th{background:#e9e6dc;color:#123a35}.journal-static .related{margin:42px 0;padding:22px;border-left:4px solid #b45d32;background:#e9e6dc}.journal-static .related h2{margin-top:8px}.journal-static .related a{font-weight:700}@media(max-width:600px){.journal-static{padding:24px 20px 56px}.journal-static .lead{font-size:18px}.journal-static h1{font-size:40px}.journal-static h2{font-size:28px}}</style>";
  pages.push({
    path: "/blog/" + story.slug, title, description, bodyHtml, image: story.image,
    schema: [{
      "@type": "Article", headline: story.title, description, image: [story.image],
      author: { "@type": "Organization", name: "TripsForge", url: ORIGIN },
      publisher: { "@id": ORIGIN + "/#organization" },
      datePublished: "2026-12-24", dateModified: "2026-12-24",
      mainEntityOfPage: { "@type": "WebPage", "@id": url }, url,
    }],
  });
}


const blogIndexPage = pages.find((page) => page.path === "/blog");
if (blogIndexPage) {
  blogIndexPage.bodyHtml =
    '<main class="journal-static"><p class="eyebrow">TripsForge Journal</p><h1>Plan the journey. Know before you go.</h1><p class="lead">Practical route guides and travel planning advice for building connected, realistic journeys.</p><section class="journal-list">' +
    JOURNAL_STORIES.map((story) =>
      '<article><a href="/blog/' + story.slug + '"><img src="' + escapeHtml(story.image) + '" alt="' + escapeHtml(story.imageAlt) + '" loading="lazy"><p class="eyebrow">' + escapeHtml(story.category) + ' · ' + story.minutes + ' min read</p><h2>' + escapeHtml(story.title) + '</h2><p>' + escapeHtml(story.summary) + '</p><span>Read article →</span></a></article>'
    ).join("") +
    '</section><p><a href="/planner">Plan your next journey</a></p></main>' +
    "<style>.journal-static{max-width:1100px;margin:0 auto;padding:42px 22px 72px;color:#123a35;font-family:Manrope,system-ui,sans-serif;line-height:1.7}.journal-static .eyebrow{font-size:12px;text-transform:uppercase;letter-spacing:.16em;font-weight:800;color:#71857e}.journal-static h1,.journal-static h2{font-family:'DM Serif Display',Georgia,serif;line-height:1.12;letter-spacing:-.035em}.journal-static h1{font-size:clamp(38px,7vw,64px);margin:12px 0}.journal-static .lead{font-size:20px;color:#526a62;max-width:700px}.journal-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:32px;margin:40px 0}.journal-list article img{width:100%;aspect-ratio:5/3;object-fit:cover}.journal-list article h2{font-size:28px;margin:10px 0}.journal-list article p{color:#526a62}.journal-list a{color:#123a35;text-decoration:none}.journal-list a span{display:inline-block;margin-top:14px;font-weight:700}.journal-static a{text-underline-offset:4px}@media(max-width:600px){.journal-static{padding:30px 20px 56px}.journal-static .lead{font-size:18px}}</style>";
  blogIndexPage.schema = [{
    "@type": "ItemList",
    name: "TripsForge Travel Journal",
    itemListElement: JOURNAL_STORIES.map((story, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: new URL("/blog/" + story.slug, ORIGIN).toString(),
      name: story.title,
    })),
  }];
}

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
  const isArticle = page.schema?.some((item) => item["@type"] === "Article") ?? false;
  const socialImage = page.image || SOCIAL_IMAGE;
  html = replaceMeta(html, "property", "og:type", isArticle ? "article" : "website");
  html = replaceMeta(html, "property", "og:url", canonical);
  html = replaceMeta(html, "property", "og:title", page.title);
  html = replaceMeta(html, "property", "og:description", page.description);
  html = replaceMeta(html, "property", "og:image", socialImage);
  html = replaceMeta(html, "name", "twitter:card", "summary_large_image");
  html = replaceMeta(html, "name", "twitter:url", canonical);
  html = replaceMeta(html, "name", "twitter:title", page.title);
  html = replaceMeta(html, "name", "twitter:description", page.description);
  html = replaceMeta(html, "name", "twitter:image", socialImage);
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
  html = html.replace("</head>", "    " + script + "\n  </head>");
  if (page.bodyHtml) html = html.replace('<div id="root"></div>', '<div id="root">' + page.bodyHtml + '</div>');
  return html;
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
