import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (file: string) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

describe("source-faithful compact component wall", () => {
  it("positions original sections on one responsive grid instead of a tall demo list", () => {
    const css = read("public/styles.css");
    expect(css).toContain(".intelligence-wall {");
    expect(css).toContain("grid-template-columns: repeat(12, minmax(0, 1fr))");
    expect(css).toContain("grid-column: span 8;");
    expect(css).toContain(".daily-fx { grid-column: span 4;");
    expect(css).toContain(".technical-indicators { grid-column: span 7;");
    expect(css).toContain(".chart-examples-section { grid-column: span 5;");
    expect(css).toContain("@media (max-width: 1050px)");
  });

  it("preserves all original component source files while constraining only their placement", () => {
    const html = read("public/index.html");
    for (const id of ["world-watches", "daily-currency-wheel", "market-indicators", "container", "news-headlines", "social-feed", "floating-dock"]) {
      expect(html).toContain('id="' + id + '"');
    }
    const css = read("public/styles.css");
    expect(css).not.toContain(".glass-panel");
    expect(css).not.toContain(".wall-tile-card");
  });

  it("renders full-size original watch SVG before positioning its entire face in the tile", () => {
    const css = read("public/styles.css");
    expect(css).toContain("width: 340px;");
    expect(css).toContain("transform: scale(");
    expect(css).toContain(".watch-unit figcaption");
  });

  it("removes unwanted source demos and exposes social media on the wall", () => {
    const html = read("public/index.html");
    expect(html).not.toContain('id="source-components"');
    expect(html).not.toContain("<summary>Original source demos");
    expect(html).not.toContain('id="selected-animations"');
    expect(html).toContain("Social media");
    expect(html).toContain('id="social-feed"');
  });
});
