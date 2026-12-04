import type { BudgetCostItem, BudgetScenario } from "@/lib/tripBudget";
import { countryFromLabel } from "@/lib/routeCountry";

type Profile = {
  currency: string;
  accommodation: number;
  food: number;
  activities: number;
  localTravel: number;
  extras: number;
};

const profiles: Record<string, Profile> = {
  india: { currency: "INR", accommodation: 1800, food: 650, activities: 450, localTravel: 350, extras: 350 },
  nepal: { currency: "USD", accommodation: 18, food: 12, activities: 12, localTravel: 8, extras: 8 },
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
  switzerland: { currency: "CHF", accommodation: 190, food: 75, activities: 55, localTravel: 35, extras: 35 },
  "united states": { currency: "USD", accommodation: 150, food: 60, activities: 45, localTravel: 30, extras: 30 },
  canada: { currency: "CAD", accommodation: 145, food: 55, activities: 40, localTravel: 25, extras: 25 },
  australia: { currency: "AUD", accommodation: 165, food: 60, activities: 45, localTravel: 25, extras: 28 },
  "south africa": { currency: "ZAR", accommodation: 1300, food: 450, activities: 400, localTravel: 280, extras: 250 },
  turkey: { currency: "TRY", accommodation: 2200, food: 850, activities: 650, localTravel: 350, extras: 350 },
  "south korea": { currency: "KRW", accommodation: 95000, food: 18000, activities: 18000, localTravel: 9000, extras: 12000 },
  malaysia: { currency: "MYR", accommodation: 220, food: 55, activities: 55, localTravel: 25, extras: 25 },
  "new zealand": { currency: "NZD", accommodation: 190, food: 65, activities: 55, localTravel: 35, extras: 30 },
  greece: { currency: "EUR", accommodation: 105, food: 40, activities: 35, localTravel: 18, extras: 20 },
  netherlands: { currency: "EUR", accommodation: 125, food: 48, activities: 35, localTravel: 20, extras: 22 },
  germany: { currency: "EUR", accommodation: 105, food: 42, activities: 30, localTravel: 18, extras: 20 },
  austria: { currency: "EUR", accommodation: 115, food: 45, activities: 35, localTravel: 20, extras: 22 },
  ireland: { currency: "EUR", accommodation: 125, food: 48, activities: 35, localTravel: 22, extras: 25 },
  sweden: { currency: "SEK", accommodation: 1250, food: 170, activities: 300, localTravel: 100, extras: 100 },
  norway: { currency: "NOK", accommodation: 1500, food: 220, activities: 350, localTravel: 120, extras: 120 },
  denmark: { currency: "DKK", accommodation: 1050, food: 180, activities: 280, localTravel: 100, extras: 100 },
  finland: { currency: "EUR", accommodation: 115, food: 42, activities: 32, localTravel: 20, extras: 20 },
  iceland: { currency: "ISK", accommodation: 22000, food: 5000, activities: 7000, localTravel: 3500, extras: 3000 },
  malaysia: { currency: "MYR", accommodation: 220, food: 55, activities: 55, localTravel: 25, extras: 25 },
  qatar: { currency: "QAR", accommodation: 500, food: 120, activities: 100, localTravel: 50, extras: 50 },
  "saudi arabia": { currency: "SAR", accommodation: 420, food: 100, activities: 90, localTravel: 45, extras: 45 },
  china: { currency: "CNY", accommodation: 650, food: 160, activities: 150, localTravel: 60, extras: 60 },
  taiwan: { currency: "TWD", accommodation: 2800, food: 700, activities: 600, localTravel: 250, extras: 250 },
  "hong kong": { currency: "HKD", accommodation: 1100, food: 250, activities: 220, localTravel: 100, extras: 100 },
  "sri lanka": { currency: "LKR", accommodation: 14000, food: 4500, activities: 5000, localTravel: 2500, extras: 2000 },
  bhutan: { currency: "BTN", accommodation: 3500, food: 1200, activities: 1000, localTravel: 900, extras: 600 },
  bangladesh: { currency: "BDT", accommodation: 3500, food: 1000, activities: 900, localTravel: 500, extras: 500 },
  pakistan: { currency: "PKR", accommodation: 12000, food: 3500, activities: 2500, localTravel: 1500, extras: 1500 },
  "united arab emirates": { currency: "AED", accommodation: 330, food: 100, activities: 90, localTravel: 45, extras: 45 },
};

export function getDestinationBudgetCurrency(destination: string): string | undefined {
  const country = countryFromLabel(destination) ?? destination.trim().toLowerCase();
  return country ? profiles[country]?.currency : undefined;
}

const scenarioFactor: Record<BudgetScenario, number> = { economy: 0.72, expected: 1, comfort: 1.55 };

export function estimateDestinationBudget(input: {
  destination: string;
  currency: string;
  nights: number;
  adults: number;
  children: number;
  rooms: number;
  exchangeRate?: number;
}): { items: BudgetCostItem[]; currency: string; profileFound: boolean; excludes: string[] } {
  const country = countryFromLabel(input.destination) ?? input.destination.trim().toLowerCase();
  const profile = country ? profiles[country] : undefined;
  if (!profile || input.nights < 1 || (profile.currency !== input.currency && !(Number.isFinite(input.exchangeRate) && (input.exchangeRate ?? 0) > 0))) {
    return { items: [], currency: input.currency, profileFound: false, excludes: ["Flights and intercity transport", "Visa and insurance", "Live supplier prices"] };
  }
  const rate = profile.currency === input.currency ? 1 : input.exchangeRate!;
  const convert = (amount: number) => Math.round(amount * rate * 100) / 100;
  const make = (id: string, label: string, category: BudgetCostItem["category"], sourceUnitCost: number, quantityRule: BudgetCostItem["quantityRule"]): BudgetCostItem => {
    const unitCost = convert(sourceUnitCost);
    return ({
    id: `model-${id}`,
    label,
    category,
    enabled: true,
    unitCost,
    scenarioUnitCosts: { economy: Math.round(unitCost * scenarioFactor.economy), expected: unitCost, comfort: Math.round(unitCost * scenarioFactor.comfort) },
    quantityRule,
    sourceType: "modeled_estimate",
    sourceLabel: "TripsForge destination planning model",
    currency: input.currency,
  });
  };
  const items: BudgetCostItem[] = [
    make("stay", "Accommodation estimate", "accommodation", profile.accommodation, "per_room_per_night"),
    make("food", "Meals and drinks estimate", "food", profile.food, "per_person_per_night"),
    make("activities", "Activities estimate", "activities", profile.activities, "per_person"),
    make("local-travel", "Local transport estimate", "miscellaneous", profile.localTravel * input.nights, "per_person"),
    make("extras", "Daily essentials and extras", "shopping", profile.extras, "per_person_per_night"),
    make("buffer", "Contingency allowance", "contingency", profile.accommodation * input.rooms * input.nights * 0.1, "per_trip"),
  ];
  return { items, currency: input.currency, profileFound: true, excludes: ["Flights and intercity transport", "Visa and insurance", "Live supplier prices"] };
}
