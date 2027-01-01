import { describe, expect, it } from "vitest";
import {
  buildOutboundReviewLinks,
  buildPartnerLinks,
  isAllowedAffiliateUrl,
} from "./affiliateLinks.js";
import {
  isAllowedByRobotsTxt,
  parseHotelJsonLdFromHtml,
} from "./providers/officialSiteScraper.js";
import { parseTravelpayoutsRatesPayload } from "./providers/travelpayouts.js";
import { checkRateLimit } from "./rateLimit.js";
import {
  AdminHotelUpsertSchema,
  VerifiedHotelBundleSchema,
  WaitlistPayloadSchema,
} from "./schemas.js";

describe("hotelEngine affiliate allowlist", () => {
  it("allows all 7 approved partner hosts and their subdomains over https", () => {
    const allowed = [
      "https://agoda.com/search?text=kyoto",
      "https://www.booking.com/hotel/jp/test.html",
      "https://www.expedia.com/Hotel-Search?destination=Tokyo",
      "https://www.expedia.co.in/Hotel-Search?destination=Goa",
      "https://www.hotels.com/ho123",
      "https://hotellook.com/hotels",
      "https://search.hotellook.com/hotels?hotelId=123",
    ];
    for (const url of allowed) {
      expect(isAllowedAffiliateUrl(url), url).toBe(true);
    }
  });

  it("rejects non-allowlisted hosts, lookalike domains, and http URLs", () => {
    const blocked = [
      "https://evil.com/booking.com",
      "https://booking.com.evil.com/hotel",
      "http://www.booking.com/hotel",
      "https://notbooking.com/hotel",
      "javascript:alert(1)",
      "not-a-url",
    ];
    for (const url of blocked) {
      expect(isAllowedAffiliateUrl(url), url).toBe(false);
    }
  });

  it("builds partner redirect links and outbound review links", () => {
    const links = buildPartnerLinks({
      hotelId: "11111111-1111-4111-8111-111111111111",
      hotelName: "Taj Lake Palace",
      city: "Udaipur",
      country: "India",
      checkIn: "2027-01-10",
      checkOut: "2027-01-12",
      guests: 2,
      currency: "INR",
      agodaHotelUrl: null,
      bookingHotelUrl: null,
      expediaHotelUrl: null,
      travelpayoutsHotelId: "998877",
    });

    expect(links.map((l) => l.provider)).toEqual([
      "agoda",
      "booking",
      "expedia",
      "hotellook",
    ]);
    for (const l of links) {
      expect(l.redirectUrl.startsWith("/api/affiliate/redirect?")).toBe(true);
      expect(isAllowedAffiliateUrl(l.rawUrl)).toBe(true);
    }

    const reviewLinks = buildOutboundReviewLinks({
      hotelName: "Taj Lake Palace",
      city: "Udaipur",
      bookingHotelUrl: null,
    });
    expect(reviewLinks.map((r) => r.platform)).toEqual([
      "google",
      "tripadvisor",
      "booking",
    ]);
  });
});

describe("hotelEngine official site JSON-LD scraper", () => {
  it("parses Schema.org Hotel checkinTime, checkoutTime, telephone, and amenities", () => {
    const html = `
      <html><head>
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "Hotel",
            "name": "Example Inn",
            "telephone": "+91-294-2428800",
            "checkinTime": "14:00",
            "checkoutTime": "12:00",
            "amenityFeature": [
              { "@type": "LocationFeatureSpecification", "name": "Free Wi-Fi", "value": true },
              { "@type": "LocationFeatureSpecification", "name": "Pool", "value": true },
              { "@type": "LocationFeatureSpecification", "name": "Smoking", "value": false }
            ]
          }
        </script>
      </head><body></body></html>
    `;
    const meta = parseHotelJsonLdFromHtml(html);
    expect(meta.checkInTime).toBe("14:00");
    expect(meta.checkOutTime).toBe("12:00");
    expect(meta.telephone).toBe("+91-294-2428800");
    expect(meta.amenities).toEqual(["Free Wi-Fi", "Pool"]);
  });

  it("respects robots.txt disallow rules", () => {
    const robots = `
      User-agent: *
      Disallow: /private/
      Allow: /private/public-page
    `;
    expect(isAllowedByRobotsTxt(robots, "/")).toBe(true);
    expect(isAllowedByRobotsTxt(robots, "/private/secret")).toBe(false);
    expect(isAllowedByRobotsTxt(robots, "/private/public-page")).toBe(true);
    expect(isAllowedByRobotsTxt("User-agent: *\nDisallow: /", "/hotel")).toBe(false);
  });
});

describe("hotelEngine Zod schemas and rate limiter", () => {
  it("validates VerifiedHotelBundle, AdminHotelUpsert, and Waitlist payloads", () => {
    const bundle = VerifiedHotelBundleSchema.safeParse({
      hotel: {
        id: "11111111-1111-4111-8111-111111111111",
        slug: "taj-lake-palace",
        name: "Taj Lake Palace",
        city: "Udaipur",
        country: "India",
        address: null,
        latitude: null,
        longitude: null,
        officialWebsiteUrl: null,
        nuiteeHotelId: "lp123",
        travelpayoutsHotelId: null,
        bookingHotelUrl: null,
        agodaHotelUrl: null,
        expediaHotelUrl: null,
        ratingValue: null,
        ratingCount: null,
        phone: null,
        checkInTime: null,
        checkOutTime: null,
        amenities: [],
        photos: [],
        nearbyPlaces: [],
        metadataSourceUrl: null,
        metadataFetchedAt: null,
      },
      query: { checkIn: "2027-01-10", checkOut: "2027-01-12", guests: 2, currency: "INR" },
      rates: [],
      partnerLinks: [],
      outboundReviewLinks: [],
      reviews: [],
      providerStatus: { nuitee: "unconfigured", travelpayouts: "unconfigured", officialSite: "unconfigured" },
      lastUpdatedAt: new Date().toISOString(),
    });
    expect(bundle.success).toBe(true);

    expect(
      AdminHotelUpsertSchema.safeParse({
        slug: "bad slug!",
        name: "Test",
        city: "Goa",
        country: "India",
      }).success
    ).toBe(false);

    expect(
      WaitlistPayloadSchema.safeParse({
        hotelId: "11111111-1111-4111-8111-111111111111",
        email: "traveler@example.com",
        guests: 2,
      }).success
    ).toBe(true);
  });

  it("enforces per-key rate limits within window", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000, 1000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000, 1500).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000, 2000).allowed).toBe(false);
    expect(checkRateLimit(key, 2, 10_000, 12_000).allowed).toBe(true);
  });
});

describe("hotelEngine multi-agency and official site pricing", () => {
  it("extracts multi-agency quotes mapped to booking, agoda, expedia, and travelpayouts", () => {
    const fallbackUrl = "https://search.hotellook.com/hotels?hotelId=123";
    const rates = parseTravelpayoutsRatesPayload(
      [
        {
          priceFrom: 14500,
          rooms: [
            { agencyName: "Booking.com", desc: "Deluxe King", total: 15200, url: "https://www.booking.com/hotel/in/test.html" },
            { agencyName: "Agoda", desc: "Deluxe King", total: 14900, url: "https://evil.example/hijack" },
            { agencyName: "Expedia", desc: "Standard Queen", total: 15500 },
          ],
        },
      ],
      {
        checkIn: "2027-01-15",
        checkOut: "2027-01-17",
        guests: 2,
        currency: "INR",
        deepLinkUrl: fallbackUrl,
        fetchedAt: "2027-01-01T12:00:00.000Z",
      }
    );

    expect(rates.map((r) => r.provider)).toEqual(["booking", "agoda", "expedia", "travelpayouts"]);
    expect(rates[0].totalPrice).toBe(15200);
    expect(rates[0].deepLinkUrl).toBe("https://www.booking.com/hotel/in/test.html");
    // Unsafe URL falls back to allowlisted Hotellook URL
    expect(rates[1].deepLinkUrl).toBe(fallbackUrl);
    expect(rates[3].totalPrice).toBe(14500);
  });

  it("parses Schema.org priceRange and lowest valid Offer price from official hotel HTML", () => {
    const html = `
      <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@type": "Hotel",
          "name": "Palace Hotel",
          "priceRange": "₹24,000 - ₹45,000",
          "offers": [
            { "@type": "Offer", "price": "32000", "priceCurrency": "INR", "url": "https://www.examplehotel.com/rooms" },
            { "@type": "AggregateOffer", "lowPrice": 24500, "priceCurrency": "INR", "url": "https://www.examplehotel.com/book" }
          ]
        }
      </script>
    `;
    const meta = parseHotelJsonLdFromHtml(html);
    expect(meta.priceRange).toBe("₹24,000 - ₹45,000");
    expect(meta.offerPrice).toBe(24500);
    expect(meta.offerCurrency).toBe("INR");
    expect(meta.offerUrl).toBe("https://www.examplehotel.com/book");
  });
});
