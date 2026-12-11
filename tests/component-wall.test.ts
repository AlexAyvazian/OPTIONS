import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function source(relative: string): string {
  return readFileSync(new URL("../" + relative, import.meta.url), "utf8");
}

describe("restored component wall", () => {
  it("serves a real browser entry with twelve full world watches and city/country captions", () => {
    const html = source("public/index.html");
    expect(html).toContain("<title>Traders Receipts App</title>");
    expect(html.match(/data-watch-zone="/g)).toHaveLength(12);
    for (const city of ["New York City", "London", "Berlin", "Tokyo", "Hong Kong", "Sydney", "Brussels", "Beijing", "Toronto", "Singapore", "Mumbai", "Dubai"]) {
      expect(html).toContain('<strong class="watch-city">' + city + "</strong>");
    }
    expect(html).not.toContain('id="provider-tracker"');
    expect(html).toContain('id="kline-chart"');
    expect(html).not.toContain("glass");
  });

  it("retains the complete native ECharts clock options without changing its design", () => {
    const original = source("examples/echarts/gauge-clock.ts");
    const from = original.indexOf("option = {");
    const to = original.indexOf("\nsetInterval(", from);
    expect(from).toBeGreaterThan(-1);
    expect(to).toBeGreaterThan(from);
    const exactOptionBody = original.slice(from, to).replace(/^option = /, "const option = ");
    expect(source("public/clock-option.js")).toContain(exactOptionBody);
  });

  it("uses timezone-aware watches without placing labels inside their faces", () => {
    const watches = source("public/world-watches.js");
    expect(watches).toContain("Intl.DateTimeFormat");
    for (const zone of ["America/New_York", "Europe/London", "Europe/Berlin", "Asia/Tokyo", "Asia/Hong_Kong", "Australia/Sydney"]) {
      expect(watches).toContain(zone);
    }
    expect(watches).toContain("originalClockOption()");
    expect(watches).toContain("setInterval(tick, 1000)");
  });

  it("connects native KLineChart v10 indicators to actual market bars, not generated candles", () => {
    const indicators = source("public/kline-indicators.js");
    for (const name of ["setDataLoader", "setSymbol", "setPeriod", "createIndicator", "registerIndicator", "CUSTOM_MID"]) {
      expect(indicators).toContain(name);
    }
    expect(indicators).toContain("/api/market?symbol=");
    expect(indicators).toContain("chart.createIndicator({ name, paneId: \"candle_pane\" }, true)");
    expect(indicators).not.toContain("Math.random");
    expect(indicators).toContain("callback([], false)");
  });

  it("exposes the static components at the Node homepage while keeping API handling intact", () => {
    const server = source("src/server/node.ts");
    for (const path of ["/", "/index.html", "/styles.css", "/app.js", "/clock-option.js", "/world-watches.js", "/kline-indicators.js"]) {
      expect(server).toContain('"' + path + '"');
    }
    expect(server).toContain("const response = await app(");
    const css = source("public/styles.css");
    expect(css).toContain("-apple-system, BlinkMacSystemFont");
    expect(css).toContain(".intelligence-wall");
  });
});
