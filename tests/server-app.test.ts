import { describe, expect, it } from "vitest";
import { createAppRequestHandler } from "../src/server/app.js";

const fixedNow=()=>new Date("2026-12-07T14:30:00.000Z");

describe("createAppRequestHandler",()=>{
  it("serves the Traders Receipts frontend shell",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://traders-receipts.test/"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    const html=await response.text();

    expect(html).toContain("<title>Traders Receipts App</title>");
    expect(html).toContain('<div id="app"></div>');
    expect(html).toContain('data-app="traders-receipts"');

    expect(html).not.toContain("Options Insight Command Center");
    expect(html).not.toContain("analysis-form");
  });

  it("serves a compiled frontend bundle",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});

    const cssResponse=await handler(new Request("https://traders-receipts.test/styles.css"));
    expect(cssResponse.status).toBe(200);
    expect(cssResponse.headers.get("content-type")).toContain("text/css");
    const css=await cssResponse.text();
    expect(css.length).toBeGreaterThan(40);

    const jsResponse=await handler(new Request("https://traders-receipts.test/app.js"));
    expect(jsResponse.status).toBe(200);
    expect(jsResponse.headers.get("content-type")).toContain("text/javascript");
    const script=await jsResponse.text();
    expect(script.length).toBeGreaterThan(100);
    expect(()=>new Function(script)).not.toThrow();
  });

  it("exposes a health endpoint",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://traders-receipts.test/health"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({status:"ok",service:"optionguard"});
  });

  it("delegates /api/analyze without making network calls when feeds are unconfigured",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request(
      "https://traders-receipts.test/api/analyze?symbol=SPY&accountSize=50000&riskPct=1"
    ));
    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.request).toEqual({symbol:"SPY",accountSize:50000,riskPct:1});
    expect(body.analysis.synthesis.bias).toBe("neutral");
    expect(body.tradePlan.action).toBe("wait");
  });

  it("delegates /api/market to the fast market route",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://traders-receipts.test/api/market?symbol=AMD"));
    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.symbol).toBe("AMD");
    expect(body.bars).toEqual([]);
    expect(body.quote).toBeNull();
    expect(body.failures).toEqual([]);
  });

  it("delegates /api/scan to the scanner route",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://traders-receipts.test/api/scan?scope=invalid"));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({error:"scope must be all, stocks, or futures"});
  });

  it("exposes quota-aware wall scopes without network calls when providers are unconfigured",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});

    const response=await handler(new Request("https://traders-receipts.test/api/wall?scope=fast"));
    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.scope).toBe("fast");
    expect(body.items).toEqual([]);
    expect(body.sources.every((source:{configured:boolean})=>source.configured===false)).toBe(true);

    const invalid=await handler(new Request("https://traders-receipts.test/api/wall?scope=invalid"));
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({error:"scope must be fast, news, macro, or daily"});
  });

  it("returns JSON 404 for unknown routes",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://traders-receipts.test/not-a-route"));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({error:"not found"});
  });
});
