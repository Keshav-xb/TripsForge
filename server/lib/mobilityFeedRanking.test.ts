import { describe, expect, it } from "vitest";
import { rankMobilityBusFeed } from "./mobilityFeedRanking";

describe("rankMobilityBusFeed", () => {
  it("matches municipality and state from full geocoder labels", () => {
    const jammuFeed = { name: "Jammu city bus", provider: "Local transit", municipality: "Jammu", subdivisionName: "Jammu and Kashmir" };
    const unrelatedFeed = { name: "Chennai city bus", provider: "Local transit", municipality: "Chennai", subdivisionName: "Tamil Nadu" };
    expect(rankMobilityBusFeed(jammuFeed, "Jammu, Jammu and Kashmir, India", "Srinagar, Jammu and Kashmir, India"))
      .toBeGreaterThan(rankMobilityBusFeed(unrelatedFeed, "Jammu, Jammu and Kashmir, India", "Srinagar, Jammu and Kashmir, India"));
  });

  it("can match a city name when the input is not a comma-separated address", () => {
    const feed = { name: "Jammu public transport", provider: "Local transit", municipality: "Jammu", subdivisionName: "Jammu and Kashmir" };
    expect(rankMobilityBusFeed(feed, "Jammu", "Srinagar")).toBeGreaterThan(0);
  });

  it("does not give unrelated feeds a positive geographic score", () => {
    const feed = { name: "Chennai public transport", provider: "Local transit", municipality: "Chennai", subdivisionName: "Tamil Nadu" };
    expect(rankMobilityBusFeed(feed, "Jammu, Jammu and Kashmir, India", "Srinagar, Jammu and Kashmir, India")).toBe(0);
  });
  it("does not match feeds with missing location metadata", () => {
    const feed = { name: "Unspecified feed", provider: "Transit", municipality: "", subdivisionName: "" };
    expect(rankMobilityBusFeed(feed, "Jammu, Jammu and Kashmir, India", "Srinagar, Jammu and Kashmir, India")).toBe(0);
  });

  it("normalizes diacritics in feed location names", () => {
    const feed = { name: "Jammu bus", provider: "Transit", municipality: "Jammú", subdivisionName: "Jammu and Kashmir" };
    expect(rankMobilityBusFeed(feed, "Jammu, Jammu and Kashmir, India", "Srinagar, Jammu and Kashmir, India")).toBeGreaterThan(0);
  });

});
