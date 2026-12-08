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
  it("uses Massive latest-available EOD stock data instead of rejecting it as stale",async()=>{
    const calls:string[]=[];
    const scanNow=new Date("2026-12-08T07:00:00.000Z");
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      calls.push(url.hostname+url.pathname);

      if(
        url.hostname==="api.massive.com"&&
        url.pathname==="/v2/aggs/grouped/locale/us/market/stocks/2026-12-07"
      ){
        return new Response(JSON.stringify({
          status:"OK",
          results:[
            {
              T:"NVDA",
              t:Date.parse("2026-12-07T21:00:00.000Z"),
              o:180,
              h:186,
              l:179,
              c:185,
              v:42000000,
              vw:183.4,
            },
          ],
        }),{status:200});
      }

      throw new Error("unexpected URL "+url.toString());
    });

    const handler=createScanHandler(
      {MASSIVE_API_KEY:"massive-key"},
      {fetchImpl,now:()=>new Date(scanNow)},
    );
    const response=await handler(new Request(
      "https://optionguard.test/api/scan?scope=stocks&stocks=NVDA",
    ));

    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.result.items.map((item:any)=>item.symbol)).toEqual(["NVDA"]);
    expect(body.result.items[0]).toEqual(
      expect.objectContaining({
        assetType:"stock",
        price:185,
        direction:"bullish",
      }),
    );
    expect(calls).toEqual([
      "api.massive.com/v2/aggs/grouped/locale/us/market/stocks/2026-12-07",
    ]);
  });

  it("fills the default dashboard from Massive within the free per-asset-class request budget",async()=>{
    const calls:string[]=[];
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      calls.push(url.hostname+url.pathname);

      if(url.pathname==="/v2/aggs/grouped/locale/us/market/stocks/2026-12-04"){
        const tickers=["SPY","QQQ","NVDA","TSLA","AMD","AAPL","AMZN","META","MSFT","PLTR"];
        return new Response(JSON.stringify({
          status:"OK",
          results:tickers.map((ticker,index)=>({
            T:ticker,
            t:Date.parse("2026-12-04T21:00:00Z"),
            o:100+index,
            h:103+index,
            l:99+index,
            c:102+index,
            v:1000000+index*1000,
            vw:101+index,
          })),
        }),{status:200});
      }

      if(url.pathname.startsWith("/futures/v1/aggs/")){
        const contract=url.pathname.split("/").pop()||"";
        expect(["ESZ6","NQZ6","YMZ6","RTYZ6"]).toContain(contract);
        return new Response(JSON.stringify({
          status:"OK",
          results:Array.from({length:40},(_,index)=>({
            window_start:(NOW.getTime()-(39-index)*5*60_000)*1_000_000,
            open:5000+index,
            high:5002+index,
            low:4998+index,
            close:5001+index,
            volume:1000+index,
          })),
        }),{status:200});
      }

      throw new Error("unexpected URL "+url.toString());
    });

    const handler=createScanHandler(
      {MASSIVE_API_KEY:"massive-key"},
      {fetchImpl,now:fixedNow},
    );
    const response=await handler(new Request("https://optionguard.test/api/scan?scope=all"));

    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.result.items).toHaveLength(14);
    expect(body.result.failures).toHaveLength(0);
    expect(body.result.items.filter((item:any)=>item.assetType==="stock")).toHaveLength(10);
    expect(body.result.items.filter((item:any)=>item.assetType==="future")).toHaveLength(4);
    expect(fetchImpl).toHaveBeenCalledTimes(5);
  });

});
