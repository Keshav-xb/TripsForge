import { describe, expect, it } from "vitest";
import { buildTransferGuidance, buildVisitBriefing, findItineraryFit } from "./placeIntelligence";
import type { DayPlan } from "./tripData";

describe("placeIntelligence", () => {
  it("computes walk, transit, and cab/drive guidance from real coordinates", () => {
    const walk = buildTransferGuidance(
      { lat: 35.0116, lng: 135.7681 },
      { lat: 35.0155, lng: 135.772 },
    );
    expect(walk?.mode).toBe("Walk");
    expect(walk?.distanceKm).toBeLessThan(1.2);

    const transit = buildTransferGuidance(
      { lat: 35.0116, lng: 135.7681 },
      { lat: 34.9671, lng: 135.7727 },
    );
    expect(transit?.mode).toBe("Local transit or cab");
    expect(transit?.distanceKm).toBeGreaterThan(1.2);

    expect(buildTransferGuidance({ lat: 0, lng: 0 }, { lat: 35, lng: 135 })).toBeNull();
  });

  it("recommends the day with the closest existing stop to minimize backtracking", () => {
    const days: DayPlan[] = [
      {
        day: 1,
        title: "Day 1",
        subtitle: "East Kyoto",
        activities: [
          {
            id: "a1",
            time: "09:00",
            title: "Kiyomizu-dera",
            description: "",
            category: "Culture",
            cost: 0,
            duration: "90 min",
            distance: "—",
            marker: 1,
            location: { lat: 34.9949, lng: 135.785 },
          },
        ],
      },
      {
        day: 2,
        title: "Day 2",
        subtitle: "Open",
        activities: [],
      },
    ];
    // Ninenzaka is right next to Kiyomizu-dera (< 1 km).
    const fit = findItineraryFit({ lat: 34.9985, lng: 135.7805 }, days);
    expect(fit.bestDayIndex).toBe(0);
    expect(fit.bestDayNumber).toBe(1);
    expect(fit.nearestStop?.title).toBe("Kiyomizu-dera");
    expect(fit.reason).toContain("Kiyomizu-dera");
  });

  it("falls back to the lightest open day when no existing stop is nearby", () => {
    const days: DayPlan[] = [
      {
        day: 1,
        title: "Day 1",
        subtitle: "Busy",
        activities: [
          {
            id: "a1",
            time: "09:00",
            title: "Kiyomizu-dera",
            description: "",
            category: "Culture",
            cost: 0,
            duration: "90 min",
            distance: "—",
            marker: 1,
            location: { lat: 34.9949, lng: 135.785 },
          },
        ],
      },
      {
        day: 2,
        title: "Day 2",
        subtitle: "Open",
        activities: [],
      },
    ];
    // Far away (~10 km away in Arashiyama).
    const fit = findItineraryFit({ lat: 35.0094, lng: 135.6668 }, days);
    expect(fit.bestDayIndex).toBe(1);
    expect(fit.bestDayNumber).toBe(2);
    expect(fit.reason).toContain("open");
  });

  it("returns practical timing and etiquette guidance tailored by place type", () => {
    const temple = buildVisitBriefing({ name: "Senso-ji Temple", category: "heritage", kind: "temple" });
    expect(temple.bestSlot).toBe("Early morning");
    expect(temple.rulesAndEtiquette.some(rule => /modestly|shoes/i.test(rule))).toBe(true);

    const museum = buildVisitBriefing({ name: "National Museum", category: "culture", kind: "museum" });
    expect(museum.bestTimeToVisit).toMatch(/Monday/i);
    expect(museum.rulesAndEtiquette.some(rule => /flash/i.test(rule))).toBe(true);

    const market = buildVisitBriefing({ name: "Nishiki Market", category: "food", kind: "marketplace" });
    expect(market.rulesAndEtiquette.some(rule => /cash/i.test(rule))).toBe(true);
  });
});
