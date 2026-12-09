import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Traders Receipts upstream component wall",()=>{
  it("mounts publisher components directly instead of the custom React wall",()=>{
    const html=readFileSync("index.html","utf8");

    expect(html).not.toContain("/src/frontend/main.tsx");
    expect(html).toContain("https://widgets.tradingview-widget.com/w/en/tv-ticker-tape.js");
    expect(html).toContain("https://widgets.tradingview-widget.com/w/en/tv-screener.js");
    expect(html).toContain("https://widgets.tradingview-widget.com/w/en/tv-advanced-chart.js");
    expect(html).toContain("https://widgets.tradingview-widget.com/w/en/tv-heatmap.js");
    expect(html).toContain("<tv-ticker-tape");
    expect(html).toContain("<tv-screener");
    expect(html).toContain("<tv-advanced-chart");
    expect(html).toContain("<tv-heatmap");
  });
});
