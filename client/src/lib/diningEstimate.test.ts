import { describe, expect, it } from "vitest";
import {
  estimateMealPrice,
  estimateStayTiers,
  getDiningCompareLink,
} from "./diningEstimate";

describe("diningEstimate", () => {
  it("prefers explicit venue price tags over regional estimates", () => {
    const meal = estimateMealPrice({
      destination: "Osaka, Japan",
      currency: "INR",
      priceTag: "¥1,000–¥1,500",
    });
    expect(meal.isProviderTag).toBe(true);
    expect(meal.label).toBe("¥1,000–¥1,500");
  });

  it("estimates meal ranges in the user's trip currency scaled by cuisine tier", () => {
    const ramen = estimateMealPrice({
      destination: "Osaka, Japan",
      currency: "JPY",
      kind: "restaurant",
      cuisine: "ramen",
      name: "Ichiran Ramen",
    });
    const kaiseki = estimateMealPrice({
      destination: "Osaka, Japan",
      currency: "JPY",
      kind: "restaurant",
      cuisine: "kaiseki",
      name: "Koryouri Kaiseki",
    });

    expect(ramen.isProviderTag).toBe(false);
    expect(ramen.tierLabel).toBe("$");
    expect(ramen.label).toMatch(/^Est\. /);
    expect(kaiseki.tierLabel).toBe("$$$");
    expect(kaiseki.min).toBeGreaterThan(ramen.max);

    const inrCafe = estimateMealPrice({
      destination: "Jaipur, India",
      currency: "INR",
      kind: "cafe",
      name: "Tapri Coffee",
    });
    expect(inrCafe.label).toContain("₹");
    expect(inrCafe.tierLabel).toBe("$");
  });

  it("returns 3 realistic nightly stay tiers in the requested currency", () => {
    const tiers = estimateStayTiers("Osaka, Japan", "INR");
    expect(tiers).toHaveLength(3);
    expect(tiers[0].label).toBe("Budget & hostels");
    expect(tiers[1].label).toBe("Mid-range hotels");
    expect(tiers[2].label).toBe("Boutique & luxury");
    expect(tiers[0].range).toContain("₹");
    expect(tiers[0].range).toContain("/ night");
  });

  it("returns region-smart menu and price comparison links", () => {
    const japan = getDiningCompareLink({
      name: "Kuromon Market",
      cityName: "Osaka",
      localName: "黒門市場",
    });
    expect(japan.label).toBe("Menu & Tabelog");
    expect(japan.url).toContain("tabelog");

    const india = getDiningCompareLink({
      name: "LMB",
      cityName: "Jaipur",
    });
    expect(india.label).toBe("Menu & Zomato");
    expect(india.url).toContain("zomato");

    const europe = getDiningCompareLink({
      name: "Cafe de Flore",
      cityName: "Paris",
    });
    expect(europe.label).toBe("Menu & prices");
    expect(europe.url).toContain("menu+price");
  });
});
