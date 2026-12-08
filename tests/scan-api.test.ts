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

  it("falls back to keyless Yahoo Finance bars when Twelve Data is not configured",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      expect(url.hostname).toBe("query1.finance.yahoo.com");
      expect(url.pathname).toContain("/v8/finance/chart/");
      const encoded=url.pathname.split("/").pop()||"";
      const symbol=decodeURIComponent(encoded);
      const values=rows(symbol==="NQ=F"?"up":"down").slice().reverse();
      return new Response(JSON.stringify({
        chart:{
          result:[{
            meta:{symbol},
            timestamp:values.map(row=>Math.floor(Date.parse(row.datetime)/1000)),
            indicators:{quote:[{
              open:values.map(row=>Number(row.open)),
              high:values.map(row=>Number(row.high)),
              low:values.map(row=>Number(row.low)),
              close:values.map(row=>Number(row.close)),
              volume:values.map(row=>Number(row.volume)),
            }]},
          }],
          error:null,
        },
      }),{status:200});
    });

    const handler=createScanHandler({}, {fetchImpl,now:fixedNow});
    const response=await handler(new Request(
      "https://optionguard.test/api/scan?scope=futures&futures=NQ,ES",
    ));

    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.result.source).toContain("Yahoo Finance");
    expect(body.result.items.map((item:any)=>item.symbol)).toEqual(
      expect.arrayContaining(["NQ","ES"]),
    );
    expect(body.providerStatus).toEqual(
      expect.arrayContaining([
        expect.objectContaining({name:"Yahoo Finance chart",configured:true}),
      ]),
    );
  });
  it("falls back when Massive bars are too stale for an intraday scanner",async()=>{
    const calls:string[]=[];
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      calls.push(url.hostname+url.pathname);

      if(url.hostname==="api.massive.com"){
        return new Response(JSON.stringify({
          status:"OK",
          results:[
            {t:NOW.getTime()-4*60*60_000,o:100,h:101,l:99,c:100.25,v:1000},
            {t:NOW.getTime()-3*60*60_000,o:100.25,h:101.5,l:100,c:101,v:1200},
          ],
        }),{status:200});
      }

      if(url.hostname==="query1.finance.yahoo.com"){
        const values=rows("up").slice().reverse();
        return new Response(JSON.stringify({
          chart:{
            result:[{
              meta:{symbol:"NVDA"},
              timestamp:values.map(row=>Math.floor(Date.parse(row.datetime)/1000)),
              indicators:{quote:[{
                open:values.map(row=>Number(row.open)),
                high:values.map(row=>Number(row.high)),
                low:values.map(row=>Number(row.low)),
                close:values.map(row=>Number(row.close)),
                volume:values.map(row=>Number(row.volume)),
              }]},
            }],
            error:null,
          },
        }),{status:200});
      }

      throw new Error("unexpected URL "+url.toString());
    });

    const handler=createScanHandler(
      {MASSIVE_API_KEY:"massive-key"},
      {fetchImpl,now:fixedNow},
    );
    const response=await handler(new Request(
      "https://optionguard.test/api/scan?scope=stocks&stocks=NVDA",
    ));

    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.result.items.map((item:any)=>item.symbol)).toEqual(["NVDA"]);
    expect(calls.some(value=>value.startsWith("api.massive.com"))).toBe(true);
    expect(calls.some(value=>value.startsWith("query1.finance.yahoo.com"))).toBe(true);
  });

});
