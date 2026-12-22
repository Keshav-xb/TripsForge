/**
 * Resolve authentic destination photography from Wikimedia Commons.
 * Results are cached in-process and deduplicated while requests are in flight.
 * The Commons API supplies image URLs and licensing/attribution metadata.
 */
export type DestinationImage = {
  url: string;
  source: "Wikimedia Commons";
  sourceUrl: string;
  attribution: string;
  license: string;
  retrievedAt: string;
};

type CommonsFile = {
  title?: string;
  imageinfo?: Array<{
    thumburl?: string;
    url?: string;
    descriptionurl?: string;
    width?: number;
    height?: number;
    extmetadata?: Record<string, { value?: string }>;
  }>;
};

const cache = new Map<string, { expiresAt: number; value: DestinationImage | null }>();
const pending = new Map<string, Promise<DestinationImage | null>>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE = 500;

function cleanHtml(value: string | undefined): string {
  // Keep entity references encoded. Decoding &amp; to & can create a new
  // entity sequence that a later consumer decodes a second time (CodeQL alert).
  return (value ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ").trim();
}

function candidateScore(file: CommonsFile, destination: string): number {
  const title = (file.title ?? "").toLowerCase();
  const terms = destination.toLowerCase().split(/[\s,]+/).filter(term => term.length > 2 && !["france","united","states","kingdom","republic"].includes(term));
  let score = terms.reduce((total, term) => total + (title.includes(term) ? 5 : 0), 0);
  if (/skyline|cityscape|panorama|city view|aerial view|landscape|street|historic centre|old town|landmark/.test(title)) score += 4;
  if (/map|logo|flag|coat of arms|icon|diagram|locator|route/.test(title)) score -= 30;
  if (/interior|museum exhibit|food|portrait/.test(title)) score -= 5;
  const info = file.imageinfo?.[0];
  if ((info?.width ?? 0) < 600 || (info?.height ?? 0) < 350) score -= 8;
  return score;
}

export async function resolveDestinationImage(destination: string): Promise<DestinationImage | null> {
  const query = destination.trim().replace(/\s+/g, " ");
  if (query.length < 2 || query.length > 160) return null;
  const key = query.toLowerCase();
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const existing = pending.get(key);
  if (existing) return existing;

  const request = (async () => {
    const url = new URL("https://commons.wikimedia.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: query.split(",")[0].trim(),
      gsrnamespace: "6",
      gsrlimit: "50",
      prop: "imageinfo",
      iiprop: "url|extmetadata|size|mime",
      iiurlwidth: "1600",
      format: "json",
      origin: "*",
    }).toString();
    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        "User-Agent": "TripsForge/1.0 (https://www.tripsforge.com; contact: contact@tripsforge.com)",
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error("COMMONS_IMAGE_SEARCH_HTTP_" + response.status);
    const payload = await response.json() as { query?: { pages?: Record<string, CommonsFile> } };
    const files = Object.values(payload.query?.pages ?? [])
      .filter(file => { const info = file.imageinfo?.[0]; return Boolean((info?.thumburl || info?.url) && (info?.mime?.startsWith("image/") ?? true)); })
      .sort((a, b) => candidateScore(b, query) - candidateScore(a, query));
    const selected = files[0];
    const info = selected?.imageinfo?.[0];
    const imageUrl = info?.thumburl ?? info?.url;
    if (!selected || !info || !imageUrl || candidateScore(selected, query) < 0) return null;
    const metadata = info.extmetadata ?? {};
    const attribution = cleanHtml(metadata.Artist?.value) || cleanHtml(metadata.Credit?.value) || "Wikimedia Commons contributor";
    const license = cleanHtml(metadata.LicenseShortName?.value) || cleanHtml(metadata.UsageTerms?.value) || "See source page for licence";
    return {
      url: imageUrl,
      source: "Wikimedia Commons" as const,
      sourceUrl: info.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent(selected.title ?? "")}`,
      attribution,
      license,
      retrievedAt: new Date().toISOString(),
    };
  })();

  pending.set(key, request);
  try {
    const value = await request;
    while (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string);
    cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
    return value;
  } finally {
    if (pending.get(key) === request) pending.delete(key);
  }
}
