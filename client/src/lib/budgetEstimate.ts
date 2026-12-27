import type { BudgetCostItem, BudgetScenario } from "@/lib/tripBudget";
import { countryFromLabel } from "@/lib/routeCountry";

type Profile = {
  currency: string;
  accommodation: number;
  food: number;
  activities: number;
  localTravel: number;
  extras: number;
  sourceLabel: string;
};

type CityAdjustment = {
  country: string;
  /** Relative city price level against the country planning baseline. */
  factors: Partial<Record<"accommodation" | "food" | "activities" | "localTravel" | "extras", number>>;
  /** Month-specific demand adjustment. January = 1. */
  monthly?: Partial<Record<number, number>>;
  sourceLabel: string;
};

// Country baselines are deliberately broad fallback estimates, not live prices.
// Values are in local currency per room/night or person/day as named below.
const countryProfiles: Record<string, Omit<Profile, "sourceLabel">> = {
  india: { currency: "INR", accommodation: 1800, food: 650, activities: 450, localTravel: 350, extras: 350 },
  nepal: { currency: "NPR", accommodation: 3500, food: 1500, activities: 1200, localTravel: 900, extras: 700 },
  thailand: { currency: "THB", accommodation: 1100, food: 500, activities: 450, localTravel: 300, extras: 250 },
  indonesia: { currency: "IDR", accommodation: 450000, food: 180000, activities: 160000, localTravel: 100000, extras: 90000 },
  vietnam: { currency: "VND", accommodation: 550000, food: 220000, activities: 180000, localTravel: 120000, extras: 100000 },
  japan: { currency: "JPY", accommodation: 11000, food: 5500, activities: 4500, localTravel: 2200, extras: 2500 },
  singapore: { currency: "SGD", accommodation: 150, food: 45, activities: 35, localTravel: 15, extras: 20 },
  "united arab emirates": { currency: "AED", accommodation: 330, food: 100, activities: 90, localTravel: 45, extras: 45 },
  "united kingdom": { currency: "GBP", accommodation: 105, food: 42, activities: 32, localTravel: 18, extras: 22 },
  france: { currency: "EUR", accommodation: 115, food: 45, activities: 35, localTravel: 18, extras: 22 },
  italy: { currency: "EUR", accommodation: 105, food: 42, activities: 32, localTravel: 18, extras: 20 },
  spain: { currency: "EUR", accommodation: 95, food: 38, activities: 30, localTravel: 16, extras: 18 },
  portugal: { currency: "EUR", accommodation: 85, food: 34, activities: 28, localTravel: 14, extras: 18 },
  germany: { currency: "EUR", accommodation: 105, food: 42, activities: 30, localTravel: 18, extras: 20 },
  netherlands: { currency: "EUR", accommodation: 125, food: 46, activities: 38, localTravel: 20, extras: 22 },
  switzerland: { currency: "CHF", accommodation: 190, food: 75, activities: 55, localTravel: 35, extras: 35 },
  "united states": { currency: "USD", accommodation: 150, food: 60, activities: 45, localTravel: 30, extras: 30 },
  canada: { currency: "CAD", accommodation: 145, food: 55, activities: 40, localTravel: 25, extras: 25 },
  australia: { currency: "AUD", accommodation: 165, food: 60, activities: 45, localTravel: 25, extras: 28 },
  "south africa": { currency: "ZAR", accommodation: 1300, food: 450, activities: 400, localTravel: 280, extras: 250 },
  turkey: { currency: "TRY", accommodation: 2200, food: 850, activities: 650, localTravel: 350, extras: 350 },
  peru: { currency: "PEN", accommodation: 240, food: 85, activities: 75, localTravel: 35, extras: 30 },
};

const localCurrencyByCountry: Record<string, string> = {
  "south korea": "KRW", malaysia: "MYR", "new zealand": "NZD", greece: "EUR", netherlands: "EUR",
  austria: "EUR", ireland: "EUR", sweden: "SEK", norway: "NOK", denmark: "DKK", finland: "EUR",
  iceland: "ISK", qatar: "QAR", "saudi arabia": "SAR", china: "CNY", taiwan: "TWD",
  "hong kong": "HKD", "sri lanka": "LKR", bhutan: "BTN", bangladesh: "BDT", pakistan: "PKR",
  japan: "JPY", india: "INR", indonesia: "IDR", thailand: "THB", vietnam: "VND", singapore: "SGD",
  france: "EUR", italy: "EUR", spain: "EUR", portugal: "EUR", germany: "EUR", switzerland: "CHF",
  "united states": "USD", canada: "CAD", australia: "AUD", "south africa": "ZAR", turkey: "TRY",
  nepal: "NPR", peru: "PEN", "united arab emirates": "AED", "united kingdom": "GBP",
};

// City factors distinguish expensive capitals, resort markets and lower-cost
// secondary cities. Seasonal factors are intentionally conservative and only
// applied where a recurring demand pattern is reasonably predictable.
const cityAdjustments: Record<string, CityAdjustment> = {
  tokyo: { country: "japan", factors: { accommodation: 1.12, food: 1.05, activities: 1.08, localTravel: 1.08 }, monthly: { 3: 1.12, 4: 1.18, 10: 1.08, 11: 1.12, 8: 1.06 }, sourceLabel: "TripsForge indicative city adjustment · Tokyo" },
  kyoto: { country: "japan", factors: { accommodation: 1.02, food: 1.04, activities: 1.16, localTravel: 1.02 }, monthly: { 3: 1.12, 4: 1.2, 11: 1.2 }, sourceLabel: "TripsForge indicative city adjustment · Kyoto" },
  osaka: { country: "japan", factors: { accommodation: 0.9, food: 0.96, activities: 0.96, localTravel: 0.98 }, sourceLabel: "TripsForge indicative city adjustment · Osaka" },
  paris: { country: "france", factors: { accommodation: 1.28, food: 1.18, activities: 1.2, localTravel: 1.1 }, monthly: { 6: 1.1, 7: 1.16, 8: 1.12, 12: 1.08 }, sourceLabel: "TripsForge indicative city adjustment · Paris" },
  nice: { country: "france", factors: { accommodation: 1.22, food: 1.08, activities: 1.08 }, monthly: { 6: 1.16, 7: 1.3, 8: 1.32 }, sourceLabel: "TripsForge indicative city adjustment · Nice" },
  rome: { country: "italy", factors: { accommodation: 1.12, food: 1.06, activities: 1.12, localTravel: 1.04 }, monthly: { 4: 1.08, 5: 1.12, 6: 1.14, 7: 1.08, 8: 0.94, 9: 1.1, 10: 1.12 }, sourceLabel: "TripsForge indicative city adjustment · Rome" },
  florence: { country: "italy", factors: { accommodation: 1.1, activities: 1.12 }, monthly: { 4: 1.08, 5: 1.12, 6: 1.14, 9: 1.12, 10: 1.1 }, sourceLabel: "TripsForge indicative city adjustment · Florence" },
  barcelona: { country: "spain", factors: { accommodation: 1.18, food: 1.08, activities: 1.08, localTravel: 1.04 }, monthly: { 5: 1.08, 6: 1.16, 7: 1.22, 8: 1.2, 9: 1.1 }, sourceLabel: "TripsForge indicative city adjustment · Barcelona" },
  london: { country: "united kingdom", factors: { accommodation: 1.28, food: 1.14, activities: 1.18, localTravel: 1.22 }, monthly: { 6: 1.08, 7: 1.12, 8: 1.1, 12: 1.08 }, sourceLabel: "TripsForge indicative city adjustment · London" },
  "new york": { country: "united states", factors: { accommodation: 1.42, food: 1.18, activities: 1.2, localTravel: 1.18 }, sourceLabel: "TripsForge indicative city adjustment · New York" },
  "san francisco": { country: "united states", factors: { accommodation: 1.38, food: 1.2, activities: 1.12, localTravel: 1.12 }, sourceLabel: "TripsForge indicative city adjustment · San Francisco" },
  jaipur: { country: "india", factors: { accommodation: 0.92, food: 0.92, activities: 1.08, localTravel: 0.9 }, monthly: { 10: 1.08, 11: 1.12, 12: 1.16, 1: 1.16, 2: 1.12, 3: 1.06 }, sourceLabel: "TripsForge indicative city adjustment · Jaipur" },
  delhi: { country: "india", factors: { accommodation: 1.12, food: 1.02, activities: 1.02, localTravel: 1.08 }, sourceLabel: "TripsForge indicative city adjustment · Delhi" },
  mumbai: { country: "india", factors: { accommodation: 1.42, food: 1.12, activities: 1.12, localTravel: 1.2 }, sourceLabel: "TripsForge indicative city adjustment · Mumbai" },
  goa: { country: "india", factors: { accommodation: 1.2, food: 1.08, activities: 1.16, localTravel: 1.12 }, monthly: { 11: 1.12, 12: 1.3, 1: 1.3, 2: 1.18 }, sourceLabel: "TripsForge indicative city adjustment · Goa" },
  bali: { country: "indonesia", factors: { accommodation: 1.08, food: 0.96, activities: 1.08, localTravel: 1.1 }, monthly: { 7: 1.16, 8: 1.18, 12: 1.16 }, sourceLabel: "TripsForge indicative city adjustment · Bali" },
  singapore: { country: "singapore", factors: { accommodation: 1.08, food: 1.12, activities: 1.12, localTravel: 1.06 }, sourceLabel: "TripsForge indicative city adjustment · Singapore" },
  "cape town": { country: "south africa", factors: { accommodation: 1.12, activities: 1.12, localTravel: 1.08 }, monthly: { 12: 1.18, 1: 1.2, 2: 1.16 }, sourceLabel: "TripsForge indicative city adjustment · Cape Town" },
  sydney: { country: "australia", factors: { accommodation: 1.22, food: 1.08, activities: 1.1, localTravel: 1.1 }, monthly: { 12: 1.18, 1: 1.18, 2: 1.12 }, sourceLabel: "TripsForge indicative city adjustment · Sydney" },
  dubai: { country: "united arab emirates", factors: { accommodation: 1.2, food: 1.12, activities: 1.24, localTravel: 1.08 }, monthly: { 11: 1.12, 12: 1.16, 1: 1.16, 2: 1.12 }, sourceLabel: "TripsForge indicative city adjustment · Dubai" },
  istanbul: { country: "turkey", factors: { accommodation: 1.12, food: 0.96, activities: 1.08, localTravel: 0.92 }, monthly: { 4: 1.08, 5: 1.1, 9: 1.1, 10: 1.08 }, sourceLabel: "TripsForge indicative city adjustment · Istanbul" },
  zurich: { country: "switzerland", factors: { accommodation: 1.22, food: 1.12, activities: 1.1, localTravel: 1.12 }, sourceLabel: "TripsForge indicative city adjustment · Zurich" },
  amsterdam: { country: "netherlands", factors: { accommodation: 1.3, food: 1.12, activities: 1.16, localTravel: 1.08 }, monthly: { 4: 1.12, 5: 1.14, 6: 1.1, 7: 1.12, 8: 1.1 }, sourceLabel: "TripsForge indicative city adjustment · Amsterdam" },
  berlin: { country: "germany", factors: { accommodation: 1.02, food: 0.98, activities: 1.04, localTravel: 1.02 }, sourceLabel: "TripsForge indicative city adjustment · Berlin" },
  lisbon: { country: "portugal", factors: { accommodation: 1.18, food: 1.04, activities: 1.06, localTravel: 1.02 }, monthly: { 5: 1.08, 6: 1.12, 7: 1.16, 8: 1.16, 9: 1.1 }, sourceLabel: "TripsForge indicative city adjustment · Lisbon" },
  manali: { country: "india", factors: { accommodation: 1.08, food: 0.96, activities: 1.12, localTravel: 1.12 }, monthly: { 5: 1.12, 6: 1.18, 12: 1.12, 1: 1.1 }, sourceLabel: "TripsForge indicative city adjustment · Manali" },
  kerala: { country: "india", factors: { accommodation: 1.06, food: 1.02, activities: 1.08, localTravel: 1.06 }, monthly: { 12: 1.14, 1: 1.14, 2: 1.1 }, sourceLabel: "TripsForge indicative city adjustment · Kerala" },
  udaipur: { country: "india", factors: { accommodation: 1.08, food: 0.98, activities: 1.12, localTravel: 0.94 }, monthly: { 10: 1.08, 11: 1.12, 12: 1.16, 1: 1.16, 2: 1.12 }, sourceLabel: "TripsForge indicative city adjustment · Udaipur" },
  rishikesh: { country: "india", factors: { accommodation: 0.88, food: 0.9, activities: 1.12, localTravel: 0.9 }, monthly: { 3: 1.08, 4: 1.12, 9: 1.08, 10: 1.1 }, sourceLabel: "TripsForge indicative city adjustment · Rishikesh" },
  srinagar: { country: "india", factors: { accommodation: 1.08, food: 0.96, activities: 1.12, localTravel: 1.06 }, monthly: { 4: 1.12, 5: 1.16, 6: 1.2, 7: 1.18, 8: 1.12 }, sourceLabel: "TripsForge indicative city adjustment · Srinagar" },
  "machu picchu": { country: "peru", factors: { accommodation: 1.35, food: 1.18, activities: 1.55, localTravel: 1.4, extras: 1.18 }, monthly: { 5: 1.08, 6: 1.16, 7: 1.2, 8: 1.18, 9: 1.08 }, sourceLabel: "TripsForge indicative destination adjustment · Machu Picchu" },
  cusco: { country: "peru", factors: { accommodation: 1.12, food: 1.04, activities: 1.22, localTravel: 1.12 }, monthly: { 5: 1.08, 6: 1.14, 7: 1.18, 8: 1.16 }, sourceLabel: "TripsForge indicative city adjustment · Cusco" },
  "swiss alps": { country: "switzerland", factors: { accommodation: 1.35, food: 1.12, activities: 1.28, localTravel: 1.3, extras: 1.12 }, monthly: { 6: 1.12, 7: 1.2, 8: 1.18, 12: 1.2, 1: 1.16, 2: 1.16 }, sourceLabel: "TripsForge indicative destination adjustment · Swiss Alps" },
  "new york city": { country: "united states", factors: { accommodation: 1.42, food: 1.18, activities: 1.2, localTravel: 1.18 }, sourceLabel: "TripsForge indicative city adjustment · New York" },
  "los angeles": { country: "united states", factors: { accommodation: 1.22, food: 1.08, activities: 1.12, localTravel: 1.18 }, sourceLabel: "TripsForge indicative city adjustment · Los Angeles" },
  "las vegas": { country: "united states", factors: { accommodation: 1.12, food: 1.08, activities: 1.32, localTravel: 1.06 }, monthly: { 3: 1.08, 4: 1.08, 10: 1.08, 11: 1.08 }, sourceLabel: "TripsForge indicative city adjustment · Las Vegas" },
};

function cityFromLabel(destination: string): string {
  return destination.split(",")[0]?.trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "") ?? "";
}

export function getDestinationBudgetCurrency(destination: string): string | undefined {
  const city = cityFromLabel(destination);
  const country = countryFromLabel(destination) ?? cityAdjustments[city]?.country ?? destination.trim().toLowerCase();
  return country ? localCurrencyByCountry[country] ?? countryProfiles[country]?.currency : undefined;
}

const scenarioFactor: Record<BudgetScenario, number> = { economy: 0.72, expected: 1, comfort: 1.55 };
const roundMoney = (amount: number) => Math.round(amount * 100) / 100;

export function estimateDestinationBudget(input: {
  destination: string;
  currency: string;
  nights: number;
  adults: number;
  children: number;
  rooms: number;
  exchangeRate?: number;
  travelMonth?: number;
}): { items: BudgetCostItem[]; currency: string; profileFound: boolean; excludes: string[]; profileLevel?: "city" | "country"; sourceLabel?: string; seasonalFactor?: number } {
  const city = cityFromLabel(input.destination);
  const matchedCity = cityAdjustments[city];
  const explicitCountry = countryFromLabel(input.destination);
  const country = explicitCountry ?? matchedCity?.country ?? input.destination.trim().toLowerCase();
  const base = country ? countryProfiles[country] : undefined;
  const cityProfile = matchedCity && matchedCity.country === country ? matchedCity : undefined;
  const currency = base?.currency ?? getDestinationBudgetCurrency(input.destination);
  if (!base || !currency || input.nights < 1 || input.adults + input.children < 1) {
    return { items: [], currency: input.currency, profileFound: false, excludes: ["Flights and intercity transport", "Visa and insurance", "Live supplier prices"] };
  }
  if (currency !== input.currency && !(Number.isFinite(input.exchangeRate) && (input.exchangeRate ?? 0) > 0)) {
    return { items: [], currency: input.currency, profileFound: false, excludes: ["Flights and intercity transport", "Visa and insurance", "Live supplier prices"], profileLevel: cityProfile ? "city" : "country", sourceLabel: cityProfile?.sourceLabel ?? "TripsForge country baseline" };
  }
  const fx = currency === input.currency ? 1 : input.exchangeRate!;
  const month = input.travelMonth && input.travelMonth >= 1 && input.travelMonth <= 12 ? input.travelMonth : undefined;
  const seasonalFactor = month ? cityProfile?.monthly?.[month] ?? 1 : 1;
  const factorFor = (key: keyof CityAdjustment["factors"]) => (cityProfile?.factors[key] ?? 1) * seasonalFactor;
  const convert = (amount: number) => roundMoney(amount * fx);
  const make = (id: string, label: string, category: BudgetCostItem["category"], sourceUnitCost: number, quantityRule: BudgetCostItem["quantityRule"]): BudgetCostItem => {
    const unitCost = convert(sourceUnitCost);
    return {
      id: `model-${id}`, label, category, enabled: true, unitCost,
      scenarioUnitCosts: {
        economy: convert(sourceUnitCost * scenarioFactor.economy),
        expected: unitCost,
        comfort: convert(sourceUnitCost * scenarioFactor.comfort),
      },
      quantityRule, sourceType: "modeled_estimate",
      sourceLabel: cityProfile?.sourceLabel ?? "TripsForge indicative country baseline",
      currency: input.currency,
    };
  };
  const stay = base.accommodation * factorFor("accommodation");
  const food = base.food * factorFor("food");
  const items: BudgetCostItem[] = [
    make("stay", "Stays", "accommodation", stay, "per_room_per_night"),
    make("food", "Food & dining", "food", food, "per_person_per_night"),
  ];
  return {
    items, currency: input.currency, profileFound: true,
    excludes: ["Activities, shopping, visas & insurance"],
    profileLevel: cityProfile ? "city" : "country",
    sourceLabel: cityProfile?.sourceLabel ?? "TripsForge indicative country baseline",
    seasonalFactor,
  };
}

export function greatCircleDistanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h = s1 * s1 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * s2 * s2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

/**
 * Estimates a realistic indicative round-trip flight cost per person based on
 * origin-to-destination one-way great-circle distance and cabin tier.
 * Returns both one-way `distanceKm` and doubled `roundTripDistanceKm`.
 */
export function estimateFlightBudget(input: {
  originPoint?: { lat: number; lng: number };
  destinationPoint?: { lat: number; lng: number };
  adults: number;
  currency: string;
  inrToDisplayRate?: number;
  scenario: BudgetScenario;
}): { total: number; perPerson: number; distanceKm: number; roundTripDistanceKm: number } | null {
  if (!input.originPoint || !input.destinationPoint || input.adults < 1) return null;
  const distanceKm = Math.round(greatCircleDistanceKm(input.originPoint, input.destinationPoint));
  if (distanceKm < 120) return null;

  // Indicative round-trip base fare in INR (tiered by one-way route distance)
  let perPersonInr: number;
  if (distanceKm < 700) perPersonInr = 4200 + distanceKm * 5.2;
  else if (distanceKm < 2200) perPersonInr = 6500 + distanceKm * 6.0;
  else if (distanceKm < 5500) perPersonInr = 14000 + distanceKm * 5.4;
  else perPersonInr = 26000 + distanceKm * 4.8;

  const mult = input.scenario === "economy" ? 0.82 : input.scenario === "comfort" ? 1.48 : 1;
  const rate =
    input.currency === "INR"
      ? 1
      : Number.isFinite(input.inrToDisplayRate) && (input.inrToDisplayRate ?? 0) > 0
        ? input.inrToDisplayRate!
        : 0;
  if (!rate) return null;

  const perPerson = Math.round((perPersonInr * mult * rate) / (input.currency === "INR" ? 100 : 1)) * (input.currency === "INR" ? 100 : 1);
  return {
    perPerson,
    total: perPerson * input.adults,
    distanceKm,
    roundTripDistanceKm: distanceKm * 2,
  };
}

