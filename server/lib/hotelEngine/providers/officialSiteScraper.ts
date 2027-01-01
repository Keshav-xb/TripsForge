import type { OfficialSiteMetadata, ProviderFetchOutcome } from "./types.js";

const REQUEST_TIMEOUT_MS = 6500;
const USER_AGENT = "TripsForgeBot/1.0 (+https://www.tripsforge.com)";

function isSafePublicUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host === "0.0.0.0" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Checks whether robots.txt allows fetching `targetPath` for TripsForgeBot or `*`.
 */
export function isAllowedByRobotsTxt(robotsTxt: string, targetPath: string): boolean {
  const lines = robotsTxt.split(/\r?\n/);
  let currentAgents: string[] = [];
  let inMatchingBlock = false;
  const disallowRules: string[] = [];
  const allowRules: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.split("#")[0].trim();
    if (!line) {
      if (currentAgents.length > 0 && inMatchingBlock) {
        inMatchingBlock = false;
      }
      continue;
    }
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (key === "user-agent") {
      const agent = value.toLowerCase();
      currentAgents.push(agent);
      if (agent === "*" || agent.includes("tripsforge")) {
        inMatchingBlock = true;
      }
    } else if (key === "disallow" && inMatchingBlock && value) {
      disallowRules.push(value);
    } else if (key === "allow" && inMatchingBlock && value) {
      allowRules.push(value);
    }
  }

  for (const allow of allowRules) {
    if (targetPath.startsWith(allow)) return true;
  }
  for (const disallow of disallowRules) {
    if (disallow === "/") return false;
    if (targetPath.startsWith(disallow)) return false;
  }
  return true;
}

/**
 * Extracts Hotel / LodgingBusiness JSON-LD fields from HTML.
 */
export function parseHotelJsonLdFromHtml(html: string): OfficialSiteMetadata {
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let checkInTime: string | null = null;
  let checkOutTime: string | null = null;
  let telephone: string | null = null;
  let priceRange: string | null = null;
  let offerPrice: number | null = null;
  let offerCurrency: string | null = null;
  let offerUrl: string | null = null;
  const amenitySet = new Set<string>();

  const parseOfferNode = (rawOffer: unknown): void => {
    if (!rawOffer || typeof rawOffer !== "object") return;
    if (Array.isArray(rawOffer)) {
      for (const item of rawOffer) parseOfferNode(item);
      return;
    }
    const o = rawOffer as Record<string, unknown>;
    const rawPrice = o.lowPrice ?? o.price;
    const num =
      typeof rawPrice === "number"
        ? rawPrice
        : typeof rawPrice === "string"
          ? Number(rawPrice.replace(/[^0-9.]/g, ""))
          : NaN;
    if (!Number.isFinite(num) || num <= 0) return;
    if (offerPrice !== null && num >= offerPrice) return;

    offerPrice = Number(num.toFixed(2));
    if (typeof o.priceCurrency === "string" && /^[A-Za-z]{3}$/.test(o.priceCurrency.trim())) {
      offerCurrency = o.priceCurrency.trim().toUpperCase();
    }
    if (typeof o.url === "string" && o.url.trim()) {
      const safe = isSafePublicUrl(o.url.trim());
      if (safe) offerUrl = safe.toString();
    }
  };

  const inspectNode = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) inspectNode(item);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj["@graph"])) {
      for (const g of obj["@graph"]) inspectNode(g);
    }
    const rawType = obj["@type"];
    const types = Array.isArray(rawType) ? rawType : [rawType];
    const isHotelNode = types.some((t) => {
      if (typeof t !== "string") return false;
      const lower = t.toLowerCase();
      return (
        lower === "hotel" ||
        lower === "lodgingbusiness" ||
        lower === "resort" ||
        lower === "hostel" ||
        lower === "bedandbreakfast"
      );
    });
    if (!isHotelNode) return;

    if (!checkInTime && typeof obj.checkinTime === "string" && obj.checkinTime.trim()) {
      checkInTime = obj.checkinTime.trim();
    }
    if (!checkOutTime && typeof obj.checkoutTime === "string" && obj.checkoutTime.trim()) {
      checkOutTime = obj.checkoutTime.trim();
    }
    if (!telephone && typeof obj.telephone === "string" && obj.telephone.trim()) {
      telephone = obj.telephone.trim();
    }
    if (!priceRange && typeof obj.priceRange === "string" && obj.priceRange.trim()) {
      priceRange = obj.priceRange.trim().slice(0, 60);
    }
    if (obj.offers) {
      parseOfferNode(obj.offers);
    }

    const features = obj.amenityFeature;
    if (Array.isArray(features)) {
      for (const f of features) {
        if (typeof f === "string" && f.trim()) {
          amenitySet.add(f.trim());
        } else if (f && typeof f === "object") {
          const fObj = f as Record<string, unknown>;
          const val = fObj.value;
          if (val === false || val === "false") continue;
          if (typeof fObj.name === "string" && fObj.name.trim()) {
            amenitySet.add(fObj.name.trim());
          }
        }
      }
    }
  };

  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(html)) !== null) {
    const jsonText = match[1]?.trim();
    if (!jsonText) continue;
    try {
      const parsed = JSON.parse(jsonText) as unknown;
      inspectNode(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks on third-party websites
    }
  }

  return {
    checkInTime,
    checkOutTime,
    telephone,
    amenities: Array.from(amenitySet).slice(0, 30),
    priceRange,
    offerPrice,
    offerCurrency,
    offerUrl,
  };
}

async function fetchTextWithTimeout(url: string): Promise<{ ok: boolean; status: number; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,text/plain;q=0.9,*/*;q=0.5",
      },
      redirect: "follow",
      signal: controller.signal,
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchViaFirecrawlOptional(targetUrl: string): Promise<string | null> {
  const apiKey = process.env.FIRECRAWL_API_KEY?.trim();
  if (!apiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch("https://api.firecrawl.dev/v1/scrape", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url: targetUrl, formats: ["html"] }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { html?: string } };
    return typeof json.data?.html === "string" ? json.data.html : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function scrapeOfficialHotelSite(
  officialWebsiteUrl: string | null
): Promise<ProviderFetchOutcome<OfficialSiteMetadata | null>> {
  if (!officialWebsiteUrl) {
    return {
      status: "unconfigured",
      data: null,
      sourceUrl: null,
      httpStatus: null,
      errorMessage: null,
    };
  }

  const parsed = isSafePublicUrl(officialWebsiteUrl);
  if (!parsed) {
    return {
      status: "error",
      data: null,
      sourceUrl: officialWebsiteUrl,
      httpStatus: null,
      errorMessage: "Unsafe or invalid official website URL",
    };
  }

  try {
    const robotsUrl = `${parsed.origin}/robots.txt`;
    try {
      const robotsRes = await fetchTextWithTimeout(robotsUrl);
      if (robotsRes.ok && !isAllowedByRobotsTxt(robotsRes.text, parsed.pathname || "/")) {
        return {
          status: "blocked_robots",
          data: null,
          sourceUrl: parsed.toString(),
          httpStatus: 403,
          errorMessage: "Disallowed by robots.txt",
        };
      }
    } catch {
      // Missing or unreachable robots.txt is treated as allowed
    }

    const pageRes = await fetchTextWithTimeout(parsed.toString());
    if (!pageRes.ok) {
      return {
        status: "error",
        data: null,
        sourceUrl: parsed.toString(),
        httpStatus: pageRes.status,
        errorMessage: `Official site HTTP ${pageRes.status}`,
      };
    }

    let metadata = parseHotelJsonLdFromHtml(pageRes.text);
    const hasAnyField =
      Boolean(metadata.checkInTime) ||
      Boolean(metadata.checkOutTime) ||
      Boolean(metadata.telephone) ||
      Boolean(metadata.priceRange) ||
      metadata.offerPrice !== null ||
      metadata.amenities.length > 0;

    if (!hasAnyField && process.env.FIRECRAWL_API_KEY?.trim()) {
      const renderedHtml = await fetchViaFirecrawlOptional(parsed.toString());
      if (renderedHtml) {
        metadata = parseHotelJsonLdFromHtml(renderedHtml);
      }
    }

    const finalHasField =
      Boolean(metadata.checkInTime) ||
      Boolean(metadata.checkOutTime) ||
      Boolean(metadata.telephone) ||
      Boolean(metadata.priceRange) ||
      metadata.offerPrice !== null ||
      metadata.amenities.length > 0;

    return {
      status: finalHasField ? "ok" : "empty",
      data: finalHasField ? metadata : null,
      sourceUrl: parsed.toString(),
      httpStatus: pageRes.status,
      errorMessage: null,
    };
  } catch (err) {
    return {
      status: "error",
      data: null,
      sourceUrl: parsed.toString(),
      httpStatus: null,
      errorMessage: err instanceof Error ? err.message : "Scrape error",
    };
  }
}
