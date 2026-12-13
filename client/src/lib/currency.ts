export type SupportedCurrency = "INR" | "USD" | "EUR" | "GBP";
const STORAGE_KEY = "tripsforge:currency";
const supported: SupportedCurrency[] = ["INR", "USD", "EUR", "GBP"];
export function getDefaultCurrency(): SupportedCurrency {
  if (typeof Intl === "undefined") return "USD";
  const locale = Intl.DateTimeFormat().resolvedOptions().locale || "";
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  return /^en-IN/i.test(locale) || timezone === "Asia/Kolkata" ? "INR" : "USD";
}
export function getPreferredCurrency(): SupportedCurrency {
  if (typeof window === "undefined") return "USD";
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return supported.includes(saved as SupportedCurrency) ? saved as SupportedCurrency : getDefaultCurrency();
}
export function setPreferredCurrency(currency: SupportedCurrency) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, currency);
  window.dispatchEvent(new CustomEvent("tripsforge:currency-change", { detail: currency }));
}
export function formatCurrency(value: number, currency: string = getPreferredCurrency()) {
  const safeCurrency = supported.includes(currency as SupportedCurrency) ? currency : "USD";
  return new Intl.NumberFormat(safeCurrency === "INR" ? "en-IN" : "en", { style: "currency", currency: safeCurrency, maximumFractionDigits: 0 }).format(value);
}