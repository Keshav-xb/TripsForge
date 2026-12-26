/**
 * Converts long encyclopedic/Wikipedia paragraphs into crisp 1–2 sentence
 * travel summaries and extracts structured "What to do" highlights.
 */

const TRIVIA_SENTENCE =
  /\b(interim ceo|president and ceo|board of directors|inaugural director|assumed the role|phd|former executive|appointed as|resigned|succeeded by|listed on the stock|also referred to as)\b/i;

export function summarizeForTravel(raw?: string, maxChars = 165, destinationCity?: string): string {
  const cleaned = (raw ?? "")
    .replace(/\s*\([^)]*[\u3040-\u9fff\uac00-\ud7af\u0e00-\u0e7f]+[^)]*\)/g, "") // drop inline CJK/Thai parentheticals
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";

  // Guard against stale saved trips carrying wrong-country Wikipedia bios (e.g. Charlotte NC in Osaka).
  const city = (destinationCity ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  if (city === "osaka" || city === "kyoto" || city === "tokyo" || city === "japan") {
    if (/\b(charlotte,\s*north carolina|mint museum randolph|mint museum uptown|arkansas arts center|is a former museum)\b/i.test(cleaned)) {
      return "";
    }
  }
  if (/\bis a former museum\b/i.test(cleaned)) {
    return "";
  }

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.length >= 16 && !TRIVIA_SENTENCE.test(s));

  const picked = sentences.length > 0 ? sentences : [cleaned];
  let out = picked[0];
  if (out.length < 75 && picked[1] && out.length + 1 + picked[1].length <= maxChars) {
    out = `${out} ${picked[1]}`;
  }
  if (out.length > maxChars) {
    const cut = out.slice(0, maxChars);
    const lastSpace = cut.lastIndexOf(" ");
    out = `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:—-]+$/, "")}…`;
  }
  return out;
}

export function getActivityHighlight(category?: string, kind?: string): string {
  const k = (kind ?? "").toLowerCase();
  const c = (category ?? "").toLowerCase();

  if (k === "castle" || k === "palace" || k === "fort") return "Explore the grounds, main keep & panoramic viewpoints";
  if (k === "temple" || k === "shrine") return "Walk the courtyards, main hall & quiet garden paths";
  if (k === "museum" || k === "gallery") return "Browse the permanent collection & key rotating exhibits";
  if (k === "marketplace" || c === "food") return "Sample local dishes, street stalls & regional specialties";
  if (k === "park" || k === "garden" || c === "nature") return "Take a scenic stroll, enjoy shaded paths & photo stops";
  if (k === "aquarium" || k === "zoo" || c === "family") return "Easygoing stop with main exhibits & indoor galleries";
  if (k === "viewpoint" || k === "tower") return "Head up for city views — best near golden hour";
  if (k === "theatre") return "Admire the architecture or check evening showtimes";
  if (c === "heritage" || c === "history") return "Take in the historic architecture & surrounding lanes";
  if (c === "adventure") return "Outdoor experience — wear comfortable shoes & check weather";
  if (c === "culture") return "See the main highlights & explore the surrounding district";
  return "Explore at your own pace and take in the neighborhood";
}

export function formatOpeningHoursShort(hours?: string): string {
  if (!hours?.trim()) return "";
  const trimmed = hours.trim();
  if (trimmed.length <= 42) return trimmed;
  return `${trimmed.slice(0, 40).trim()}…`;
}
