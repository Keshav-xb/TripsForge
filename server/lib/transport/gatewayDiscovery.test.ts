import { describe, expect, it, vi } from "vitest";
import { discoverGateways, distanceKm, enrichGatewayWithAirportMetadata, normalizeGatewaySearchRadius, normalizeGateways } from "./gatewayDiscovery";

describe("transport gateway discovery", () => {
  it("validates and bounds the gateway search radius", () => {
    expect(normalizeGatewaySearchRadius()).toBe(150);
    expect(normalizeGatewaySearchRadius(12)).toBe(25);
    expect(normalizeGatewaySearchRadius(450)).toBe(300);
    expect(normalizeGatewaySearchRadius(-1)).toBeUndefined();
    expect(normalizeGatewaySearchRadius(Number.NaN)).toBeUndefined();
    expect(normalizeGatewaySearchRadius(Number.POSITIVE_INFINITY)).toBeUndefined();
  });

  it("skips external requests for invalid coordinates or radius", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    try {
      const invalidCoordinates = await discoverGateways({
        origin: { lat: 91, lng: 0 },
        destination: { lat: 0, lng: 0 },
      });
      const invalidRadius = await discoverGateways({
        origin: { lat: 0, lng: 0 },
        destination: { lat: 1, lng: 1 },
        radiusKm: Number.NaN,
      });
      expect(invalidCoordinates.origin).toEqual([]);
      expect(invalidCoordinates.destination).toEqual([]);
      expect(invalidRadius.origin).toEqual([]);
      expect(invalidRadius.destination).toEqual([]);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it¶»§q«^u½Õ¹ÑÉäˆ°µ½‘”è€‰™±¥¡Ğˆ…Ì½¹ÍĞ°(€€€€€±…Ğè€ÌÈ¸Øä°±¹œè€ÜĞ¸àÌ°‘¥ÍÑ…¹•-´è€È°Í½ÕÉ”è€‰=Á•¹MÑÉ••Ñ5…Àˆ…Ì½¹ÍĞ°(€€€ôì(€€€½¹ÍĞ•¹É¥¡•€ô•¹É¥¡…Ñ•İ…å]¥Ñ¡¥ÉÁ½ÉÑ5•Ñ…‘…Ñ„¡…Ñ•İ…ä°ì(€€€€€¥…Ñ…½‘”è€‰%a(ˆ°½Õ¹ÑÉå½‘”è€‰¥¸ˆ°…¥ÉÁ½ÉÑQåÁ”è€‰µ•‘¥Õµ}…¥ÉÁ½ÉĞˆ°(€€€ô¤ì(€€€•áÁ•Ğ¡•¹É¥¡•¹¥…Ñ…½‘”¤¹Ñ½	” ‰%a(ˆ¤ì(€€€•áÁ•Ğ¡•¹É¥¡•¹½Õ¹ÑÉå½‘”¤¹Ñ½	” ‰%8ˆ¤ì(€€€•áÁ•Ğ¡•¹É¥¡•¹…¥ÉÁ½ÉÑQåÁ”¤¹Ñ½	” ‰µ•‘¥Õµ}…¥ÉÁ½ÉĞˆ¤ì(€ô¤ì)ô¤ì(