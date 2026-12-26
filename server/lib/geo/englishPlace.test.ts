import { describe, expect, it } from "vitest";
import {
  hasNonLatinScript,
  isExcludedPlaceKind,
  isJunkPlaceName,
  isValidPlacePhotoUrl,
  pickEnglishAddress,
  pickEnglishDescription,
  pickEnglishName,
  pickLocalAddress,
  pickLocalName,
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
    expect(isExcludedPlaceKind("stone", "heritage")).toBe(true);
    expect(isExcludedPlaceKind("wayside_shrine", "heritage")).toBe(true);
    expect(isExcludedPlaceKind("tomb", "heritage")).toBe(true);
    expect(isExcludedPlaceKind("nightclub", "heritage")).toBe(true);
    expect(isExcludedPlaceKind("telephone", "culture")).toBe(true);
    expect(isExcludedPlaceKind("school", "culture")).toBe(true);
    expect(isExcludedPlaceKind("museum", "culture")).toBe(false);
    expect(isExcludedPlaceKind("temple", "heritage")).toBe(false);
  });

  it("rejects placeholder SVGs, magnifying-glass icons, maps, and flags as place photos", () => {
    expect(isValidPlacePhotoUrl("https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Osaka_Castle.jpg/720px-Osaka_Castle.jpg")).toBe(true);
    expect(isValidPlacePhotoUrl("Osaka_Castle_01.jpg")).toBe(true);
    expect(isValidPlacePhotoUrl("https://upload.wikimedia.org/wikipedia/commons/9/9a/Search_icon.svg")).toBe(false);
    expect(isValidPlacePhotoUrl("File:Replace_this_image_male.svg")).toBe(false);
    expect(isValidPlacePhotoUrl("https://commons.wikimedia.org/wiki/Special:FilePath/Flag_of_Japan.png")).toBe(false);
    expect(isValidPlacePhotoUrl("https://commons.wikimedia.org/wiki/Special:FilePath/Photo_requested.png")).toBe(false);
    expect(isValidPlacePhotoUrl("https://commons.wikimedia.org/wiki/Special:FilePath/Location_map_Osaka.png")).toBe(false);
    expect(isValidPlacePhotoUrl("https://commons.wikimedia.org/wiki/Special:FilePath/Big_scan.tif")).toBe(false);
  });

  it("filters out chain coffee shops and lowercase Wikidata stub descriptions", () => {
    expect(isJunkPlaceName("Starbucks")).toBe(true);
    expect(isJunkPlaceName("McDonald's Shibuya")).toBe(true);
    expect(isJunkPlaceName("7-Eleven")).toBe(true);
    expect(isJunkPlaceName("mountain in Minō, Osaka prefecture, Japan")).toBe(true);
    expect(isJunkPlaceName("Osaka Castle")).toBe(false);
    expect(isJunkPlaceName("Kuromon Market")).toBe(false);
  });

  it("extracts distinct local-script names and addresses for Show to Driver cards", () => {
    expect(pickLocalName({ name: "清水寺", "name:en": "Kiyomizu-dera" }, "Kiyomizu-dera")).toBe("清水寺");
    expect(pickLocalName({ name: "Eiffel Tower", "name:en": "Eiffel Tower" }, "Eiffel Tower")).toBe("");
    expect(pickLocalName({ name: "Kiyomizu-dera" }, "Kiyomizu-dera")).toBe("");
    expect(
      pickLocalAddress({ "addr:city": "京都市", "addr:district": "東山区", "addr:country": "JP" }),
    ).toBe("京都市 東山区");
    expect(
      pickLocalAddress({ "addr:full": "〒605-0862 京都市東山区清水1-294", "addr:city": "京都市" }),
    ).toBe("〒605-0862 京都市東山区清水1-294");
    expect(pickLocalAddress({ "addr:city": "Paris", "addr:country": "FR" })).toBe("");
  });
});
