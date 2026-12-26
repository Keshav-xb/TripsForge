/**
 * Preloads a list of image URLs with per-image timeouts and an overall ceiling
 * so pages can reveal complete imagery smoothly without ever hanging on a slow host.
 */
export function preloadImage(url: string, timeoutMs = 2800): Promise<boolean> {
  if (!url || typeof window === "undefined") return Promise.resolve(false);
  return new Promise<boolean>(resolve => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), timeoutMs);
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.onload = () => {
      if (typeof img.decode === "function") {
        void img.decode().catch(() => undefined).finally(() => finish(true));
      } else {
        finish(true);
      }
    };
    img.onerror = () => finish(false);
    img.src = url;
  });
}

export async function preloadImages(
  urls: Array<string | undefined | null>,
  options?: { maxCount?: number; perImageTimeoutMs?: number; overallTimeoutMs?: number },
): Promise<string[]> {
  const unique = Array.from(
    new Set(urls.filter((url): url is string => Boolean(url && url.trim()))),
  ).slice(0, options?.maxCount ?? 8);

  if (!unique.length) return [];

  const failed: string[] = [];
  const perImageTimeout = options?.perImageTimeoutMs ?? 2600;
  const overallTimeout = options?.overallTimeoutMs ?? 3800;

  await Promise.race([
    Promise.all(
      unique.map(async url => {
        const ok = await preloadImage(url, perImageTimeout);
        if (!ok) failed.push(url);
      }),
    ),
    new Promise<void>(resolve => window.setTimeout(resolve, overallTimeout)),
  ]);

  return failed;
}

/** Capitalizes the opening letter of lowercase Wikidata/OSM descriptions like "metropolitan zoo in…". */
export function capitalizeSentence(text?: string): string {
  const value = (text ?? "").trim();
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}
