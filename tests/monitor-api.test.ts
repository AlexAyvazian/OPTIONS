import { describe, expect, it, vi } from "vitest";
import { createMonitorHandler } from "../src/api/monitor.js";

const NOW=new Date("2026-12-07T14:30:00Z");
const fixedNow=()=>new Date(NOW);

describe("createMonitorHandler",()=>{
  it("returns fresh Tradier underlying and option quotes for during-trade monitoring",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      expect(url.pathname).toBe("/v1/markets/quotes");
      expect(url.searchParams.get("symbols")).toBe("NVDA,NVDA270108C00140000");
      return new Response(JSON.stringify({quotes:{quote:[
        {
          symbol:"NVDA",last:141.25,bid:141.2,ask:141.3,
          volume:1000000,trade_date:NOW.getTime()-5_000,
        },
        {
          symbol:"NVDA270108C00140000",last:3.15,bid:3.1,ask:3.2,
          volume:900,trade_date:NOW.getTime()-6_000,
        },
      ]}}),{status:200});
    });

    const handler=createMonitorHandler(
      {TRADIER_ACCESS_TOKEN:"tradier-key"},
      {fetchImpl,now:fixedNow},
    );
    const response=await handler(new Request(
      "https://optionguard.test/api/monitor?symbol=NVDA&option=NVDA270108C00140000"
    ));
    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.underlying).toMatchObject({
      symbol:"NVDA",last:141.25,bid:141.2,ask:141.3,fresh:true,
    });
    expect(body.option).toMatchObject({
      symbol:"NVDA270108C00140000",last:3.15,bid:3.1,ask:3.2,fresh:true,
    });
  });

  it("reports unavailable when Tradier is not configured without making a network call",async()=>{
    const fetchImpl=vi.fn();
    const handler=createMonitorHandler({}, {fetchImpl,now:fixedNow});
    const response=await handler(new Request(
      "https://optionguard.test/api/monitor?symbol=SPY"
    ));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({error:"Tradier is not configured"});
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
