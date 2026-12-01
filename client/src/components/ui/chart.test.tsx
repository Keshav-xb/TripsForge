import { describe, expect, it } from "vitest";
import { buildChartCss } from "./chart";

describe("chart CSS safety", () => {
  it("keeps valid CSS colors and removes unsafe style payloads", () => {
    const css = buildChartCss('chart-safe"] { color: red; }', {
      safe: { color: "hsl(var(--chart-1))" },
      injected: { color: 'red; }</style><script>alert(1)</script>' },
      "bad}key": { color: "red" },
    });

    expect(css).toContain("data-chart=chartsafe");
    expect(css).toContain("--color-safe: hsl(var(--chart-1));");
    expect(css).not.toContain("<script");
    expect(css).not.toContain("--color-injected");
    expect(css).not.toContain("--color-badkey");
  });
});
