export type MobilityFeedLocation = {
  name: string;
  provider: string;
  subdivisionName: string;
  municipality: string;
};

function normalize(value: string): string {
  return value.toLocaleLowerCase("en").normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function parts(label: string): string[] {
  return label.split(",").map(part => normalize(part)).filter(part => part.length > 2 && part !== "india");
}

/** Rank a feed by whether its published geography matches either route endpoint. */
export function rankMobilityBusFeed(feed: MobilityFeedLocation, origin: string, destination: string): number {
  const municipality = normalize(feed.municipality);
  const subdivision = normalize(feed.subdivisionName);
  const catalogueText = normalize([feed.name, feed.provider].join(" "));
  const scoreEndpoint = (label: string): number => {
    const placeParts = parts(label);
    if (!placeParts.length) return 0;
    const city = placeParts[0];
    const region = placeParts.length > 1 ? placeParts[1] : "";
    let score = 0;
    if (city && municipality && (municipality === city || municipality.includes(city) || city.includes(municipality))) score += 8;
    else if (city && catalogueText.includes(city)) score += 4;
    if (region && subdivision && (subdivision === region || subdivision.includes(region) || region.includes(subdivision))) score += 5;
    else if (region && catalogueText.includes(region)) score += 2;
    return score;
  };
  return scoreEndpoint(origin) + scoreEndpoint(destination);
}
