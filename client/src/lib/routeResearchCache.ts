const DEFAULT_TTL_MS = 15 * 60_000;
const MAX_ENTRIES = 20;

type Entry = { value: unknown; expiresAt: number };
const cache = new Map<string, Entry>();

export function getRouteResearchCache<T>(key: string, now = Date.now()): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= now) {
    cache.delete(key);
    return undefined;
  }
  // Refresh insertion order for a small LRU-like bounded cache.
  cache.delete(key);
  cache.set(key, entry);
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
