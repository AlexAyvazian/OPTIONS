import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (file: string) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

describe("live-trading dashboard rather than component-demo gallery", () => {
  it("removes unrelated Animated Beam and Switchboard demonstrations from the actual page", () => {
    const page = read("public/index.html");
    const ui = read("src/ui/tracker-entry.tsx");
    expect(page).not.toContain('id="source-components"');
    expect(page).not.toContain('id="selected-animations"');
    expect(page).not.toContain("Original source demos");
    expect(ui).not.toContain("AnimatedBeamDemo");
    expect(ui).not.toContain("SelectedAnimations");
    expect(ui).not.toContain("SwitchboardCard");
    expect(ui).not.toContain('href: "#source-components"');
  });

  it("uses market symbol selection rather than chart styles or synthetic historical prices", () => {
    const page = read("public/index.html");
    const live = read("public/live-chart.js");
    expect(page).not.toContain('id="chart-example-picker"');
    expect(page).not.toContain("Original sample data");
    expect(page).toContain('id="chart-symbols"');
    expect(page).toContain('src="./live-chart.js"');
    expect(live).toContain("/api/market?symbol=");
    expect(live).toContain("result.bars");
    expect(live).toContain("CandlestickSeries");
    expect(live).toContain("setData(candles)");
    expect(live).not.toContain("generateCandles");
    expect(live).not.toContain("Math.random");
    expect(page).not.toContain('src="./chart-examples.js"');
  });

  it("makes social media visible with real source-linked posts and no public API-source/debug drawer", () => {
    const page = read("public/index.html");
    const ui = read("src/ui/tracker-entry.tsx");
    expect(page).toContain('id="social-feed"');
    expect(page).toContain("Social media");
    expect(page).not.toContain("<summary>Social and regulatory sources");
    expect(ui).toContain("ClientTweetCard");
    expect(ui).toContain("post.rawText");
    expect(ui).toContain("post.url");
    expect(ui).not.toContain("No verified X post IDs in connected feeds.");
    expect(ui).not.toContain("Source demos");
    expect(ui).not.toContain("Provider tracker");
  });
});
