import { describe, expect, it, vi } from "vitest";
import { createMarketDataClient } from "../src/providers/market-data.js";

const fixedNow=()=>new Date("2026-12-07T14:30:00Z");

describe("MarketData.app options provider",()=>{
  it("uses read-only bearer authentication and normalizes expirations",async()=>{
    const fetchImpl=vi.fn(async(_input:string|URL|Request,_init?:RequestInit)=>new Response(JSON.stringify({
      s:"ok",expirations:["2026-12-18","2027-01-08"],updated:1796652000,
    }),{status:200}));
    const client=createMarketDataClient({token:"market-token",fetchImpl,now:fixedNow});
    const result=await client.getOptionExpirations("NVDA");
    const [input,init]=fetchImpl.mock.calls[0];
    const url=new URL(String(input));
    expect(url.origin+url.pathname).toBe("https://api.marketdata.app/v1/options/expirations/NVDA/");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer market-token");
    expect(result.source).toBe("MarketData.app");
    expect(result.category).toBe("options-expirations");
    expect(result.data).toEqual([{date:"2026-12-18"},{date:"2027-01-08"}]);
  });

  it("requests historical/free-plan option data and converts columnar chains to rows",async()=>{
    const fetchImpl=vi.fn(async(_input:string|URL|Request,_init?:RequestInit)=>new Response(JSON.stringify({
      s:"ok",
      optionSymbol:["NVDA270108C00140000","NVDA270108P00140000"],
      expiration:[1799366400,1799366400],
      side:["call","put"],
      strike:[140,140],
      bid:[2.5,2.4],
      ask:[2.6,2.5],
      volume:[900,700],
      openInterest:[4000,3500],
      iv:[0.4,0.41],
      delta:[0.52,-0.48],
      gamma:[0.04,0.04],
      theta:[-0.11,-0.10],
      vega:[0.08,0.08],
      updated:[1796652000,1796652000],
    }),{status:203}));
    const client=createMarketDataClient({token:"market-token",fetchImpl,now:fixedNow});
    const result=await client.getOptionChain("NVDA","2027-01-08");
    const [input]=fetchImpl.mock.calls[0];
    const url=new URL(String(input));
    expect(url.pathname).toBe("/v1/options/chain/NVDA/");
    expect(url.searchParams.get("expiration")).toBe("2027-01-08");
    expect(url.searchParams.get("mode")).toBe("historical");
    expect(result.data).toEqual([
      expect.objectContaining({symbol:"NVDA270108C00140000",option_type:"call",strike:140,bid:2.5,ask:2.6}),
      expect.objectContaining({symbol:"NVDA270108P00140000",option_type:"put",strike:140,bid:2.4,ask:2.5}),
    ]);
  });
});
