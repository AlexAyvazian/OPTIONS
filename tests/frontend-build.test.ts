import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Traders Receipts production frontend",()=>{
  it("builds the renamed static application",()=>{
    const html=readFileSync("public/index.html","utf8");
    expect(html).toContain("<title>Traders Receipts App</title>");
    expect(html).toContain('data-app="traders-receipts"');
  });

  it("builds the upstream publisher component surface",()=>{
    const html=readFileSync("public/index.html","utf8");

    expect(html).not.toContain("/src/frontend/main.tsx");
    expect(html).toContain("tv-ticker-tape.js");
    expect(html).toContain("tv-market-overview.js");
    expect(html).toContain("tv-advanced-chart.js");
    expect(html).toContain("tv-screener.js");
    expect(html).toContain("tv-heatmap.js");
    expect(html).toContain("tv-market-data.js");
    expect(html).toContain("tv-world-market-summary.js");
    expect(html).toContain("tv-news-feed.js");
    expect(html).toContain("tv-economic-calendar.js");
    expect(html).toContain("tv-economic-map.js");
    expect(html).toContain("tv-technical-analysis.js");
    expect(html).toContain("tv-company-profile.js");
    expect(html).toContain("tv-seasonal-chart.js");
    expect(html).toContain("embed-widget/financials");
  });
});
