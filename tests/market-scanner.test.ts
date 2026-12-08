import { describe, expect, it, vi } from "vitest";
import { scanMarket } from "../src/intelligence/market-scanner.js";

const NOW=new Date("2026-12-07T14:30:00.000Z");
const fixedNow=()=>new Date(NOW);

function bars(direction:"up"|"down"){
  return Array.from({length:100},(_,index)=>{
    const step=direction==="up"?index:-index;
    const close=100+step*.18;
    return {
      symbol:direction==="up"?"UP":"DOWN",
      timestamp:new Date(NOW.getTime()-(99-index)*5*60_000).toISOString(),
      open:close-.08,
      high:close+.25,
      low:close-.25,
      close,
      volume:1000+index*12,
    };
  }).reverse();
}

describe("scanMarket",()=>{
  it("ranks stocks and futures by bullish/bearish intraday evidence",async()=>{
    const client={
      getTimeSeries:vi.fn(async(symbol:string)=>{
        const direction=symbol==="NVDA"||symbol==="NQ"?"up":"down";
        return {
          source:"Twelve Data",
          category:"market-bars" as const,
          retrievedAt:NOW.toISOString(),
          data:bars(direction).map(row=>({...row,symbol})),
          raw:{},
        };
      }),
    };

    const result=await scanMarket({
      stocks:["NVDA","TSLA"],
      futures:["NQ","ES"],
      barsClient:client,
      sourceName:"Twelve Data",
      now:fixedNow,
    });

    expect(result.items).toHaveLength(4);
    expect(result.bullish.map(item=>item.symbol)).toEqual(
      expect.arrayContaining(["NVDA","NQ"]),
    );
    expect(result.bearish.map(item=>item.symbol)).toEqual(
      expect.arrayContaining(["TSLA","ES"]),
    );
    expect(result.items.find(item=>item.symbol==="NQ")?.assetType).toBe("future");
    expect(result.items.find(item=>item.symbol==="NVDA")?.assetType).toBe("stock");
    expect(result.items.every(item=>item.reasons.length>0)).toBe(true);
  });

  it("keeps successful scan results when one symbol fails",async()=>{
    const client={
      getTimeSeries:vi.fn(async(symbol:string)=>{
        if(symbol==="ES") throw new Error("rate limited");
        return {
          source:"Twelve Data",
          category:"market-bars" as const,
          retrievedAt:NOW.toISOString(),
          data:bars("up").map(row=>({...row,symbol})),
          raw:{},
        };
      }),
    };

    const result=await scanMarket({
      stocks:["NVDA"],
      futures:["ES"],
      barsClient:client,
      sourceName:"Twelve Data",
      now:fixedNow,
    });

    expect(result.items.map(item=>item.symbol)).toEqual(["NVDA"]);
    expect(result.failures).toEqual([
      expect.objectContaining({symbol:"ES",assetType:"future"}),
    ]);
  });
});
