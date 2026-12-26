import { describe, expect, it } from "vitest";
import {
  hasNonLatinScript,
  isExcludedPlaceKind,
  pickEnglishAddress,
  pickEnglishDescription,
  pickEnglishName,
} from "./englishPlace";

describe("englishPlace helpers", () => {
  it("detects Japanese and other non-Latin scripts accurately", () => {
    expect(hasNonLatinScript("ロームシアター京都")).toBe(true);
    expect(hasNonLatinScript("京都市")).toBe(true);
    expect(hasNonLatinScript("ROHM Theatre Kyoto")).toBe(false);
    expect(hasNonLatinScript("Kiyomizu-dera")).toBe(false);
  });

  it("prefers English OSM names over raw local-script tags", () => {
    expect(
      pickEnglishName({ name: "ロームシアター京都", "name:en": "ROHM Theatre Kyoto" }),
    ).toBe("ROHM Theatre Kyoto");
    expect(
      pickEnglishName({ name: "清水寺", int_name: "Kiyomizu-dera" }),
    ).toBe("Kiyomizu-dera");
    expect(pickEnglishName({ name: "後宇多天皇陵" })).toBe("後宇多天皇陵");
  });

  it("filters out raw non-Latin address fragments and descriptions", () => {
    expect(
      pickEnglishAddress({ "addr:city": "京都市", "addr:country": "JP" }),
    ).toBe("JP");
    expect(
      pickEnglishAddress({ "addr:city:en": "Kyoto", "addr:country:en": "Japan" }),
    ).toBe("Kyoto, Japan");
    expect(
      pickEnglishDescription({ description: "京都の劇場", "description:en": "Modern concert hall in Kyoto." }),
    ).toBe("Modern concert hall in Kyoto.");
    expect(pickEnglishDescription({ description: "京都の劇場" })).toBe("");
  });

  it("excludes hotels and junk OSM elements from attraction discovery", () => {
    expect(isExcludedPlaceKind("hotel", "lodging")).toBe(true);
    expect(isExcludedPlaceKind("boundary_stone", "heritage")).toBe(true);
    expect(isExcludedPlaceKind("telephone", "culture")).toBe(true);
    expect(isExcludedPlaceKind("school", "culture")).toBe(true);
    expect(isExcludedPlaceKind("museum", "culture")).toBe(false);
    expect(isExcludedPlaceKind("temple", "heritage")).toBe(false);
  });
});
