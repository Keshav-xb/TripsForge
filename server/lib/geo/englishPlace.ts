const USER_AGENT = "TripsForge/1.0 (+https://www.tripsforge.com; contact: contact@tripsforge.com)";

/** Detects non-Latin scripts such as Japanese, Chinese, Korean, Cyrillic, Arabic, or Thai. */
export function hasNonLatinScript(value?: string): boolean {
  if (!value) return false;
  return /[\u0400-\u04ff\u0590-\u06ff\u0900-\u0dff\u0e00-\u0e7f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/.test(value);
}

/** Rejects SVG placeholders, magnifying-glass icons, maps, flags, logos, and huge TIFFs. */
export function isValidPlacePhotoUrl(value?: string): boolean {
  if (!value?.trim()) return false;
  const decoded = (() => {
    try { return decodeURIComponent(value).toLowerCase(); }
    catch { return value.toLowerCase(); }
  })();
  if (/\.(svg|tif|tiff|pdf|ogv|webm|gif|ico)(\?|$|#)/i.test(decoded)) return false;
  const banned = /replace[_\s-]?this[_\s-]?image|no[_\s-]?image|no[_\s-]?photo|photo[_\s-]?requested|image[_\s-]?needed|question[_\s-]?book|commons-logo|wikimedia[_\s-]?logo|wiki[_\s-]?letter|flag[_\s-]?of[_\s-]|coat[_\s-]?of[_\s-]?arms|seal[_\s-]?of[_\s-]|location[_\s-]?map|map[_\s-]?of[_\s-]|locator|blank[_\s-]?map|placeholder|pictogram|magnifying|search[_\s-]?icon|disambig|ambox|emblem|insignia|crystal[_\s-]?clear|nuvola|gnome-|folder[_\s-]?hex|edit-clear|stub|symbol[_\s-]/i;
  if (banned.test(decoded)) return false;
  if (/^https?:\/\//i.test(value.trim())) return true;
  // Raw Wikimedia Commons filename check (when no scheme is present)
  return !/^(category|file):/i.test(decoded) && /\.(jpe?g|png|webp)$/i.test(decoded);
}

/** Junk, minor, commercial-chain, or lodging OSM kinds that do not belong in curated sightseeing lists. */
export const EXCLUDED_PLACE_KINDS =
  /^(hotel|hostel|guest_house|motel|apartment|camp_site|chalet|alpine_hut|boundary_stone|milestone|stone|wayside_shrine|wayside_cross|grave|tomb|charcoal_pile|telephone|school|kindergarten|university|college|office|post_box|bench|waste_basket|atm|parking|toilets|recycling|information|fitness_centre|sports_centre|pitch|fuel|bank|pharmacy|hospital|clinic|dentist|fire_station|police|parking_entrance|vending_machine|drinking_water|bicycle_parking|shelter|bus_stop|nightclub|stripclub|brothel|casino|convenience|supermarket|fast_food|bar|pub)$/i;

export function isExcludedPlaceKind(kind?: string, category?: string): boolean {
  if (category === "lodging") return true;
  if (!kind) return false;
  return EXCLUDED_PLACE_KINDS.test(kind.trim());
}

/** Filters out generic chain stores and lowercase Wikidata stub descriptions masquerading as titles. */
export function isJunkPlaceName(name?: string): boolean {
  const trimmed = (name ?? "").trim();
  if (!trimmed || trimmed.length < 2) return true;
  if (/^(starbucks|mcdonald'?s|kfc|subway|burger king|wendy'?s|pizza hut|domino'?s|7-?eleven|seven-?eleven|lawson|familymart|family mart|doutor|tully'?s|mos burger|yoshinoya|sukiya|matsuya|saizeriya|costco|walmart|dunkin'?|tim hortons|coffee bean|taco bell|popeyes|chipotle|panera)(\b|\s|$)/i.test(trimmed)) {
    return true;
  }
  if (/^(mountain|park|building|temple|shrine|monument|bridge|river|lake|street|district|station|school|museum|church|garden|island|castle)\s+in\s+/i.test(trimmed)) {
    return true;
  }
  return false;
}

/** Picks the cleanest English-first name from OSM tags. */
export function pickEnglishName(tags: Record<string, string | undefined>): string {
  const candidates = [
    tags["name:en"],
    tags["int_name"],
    tags["name:en-GB"],
    tags["official_name:en"],
    tags["short_name:en"],
    tags.official_name,
    tags.name,
  ];
  const latin = candidates.find(value => value?.trim() && !hasNonLatinScript(value));
  if (latin) return latin.trim();
  return candidates.find(value => value?.trim())?.trim() ?? "";
}

/** Picks the cleanest English-first address, omitting raw non-Latin-only fragments like 京都市. */
export function pickEnglishAddress(tags: Record<string, string | undefined>): string {
  const street = tags["addr:street:en"] ?? tags["addr:street"];
  const city = tags["addr:city:en"] ?? tags["addr:town:en"] ?? tags["addr:city"] ?? tags["addr:town"];
  const country = tags["addr:country:en"] ?? tags["addr:country"];
  return [street, city, country]
    .filter((part): part is string => Boolean(part?.trim() && !hasNonLatinScript(part)))
    .join(", ");
}

/**
 * Returns the original local-script name (e.g. "清水寺") ONLY when it exists
 * and differs from the English display name — used exclusively for "Show to driver".
 */
export function pickLocalName(tags: Record<string, string | undefined>, englishName: string): string {
  const raw = tags.name?.trim() || "";
  if (!raw) return "";
  if (raw.toLowerCase() === englishName.trim().toLowerCase()) return "";
  return hasNonLatinScript(raw) ? raw : "";
}

/**
 * Returns the original local-script address fragments ONLY when present and
 * containing non-Latin text — used exclusively for "Show to driver" cards.
 */
export function pickLocalAddress(tags: Record<string, string | undefined>): string {
  const parts = [
    tags["addr:full"],
    tags["addr:province"],
    tags["addr:city"],
    tags["addr:district"] ?? tags["addr:suburb"],
    tags["addr:street"],
    tags["addr:housenumber"],
  ]
    .map(part => part?.trim() ?? "")
    .filter(Boolean);
  if (parts.length === 0) return "";
  // Prefer addr:full if tagged in local script to keep natural address ordering (e.g. Japanese).
  const full = tags["addr:full"]?.trim() ?? "";
  if (full && hasNonLatinScript(full)) return full;
  const nonLatinParts = parts.filter(part => part !== full && hasNonLatinScript(part));
  return Array.from(new Set(nonLatinParts)).join(" ");
}

/** Picks English description before generic local-language description. */
export function pickEnglishDescription(tags: Record<string, string | undefined>): string {
  const en = tags["description:en"]?.trim();
  if (en && !hasNonLatinScript(en)) return en.slice(0, 900);
  const generic = tags.description?.trim();
  if (generic && !hasNonLatinScript(generic)) return generic.slice(0, 900);
  return "";
}

type WikidataEntity = {
  labels?: { en?: { value?: string } };
  descriptions?: { en?: { value?: string } };
  sitelinks?: { enwiki?: { title?: string } };
  claims?: { P18?: Array<{ mainsnak?: { datavalue?: { value?: string } } }> };
};

export type WikidataEnrichment = {
  label?: string;
  description?: string;
  enWikiTitle?: string;
  image?: string;
  wikipediaUrl?: string;
};

/** Batch-fetches English labels, descriptions, Commons photos, and enwiki links from Wikidata. */
export async function batchFetchWikidataEnrichment(ids: string[]): Promise<Map<string, WikidataEnrichment>> {
  const result = new Map<string, WikidataEnrichment>();
  const validIds = Array.from(
    new Set(ids.filter(id => Boolean(id && id.startsWith("Q") && /^[0-9]+$/.test(id.slice(1))))),
  ).slice(0, 50);
  if (!validIds.length) return result;

  try {
    const url = new URL("https://www.wikidata.org/w/api.php");
    url.search = new URLSearchParams({
      action: "wbgetentities",
      ids: validIds.join("|"),
      props: "labels|descriptions|claims|sitelinks",
      languages: "en",
      format: "json",
      origin: "*",
    }).toString();

    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: { accept: "application/json", "User-Agent": USER_AGENT },
    });
    if (!response.ok) return result;
    const payload = (await response.json()) as { entities?: Record<string, WikidataEntity> };
    const entities = payload.entities ?? {};

    for (const [id, entity] of Object.entries(entities)) {
      const enWikiTitle = entity.sitelinks?.enwiki?.title;
      const rawLabel = entity.labels?.en?.value?.trim();
      const label = rawLabel && !isJunkPlaceName(rawLabel) ? rawLabel : undefined;
      const commonsFile = entity.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
      const image =
        commonsFile && isValidPlacePhotoUrl(commonsFile)
          ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(commonsFile)}?width=720`
          : undefined;
      result.set(id, {
        label,
        description: entity.descriptions?.en?.value,
        enWikiTitle,
        image,
        wikipediaUrl: enWikiTitle
          ? `https://en.wikipedia.org/wiki/${encodeURIComponent(enWikiTitle.replaceAll(" ", "_"))}`
          : undefined,
      });
    }
  } catch {
    // Enrichment is best-effort.
  }

  return result;
}

/**
 * Fetches notable, English-titled, photographed landmarks near coordinates directly
 * from English Wikipedia Geosearch so global cities always surface real iconic sights.
 */
export async function fetchWikipediaGeosearchPlaces(input: {
  lat: number;
  lng: number;
  radiusMeters?: number;
  limit?: number;
}): Promise<
  Array<{
    id: string;
    name: string;
    category: string;
    kind: string;
    address: string;
    description: string;
    image: string;
    website: string;
    openingHours: string;
    wikipedia: string;
    wikidata: string;
    wikipediaUrl: string;
    location: { lat: number; lng: number };
    source: string;
    sourceUrl: string;
  }>
> {
  const radius = Math.min(10000, Math.max(1000, Math.round(input.radiusMeters ?? 8000)));
  const limit = Math.min(30, Math.max(5, input.limit ?? 24));

  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      generator: "geosearch",
      ggscoord: `${input.lat}|${input.lng}`,
      ggsradius: String(radius),
      ggslimit: String(limit),
      prop: "coordinates|pageimages|description|extracts|info",
      exintro: "1",
      explaintext: "1",
      exchars: "320",
      piprop: "thumbnail",
      pithumbsize: "720",
      inprop: "url",
      format: "json",
      origin: "*",
    }).toString();

    const response = await fetch(url, {
      signal: AbortSignal.timeout(5500),
      headers: { accept: "application/json", "User-Agent": USER_AGENT },
    });
    if (!response.ok) return [];
    const data = (await response.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title?: string;
            description?: string;
            extract?: string;
            thumbnail?: { source?: string };
            fullurl?: string;
            coordinates?: Array<{ lat: number; lon: number }>;
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages ?? {});
    return pages.flatMap(page => {
      const title = page.title?.trim() ?? "";
      const coord = page.coordinates?.[0];
      if (!title || !coord || isJunkPlaceName(title)) return [];

      const text = `${title} ${page.description ?? ""} ${page.extract ?? ""}`.toLowerCase();
      // Skip stations, wards, incidents, schools, people, companies, and generic districts.
      if (/\b(railway station|metro station|subway station|train station|high school|university|hospital|ward of |prefecture|murder|massacre|earthquake|bombing|company|corporation|bank|hotel|department store|consulate|embassy|election)\b/i.test(text)) {
        return [];
      }
      // Keep only genuine travel-worthy spots.
      const travelSignal = /\b(castle|palace|temple|shrine|cathedral|church|mosque|museum|gallery|park|garden|zoo|aquarium|tower|observatory|market|bazaar|monument|memorial|bridge|theatre|theater|hall|plaza|square|district|street|landmark|fort|ruins|beach|island|waterfall|lake|mountain|theme park|ferris wheel|arcade|shopping)\b/i;
      if (!travelSignal.test(text)) return [];

      const rawThumb = page.thumbnail?.source ?? "";
      const image = isValidPlacePhotoUrl(rawThumb) ? rawThumb : "";
      if (!image) return [];

      const category = /\b(market|bazaar|food|restaurant|cafe|bakery|arcade)\b/i.test(text)
        ? "food"
        : /\b(zoo|aquarium|theme park|ferris wheel|amusement)\b/i.test(text)
          ? "family"
          : /\b(park|garden|waterfall|lake|beach|mountain|island|botanical)\b/i.test(text)
            ? "nature"
            : /\b(castle|palace|temple|shrine|cathedral|church|mosque|fort|ruins|monument|memorial|heritage)\b/i.test(text)
              ? "heritage"
              : /\b(museum|gallery|theatre|theater|hall|library)\b/i.test(text)
                ? "culture"
                : "attraction";

      const kind = /\bcastle\b/i.test(text) ? "castle"
        : /\btemple\b/i.test(text) ? "temple"
        : /\bshrine\b/i.test(text) ? "shrine"
        : /\bmuseum\b/i.test(text) ? "museum"
        : /\bgallery\b/i.test(text) ? "gallery"
        : /\bgarden\b/i.test(text) ? "garden"
        : /\bpark\b/i.test(text) ? "park"
        : /\bmarket|bazaar\b/i.test(text) ? "marketplace"
        : /\baquarium\b/i.test(text) ? "aquarium"
        : /\bzoo\b/i.test(text) ? "zoo"
        : /\btower|observatory\b/i.test(text) ? "viewpoint"
        : /\btheatre|theater\b/i.test(text) ? "theatre"
        : /\bpalace\b/i.test(text) ? "palace"
        : "attraction";

      return [{
        id: `wiki:${page.pageid}`,
        name: title,
        category,
        kind,
        address: "",
        description: (page.extract || page.description || "").trim().slice(0, 600),
        image,
        website: "",
        openingHours: "",
        wikipedia: `en:${title.replaceAll(" ", "_")}`,
        wikidata: "",
        wikipediaUrl: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
        location: { lat: coord.lat, lng: coord.lon },
        source: "OpenStreetMap",
        sourceUrl: page.fullurl || "",
      }];
    });
  } catch {
    return [];
  }
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function classifyWikiPlace(text: string): { category: string; kind: string } {
  const category = /\b(market|bazaar|food|restaurant|cafe|bakery|arcade|street food)\b/i.test(text)
    ? "food"
    : /\b(zoo|aquarium|theme park|ferris wheel|amusement)\b/i.test(text)
      ? "family"
      : /\b(park|garden|waterfall|lake|beach|mountain|island|botanical|river|path|walk)\b/i.test(text)
        ? "nature"
        : /\b(castle|palace|temple|shrine|cathedral|church|mosque|fort|ruins|monument|memorial|heritage|villa)\b/i.test(text)
          ? "heritage"
          : /\b(museum|gallery|theatre|theater|hall|library|art)\b/i.test(text)
            ? "culture"
            : "attraction";

  const kind = /\bcastle\b/i.test(text) ? "castle"
    : /\btemple\b/i.test(text) ? "temple"
    : /\bshrine\b/i.test(text) ? "shrine"
    : /\bfort|fortress\b/i.test(text) ? "castle"
    : /\bmuseum\b/i.test(text) ? "museum"
    : /\bgallery\b/i.test(text) ? "gallery"
    : /\bgarden\b/i.test(text) ? "garden"
    : /\bpark\b/i.test(text) ? "park"
    : /\bmarket|bazaar\b/i.test(text) ? "marketplace"
    : /\baquarium\b/i.test(text) ? "aquarium"
    : /\bzoo\b/i.test(text) ? "zoo"
    : /\btower|observatory\b/i.test(text) ? "viewpoint"
    : /\btheatre|theater\b/i.test(text) ? "theatre"
    : /\bpalace|villa\b/i.test(text) ? "palace"
    : "attraction";

  return { category, kind };
}

/**
 * Fetches real trending/iconic English-named attractions for a city using
 * Wikipedia's curated tourist attraction categories ranked by 14-day pageviews.
 * Works fast (~250ms) and stays resilient when Overpass times out in dense cities.
 */
export async function fetchWikipediaTrendingPlaces(input: {
  city: string;
  lat: number;
  lng: number;
  limit?: number;
}): Promise<
  Array<{
    id: string;
    name: string;
    category: string;
    kind: string;
    address: string;
    description: string;
    image: string;
    website: string;
    openingHours: string;
    wikipedia: string;
    wikidata: string;
    wikipediaUrl: string;
    location: { lat: number; lng: number };
    source: string;
    sourceUrl: string;
    popularityViews?: number;
  }>
> {
  const cleanCity = input.city.split(",")[0]?.trim() ?? "";
  if (cleanCity.length < 2) return [];
  const citySlug = cleanCity.replace(/\s+/g, "_");
  const limit = Math.min(24, Math.max(4, input.limit ?? 16));
  const candidateCategories = [
    `Category:Tourist_attractions_in_${citySlug}`,
    `Category:Visitor_attractions_in_${citySlug}`,
    `Category:Landmarks_in_${citySlug}`,
  ];
  const hasOrigin = Number.isFinite(input.lat) && Number.isFinite(input.lng) && (input.lat !== 0 || input.lng !== 0);
  const skipPattern = /\b(cemetery|grave|tomb|murder|massacre|sliced noses|former radio|office complex|shopping mall|department store|station|list of|outline of|tourism in|prefecture|ward of|high school|university|hospital|consulate|embassy|airport|election|company|corporation|island group)\b/i;
  const iconicPattern = /\b(castle|palace|temple|shrine|fort|museum|tower|aquarium|zoo|market|bazaar|garden|park|cathedral|mosque|observatory|theme park|bridge|square|district|area|villa)\b/i;

  for (const cat of candidateCategories) {
    try {
      const url = new URL("https://en.wikipedia.org/w/api.php");
      url.search = new URLSearchParams({
        action: "query",
        generator: "categorymembers",
        gcmtitle: cat,
        gcmtype: "page",
        gcmlimit: "50",
        prop: "coordinates|pageimages|description|info|pageviews",
        pilimit: "50",
        pithumbsize: "720",
        pvipdays: "14",
        inprop: "url",
        format: "json",
        origin: "*",
      }).toString();

      const response = await fetch(url, {
        signal: AbortSignal.timeout(5000),
        headers: { accept: "application/json", "User-Agent": USER_AGENT },
      });
      if (!response.ok) continue;
      const data = (await response.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              pageid: number;
              title?: string;
              description?: string;
              thumbnail?: { source?: string };
              fullurl?: string;
              coordinates?: Array<{ lat: number; lon: number }>;
              pageviews?: Record<string, number | null>;
            }
          >;
        };
      };

      const pages = Object.values(data.query?.pages ?? {});
      const results = pages.flatMap(page => {
        const title = page.title?.trim() ?? "";
        const coord = page.coordinates?.[0];
        if (!title || !coord || isJunkPlaceName(title)) return [];
        const text = `${title} ${page.description ?? ""}`;
        if (skipPattern.test(text)) return [];
        if (hasOrigin && haversineKm({ lat: input.lat, lng: input.lng }, { lat: coord.lat, lng: coord.lon }) > 60) {
          return [];
        }
        const rawThumb = page.thumbnail?.source ?? "";
        const image = isValidPlacePhotoUrl(rawThumb) ? rawThumb : "";
        if (!image) return [];
        const views = Object.values(page.pageviews ?? {}).reduce<number>((sum, value) => sum + (value ?? 0), 0);
        const { category, kind } = classifyWikiPlace(text);
        const description = (page.description ?? "").trim();
        return [{
          id: `wiki:${page.pageid}`,
          name: title,
          category,
          kind,
          address: cleanCity,
          description: description ? description.charAt(0).toUpperCase() + description.slice(1) : "",
          image,
          website: "",
          openingHours: "",
          wikipedia: `en:${title.replaceAll(" ", "_")}`,
          wikidata: "",
          wikipediaUrl: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
          location: { lat: coord.lat, lng: coord.lon },
          source: "Wikimedia",
          sourceUrl: page.fullurl || "",
          popularityViews: views > 0 ? views : undefined,
          _rank:
            (views > 0 ? Math.log10(views) * 10 : 0) +
            (iconicPattern.test(text) ? 14 : 0) +
            (description ? 4 : 0),
        }];
      });

      if (results.length >= 3) {
        return results
          .sort((a, b) => b._rank - a._rank)
          .slice(0, limit)
          .map(({ _rank, ...place }) => place);
      }
    } catch {
      // Try next category candidate.
    }
  }

  return [];
}

/** Resolves a non-English Wikipedia tag (e.g. "ja:ロームシアター京都") to its official English Wikipedia title. */
export async function resolveEnglishWikipediaTitle(wikipediaTag: string): Promise<string | null> {
  const raw = wikipediaTag.trim();
  if (!raw) return null;
  const sep = raw.indexOf(":");
  const lang = sep > 0 ? raw.slice(0, sep).toLowerCase() : "en";
  const title = sep > 0 ? raw.slice(sep + 1) : raw;
  if (!title || !/^[a-z-]{2,12}$/i.test(lang)) return null;
  if (lang === "en") return title.replaceAll("_", " ");

  try {
    const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    url.search = new URLSearchParams({
      action: "query",
      prop: "langlinks",
      lllang: "en",
      titles: title.replaceAll("_", " "),
      format: "json",
      origin: "*",
    }).toString();
    const response = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      headers: { accept: "application/json", "User-Agent": USER_AGENT },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      query?: { pages?: Record<string, { langlinks?: Array<{ lang?: string; "*"?: string }> }> };
    };
    const pages = Object.values(data.query?.pages ?? {});
    const match = pages.find(p => p.langlinks?.length)?.langlinks?.[0]?.["*"];
    return match?.trim() || null;
  } catch {
    return null;
  }
}

async function fetchEnglishWikipediaSummary(title: string): Promise<{
  title?: string;
  subtitle?: string;
  description?: string;
  image?: string;
  wikipediaUrl?: string;
} | null> {
  try {
    const encoded = title.replaceAll(" ", "_").split("_").map(encodeURIComponent).join("_");
    const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`, {
      signal: AbortSignal.timeout(5000),
      headers: { accept: "application/json", "User-Agent": USER_AGENT },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      type?: string;
      title?: string;
      description?: string;
      extract?: string;
      originalimage?: { source?: string };
      thumbnail?: { source?: string };
      content_urls?: { desktop?: { page?: string } };
    };
    if (data.type === "disambiguation") return null;
    const thumb = isValidPlacePhotoUrl(data.thumbnail?.source) ? data.thumbnail!.source! : "";
    const orig = isValidPlacePhotoUrl(data.originalimage?.source) ? data.originalimage!.source! : "";
    const image = thumb || orig;
    if (!data.extract && !image) return null;
    return {
      title: data.title,
      subtitle: data.description,
      description: data.extract,
      image,
      wikipediaUrl: data.content_urls?.desktop?.page || "",
    };
  } catch {
    return null;
  }
}

export type PlaceDetailResult = {
  title: string;
  subtitle: string;
  description: string;
  image: string;
  wikipediaUrl: string;
  matched: boolean;
};

/**
 * Fetches rich English details for any discovered place on demand.
 * Bridges Wikidata IDs and non-English Wikipedia tags (e.g. ja:...) to English Wikipedia.
 */
export async function fetchEnglishPlaceDetails(input: {
  name: string;
  wikipedia?: string;
  wikidata?: string;
  destination?: string;
}): Promise<PlaceDetailResult> {
  let enTitle: string | null = null;
  let wdLabel = "";
  let wdDesc = "";
  let wdImage = "";
  let wdUrl = "";

  if (input.wikidata) {
    const wd = (await batchFetchWikidataEnrichment([input.wikidata])).get(input.wikidata);
    if (wd) {
      wdLabel = wd.label ?? "";
      wdDesc = wd.description ?? "";
      wdImage = wd.image ?? "";
      wdUrl = wd.wikipediaUrl ?? "";
      if (wd.enWikiTitle) enTitle = wd.enWikiTitle;
    }
  }

  if (!enTitle && input.wikipedia) {
    enTitle = await resolveEnglishWikipediaTitle(input.wikipedia);
  }

  if (enTitle) {
    const summary = await fetchEnglishWikipediaSummary(enTitle);
    if (summary) {
      return {
        title: summary.title || wdLabel || enTitle,
        subtitle: summary.subtitle || wdDesc,
        description: summary.description || wdDesc,
        image: summary.image || wdImage,
        wikipediaUrl: summary.wikipediaUrl || wdUrl,
        matched: true,
      };
    }
  }

  const queryText = wdLabel || (!hasNonLatinScript(input.name) ? input.name : "");
  const city = input.destination?.split(",")[0]?.trim() ?? "";
  if (queryText) {
    try {
      const searchUrl = new URL("https://en.wikipedia.org/w/api.php");
      searchUrl.search = new URLSearchParams({
        action: "query",
        generator: "search",
        gsrsearch: city && !queryText.toLowerCase().includes(city.toLowerCase()) ? `${queryText} ${city}` : queryText,
        gsrnamespace: "0",
        gsrlimit: "3",
        prop: "extracts|pageimages|info|description",
        exintro: "1",
        explaintext: "1",
        piprop: "thumbnail",
        pithumbsize: "720",
        inprop: "url",
        format: "json",
        origin: "*",
      }).toString();

      const response = await fetch(searchUrl, {
        signal: AbortSignal.timeout(5000),
        headers: { accept: "application/json", "User-Agent": USER_AGENT },
      });
      if (response.ok) {
        const data = (await response.json()) as {
          query?: {
            pages?: Record<
              string,
              {
                title?: string;
                extract?: string;
                description?: string;
                thumbnail?: { source?: string };
                fullurl?: string;
              }
            >;
          };
        };
        const normalize = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
        const target = normalize(queryText);
        const targetTokens = target.split(" ").filter(t => t.length >= 2);
        const match = Object.values(data.query?.pages ?? {}).find(page => {
          if (!page.title || !page.extract) return false;
          const pNorm = normalize(page.title);
          if (pNorm === target || pNorm.includes(target) || target.includes(pNorm)) return true;
          const pTokens = pNorm.split(" ").filter(Boolean);
          const overlap = targetTokens.filter(t => pTokens.includes(t)).length;
          return targetTokens.length >= 2 && overlap / targetTokens.length >= 0.65;
        });
        if (match?.title && match.extract) {
          const thumb = isValidPlacePhotoUrl(match.thumbnail?.source) ? match.thumbnail!.source! : "";
          return {
            title: match.title,
            subtitle: match.description || wdDesc,
            description: match.extract.slice(0, 1400),
            image: thumb || wdImage,
            wikipediaUrl: match.fullurl || wdUrl,
            matched: true,
          };
        }
      }
    } catch {
      // Best-effort search fallback.
    }
  }

  return {
    title: wdLabel || input.name,
    subtitle: wdDesc,
    description: wdDesc,
    image: wdImage,
    wikipediaUrl: wdUrl,
    matched: Boolean(wdLabel || wdDesc || wdImage),
  };
}
