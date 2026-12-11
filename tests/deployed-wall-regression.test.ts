import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

describe("PDF-reported deployed wall regressions", () => {
  it("routes static-hosted market and public feeds to the existing Cloudflare API", () => {
    const page = read("public/index.html");
    expect(page).toContain('name="market-api-base" content="https://optionguard-api.optionguard-alex.workers.dev"');
    const quotes = read("src/ui/market-extensions.tsx");
    expect(quotes).toContain('apiBase + "/api/wall?scope=fast"');
    expect(quotes).not.toContain('fetch("/api/wall?scope=fast"');
  });

  it("bundles official TradingView Lightweight Charts so fancy-canvas does not need bare browser imports", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.dependencies["lightweight-charts"]).toBeTruthy();
    expect(pkg.scripts["build:chart-examples"]).toContain("tradingview-engine");
    expect(read("public/chart-examples.js")).toContain('import("/tradingview-engine.js")');
    expect(read("src/ui/tradingview-engine.ts")).toContain('from "lightweight-charts"');
  });

  it("makes six analog watches legible and restores only the requested country labels below", () => {
    const watches = read("public/world-watches.js");
    expect(watches).toContain('original.series[0].anchor.show = false');
    expect(watches).toContain("axisLabel.fontSize");
    const css = read("public/styles.css");
    expect(css).toMatch(/\.watch-unit\s*\{[^}]*max-width:\s*2(?:1|2|3)0px/s);
    expect(css).toContain(".watch-unit figcaption");
    expect(read("public/index.html").match(/data-watch-zone=/g)).toHaveLength(6);
  });

  it("does not leave an empty large financial chart when configured data are missing", () => {
    const kline = read("public/kline-indicators.js");
    expect(kline).toContain('host.dataset.empty = bars.length ? "false" : "true"');
    expect(read("public/styles.css")).toContain('#kline-chart[data-empty="true"]');
  });
});
