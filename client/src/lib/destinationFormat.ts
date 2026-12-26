/** Format raw geocoder destination strings into a clean city heading and region subtitle. */
export function splitDestinationName(rawName: string): { title: string; region: string } {
  const raw = rawName.trim();
  if (!raw) return { title: "", region: "" };
  const parts = raw
    .split(",")
    .map(part => part.trim())
    .filter(part => Boolean(part) && !/district municipality|local municipality|metropolitan municipality|county|oblast|voivodeship/i.test(part));
  const title = parts[0] || raw;
  const region = parts.slice(1).join(", ");
  return { title, region };
}

/** Deduplicates repeated city/region tokens from geocoder strings (e.g. "Tokyo, Tokyo, Japan" -> "Tokyo, Japan"). */
export function formatCleanPlaceLabel(rawName: string): string {
  const seen = new Set<string>();
  const parts = rawName
    .split(",")
    .map(part => part.trim())
    .filter(part => {
      if (!part) return false;
      const key = part.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return parts.join(", ") || rawName.trim();
}

/** Category fallback labels and calm editorial tint classes when venue photos fail to load. */
export function getCategoryVisual(category?: string): { bg: string; text: string; label: string } {
  switch ((category ?? "").toLowerCase()) {
    case "food":
      return { bg: "bg-[#f2ece1]", text: "text-[#6f5737]", label: "Food & dining" };
    case "heritage":
    case "history":
    case "architecture":
      return { bg: "bg-[#ebe7df]", text: "text-[#5c5344]", label: "Heritage" };
    case "nature":
    case "beaches":
      return { bg: "bg-[#e3ebe4]", text: "text-[#355a44]", label: "Nature" };
    case "culture":
    case "photography":
    case "shopping":
    case "nightlife":
      return { bg: "bg-[#e9e8ee]", text: "text-[#4b4a63]", label: "Culture" };
    case "adventure":
      return { bg: "bg-[#e4ebf0]", text: "text-[#355469]", label: "Adventure" };
    case "family":
      return { bg: "bg-[#f0ece4]", text: "text-[#66563b]", label: "Family" };
    default:
      return { bg: "bg-[#eaece6]", text: "text-[#46594f]", label: "Attraction" };
  }
}
