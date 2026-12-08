import { describe, expect, it } from "vitest";
import { createAppRequestHandler } from "../src/server/app.js";

const fixedNow=()=>new Date("2026-12-07T14:30:00.000Z");

describe("createAppRequestHandler",()=>{
  it("serves a blank OptionGuard frontend shell",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://optionguard.test/"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    const html=await response.text();

    expect(html).toContain("<title>OptionGuard</title>");
    expect(html).toContain("<body></body>");

    expect(html).not.toContain("Options Insight Command Center");
    expect(html).not.toContain("analysis-form");
    expect(html).not.toContain("market-scanner");
    expect(html).not.toContain("market-pulse");
    expect(html).not.toContain("world-clocks");
    expect(html).not.toContain("spiderweb");
    expect(html).not.toContain("twitter-timeline");
    expect(html).not.toContain("Evidence sources");
  });

  it("serves empty frontend assets",async()=>{
    const handler=createAppRequestHandler({}, {now:fixedNow});

    const cssResponse=await handler(new Request("https://optionguard.test/styles.css"));
    expect(cssResponse.status).toBe(200);
    expect(cssResponse.headers.get("content-type")).toContain("text/css");
    expect(await cssResponse.text()).toBe("");

    const jsResponse=await handler(new Request("https://optionguard.test/app.js"));
    expect(jsResponse.status).toBe(200);
    expect(jsResponse.headers.get("content-type")).toContain("text/javascript");
    expect(await jsResponse.text()).toBe("");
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
