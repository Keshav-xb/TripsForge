import { afterEach, describe, expect, it, vi } from "vitest";
import { getDefaultCurrency } from "./currency";

describe("getDefaultCurrency", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("prefers browser timezone over en-US locale for users in India", () => {
    vi.spyOn(Intl, "DateTimeFormat").mockReturnValue({
      resolvedOptions: () => ({ locale: "en-US", timeZone: "Asia/Kolkata" }),
    } as unknown as Intl.DateTimeFormat);
    expect(getDefaultCurrency()).toBe("INR");
  });

  it("detects JPY for Asia/Tokyo even with en-US locale", () => {
    vi.spyOn(Intl, "DateTimeFormat").mockReturnValue({
      resolvedOptions: () => ({ locale: "en-US", timeZone: "Asia/Tokyo" }),
    } as unknown as Intl.DateTimeFormat);
    expect(getDefaultCurrency()).toBe("JPY");
  });

  it("falls back to locale region when timezone is unmapped", () => {
    vi.spyOn(Intl, "DateTimeFormat").mockReturnValue({
      resolvedOptions: () => ({ locale: "en-GB", timeZone: "Atlantic/Reykjavik" }),
    } as unknown as Intl.DateTimeFormat);
    expect(getDefaultCurrency()).toBe("GBP");
  });
});
