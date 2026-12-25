export const SUPPORTED_CURRENCIES = ["INR", "USD", "EUR", "GBP", "JPY", "NZD", "AUD", "CAD", "CHF", "SGD", "AED"] as const;
export type SupportedCurrency = typeof SUPPORTED_CURRENCIES[number];
const STORAGE_KEY = "tripsforge:currency";
const supported: readonly string[] = SUPPORTED_CURRENCIES;
const regionCurrency: Record<string, SupportedCurrency> = {
  IN: "INR", US: "USD", GB: "GBP", IE: "EUR", DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", PT: "EUR",
  NL: "EUR", BE: "EUR", AT: "EUR", FI: "EUR", GR: "EUR", JP: "JPY", NZ: "NZD", AU: "AUD",
  CA: "CAD", CH: "CHF", SG: "SGD", AE: "AED",
};
const timezoneCurrency: Record<string, SupportedCurrency> = {
  "Asia/Kolkata": "INR",
  "Asia/Calcutta": "INR",
  "Asia/Tokyo": "JPY",
  "Pacific/Auckland": "NZD",
  "Australia/Sydney": "AUD",
  "Australia/Melbourne": "AUD",
  "Australia/Brisbane": "AUD",
  "Australia/Perth": "AUD",
  "Australia/Adelaide": "AUD",
  "Europe/London": "GBP",
  "Europe/Dublin": "EUR",
  "Europe/Paris": "EUR",
  "Europe/Berlin": "EUR",
  "Europe/Madrid": "EUR",
  "Europe/Rome": "EUR",
  "Europe/Amsterdam": "EUR",
  "Europe/Brussels": "EUR",
  "Europe/Vienna": "EUR",
  "Europe/Lisbon": "EUR",
  "Europe/Athens": "EUR",
  "Europe/Helsinki": "EUR",
  "Europe/Zurich": "CHF",
  "Asia/Singapore": "SGD",
  "Asia/Dubai": "AED",
  "America/Toronto": "CAD",
  "America/Vancouver": "CAD",
};

export function getDefaultCurrency(): SupportedCurrency {
  if (typeof Intl === "undefined") return "USD";
  // Prefer timezone first because browsers in India/Europe/Asia often report en-US locale.
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  if (timezone && timezoneCurrency[timezone]) return timezoneCurrency[timezone];
  const locale = Intl.DateTimeFormat().resolvedOptions().locale || "";
  try {
    const region = new Intl.Locale(locale).maximize().region;
    if (region && regionCurrency[region]) return regionCurrency[region];
  } catch { /* Older runtimes fall back to USD. */ }
  return "USD";
}
export function getPreferredCurrency(): SupportedCurrency {
  if (typeof window === "undefined") return "USD";
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return supported.includes(saved ?? "") ? saved as SupportedCurrency : getDefaultCurrency();
}
export function setPreferredCurrency(currency: SupportedCurrency) {
  if (typeof window === "undefined" || !supported.includes(currency)) return;
  window.localStorage.setItem(STORAGE_KEY, currency);
  window.dispatchEvent(new CustomEvent("tripsforge:currency-change", { detail: currency }));
}
export function formatCurrency(value: number, currency: string = getPreferredCurrency()) {
  const safeCurrency = supported.includes(currency) ? currency : "USD";
  return new Intl.NumberFormat(undefined, { style: "currency", currency: safeCurrency, maximumFractionDigits: 0 }).format(value);
}
export function getBudgetBands(currency: SupportedCurrency) {
  const bands: Record<SupportedCurrency, [number, number]> = {
    INR: [50000, 150000], USD: [600, 1800], EUR: [550, 1650], GBP: [450, 1350],
    JPY: [90000, 270000], NZD: [900, 2700], AUD: [900, 2700], CAD: [800, 2400],
    CHF: [550, 1650], SGD: [800, 2400], AED: [2200, 6600],
  };
  return bands[currency];
}
