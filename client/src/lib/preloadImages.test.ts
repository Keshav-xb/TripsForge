import { describe, expect, it } from "vitest";
import { capitalizeSentence } from "./preloadImages";

describe("preloadImages helpers", () => {
  it("capitalizes lowercase place descriptions cleanly", () => {
    expect(capitalizeSentence("metropolitan zoo in the Bronx, New York")).toBe(
      "Metropolitan zoo in the Bronx, New York",
    );
    expect(capitalizeSentence("  iconic sandstone palace.")).toBe("Iconic sandstone palace.");
    expect(capitalizeSentence("")).toBe("");
    expect(capitalizeSentence(undefined)).toBe("");
  });
});
