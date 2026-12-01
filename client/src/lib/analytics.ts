type AnalyticsConfig = { endpoint?: string; websiteId?: string };

export function analyticsScriptUrl(endpoint?: string): string | null {
  if (!endpoint?.trim()) return null;
  try {
    const url = new URL(endpoint.trim());
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const path = url.pathname.replace(/\/+$/, "");
    return `${url.origin}${path}/umami`;
  } catch {
    return null;
  }
}

export function initializeAnalytics(config: AnalyticsConfig = {}): boolean {
  const endpoint = config.endpoint ?? import.meta.env.VITE_ANALYTICS_ENDPOINT;
  const websiteId = config.websiteId ?? import.meta.env.VITE_ANALYTICS_WEBSITE_ID;
  const src = analyticsScriptUrl(endpoint);
  if (!src || !websiteId?.trim() || typeof document === "undefined") return false;
  if (document.getElementById("tripsforge-analytics")) return false;

  const script = document.createElement("script");
  script.id = "tripsforge-analytics";
  script.defer = true;
  script.src = src;
  script.dataset.websiteId = websiteId.trim();
  script.referrerPolicy = "strict-origin-when-cross-origin";
  document.head.appendChild(script);
  return true;
}
