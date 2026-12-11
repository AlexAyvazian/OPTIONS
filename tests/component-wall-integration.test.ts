import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

describe("only user-selected components are actually mounted", () => {
  it("mounts the authentic Earth globe instead of a white sphere", () => {
    const html = read("public/index.html");
    const globe = read("public/globe-intro.js");
    expect(html).toContain('id="globe-intro"');
    expect(html).toContain('src="./globe-intro.js"');
    expect(html).toContain("globe.gl@2.45.3");
    expect(globe).toContain("earth-blue-marble.jpg");
    expect(globe).toContain(".globeImageUrl(");
    expect(globe).toContain(".arcsData(");
    expect(globe).toContain("sessionStorage");
    expect(globe).not.toContain("whiteSphere");
  });

  it("mounts the exact original selected components without a new decorative card wrapper", () => {
    const entry = read("src/ui/tracker-entry.tsx");
    expect(entry).toContain('from "../../components/ui/floating-dock.js"');
    expect(entry).not.toContain('from "../../components/smoothui/switchboard-card/index.js"');
    expect(entry).toContain('from "../../registry/magicui/marquee.js"');
    expect(entry).not.toContain('from "../../registry/example/animated-beam-demo.js"');
    expect(entry).toContain("ClientTweetCard");
    expect(entry).not.toContain("<Card");
    expect(entry).not.toContain("glass-panel");
  });

  it("links real news and government announcements to the appropriate UI instead of fake activity", () => {
    const entry = read("src/ui/tracker-entry.tsx");
    expect(entry).toContain('loadScope("news")');
    expect(entry).toContain("/api/wall?scope=");
    expect(entry).toContain('/api/analyze?symbol=SPY&profile=live');
    expect(entry).toContain("item.url");
    expect(entry).toContain("item.publishedAt");
    expect(entry).not.toContain("Source demos");
    expect(entry).not.toContain("No verified X post");
  });

  it("supports all listed native KLineChart indicators and guards unavailable turnover data", () => {
    const source = read("public/kline-indicators.js");
    for (const indicator of ["VR","BRAR","CR","PSY","DMA","TRIX","PVT","AVP","EMV","SAR","AO","MTM"]) {
      expect(source).toContain('"' + indicator + '"');
    }
    expect(source).toContain("getSupportedIndicators()");
    expect(source).toContain("turnover");
  });

  it("registers original frontend assets with existing Node HTTP server", () => {
    const server = read("src/server/node.ts");
    for (const path of ["/globe-intro.js", "/tracker.js", "/tremor.css", "/live-chart.js", "/tradingview-engine.js"]) {
      expect(server).toContain(path);
    }
  });
});
