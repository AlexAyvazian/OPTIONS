import { describe, expect, it } from "vitest";
import { createAppRequestHandler } from "../src/server/app.js";

const fixedNow=()=>new Date("2026-12-07T14:30:00.000Z");

describe("createAppRequestHandler",()=>{
  it("serves the OptionGuard command-center shell",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://optionguard.test/"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    const html=await response.text();
    expect(html).toContain("Options Insight Command Center");
    expect(html).toContain('id="analysis-form"');
    expect(html).toContain('id="market-scanner"');
    expect(html).toContain('id="market-pulse"');
    expect(html).toContain('id="world-clocks"');
    expect(html).toContain('id="social-spiderweb"');
    expect(html).toContain('id="government-spiderweb"');
    expect(html).toContain("twitter-timeline");
    expect(html).toContain('data-scope="stocks"');
    expect(html).toContain('data-scope="futures"');
    expect(html).toContain('id="trade-decision"');
    expect(html).toContain('id="decision-action"');
    expect(html).toContain('id="decision-contract"');
    expect(html).toContain('id="decision-expected-move"');
    expect(html).toContain('id="decision-expected-range"');
    expect(html).toContain('id="save-journal"');
    expect(html).toContain('id="journal-list"');
    expect(html).toContain('id="live-monitor-toggle"');
    expect(html).toContain('id="live-monitor-panel"');
    expect(html).toContain('id="live-prompts"');
    expect(html).toContain('id="social-panel"');
    expect(html).toContain('id="social-events"');
    expect(html).toContain('id="news-panel"');
    expect(html).toContain('id="news-events"');
    expect(html).toContain('id="technicals-panel"');
    expect(html).toContain('id="technical-rsi"');
    expect(html).toContain('id="options-derived"');
    expect(html).toContain('id="ownership-derived"');
    expect(html).toContain('id="raw-evidence"');
    expect(html).not.toContain("OPENAI_API_KEY");
  });

  it("serves browser assets with the expected content types and renderers",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const cssResponse=await handler(new Request("https://optionguard.test/styles.css"));
    expect(cssResponse.status).toBe(200);
    expect(cssResponse.headers.get("content-type")).toContain("text/css");
    const css=await cssResponse.text();
    expect(css).toContain(".decision-card");
    expect(css).toContain("-apple-system");
    expect(css).toContain("backdrop-filter");
    expect(css).toContain("linear-gradient");
    expect(css).toContain("box-shadow");
    expect(css).toContain(".glass-surface");

    const jsResponse=await handler(new Request("https://optionguard.test/app.js"));
    expect(jsResponse.status).toBe(200);
    expect(jsResponse.headers.get("content-type")).toContain("text/javascript");
    const script=await jsResponse.text();
    expect(script).toContain("/api/analyze");
    expect(script).toContain("/api/scan");
    expect(script).toContain("/api/pulse");
    expect(script).toContain("renderWorldClocks");
    expect(script).toContain("renderSpiderweb");
    expect(script).toContain("renderScanner");
    expect(script).toContain("runScanner");
    expect(script).toContain("loadDashboard");
    expect(script).toContain("setInterval");
    expect(script).toContain("300000");
    expect(script).toContain("renderRawEvidence");
    expect(script).toContain("renderTradePlan");
    expect(script).toContain("renderSocial");
    expect(script).toContain("renderTechnicals");
    expect(script).toContain("renderNews");
    expect(script).toContain("saveJournalEntry");
    expect(script).toContain("optionguard-journal-v1");
    expect(script).toContain("/api/monitor");
    expect(()=>new Function(script)).not.toThrow();
    expect(script).toContain("startLiveMonitor");
    expect(script).toContain("stopLiveMonitor");
    expect(script).toContain("profile");
    expect(script).not.toContain("renderAiDecision");
  });

  it("exposes a health endpoint",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://optionguard.test/health"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({status:"ok",service:"optionguard"});
  });

  it("delegates /api/analyze without making network calls when feeds are unconfigured",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request(
      "https://optionguard.test/api/analyze?symbol=SPY&accountSize=50000&riskPct=1"
    ));
    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.request).toEqual({symbol:"SPY",accountSize:50000,riskPct:1});
    expect(body.analysis.synthesis.bias).toBe("neutral");
    expect(body.tradePlan.action).toBe("wait");
  });

  it("delegates /api/scan to the scanner route",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://optionguard.test/api/scan?scope=invalid"));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({error:"scope must be all, stocks, or futures"});
  });

  it("returns JSON 404 for unknown routes",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://optionguard.test/not-a-route"));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({error:"not found"});
  });
});
