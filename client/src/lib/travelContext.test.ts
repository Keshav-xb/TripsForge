import { describe, expect, it } from "vitest";
import { computeFlightContext, getOutboundRealityInfo } from "./travelContext";

describe("computeFlightContext", () => {
  it("flags Delhi to New York as long-haul with accurate winter IST -> EST offset", () => {
    const ctx = computeFlightContext({
      originLabel: "New Delhi, India",
      destinationLabel: "New York, United States",
      originPoint: { lat: 28.6139, lng: 77.209 },
      destinationPoint: { lat: 40.7128, lng: -74.006 },
      travelDate: "2027-01-15",
    });

    expect(ctx).not.toBeNull();
    expect(ctx!.isLongHaul).toBe(true);
    expect(ctx!.distanceKm).toBeGreaterThan(11500);
    expect(ctx!.estimatedHours).toBeGreaterThan(14);
    expect(ctx!.offsetHours).toBe(-10.5);
    expect(ctx!.timezoneShiftLabel).toBe("IST → EST, -10.5 hrs");
    expect(ctx!.recommendedFirstStopHour).toBe(15);
  });

  it("handles EDT daylight saving offset in July accurately", () => {
    const ctx = computeFlightContext({
      originLabel: "Delhi, India",
      destinationLabel: "New York, United States",
      originPoint: { lat: 28.6139, lng: 77.209 },
      destinationPoint: { lat: 40.7128, lng: -74.006 },
      travelDate: "2027-07-15",
    });

    expect(ctx?.offsetHours).toBe(-9.5);
    expect(ctx?.timezoneShiftLabel).toBe("IST → EDT, -9.5 hrs");
  });

  it("marks domestic short-haul flights as non-long-haul with 9 AM start", () => {
    const ctx = computeFlightContext({
      originLabel: "Delhi, India",
      destinationLabel: "Jaipur, India",
      originPoint: { lat: 28.6139, lng: 77.209 },
      destinationPoint: { lat: 26.9124, lng: 75.7873 },
      travelDate: "2027-02-10",
    });

    expect(ctx).not.toBeNull();
    expect(ctx!.isLongHaul).toBe(false);
    expect(ctx!.offsetHours).toBe(0);
    expect(ctx!.recommendedFirstStopHour).toBe(9);
  });
});

describe("getOutboundRealityInfo", () => {
  it("returns USD, visa lead-time, and eSIM details for Delhi -> New York", () => {
    const info = getOutboundRealityInfo("Delhi, India", "New York, United States");
    expect(info).not.toBeNull();
    expect(info!.destinationCurrency).toBe("USD");
    expect(info!.visaStat).toBe("3–6+ mo");
    expect(info!.esimStat).toBe("US eSIM");
    expect(info!.visaLeadTime).toMatch(/B1\/B2/i);
    expect(info!.esimNote).toMatch(/eSIM|Activate/i);
  });

  it("returns null for domestic India routes", () => {
    expect(getOutboundRealityInfo("Delhi, India", "Goa, India")).toBeNull();
  });

  it("returns null for non-India origins", () => {
    expect(getOutboundRealityInfo("London, United Kingdom", "New York, United States")).toBeNull();
  });
});
