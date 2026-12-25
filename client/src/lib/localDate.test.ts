import { describe, expect, it } from "vitest";
import { addLocalDays, diffLocalDays, isValidLocalIsoDate, localDateString } from "./localDate";

describe("localDate helpers", () => {
  it("formats local calendar dates without shifting through UTC", () => {
    const earlyMorning = new Date(2026, 11, 25, 0, 15, 0);
    expect(localDateString(earlyMorning)).toBe("2026-12-25");
  });

  it("adds days without off-by-one drift across month boundaries", () => {
    expect(addLocalDays("2026-12-25", 14)).toBe("2027-01-08");
    expect(addLocalDays("2026-12-25", -1)).toBe("2026-12-24");
  });

  it("validates real calendar dates", () => {
    expect(isValidLocalIsoDate("2026-12-25")).toBe(true);
    expect(isValidLocalIsoDate("2026-02-30")).toBe(false);
    expect(isValidLocalIsoDate("not-a-date")).toBe(false);
  });

  it("computes exact night counts between local dates", () => {
    expect(diffLocalDays("2026-12-25", "2026-12-27")).toBe(2);
    expect(diffLocalDays("2026-12-27", "2026-12-25")).toBe(-2);
    expect(diffLocalDays("2026-12-25", "2026-12-25")).toBe(0);
  });
});
