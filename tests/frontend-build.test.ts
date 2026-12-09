import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Traders Receipts production frontend",()=>{
  it("builds the renamed static application",()=>{
    const html=readFileSync("public/index.html","utf8");
    expect(html).toContain("<title>Traders Receipts App</title>");
    expect(html).toContain('<div id="app"></div>');
    expect(html).toContain('data-app="traders-receipts"');
  });

  it("builds the intelligence wall assets",()=>{
    const css=readFileSync("public/styles.css","utf8");
    const script=readFileSync("public/app.js","utf8");

    expect(css.length).toBeGreaterThan(5_000);
    expect(script.length).toBeGreaterThan(50_000);
    expect(css).toContain(".tr-matrix-wash");
    expect(css).toContain(".intelligence-wall");
    expect(css).toContain("@keyframes matrix-wash");
    expect(script).toContain("TRADERS RECEIPTS");
    expect(script).toContain("LIVE MARKET INTELLIGENCE WALL");
  });
});
