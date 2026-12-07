import { describe, expect, it, vi } from "vitest";
import { createAnalyzeHandler } from "../src/api/analyze.js";

const fixedNow=()=>new Date("2026-12-07T14:30:00Z");

describe("createAnalyzeHandler",()=>{
  it("returns the command-center analysis shape",async()=>{
    const fetchImpl=vi.fn(async()=>{throw new Error("network should not be called");});
    const handler=createAnalyzeHandler({}, {fetchImpl,now:fixedNow});
    const response=await handler(new Request(
      "https://optionguard.test/api/analyze?symbol=nvda&accountSize=50000&riskPct=1&social=realDonaldTrump"
    ));
    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.request).toEqual({
      symbol:"NVDA",socialHandles:["realDonaldTrump"],accountSize:50000,riskPct:1,
    });
    expect(body.technicals).toBeDefined();
    expect(body.social).toBeDefined();
    expect(body.tradePlan).toMatchObject({symbol:"NVDA",action:"wait"});
    expect(body.snapshot).toMatchObject({symbol:"NVDA",selectedExpiration:null});
    expect(body.aiDecision.status).toBe("unconfigured");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("normalizes repeated macro and social parameters",async()=>{
    const handler=createAnalyzeHandler({}, {now:fixedNow});
    const response=await handler(new Request(
      "https://optionguard.test/api/analyze?symbol=SPY&macro=DGS10,VIXCLS&macro=DGS10&social=@realDonaldTrump,@WhiteHouse&social=realDonaldTrump"
    ));
    const body=await response.json();
    expect(body.request.macroSeries).toEqual(["DGS10","VIXCLS"]);
    expect(body.request.socialHandles).toEqual(["realDonaldTrump","WhiteHouse"]);
  });

  it("returns 400 when symbol is missing",async()=>{
    const handler=createAnalyzeHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://optionguard.test/api/analyze"));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({error:"symbol query parameter is required"});
  });

  it("returns 400 for invalid CIK and unsafe risk settings",async()=>{
    const handler=createAnalyzeHandler({}, {now:fixedNow});
    let response=await handler(new Request(
      "https://optionguard.test/api/analyze?symbol=AAPL&cik=not-a-cik"
    ));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({error:"cik must contain only digits"});

    response=await handler(new Request(
      "https://optionguard.test/api/analyze?symbol=AAPL&riskPct=25"
    ));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({error:"riskPct must be no more than 10"});
  });

  it("returns 405 for unsupported methods",async()=>{
    const handler=createAnalyzeHandler({}, {now:fixedNow});
    const response=await handler(new Request(
      "https://optionguard.test/api/analyze?symbol=SPY",{method:"POST"}
    ));
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
  });
});
