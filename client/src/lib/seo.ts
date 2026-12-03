type PageSEO = {
  title: string;
  description: string;
  path: string;
  indexable?: boolean;
};

const SITE_ORIGIN = "https://www.tripsforge.com";
const WEBSITE_ID = `${SITE_ORIGIN}/#website`;
const ORGANIZATION_ID = `${SITE_ORIGIN}/#organization`;
const PAGE_SCHEMA_ID = "tripsforge-page-jsonld";

function upsertMeta(attribute: "name" | "property", key: string, content: string) {
  let element = document.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

function humanizeSegment(segment: string) {
  return decodeURIComponent(segment)
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getBreadcrumbItems(path: string, title: string) {
  const segments = path.split("/").filter(Boolean);
  const items: Array<{ "@type": "ListItem"; position: number; name: string; item: string }> = [
    { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
  ];

  let currentPath = "";
  segments.forEach((segment, index) => {
    currentPath += `/${segment}`;
    const isLast = index === segments.length - 1;
    let name = humanizeSegment(segment);

    if (segment === "routes") name = "Routes";
    if (segment === "explore") name = "Explore";
    if (isLast) {
      name = title
        .replace(/\s*\|\s*TripsForge\s*$/i, "")
        .replace(/\s+Itinerary\s*$/i, "");
    }

    items.push({
      "@type": "ListItem",
      position: items.length + 1,
      name,
      item: new URL(currentPath, SITE_ORIGIN).toString(),
    });
  });

  return items;
}

function upsertPageStructuredData(title: string, description: string, path: string, canonicalUrl: string, indexable: boolean) {
  let script = document.getElementById(PAGE_SCHEMA_ID) as HTMLScriptElement | null;
  if (!indexable) {
    script?.remove();
    return;
  }

  if (!script) {
    script = document.createElement("script");
    script.id = PAGE_SCHEMA_ID;
    script.type = "application/ld+json";
    document.head.appendChild(script);
  }

  const breadcrumbItems = getBreadcrumbItems(path, title);
  const breadcrumbId = `${canonicalUrl}#breadcrumb`;
  const webpage: Record<string, unknown> = {
    "@type": "WebPage",
    "@id": `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: title,
    description,
    isPartOf: { "@id": WEBSITE_ID },
    publisher: { "@id": ORGANIZATION_ID },
  };
  const graph: Record<string, unknown>[] = [webpage];

  if (breadcrumbItems.length > 1) {
    webpage.breadcrumb = { "@id": breadcrumbId };
    graph.push({
      "@type": "BreadcrumbList",
      "@id": breadcrumbId,
      itemListElement: breadcrumbItems,
    });
  }

  if (path.startsWith("/routes/")) {
    const tripName = title
      .replace(/\s*\|\s*TripsForge\s*$/i, "")
      .replace(/\s+Itinerary\s*$/i, "");
    graph.push({
      "@type": "TouristTrip",
      "@id": `${canonicalUrl}#trip`,
      name: tripName,
      description,
      url: canonicalUrl,
    });
  }

  script.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

export function setPageSEO({ title, description, path, indexable = true }: PageSEO) {
  const canonicalUrl = new URL(path, SITE_ORIGIN).toString();

  document.title = title;
  upsertMeta("name", "description", description);
  upsertMeta("property", "og:title", title);
  upsertMeta("property", "og:description", description);
  upsertMeta("property", "og:url", canonicalUrl);
  upsertMeta("property", "og:type", "website");
  upsertMeta("name", "twitter:title", title);
  upsertMeta("name", "twitter:description", description);
  upsertMeta("name", "twitter:url", canonicalUrl);
  upsertMeta("name", "robots", indexable ? "index, follow" : "noindex, follow");

  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;

  upsertPageStructuredData(title, description, path, canonicalUrl, indexable);
}

/**
 * Prevent personal, account, planning and operational screens from being indexed.
 * Keep these pages crawlable so search engines can see the noindex directive.
 */
export function setPageNoIndex(path: string) {
  upsertMeta("name", "robots", "noindex, nofollow");
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonical) canonical.href = new URL(path, SITE_ORIGIN).toString();
  document.getElementById(PAGE_SCHEMA_ID)?.remove();
}
