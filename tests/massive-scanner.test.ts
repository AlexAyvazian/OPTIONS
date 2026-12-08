import { describe, expect, it, vi } from "vitest";
import { createMassiveScannerClient } from "../src/providers/massive-scanner.js";

const NOW=new Date("2026-12-08T15:30:00.000Z");
const fixedNow=()=>new Date(NOW);

describe("Massive scanner client",()=>{
  it("loads 5-minute stock aggregates and normalizes them for the scanner",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request,init?:RequestInit)=>{
      const url=new URL(String(input));
      expect(url.pathname).toContain("/v2/aggs/ticker/NVDA/range/5/minute/");
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer key-1");
      return new Response(JSON.stringify({
        status:"OK",
        results:[
          {t:NOW.getTime()-300_000,o:100,h:101,l:99,c:100.5,v:1000},
          {t:NOW.getTime(),o:100.5,h:102,l:100,c:101.5,v:1500},
        ],
      }),{status:200});
    });

    const client=createMassiveScannerClient({
      apiKeys:["key-1"],
      fetchImpl,
      now:fixedNow,
    });
    const result=await client.getTimeSeries("NVDA",{
      interval:"5m",
      outputsize:100,
      assetType:"stock",
    });

    expect(result.source).toBe("Massive");
    expect(result.data).toEqual([
      expect.objectContaining({symbol:"NVDA",close:100.5,volume:1000}),
      expect.objectContaining({symbol:"NVDA",close:101.5,volume:1500}),
    ]);
  });

  it("derives the front quarterly index-futures contract without spending a contracts API call",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      expect(url.pathname).toBe("/futures/v1/aggs/NQZ6");
      expect(url.searchParams.get("resolution")).toBe("5min");
      return new Response(JSON.stringify({
        status:"OK",
        results:[
          {
            window_start:(NOW.getTime()-300_000)*1_000_000,
            open:25000,high:25020,low:24990,close:25010,volume:1200,
          },
          {
            window_start:NOW.getTime()*1_000_000,
            open:25010,high:25040,low:25000,close:25030,volume:1600,
          },
        ],
      }),{status:200});
    });

    const client=createMassiveScannerClient({
      apiKeys:["key-1"],
      fetchImpl,
      now:fixedNow,
    });
    const result=await client.getTimeSeries("NQ",{
      interval:"5m",
      outputsize:100,
      assetType:"future",
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(result.data).toEqual([
      expect.objectContaining({symbol:"NQ",providerSymbol:"NQZ6",close:25010}),
      expect.objectContaining({symbol:"NQ",providerSymbol:"NQZ6",close:25030}),
    ]);
  });

  it("rotates configured keys between requests",async()=>{
    const seen:string[]=[];
    const fetchImpl=vi.fn(async(_input:string|URL|Request,init?:RequestInit)=>{
      seen.push(new Headers(init?.headers).get("Authorization")||"");
      return new Response(JSON.stringify({
        status:"OK",
        results:[
          {t:NOW.getTime()-300_000,o:1,h:2,l:.5,c:1.5,v:10},
          {t:NOW.getTime(),o:1.5,h:2,l:1,c:1.8,v:12},
        ],
      }),{status:200});
    });

    const client=createMassiveScannerClient({
      apiKeys:["key-1","key-2"],
      fetchImpl,
      now:fixedNow,
    });
    await client.getTimeSeries("AAPL",{assetType:"stock",interval:"5m"});
    await client.getTimeSeries("MSFT",{assetType:"stock",interval:"5m"});

    expect(seen).toEqual(["Bearer key-1","Bearer key-2"]);
  });
  it("loads a whole stock watchlist from one Basic-plan grouped daily request",async()=>{
    const scanNow=new Date("2026-12-08T07:00:00.000Z");
    const fetchImpl=vi.fn(async(input:string|URL|Request,init?:RequestInit)=>{
      const url=new URL(String(input));
      expect(url.pathname).toBe("/v2/aggs/grouped/locale/us/market/stocks/2026-12-07");
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer key-1");
      return new Response(JSON.stringify({
        status:"OK",
        results:[
          {T:"NVDA",t:Date.parse("2026-12-07T21:00:00Z"),o:180,h:186,l:179,c:185,v:42000000,vw:183.4},
          {T:"AAPL",t:Date.parse("2026-12-07T21:00:00Z"),o:270,h:273,l:268,c:269,v:30000000,vw:270.1},
          {T:"IGNORED",t:Date.parse("2026-12-07T21:00:00Z"),o:1,h:2,l:.5,c:1.5,v:10,vw:1.3},
        ],
      }),{status:200});
    });

    const client=createMassiveScannerClient({
      apiKeys:["key-1"],
      fetchImpl,
      now:()=>new Date(scanNow),
    });
    const result=await client.getGroupedStockDaily(["NVDA","AAPL"]);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(result.data).toEqual([
      expect.objectContaining({symbol:"NVDA",close:185,vwap:183.4}),
      expect.objectContaining({symbol:"AAPL",close:269,vwap:270.1}),
    ]);
  });

  it("does not retry a shared-account 429 across the other Massive keys",async()=>{
    const fetchImpl=vi.fn(async()=>new Response(
      JSON.stringify({status:"ERROR",error:"rate limit"}),
      {status:429,statusText:"Too Many Requests"},
    ));
    const client=createMassiveScannerClient({
      apiKeys:["key-1","key-2","key-3"],
      fetchImpl,
      now:fixedNow,
    });

    await expect(
      client.getTimeSeries("AAPL",{assetType:"stock",interval:"5m"}),
    ).rejects.toThrow("HTTP 429");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

});
