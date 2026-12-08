import { describe, expect, it, vi } from "vitest";
import { createScanHandler } from "../src/api/scan.js";

const NOW=new Date("2026-12-07T14:30:00.000Z");
const fixedNow=()=>new Date(NOW);

function rows(direction:"up"|"down"){
  return Array.from({length:100},(_,index)=>{
    const close=100+(direction==="up"?index:-index)*.15;
    return {
      datetime:new Date(NOW.getTime()-(99-index)*5*60_000).toISOString(),
      open:String(close-.05),
      high:String(close+.2),
      low:String(close-.2),
      close:String(close),
      volume:String(1000+(99-index)*10),
    };
  });
}

describe("createScanHandler",()=>{
  it("scans futures independently from the stock-analysis endpoint",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      expect(url.hostname).toBe("api.twelvedata.com");
      expect(url.pathname).toBe("/time_series");
      const symbol=url.searchParams.get("symbol")||"";
      return new Response(JSON.stringify({
        status:"ok",
        values:rows(symbol==="NQ"?"up":"down"),
      }),{status:200});
    });

    const handler=createScanHandler(
      {TWELVE_DATA_API_KEY:"twelve-key"},
      {fetchImpl,now:fixedNow},
    );
    const response=await handler(new Request(
      "https://optionguard.test/api/scan?scope=futures&futures=NQ,ES",
    ));

    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.request).toEqual({
      scope:"futures",
      stocks:[],
      futures:["NQ","ES"],
    });
    expect(body.result.items).toHaveLength(2);
    expect(body.result.items.every((item:any)=>item.assetType==="future")).toBe(true);
    expect(body.result.bullish.map((item:any)=>item.symbol)).toContain("NQ");
    expect(body.result.bearish.map((item:any)=>item.symbol)).toContain("ES");
  });

  it("returns a configuration error instead of pretending a scan ran",async()=>{
    const handler=createScanHandler({}, {now:fixedNow});
    const response=await handler(new Request("https://optionguard.test/api/scan"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({error:"Twelve Data is not configured"});
  });
});
