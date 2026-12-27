import { describe, expect, it } from "vitest";
import {
  buildFlightPartnerOptions,
  buildStayPartnerOptions,
  cleanRoomName,
  formatBoardLabel,
  formatGuestScoreLabel,
  getDiningPhotoFallback,
  getRegionDiningPartner,
  sanitizeDisplayAddress,
} from "./bookingPartners";

describe("bookingPartners", () => {
  it("strips supplier promo brackets, repeated meal tags, and sales copy from room names", () => {
    const royalPark = cleanRoomName(
      "Standard Double room, Non-smoking (Compact shower booth only) [Rakuten Super SALE]Adjacent to the station! Perfectly located with excellent access, ideal as a base for sightseeing! (Room only) [Room only]",
    );
    expect(royalPark.title).toBe("Standard Double room");
    expect(royalPark.smokeLabel).toBe("Non-smoking");
    expect(royalPark.notes).toContain("Compact shower booth only");
    expect(royalPark.title).not.toContain("Rakuten");
    expect(royalPark.title).not.toContain("Adjacent");

    const miyako = cleanRoomName("Standard, Superior Twin room, Non-smoking【Multi-night");
    expect(miyako.title).toBe("Standard, Superior Twin room");
    expect(miyako.smokeLabel).toBe("Non-smoking");
    expect(miyako.title).not.toContain("Multi-night");
  });

  it("rejects bare numeric broken OSM addresses such as '1'", () => {
    expect(sanitizeDisplayAddress("1")).toBe("");
    expect(sanitizeDisplayAddress("2-3")).toBe("");
    expect(sanitizeDisplayAddress("  ")).toBe("");
    expect(sanitizeDisplayAddress("2-11-50 Nambanaka, Naniwa-ku")).toBe("2-11-50 Nambanaka, Naniwa-ku");
  });

  it("formats guest scores and board labels cleanly", () => {
    expect(formatGuestScoreLabel(9.4)).toBe("Exceptional");
    expect(formatGuestScoreLabel(8.8)).toBe("Superb");
    expect(formatGuestScoreLabel(8.1)).toBe("Very good");
    expect(formatBoardLabel("BI")).toBe("Breakfast included");
    expect(formatBoardLabel("RO")).toBe("Room only");
  });

  it("picks matching self-hosted cuisine fallback photography", () => {
    expect(getDiningPhotoFallback({ kind: "cafe", name: "Moto coffee" }).src).toBe("/assets/dining-cafe.jpg");
    expect(getDiningPhotoFallback({ kind: "cake", name: "GOKAN" }).src).toBe("/assets/dining-bakery.jpg");
    expect(getDiningPhotoFallback({ cuisine: "Japanese · okonomiyaki" }).src).toBe("/assets/dining-street.jpg");
    expect(getDiningPhotoFallback({ cuisine: "Ramen" }).src).toBe("/assets/dining-japanese.jpg");
    expect(getDiningPhotoFallback({ cuisine: "French" }).src).toBe("/assets/dining-bistro.jpg");
  });

  it("builds prefilled stay partner options and region-smart dining badges", () => {
    const partners = buildStayPartnerOptions({
      hotelName: "Centara Grand Hotel Osaka",
      cityName: "Osaka",
      startDate: "2026-12-28",
      endDate: "2026-12-31",
      adults: 2,
      nights: 3,
    });
    expect(partners.map(p => p.id)).toEqual(["tripsforge", "booking", "agoda", "expedia"]);
    expect(partners[1].href).toContain("checkin=2026-12-28");
    expect(partners[1].href).toContain("checkout=2026-12-31");

    expect(getRegionDiningPartner({ name: "GOKAN", cityName: "Osaka" }).label).toBe("Tabelog");
    expect(getRegionDiningPartner({ name: "LMB", cityName: "Jaipur" }).label).toBe("Zomato");
    expect(getRegionDiningPartner({ name: "Cafe", cityName: "Paris" }).label).toBe("Menu & Reviews");
  });

  it("builds prefilled flight booking partner options with MakeMyTrip for India routes", () => {
    const indiaFlights = buildFlightPartnerOptions({
      originCode: "DEL",
      destinationCode: "NRT",
      originLabel: "Delhi, India",
      destinationLabel: "Tokyo, Japan",
      departureDate: "2027-02-15",
      adults: 2,
      airline: "ANA",
      currency: "INR",
    });
    expect(indiaFlights.map(p => p.id)).toEqual(["skyscanner", "google_flights", "makemytrip", "tripcom", "kayak"]);
    expect(indiaFlights[0].href).toContain("/del/nrt/270215/");
    expect(indiaFlights[0].href).toContain("adultsv2=2");
    expect(indiaFlights[2].href).toContain("DEL-NRT-15/02/2027");
    expect(indiaFlights[3].href).toContain("dcity=del");
    expect(indiaFlights[4].href).toContain("DEL-NRT/2027-02-15/2adults");

    const globalFlights = buildFlightPartnerOptions({
      originCode: "CDG",
      destinationCode: "JFK",
      originLabel: "Paris, France",
      destinationLabel: "New York, USA",
      departureDate: "2027-03-10",
      adults: 1,
      currency: "EUR",
    });
    expect(globalFlights.map(p => p.id)).toEqual(["skyscanner", "google_flights", "tripcom", "kayak"]);
  });
});
