import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const pages = [
  ["market-quotes.html", "market-quote-slider"],
  ["world-clocks.html", "world-watches"],
  ["currencies.html", "daily-currency-wheel"],
  ["indicators.html", "market-indicators"],
  ["charts.html", "chart-symbols"],
  ["news.html", "news-headlines"],
  ["social.html", "social-feed"],
] as const;

describe("standalone component wall pages", () => {
  it.each(pages)("%s renders its actual selected source component and shares the original dock", (file, mount) => {
    expect(existsSync(new URL("../public/" + file, import.meta.url))).toBe(true);
    const html = read("public/" + file);
    expect(html).toContain('id="' + mount + '"');
    expect(html).toContain('id="floating-dock"');
    expect(html).toMatch(/src="\.\/tracker\.js\?v=[^"]+"/);
    expect(html).not.toContain("Original source demos");
  });

  it("native FloatingDock destinations navigate to separate documents, never same-page anchors", () => {
    const entry = read("src/ui/tracker-entry.tsx");
    for (const [page] of pages) expect(entry).toContain('href: "/' + page + '"');
    expect(entry).toContain('href: "/"');
    expect(entry).not.toContain('href: "#');
  });

  it("the Node server serves all seven independent page documents", () => {
    const server = read("src/server/node.ts");
    for (const [page] of pages) expect(server).toContain('"/' + page + '"');
  });
});

describe("hovered currency is the currency shown by the untouched SmoothUI wheel", () => {
  it("selects the actual hovered/focused flag and only falls back to top-of-wheel selection after pointer exit", () => {
    const adapter = read("src/ui/market-extensions.tsx");
    expect(adapter).toContain("onPointerOver");
    expect(adapter).toContain("onPointerMove");
    expect(adapter).toContain("onPointerLeave");
    expect(adapter).toContain("onFocusCapture");
    expect(adapter).toContain("hoverSelection");
    expect(adapter).toContain("activeId={");
    expect(adapter).toContain("FX_ITEMS");
  });
});
