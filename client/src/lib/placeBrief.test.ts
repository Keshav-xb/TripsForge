import { describe, expect, it } from "vitest";
import {
  formatOpeningHoursShort,
  getActivityHighlight,
  summarizeForTravel,
} from "./placeBrief";

describe("placeBrief", () => {
  it("strips corporate/CEO trivia and CJK parentheticals into concise travel copy", () => {
    const raw =
      "Abeno Harukas Art Museum opened in Abeno-ku, Osaka, Japan, in 2014. Specializing in temporary exhibitions, it is located on the 16th floor of Abeno Harukas, named after the expression harukasu (晴るかす), meaning brightening up. The Museum's inaugural director is art historian Asano Shugo.";
    const summary = summarizeForTravel(raw, 160);
    expect(summary).not.toContain("晴るかす");
    expect(summary).not.toContain("inaugural director");
    expect(summary.length).toBeLessThanOrEqual(162);

    const mintRaw =
      "The Mint Museum is a cultural institution in the city. In 2018, The Mint Museum announced Todd A. Herman, PhD, as the new president and CEO. Bruce LaRowe was the Interim CEO on June 21, 2017.";
    const mintSummary = summarizeForTravel(mintRaw, 160);
    expect(mintSummary).not.toContain("Interim CEO");
    expect(mintSummary).not.toContain("Todd A. Herman");
  });

  it("provides clear category/kind activity highlights", () => {
    expect(getActivityHighlight("Heritage", "castle")).toContain("keep");
    expect(getActivityHighlight("Food", "marketplace")).toContain("local dishes");
    expect(getActivityHighlight("Culture", "museum")).toContain("collection");
  });

  it("shortens overly long opening-hours strings cleanly", () => {
    expect(formatOpeningHoursShort("Tu-Fr 10:00-20:00")).toBe("Tu-Fr 10:00-20:00");
    expect(
      formatOpeningHoursShort("Mo-Fr 09:00-18:00; Sa 10:00-17:00; Su 10:00-16:00; PH off"),
    ).toMatch(/…$/);
  });

  it("scrubs stale wrong-city and defunct-museum descriptions", () => {
    expect(
      summarizeForTravel(
        "The Mint Museum is a cultural institution in Charlotte, North Carolina, USA.",
        170,
        "Osaka",
      ),
    ).toBe("");
    expect(
      summarizeForTravel(
        "Mint Museum Randolph opened in 1936 in the original Charlotte branch of the US Mint.",
        170,
        "Osaka, Japan",
      ),
    ).toBe("");
    expect(
      summarizeForTravel(
        "The Osaka City Museum is a former museum in Osaka Castle Park.",
        170,
        "Osaka",
      ),
    ).toBe("");
    expect(
      summarizeForTravel(
        "Osaka Museum of History overlooks Osaka Castle with full-scale reconstructions of ancient Naniwa.",
        170,
        "Osaka",
      ),
    ).toContain("Osaka Museum of History");
  });
});
