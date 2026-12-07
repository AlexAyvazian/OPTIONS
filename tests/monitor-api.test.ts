import { describe, expect, it, vi } from "vitest";
import { createMonitorHandler } from "../src/api/monitor.js";

const NOW=new Date("2026-12-07T14:30:00Z");
const fixedNow=()=>new Date(NOW);

describe("createMonitorHandler",()=>{
  it("returns a fresh read-only Finnhub underlying quote and no option execution quote",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      expect(url.hostname).toBe("finnhub.io");
      expect(url.pathname).toBe("/api/v1/quote");
      expect(url.searchParams.get("symbol")).toBe("NVDA");
      return new Response(JSON.stringify({
        c:141.25,
        t:Math.floor((NOW.getTime()-5_000)/1000),
      }),{status:200});
    });

    const handler=createMonitorHandler(
      {FINNHUB_API_KEY:"finnhub-key"},
      {fetchImpl,now:fixedNow},
    );
    const response=await handler(new Request(
      "https://optionguard.test/api/monitor?symbol=NVDA"
    ));
    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.underlying).toMatchObject({
      symbol:"NVDA",last:141.25,bid:null,ask:null,fresh:true,
    });
    expect(body.option).toBeNull();
    expect(body.optionQuoteAvailable).toBe(false);
    expect(body.note).toMatch(/read-only/i);
  });

  it("reports unavailable when Finnhub is not configured without making a network call",async()=>{
    const fetchImpl=vi.fn();
    const handler=createMonitorHandler({}, {fetchImpl,now:fixedNow});
    const response=await handler(new Request(
      "https://optionguard.test/api/monitor?symbol=SPY"
    ));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({error:"Finnhub is not configured"});
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
