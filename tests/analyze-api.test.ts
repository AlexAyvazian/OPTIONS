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

  it("returns MarketData-derived aggregates without redistributing raw option rows",async()=>{
    const updated=Math.floor(Date.parse("2026-12-04T21:00:00Z")/1000);
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      if(url.pathname==="/v1/options/expirations/NVDA/"){
        return new Response(JSON.stringify({
          s:"ok",expirations:["2027-01-08"],updated,
        }),{status:200});
      }
      if(url.pathname==="/v1/options/chain/NVDA/"){
        return new Response(JSON.stringify({
          s:"ok",
          optionSymbol:["NVDA270108C00140000","NVDA270108P00140000"],
          expiration:[
            Math.floor(Date.parse("2027-01-08T00:00:00Z")/1000),
            Math.floor(Date.parse("2027-01-08T00:00:00Z")/1000),
          ],
          side:["call","put"],strike:[140,140],
          bid:[2.5,2.4],ask:[2.6,2.5],volume:[900,700],
          openInterest:[4000,3500],iv:[.4,.41],
          delta:[.52,-.48],gamma:[.04,.04],theta:[-.11,-.10],vega:[.08,.08],
          updated:[updated,updated],
        }),{status:203});
      }
      throw new Error("Unexpected URL: "+url.toString());
    });
    const handler=createAnalyzeHandler(
      {MARKETDATA_TOKEN:"market-token"},
      {fetchImpl,now:fixedNow},
    );
    const response=await handler(new Request(
      "https://optionguard.test/api/analyze?symbol=NVDA"
    ));
    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.options.sources).toEqual([
      expect.objectContaining({
        source:"MarketData.app",contractCount:2,callCount:1,putCount:1,
      }),
    ]);
    expect(body.options.sources[0]).not.toHaveProperty("atmCall");
    expect(body.options.sources[0]).not.toHaveProperty("atmPut");
    expect(body.options.sources[0]).not.toHaveProperty("bestCall");
    expect(body.options.sources[0]).not.toHaveProperty("bestPut");
    const serialized=JSON.stringify(body);
    expect(serialized).not.toContain("NVDA270108C00140000");
    expect(serialized).not.toContain("NVDA270108P00140000");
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
