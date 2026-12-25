import { describe, expect, it } from "vitest";
import { getEmergencyNumbers } from "./emergencyNumbers";

describe("destination-aware emergency numbers", () => {
  it("returns local emergency numbers for recognized destinations", () => {
    expect(getEmergencyNumbers("Tokyo, Japan")).toMatchObject({
      countryLabel: "Japan",
      verified: true,
      numbers: expect.arrayContaining([{ label: "Police", number: "110" }]),
    });
    expect(getEmergencyNumbers("Jaipur, India")).toMatchObject({
      countryLabel: "India",
      verified: true,
      numbers: expect.arrayContaining([{ label: "National emergency", number: "112" }]),
    });
    expect(getEmergencyNumbers("Lisbon, Portugal")).toMatchObject({
      countryLabel: "Europe (112 network)",
      verified: true,
      numbers: [{ label: "European emergency", number: "112" }],
    });
    expect(getEmergencyNumbers("New York, United States")).toMatchObject({
      countryLabel: "United States / Canada",
      verified: true,
      numbers: [{ label: "Emergency (Police, Fire, Medical)", number: "911" }],
    });
    expect(getEmergencyNumbers("Phuket")).toMatchObject({ countryLabel: "Thailand", verified: true });
    expect(getEmergencyNumbers("Fukuoka")).toMatchObject({ countryLabel: "Japan", verified: true });
  });

  it("falls back honestly instead of showing India numbers for unknown countries", () => {
    const unknown = getEmergencyNumbers("Ulaanbaatar, Mongolia");
    expect(unknown.verified).toBe(false);
    expect(unknown.countryLabel).toBe("International");
    expect(unknown.numbers.some(item => item.number === "108")).toBe(false);
  });
});
