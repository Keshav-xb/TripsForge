import { describe, expect, it } from "vitest";
import { analyticsScriptUrl } from "./analytics";

describe("optional analytics configuration", () => {
  it("does not produce a script URL when analytics is not configured", () => {
    expect(analyticsScriptUrl(undefined)).toBeNull();
    expect(analyticsScriptUrl("")).toBeNull();
  });

  it("accepts a valid HTTPS endpoint and normalizes its path", () => {
    expect(analyticsScriptUrl("https://analytics.example.com/")).toBe("https://analytics.example.com/umami");
    expect(analyticsScriptUrl("https://analytics.example.com/base/")).toBe("https://analytics.example.com/base/umami");
  });

  it("rejects non-HTTPS endpoints and URLs containing credentials", () => {
    expect(analyticsScriptUrl("http://analytics.example.com")).toBeNull();
    expect(analyticsScriptUrl("https://user:pass@analytics.example.com")).toBeNull();
  });
});
