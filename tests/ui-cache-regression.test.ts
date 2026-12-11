import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(new URL("../" + path, import.meta.url), "utf8");

const pages = [
  "public/index.html",
  "public/market-quotes.html",
  "public/world-clocks.html",
  "public/currencies.html",
  "public/indicators.html",
  "public/charts.html",
  "public/news.html",
  "public/social.html",
];

describe("UI bundle freshness", () => {
  it.each(pages)("%s cache-busts tracker.js so fixes cannot reuse an old browser bundle", (page) => {
    const html = read(page);
    expect(html).toMatch(/src=["']\.\/tracker\.js\?v=[^"']+["']/);
    expect(html).not.toMatch(/src=["']\.\/tracker\.js["']/);
  });

  it("does not cache HTML or tracker.js at the Node edge", () => {
    const server = read("src/server/node.ts");
    expect(server).toContain('staticFile.path.endsWith(".html")');
    expect(server).toContain('staticFile.path === "tracker.js"');
    expect(server).toContain('"no-store"');
  });
});
