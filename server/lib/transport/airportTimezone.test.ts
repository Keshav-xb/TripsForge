import { describe, expect, it } from "vitest";
import { localArrivalDateAtTimezone } from "./airportTimezone";

describe("airport-local arrival date", () => {
  it("uses the destination airport timezone rather than the UTC calendar date", () => {
    expect(localArrivalDateAtTimezone("2026-11-30T20:30:00Z", "Asia/Kolkata"))
      .toBe("2026-12-01");
  });

  it("handles a timestamp that arrives on the previous local date", () => {
    expect(localArrivalDateAtTimezone("2026-12-01T01:15:00Z", "America/Los_Angeles"))
      .toBe("2026-11-30");
  });

  it("rejects timestamps without an explicit timezone offset", () => {
    expect(localArrivalDateAtTimezone("2026-12-01T01:15:00", "Asia/Kolkata")).toBeUndefined();
  });

  it("rejects invalid timestamps and timezone identifiers", () => {
    expect(localArrivalDateAtTimezone("not-a-dateZ", "Asia/Kolkata")).toBeUndefined();
    expect(localArrivalDateAtTimezone("2026-12-01T01:15:00Z", "Invalid/Timezone")).toBeUndefined();
  });
});
