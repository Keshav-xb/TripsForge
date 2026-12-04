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

};

const localCurrencyByCountry: Record<string, string> = {
  "south korea": "KRW", malaysia: "MYR", "new zealand": "NZD", greece: "EUR", netherlands: "EUR",
  austria: "EUR", ireland: "EUR", sweden: "SEK", norway: "NOK", denmark: "DKK", finland: "EUR",
  iceland: "ISK", qatar: "QAR", "saudi arabia": "SAR", china: "CNY", taiwan: "TWD",
  "hong kong": "HKD", "sri lanka": "LKR", bhutan: "BTN", bangladesh: "BDT", pakistan: "PKR",
  japan: "JPY", india: "INR", indonesia: "IDR", thailand: "THB", vietnam: "VND", singapore: "SGD",
  france: "EUR", italy: "EUR", spain: "EUR", portugal: "EUR", germany: "EUR", switzerland: "CHF",
  "united states": "USD", canada: "CAD", australia: "AUD", "south africa": "ZAR", turkey: "TRY",
  nepal: "NPR", "united arab emirates": "AED", "united kingdom": "GBP",
};

export function getDestinationBudgetCurrency(destination: string): string | undefined {
  const country = countryFromLabel(destination) ?? destination.trim().toLowerCase();
  return country ? localCurrencyByCountry[country] ?? profiles[country]?.currency : undefined;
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
    make("activities", "Activities and experiences estimate", "activities", profile.activities, "per_person_per_night"),
    make("local-travel", "Local transport estimate", "miscellaneous", profile.localTravel * input.nights, "per_person"),
    make("extras", "Daily essentials and extras", "shopping", profile.extras, "per_person_per_night"),
    make("buffer", "Contingency allowance", "contingency", ((profile.accommodation * input.rooms) + ((profile.food + profile.activities + profile.localTravel + profile.extras) * (input.adults + input.children))) * input.nights * 0.1, "per_trip"),
  ];
  return { items, currency: input.currency, profileFound: true, excludes: ["Flights and intercity transport", "Visa and insurance", "Live supplier prices"] };
}
