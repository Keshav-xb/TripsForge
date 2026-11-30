import { resolveAirportCoordinates } from "./gatewayDiscovery.js";

type TimezoneResponse = { timeZone?: string; timeZoneId?: string; timezone?: string };

const timezoneCache = new Map<string, { expiresAt: number; timezone: string }>();
const pending = new Map<string, Promise<string | undefined>>();

export function resolveAirportTimezone(iataCode: string): Promise<string | undefined> {
  const code = iataCode.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) return Promise.resolve(undefined);
  const cached = timezoneCache.get(code);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.timezone);
  const existing = pending.get(code);
  if (existing) return existing;
  const task = (async () => {
    try {
      const coordinates = await resolveAirportCoordinates(code);
      if (!coordinates) return undefined;
      const url = new URL("https://www.timeapi.io/api/TimeZone/coordinate");
      url.searchParams.set("latitude", String(coordinates.lat));
      url.searchParams.set("longitude", String(coordinates.lng));
      const response = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { accept: "application/json" } });
      if (!response.ok) return undefined;
      const body = await response.json() as TimezoneResponse;
      const timezone = body.timeZone ?? body.timeZoneId ?? body.timezone;
      if (!timezone || !timezone.includes("/")) return undefined;
      try {
        new Intl.DateTimeFormat("en", { timeZone: timezone }).format(new Date());
      } catch {
        return undefined;
      }
      timezoneCache.set(code, { timezone, expiresAt: Date.now() + 30 * 24 * 60 * 60_000 });
      return timezone;
    } catch {
      return undefined;
    } finally {
      pending.delete(code);
    }
  })();
  pending.set(code, task);
  return task;
}


/** Convert a provider timestamp into the calendar date at the destination airport. */
export function localArrivalDateAtTimezone(arrivalAt: string, timezone: string): string | undefined {
  const value = arrivalAt.trim();
  // Require an explicit offset or Z. A timezone-less timestamp is ambiguous and must not
  // be used to query date-sensitive rail or bus timetables.
  if (!/(?:Z|[+-]\\d{2}:?\\d{2})$/i.test(value)) return undefined;
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return undefined;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(instant);
    const get = (type: string) => parts.find(part => part.type === type)?.value;
    const year = get("year"), month = get("month"), day = get("day");
    if (!year || !month || !day) return undefined;
    return `${year}-${month}-${day}`;
  } catch {
    return undefined;
  }
}
