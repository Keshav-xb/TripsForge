import { describe, expect, it } from "vitest";
import { createShareCode } from "./supabaseTrips";

describe("public trip share codes", () => {
  it("generates 128-bit random share codes as 32 lowercase hex characters", () => {
    const shareCode = createShareCode();
    expect(shareCode).toMatch(/^[a-f0-9]{32}$/);
  });
});
