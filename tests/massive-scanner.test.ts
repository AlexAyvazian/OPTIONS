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

  it("resolves the active futures contract before loading 5-minute futures aggregates",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      if(url.pathname==="/futures/v1/contracts"){
        expect(url.searchParams.get("product_code")).toBe("NQ");
        expect(url.searchParams.get("active")).toBe("true");
        return new Response(JSON.stringify({
          status:"OK",
          results:[
            {ticker:"NQH7",days_to_maturity:101,last_trade_date:"2027-03-19"},
            {ticker:"NQZ6",days_to_maturity:10,last_trade_date:"2026-12-18"},
          ],
        }),{status:200});
      }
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

    expect(fetchImpl).toHaveBeenCalledTimes(2);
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
});
