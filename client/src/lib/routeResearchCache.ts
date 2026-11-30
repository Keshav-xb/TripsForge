const DEFAULT_TTL_MS = 15 * 60_000;
const MAX_STALE_MS = 24 * 60 * 60_000;
const MAX_ENTRIES = 20;

type Entry = { value: unknown; expiresAt: number };
const cache = new Map<string, Entry>();

function touch(key: string, entry: Entry): void {
  cache.delete(key);
  cache.set(key, entry);
}

export function getRouteResearchCache<T>(key: string, now = Date.now()): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= now) {
    if (now > entry.expiresAt + MAX_STALE_MS) cache.delete(key);
    return undefined;
  }
  // Refresh insertion order for a small LRU-like bounded cache.
  touch(key, entry);
  return entry.value as T;
}

/**
 * Returns an expired snapshot for immediate display while a fresh lookup runs.
 * Stale snapshots are retained for at most 24 hours beyond their normal TTL.
 */
export function getStaleRouteResearchCache<T>(key: string, now = Date.now()): T | undefined {
  const entry = cache.get(key);
  if (!entry || entry.expiresAt > now) return undefined;
  if (now > entry.expiresAt + MAX_STALE_MS) {
    cache.delete(key);
    return undefined;
  }
  touch(key, entry);
  return entry.value as T;
}

export function setRouteResearchCache<T>(key: string, value: T, now = Date.now(), ttlMs = DEFAULT_TTL_MS): void {
  if (!key.trim() || !Number.isFinite(ttlMs) || ttlMs <= 0) return;
  cache.delete(key);
  cache.set(key, { value, expiresAt: now + ttlMs });
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

export function clearRouteResearchCache(): void {
  cache.clear();
}
