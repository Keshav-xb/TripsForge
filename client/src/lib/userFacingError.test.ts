import { describe, expect, it } from "vitest";
import { userFacingError } from "./userFacingError";

describe("userFacingError", () => {
  it("hides JavaScript property errors behind the supplied fallback", () => {
    expect(userFacingError(new TypeError("Cannot read properties of undefined (reading 'activities')"), "We couldn't open this trip."))
      .toBe("We couldn't open this trip.");
  });

  it("turns network failures into actionable copy", () => {
    expect(userFacingError(new Error("Failed to fetch"), "Try again."))
      .toBe("We couldn't connect right now. Check your connection and try again.");
  });

  it("turns timeouts into a calm retry message", () => {
    expect(userFacingError(new Error("Request timed out"), "Try again."))
      .toBe("This is taking longer than expected. Please try again in a moment.");
  });

  it("does not expose HTTP or provider internals", () => {
    expect(userFacingError(new Error("WEB_RESEARCH_PROVIDER_HTTP_502"), "Research is temporarily unavailable."))
      .toBe("This service is temporarily unavailable. Your other trip details are safe. Please try again shortly.");
  });

  it("preserves short human-readable validation copy", () => {
    expect(userFacingError(new Error("Choose a departure date."), "Search could not complete."))
      .toBe("Choose a departure date.");
  });
});
