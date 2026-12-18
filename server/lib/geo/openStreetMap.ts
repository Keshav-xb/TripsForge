/**
 * Free, source-backed geographic services for TripsForge.
 *
 * Public endpoints are best-effort, not an SLA-backed production service.
 * This module uses a bounded per-process cache and per-provider request pacing.
 * Serverless instances do not share state, so this is best-effort protection,
 * not a global rate limiter or a substitute for a hosted cache.
 */
const USER_AGENT = "TripsForge/1.0 (+https://www.tripsforge.com; contact: contact@tripsforge.com)";

const timeoutMs = 8_000;
const cacheTtlMs = 5 * 60_000;
const maxCacheEntries = 300;
const responseCache = new Map<string, { expiresAt: number; value: unknown }>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const nextProviderRequestAt = new Map<string, number>();

async function waitForProviderSlot(host: string): Promise<void> {
  const intervalMs = host === "nominatim.openstreetmap.org" ? 1_100
    : host === "overpass-api.de" ? 1_000
    : 250;
  const now = Date.now();
  const scheduledAt = Math.max(now, nextProviderRequestAt.get(host) ?? now);
  nextProviderRequestAt.set(host, scheduledAt + intervalMs);
  const waitMs = scheduledAt - now;
  if (waitMs > 0) await new Promise(resolve => setTimeout(resolve, waitMs));
}

async function getJson<T>(url: URL): Promise<T> {
  const key = url.toString();
  const cached = responseCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value as T;
  if (cached) responseCache.delete(key);
  const pending = inFlightRequests.get(key)¶»§q«^