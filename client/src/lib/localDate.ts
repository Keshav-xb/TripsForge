/** Timezone-safe calendar date helpers using the caller's local wall-clock date. */

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function localDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidLocalIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && localDateString(date) === value;
}

export function parseLocalIsoDate(value: string): Date | undefined {
  if (!isValidLocalIsoDate(value)) return undefined;
  return new Date(`${value}T12:00:00`);
}

export function addLocalDays(isoDate: string, days: number): string {
  const base = parseLocalIsoDate(isoDate) ?? new Date();
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days, 12);
  return localDateString(next);
}

export function diffLocalDays(startIso: string, endIso: string): number {
  const start = parseLocalIsoDate(startIso);
  const end = parseLocalIsoDate(endIso);
  if (!start || !end) return 0;
  const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((utcEnd - utcStart) / 86_400_000);
}

export function detectBrowserCountryCode(fallback = "IN"): string {
  if (typeof navigator === "undefined") return fallback;
  const locales = [navigator.language, ...(navigator.languages ?? [])].filter(Boolean);
  for (const locale of locales) {
    const match = locale.match(/[-_]([A-Za-z]{2})\b/);
    if (match) return match[1].toUpperCase();
  }
  return fallback;
}
