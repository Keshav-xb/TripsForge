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
  const pending = inFlightRequests.get(key);¶»§q«^u°¹¥¹±Õ‘•Ì ‰=}AI=Y%I}!QQA|ÐÀÌˆ¤¤Ñ¡É½Ü•ÉÉ½Èì(€€€ô(€ô(€¥˜€ …‘…Ñ„¤Ñ¡É½Ü±…ÍÑÉÉ½È¥¹ÍÑ…¹•½˜ÉÉ½È€ü±…ÍÑÉÉ½È€è¹•ÜÉÉ½È ‰=}AI=Y%I}U9Y%1	1ˆ¤ì(€É•ÑÕÉ¸€¡‘…Ñ„¹•±•µ•¹ÑÌ€üümt¤¹µ…À¡¥Ñ•´€ôø€¡ì(€€€¥è½Í´è‘í¥Ñ•´¹ÑåÁ•ôè‘í¥Ñ•´¹¥‘õ€°(€€€¹…µ”è¥Ñ•´¹Ñ…Ìü¹¹…µ”€üü€ˆˆ°(€€€…Ñ•½Éäè¥Ñ•´¹Ñ…Ìü¹Ñ½ÕÉ¥Í´€üü¥Ñ•´¹Ñ…Ìü¹¡¥ÍÑ½É¥Œ€üü¥Ñ•´¹Ñ…Ìü¹…µ•¹¥Ñä€üü€‰Á±…”ˆ°(€€€±½…Ñ¥½¸èì(€€€€€±…Ðè¥Ñ•´¹±…Ð€üü¥Ñ•´¹•¹Ñ•Èü¹±…Ð€üü€À°(€€€€€±¹œè¥Ñ•´¹±½¸€üü¥Ñ•´¹•¹Ñ•Èü¹±½¸€üü€À°(€€€ô°(€€€Í½ÕÉ”è€‰=Á•¹MÑÉ••Ñ5…Àˆ°(€€€Í½ÕÉ•UÉ°è¡ÑÑÁÌè¼½ÝÝÜ¹½Á•¹ÍÑÉ••Ñµ…À¹½Éœ¼‘í¥Ñ•´¹ÑåÁ•ô¼‘í¥Ñ•´¹¥‘õ€°(€ô¤¤¹™¥±Ñ•È¡¥Ñ•´€ôø¥Ñ•´¹¹…µ”€˜˜¥Ñ•´¹±½…Ñ¥½¸¹±…Ð€„ôô€À€˜˜¥Ñ•´¹±½…Ñ¥½¸¹±¹œ€„ôô€À¤(€€€€¹Í±¥” À°¥¹ÁÕÐ¹±¥µ¥Ð€üü€ÐÀ¤ì)ô()•áÁ½ÉÐ…Íå¹Œ™Õ¹Ñ¥½¸•ÑI½…‘I½ÕÑ”¡ÍÑ½ÁÌè•½A½¥¹Ñmt¤ì(€¥˜€¡ÍÑ½ÁÌ¹±•¹Ñ €ð€ÈñðÍÑ½ÁÌ¹±•¹Ñ €ø€ÄÈ¤Ñ¡É½Ü¹•ÜÉÉ½È ‰I=UQ}IEU%IM|É}Q=|ÄÉ}MQ=ALˆ¤ì(€½¹ÍÐ½½É‘¥¹…Ñ•Ì€ôÍÑ½ÁÌ¹µ…À¡Á½¥¹Ð€ôø€‘íÁ½¥¹Ð¹±¹ô°‘íÁ½¥¹Ð¹±…Ñõ€¤¹©½¥¸ ˆìˆ¤ì(€½¹ÍÐÕÉ°€ô¹•ÜUI0¡¡ÑÑÁÌè¼½É½ÕÑ•È¹ÁÉ½©•Ðµ½ÍÉ´¹½Éœ½É½ÕÑ”½ØÄ½‘É¥Ù¥¹œ¼‘í½½É‘¥¹…Ñ•Íõ€¤ì(€ÕÉ°¹Í•…É¡A…É…µÌ¹Í•Ð ‰½Ù•ÉÙ¥•Üˆ°€‰™Õ±°ˆ¤ì(€ÕÉ°¹Í•…É¡A…É…µÌ¹Í•Ð ‰•½µ•ÑÉ¥•Ìˆ°€‰Á½±å±¥¹”ˆ¤ì(€ÕÉ°¹Í•…É¡A…É…µÌ¹Í•Ð ‰ÍÑ•ÁÌˆ°€‰™…±Í”ˆ¤ì(€½¹ÍÐ‘…Ñ„€ô…Ý…¥Ð•Ñ)Í½¸ñì(€€€½‘”èÍÑÉ¥¹œì(€€€É½ÕÑ•ÌüèÉÉ…äñì‘¥ÍÑ…¹”è¹Õµ‰•Èì‘ÕÉ…Ñ¥½¸è¹Õµ‰•Èì•½µ•ÑÉäèÍÑÉ¥¹œôøì(€€€Ý…åÁ½¥¹ÑÌüèÉÉ…äñì¹…µ”èÍÑÉ¥¹œì±½…Ñ¥½¸èm¹Õµ‰•È°¹Õµ‰•Étôøì(€ôø¡ÕÉ°¤ì(€½¹ÍÐÉ½ÕÑ”€ô‘…Ñ„¹É½ÕÑ•Ìü¹lÁtì(€¥˜€¡‘…Ñ„¹½‘”€„ôô€‰=¬ˆñð€…É½ÕÑ”¤É•ÑÕÉ¸¹Õ±°ì(€É•ÑÕÉ¸ì(€€€ÁÉ½Ù¥‘•Èè€‰=MI4ÁÕ‰±¥Œ‘•µ¼€¡=Á–ÚîÆ­y