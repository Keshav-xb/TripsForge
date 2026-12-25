import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const localLogo192 = "/assets/tripsforge-logo-192.png";
const localFavicon48 = "/assets/tripsforge-favicon-48.png";
const localFavicon96 = "/assets/tripsforge-favicon-96.png";
const localFavicon192 = "/assets/tripsforge-favicon-192.png";
const localFavicon512 = "/assets/tripsforge-favicon-512.png";
const localTouchIcon = "/assets/tripsforge-apple-touch-icon.png";
const socialAsset = "https://www.tripsforge.com/assets/tripsforge-social-og.jpg";
const localDestinations = [
  "hero-jaipur.jpg",
  "goa-coast.jpg",
  "manali.jpg",
  "kerala.jpg",
  "srinagar.jpg",
];

describe("TripsForge brand asset", () => {
  it("serves self-hosted official logo, padded Google favicons, social card, and destination images from /assets/", () => {
    const header = readFileSync(resolve(process.cwd(), "client/src/components/SiteHeader.tsx"), "utf8");
    const document = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
    const manifest = readFileSync(resolve(process.cwd(), "client/public/site.webmanifest"), "utf8");
    const footer = readFileSync(resolve(process.cwd(), "client/src/components/SiteFooter.tsx"), "utf8");
    const account = readFileSync(resolve(process.cwd(), "client/src/pages/Account.tsx"), "utf8");
    const styles = readFileSync(resolve(process.cwd(), "client/src/index.css"), "utf8");
    const destinations = readFileSync(resolve(process.cwd(), "client/src/lib/tripData.ts"), "utf8");
    const seo = readFileSync(resolve(process.cwd(), "client/src/lib/seo.ts"), "utf8");
    const home = readFileSync(resolve(process.cwd(), "client/src/pages/Home.tsx"), "utf8");

    expect(header).toContain(localLogo192);
    expect(footer).toContain(localLogo192);
    expect(home).toContain("INTERNATIONAL_ROUTES");
    expect(home).toContain("route.photoUrl");
    expect(home).toContain("SAMPLE_ROUTES");
    expect(document).toContain('href="/site.webmanifest"');
    expect(document).toContain('href="/favicon.ico"');
    expect(document).toContain(localFavicon48);
    expect(document).toContain(localFavicon96);
    expect(document).toContain(localFavicon192);
    expect(document).toContain(localFavicon512);
    expect(document).toContain(`rel="apple-touch-icon" sizes="180x180" href="${localTouchIcon}"`);
    expect(document).toContain(`content="${socialAsset}"`);
    expect(document).toContain('name="twitter:url" content="https://www.tripsforge.com/"');
    expect(document).toContain('name="twitter:card" content="summary_large_image"');
    expect(document).toContain('"name": "TripsForge"');
    expect(document).not.toContain('"TripsForge.com"');
    expect(manifest).toContain('"name": "TripsForge"');
    expect(manifest).toContain('"short_name": "TripsForge"');
    expect(document).not.toContain("raw.githubusercontent.com");
    expect(header).not.toContain("raw.githubusercontent.com");
    expect(footer).not.toContain("raw.githubusercontent.com");
    expect(seo).not.toContain("raw.githubusercontent.com");
    expect(destinations).not.toContain("raw.githubusercontent.com");

    expect(existsSync(resolve(process.cwd(), "client/public/favicon.ico"))).toBe(true);
    expect(existsSync(resolve(process.cwd(), "client/public/favicon.svg"))).toBe(false);

    for (const file of [
      "tripsforge-logo-192.png",
      "tripsforge-logo-512.png",
      "tripsforge-favicon-48.png",
      "tripsforge-favicon-96.png",
      "tripsforge-favicon-192.png",
      "tripsforge-favicon-512.png",
      "tripsforge-apple-touch-icon.png",
      "tripsforge-social-og.jpg",
      ...localDestinations,
    ]) {
      expect(existsSync(resolve(process.cwd(), "client/public/assets", file))).toBe(true);
    }

    for (const file of localDestinations) {
      expect(destinations).toContain(`/assets/${file}`);
    }

    expect(header).toContain("brand-wordmark");
    expect(footer).toContain("brand-wordmark");
    expect(account).toContain("brand-wordmark");
    expect(styles).toContain('font-family: "Bodoni Moda"');
  });
});

