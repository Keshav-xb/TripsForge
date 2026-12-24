import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const headerAsset = "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/Untitled%20design_20261224_094321_0000.png";
const faviconAsset = "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/Untitled%20design_20261224_094321_0000.png";
const socialAsset = "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/tripsforge-social-og-final.jpg";
const official = "https://raw.githubusercontent.com/Keshav-xb/TripsForge/main/brand-assets/Untitled%20design_20261224_094321_0000.png";

describe("TripsForge brand asset", () => {
  it("uses the refined transparent asset in the shared mark and favicon", () => {
    const header = readFileSync(resolve(process.cwd(), "client/src/components/SiteHeader.tsx"), "utf8");
    const document = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
    const footer = readFileSync(resolve(process.cwd(), "client/src/components/SiteFooter.tsx"), "utf8");
    const account = readFileSync(resolve(process.cwd(), "client/src/pages/Account.tsx"), "utf8");
    const styles = readFileSync(resolve(process.cwd(), "client/src/index.css"), "utf8");
    const destinations = readFileSync(resolve(process.cwd(), "client/src/lib/tripData.ts"), "utf8");
    const home = readFileSync(resolve(process.cwd(), "client/src/pages/Home.tsx"), "utf8");

    expect(header).toContain(headerAsset);
    expect(home).toContain("INTERNATIONAL_ROUTES");
    expect(home).toContain("route.photoUrl");
    expect(home).toContain("SAMPLE_ROUTES");
    expect(document).toContain(faviconAsset);
    expect(document).toContain(socialAsset);
    expect(document).toContain(`content="${socialAsset}"`);
    expect(document).toContain('name="twitter:url" content="https://www.tripsforge.com/"');
    expect(document).toContain(`rel="apple-touch-icon" href="${official}"`);
    expect(document).toContain('name="twitter:card" content="summary_large_image"');
    expect(document).not.toContain("tripforge-mark-premium-transparent-final-clean_dfa3931d.png");
    for (const destination of ["jaipur", "goa", "manali", "kerala", "srinagar"]) {
      expect(destinations).toContain(`https://raw.githubusercontent.com/Keshav-xb/TripsForge/3307af91cdc5a51ff45fabc25f69aaf07b6e3942/destination-assets/${destination}.jpg`);
    }
    expect(header).toContain("brand-wordmark");
    expect(footer).toContain("brand-wordmark");
    expect(account).toContain("brand-wordmark");
    expect(styles).toContain('font-family: "Bodoni Moda"');
  });
});
