const USER_AGENT = "TripsForge/1.0 (+https://www.tripsforge.com; contact: contact@tripsforge.com)";

/** Detects non-Latin scripts such as Japanese, Chinese, Korean, Cyrillic, Arabic, or Thai. */
export function hasNonLatinScript(value?: string): boolean {
  if (!value) return false;
  return /[\u0400-\u04ff\u0590-\u06ff\u0900-\u0dff\u0e00-\u0e7f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/.test(value);
}

/** Junk or lodging OSM kinds that must never appear inside sightseeing/culture/attraction lists. */
export const EXCLUDED_PLACE_KINDS =
  /^(hotel|hostel|guest_house|motel|apartment|camp_site|chalet|alpine_hut|boundary_stone|telephone|school|kindergarten|university|college|office|post_box|bench|waste_basket|atm|parking|toilets|recycling|information|fitness_centre|sports_centre|pitch|fuel|bank|pharmacy|hospital|clinic|dentist|fire_station|police|parking_entrance|vending_machine|drinking_water|bicycle_parking|shelter|bus_stop)$/i;

export function isExcludedPlaceKind(kind?: string, category?: string): boolean {
  if (category === "lodging") return true;
  if (!kind) return false;
  return EXCLUDED_PLACE_KINDS.test(kind.trim());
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
      const commonsFile = entity.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
      result.set(id, {
        label: entity.labels?.en?.value,
        description: entity.descriptions?.en?.value,
        enWikiTitle,
        image: commonsFile
          ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(commonsFile)}?width=960`
          : undefined,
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
    if (!data.extract && !data.thumbnail?.source && !data.originalimage?.source) return null;
    return {
      title: data.title,
      subtitle: data.description,
      description: data.extract,
      image: data.thumbnail?.source || data.originalimage?.source || "",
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

  // Fallback: targeted English Wikipedia search using place name (+ city context if helpful).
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
        pithumbsize: "960",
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
          return {
            title: match.title,
            subtitle: match.description || wdDesc,
            description: match.extract.slice(0, 1400),
            image: match.thumbnail?.source || wdImage,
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
