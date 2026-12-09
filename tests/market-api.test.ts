import { describe, expect, it, vi } from "vitest";
import { createMarketHandler } from "../src/api/market.js";

const fixedNow=()=>new Date("2026-12-09T01:35:00Z");

describe("createMarketHandler",()=>{
  it("returns fast bars and a live quote without running deep analysis",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      if(url.hostname==="api.twelvedata.com"&&url.pathname==="/time_series"){
        expect(url.searchParams.get("symbol")).toBe("AMD");
        expect(url.searchParams.get("interval")).toBe("5min");
        return new Response(JSON.stringify({
          values:[
            {datetime:"2026-12-09 01:30:00",open:"418",high:"420",low:"417",close:"419",volume:"1000"},
            {datetime:"2026-12-09 01:25:00",open:"417",high:"419",low:"416",close:"418",volume:"900"},
          ],
        }),{status:200});
      }
      if(url.hostname==="finnhub.io"&&url.pathname==="/api/v1/quote"){
        expect(url.searchParams.get("symbol")).toBe("AMD");
        return new Response(JSON.stringify({
          c:419,d:-2,dp:-0.475,h:424,l:416,o:423,pc:421,t:1796760600,
        }),{status:200});
      }
      throw new Error("Unexpected URL "+url.toString());
    });

    const handler=createMarketHandler({
      TWELVEDATA_API_KEY:"twelve",
      FINNHUB_API_KEY:"finnhub",
    },{fetchImpl,now:fixedNow});

    const response=await handler(new Request("https://optionguard.test/api/market?symbol=amd"));
    expect(response.status).toBe(200);
    const body=await response.json();

    expect(body.symbol).toBe("AMD");
    expect(body.bars).toHaveLength(2);
    expect(body.bars.at(-1)).toMatchObject({close:419,volume:1000});
    expect(body.quote).toMatchObject({
      price:419,
      change:-2,
      changePct:-0.475,
      open:423,
      high:424,
      low:416,
      previousClose:421,
    });
    expect(body.failures).toEqual([]);
  });

  it("isolates a failing quote provider while preserving bars",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      if(url.hostname==="api.twelvedata.com"){
        return new Response(JSON.stringify({
          values:[{datetime:"2026-12-09 01:30:00",open:"418",high:"420",low:"417",close:"419",volume:"1000"}],
        }),{status:200});
      }
      if(url.hostname==="finnhub.io"){
        return new Response("quota",{status:429,statusText:"Too Many Requests"});
      }
      throw new Error("Unexpected URL "+url.toString());
    });

    const handler=createMarketHandler({
      TWELVEDATA_API_KEY:"twelve",
      FINNHUB_API_KEY:"finnhub",
    },{fetchImpl,now:fixedNow});

    const response=await handler(new Request("https://optionguard.test/api/market?symbol=AMD"));
    const body=await response.json();
    expect(body.bars).toHaveLength(1);
    expect(body.quote).toBeNull();
    expect(body.failures).toEqual([
      expect.objectContaining({source:"Finnhub",operation:"quote",status:429}),
    ]);
  });

  it("validates the market request",async()=>{
    const handler=createMarketHandler({}, {now:fixedNow});
    const missing=await handler(new Request("https://optionguard.test/api/market"));
    expect(missing.status).toBe(400);
    expect(await missing.json()).toEqual({error:"symbol query parameter is required"});

    const post=await handler(new Request("https://optionguard.test/api/market?symbol=AMD",{method:"POST"}));
    expect(post.status).toBe(405);
  });
});
