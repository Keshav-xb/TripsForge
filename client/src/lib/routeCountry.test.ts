import { describe, expect, it } from "vitest";
import { countryFromLabel, isIndiaRoute, isInternationalRoute } from "./routeCountry";

describe("route country normalization", () => {
  it("recognizes India by name and ISO code", () => {
    expect(isIndiaRoute("Jammu, India", "Delhi, IN")).toBe(true);
    expect(countryFromLabel("Delhi, IN")).toBe("india");
  });

  it("treats aliases and canonical names as the same country", () => {
    expect(isInternationalRoute("New York, US", "Boston, United States")).toBe(false);
    expect(isInternationalRoute("London, UK", "Manchester, GB")).toBe(false);
  });

  it("handles multi-part country suffixes", () => {
    expect(isInternationalRoute("Seoul, Korea, Republic of", "Busan, South Korea")).toBe(false);
    expect(isInternationalRoute("Seoul, South Korea", "Tokyo, Japan")).toBe(true);
  });

  it("does not assume a country when the label has no country suffix", () => {
    expect(countryFromLabel("Jammu")).toBeUndefined();
    expect(isInternationalRoute("Jammu", "Delhi, India")).toBe(false);
  });
});
