import { formatCurrency } from "./currency";
import { detectTravelRegion, type GeoCoords } from "./transportHandoff";

export type MealEstimate = {
  min: number;
  max: number;
  tierLabel: "$" | "$$" | "$$$";
  label: string;
  isProviderTag: boolean;
};

export type DiningCompareLink = {
  label: string;
  url: string;
};

/**
 * Rough local meal-cost baseline in USD per person (used only when OSM provides
 * no explicit price tag) scaled into the user's selected currency.
 */
const REGION_CASUAL_MEAL_USD: Record<string, number> = {
  india: 5,
  sea: 6,
  china: 8,
  korea: 10,
  japan: 12,
  middle_east: 14,
  europe: 18,
  uk: 20,
  north_america: 20,
  oceania: 19,
  global: 12,
};

const USD_FX_FALLBACK: Record<string, number> = {
  USD: 1,
  INR: 84,
  JPY: 154,
  EUR: 0.92,
  GBP: 0.79,
  SGD: 1.34,
  AED: 3.67,
  AUD: 1.54,
  CAD: 1.39,
  THB: 34,
  KRW: 1380,
};

function roundNice(value: number, currency: string): number {
  if (currency === "INR" || currency === "JPY" || currency === "KRW" || currency === "THB") {
    if (value >= 1000) return Math.round(value / 100) * 100;
    return Math.round(value / 50) * 50;
  }
  return Math.max(1, Math.round(value));
}

export function estimateMealPrice(input: {
  destination: string;
  coords?: GeoCoords;
  currency: string;
  kind?: string;
  cuisine?: string;
  priceTag?: string;
  name?: string;
}): MealEstimate {
  if (input.priceTag?.trim()) {
    return {
      min: 0,
      max: 0,
      tierLabel: "$$",
      label: input.priceTag.trim(),
      isProviderTag: true,
    };
  }

  const region = detectTravelRegion(input.destination, input.coords);
  const baseUsd = REGION_CASUAL_MEAL_USD[region] ?? 12;
  const text = `${input.kind ?? ""} ${input.cuisine ?? ""} ${input.name ?? ""}`.toLowerCase();

  let lowMult = 0.75;
  let highMult = 1.45;
  let tierLabel: "$" | "$$" | "$$$" = "$$";

  if (/\b(cafe|coffee|bakery|tea|dessert|ice cream|food_court|street|ramen|noodle|udon|soba|takoyaki|snack|fast_food|diner|chai|bistro)\b/.test(text)) {
    lowMult = 0.45;
    highMult = 0.95;
    tierLabel = "$";
  } else if (/\b(fine dining|steak|kaiseki|omakase|french|sushi bar|wine|rooftop|grill|koryouri)\b/.test(text)) {
    lowMult = 1.5;
    highMult = 2.8;
    tierLabel = "$$$";
  }

  const cur = (input.currency || "USD").toUpperCase();
  const rate = USD_FX_FALLBACK[cur] ?? 1;
  const min = roundNice(baseUsd * lowMult * rate, cur);
  const max = Math.max(min, roundNice(baseUsd * highMult * rate, cur));

  return {
    min,
    max,
    tierLabel,
    label: `Est. ${formatCurrency(min, cur)}–${formatCurrency(max, cur)}`,
    isProviderTag: false,
  };
}

/**
 * Generates realistic nightly stay-tier ranges per room in the user's currency
 * as an honest fallback when live hotel API rates aren't returned.
 */
export function estimateStayTiers(destination: string, currency: string) {
  const region = detectTravelRegion(destination);
  const baseMidUsd =
    region === "india" ? 55
    : region === "sea" ? 65
    : region === "japan" ? 135
    : region === "korea" ? 120
    : region === "china" ? 90
    : region === "europe" ? 155
    : region === "uk" ? 175
    : region === "north_america" ? 170
    : region === "middle_east" ? 150
    : 110;

  const cur = (currency || "USD").toUpperCase();
  const rate = USD_FX_FALLBACK[cur] ?? 1;

  return [
    {
      label: "Budget & hostels",
      range: `${formatCurrency(roundNice(baseMidUsd * 0.4 * rate, cur), cur)}–${formatCurrency(roundNice(baseMidUsd * 0.7 * rate, cur), cur)} / night`,
      note: "Clean private rooms near metro or bus hubs",
    },
    {
      label: "Mid-range hotels",
      range: `${formatCurrency(roundNice(baseMidUsd * 0.8 * rate, cur), cur)}–${formatCurrency(roundNice(baseMidUsd * 1.3 * rate, cur), cur)} / night`,
      note: "Best balance of comfort, breakfast & location",
    },
    {
      label: "Boutique & luxury",
      range: `${formatCurrency(roundNice(baseMidUsd * 1.5 * rate, cur), cur)}+ / night`,
      note: "Design stays, central districts & full amenities",
    },
  ];
}

/** Region-smart menu, photo & booking comparison link for a restaurant. */
export function getDiningCompareLink(input: {
  name: string;
  cityName: string;
  localName?: string;
}): DiningCompareLink {
  const region = detectTravelRegion(input.cityName);
  const query = encodeURIComponent(`${input.localName || input.name} ${input.cityName}`);

  if (region === "japan") {
    return {
      label: "Menu & Tabelog",
      url: `https://www.google.com/search?q=${query}+tabelog+menu+price`,
    };
  }
  if (region === "india") {
    return {
      label: "Menu & Zomato",
      url: `https://www.google.com/search?q=${query}+zomato+menu+price`,
    };
  }
  return {
    label: "Menu & prices",
    url: `https://www.google.com/search?q=${query}+menu+price`,
  };
}
