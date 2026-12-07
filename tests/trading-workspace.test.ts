import { describe, expect, it, vi } from "vitest";
import { createTradingWorkspace } from "../src/app/trading-workspace.js";

const NOW=new Date("2026-12-07T14:30:00.000Z");
const fixedNow=()=>new Date(NOW);

function fullFetch(){
  return vi.fn(async(input:string|URL|Request)=>{
    const url=new URL(String(input));

    if(url.hostname==="api.marketdata.app"&&url.pathname==="/v1/options/expirations/NVDA/"){
      return new Response(JSON.stringify({
        s:"ok",
        expirations:["2026-12-18","2027-01-08","2027-02-19"],
        updated:Math.floor(Date.parse("2026-12-04T21:00:00Z")/1000),
      }),{status:200});
    }
    if(url.hostname==="api.marketdata.app"&&url.pathname==="/v1/options/chain/NVDA/"){
      const expiration=url.searchParams.get("expiration");
      expect(url.searchParams.get("mode")).toBe("historical");
      const expirationEpoch=Math.floor(Date.parse((expiration??"2027-01-08")+"T00:00:00Z")/1000);
      const updated=Math.floor(Date.parse("2026-12-04T21:00:00Z")/1000);
      return new Response(JSON.stringify({
        s:"ok",
        optionSymbol:["NVDA270108C00140000","NVDA270108P00140000"],
        expiration:[expirationEpoch,expirationEpoch],
        side:["call","put"],
        strike:[140,140],
        bid:[2.5,2.4],
        ask:[2.6,2.5],
        volume:[900,700],
        openInterest:[4000,3500],
        iv:[.4,.41],
        delta:[.52,-.48],
        gamma:[.04,.04],
        theta:[-.11,-.10],
        vega:[.08,.08],
        updated:[updated,updated],
      }),{status:200});
    }

    if(url.hostname==="api.twelvedata.com"&&url.pathname==="/time_series"){
      const values=Array.from({length:60},(_,i)=>{
        const timestamp=new Date(NOW.getTime()-(59-i)*5*60_000);
        const price=134+Math.floor(i/2)*.2+(i%2===1?.4:0);
        return {
          datetime:timestamp.toISOString(),
          open:String(price-.2),high:String(price+.6),low:String(price-.5),
          close:String(price),volume:String(1000+i*10),
        };
      }).reverse();
      return new Response(JSON.stringify({status:"ok",values}),{status:200});
    }

    if(url.hostname==="finnhub.io"&&url.pathname==="/api/v1/quote"){
      return new Response(JSON.stringify({
        c:140.01,t:Math.floor((NOW.getTime()-10_000)/1000),
      }),{status:200});
    }
    if(url.hostname==="finnhub.io"&&url.pathname==="/api/v1/company-news"){
      return new Response(JSON.stringify([]),{status:200});
    }
    if(url.hostname==="finnhub.io"&&url.pathname==="/api/v1/stock/recommendation"){
      return new Response(JSON.stringify([{
        symbol:"NVDA",strongBuy:10,buy:50,hold:20,sell:5,strongSell:0,
      }]),{status:200});
    }

    if(url.hostname==="api.gdeltproject.org"){
      return new Response(JSON.stringify({articles:[]}),{status:200});
    }
    if(url.hostname==="truthsocial.com"&&url.pathname==="/api/v1/accounts/lookup"){
      return new Response(JSON.stringify({
        id:"trump-id",acct:"realDonaldTrump",display_name:"Donald J. Trump",
      }),{status:200});
    }
    if(url.hostname==="truthsocial.com"&&url.pathname==="/api/v1/accounts/trump-id/statuses"){
      return new Response(JSON.stringify([{
        id:"post-1",created_at:"2026-12-07T14:10:00Z",
        url:"https://truthsocial.com/@realDonaldTrump/post-1",
        content:"<p>Good morning.</p>",
        account:{acct:"realDonaldTrump",display_name:"Donald J. Trump"},
        reblog:null,
      }]),{status:200});
    }

    throw new Error("Unexpected URL: "+url.toString());
  });
}

describe("createTradingWorkspace",()=>{
  it("turns current context plus historical options data into insight without pretending stale options are executable",async()=>{
    const fetchImpl=fullFetch();
    const workspace=createTradingWorkspace({
      MARKETDATA_TOKEN:"marketdata-key",
      TWELVE_DATA_API_KEY:"twelve-key",
      FINNHUB_API_KEY:"finnhub-key",
      PUBLIC_FEEDS_ENABLED:"true",
    },{fetchImpl,now:fixedNow});

    const result=await workspace.analyze({
      symbol:"nvda",accountSize:50_000,riskPct:1,
    });

    expect(result.snapshot.selectedExpiration).toBe("2027-01-08");
    expect(result.analysis.synthesis.bias).toBe("bullish");
    expect(result.technicals.source).toBe("Twelve Data");
    expect(result.technicals.trend).toBe("bullish");
    expect(result.social.events[0].rawText).toBe("Good morning.");
    expect(result.options.sources.find((item)=>item.source==="MarketData.app")?.liquidity).toBe("tight");
    expect(result.tradePlan.action).toBe("wait");
    expect(result.tradePlan.direction).toBe("bullish");
    expect(result.tradePlan.contract).toBeNull();
    expect(result.tradePlan.missing).toContain("fresh options chain");
    expect(result.analysis.freshness).toEqual(expect.arrayContaining([
      expect.objectContaining({source:"MarketData.app",category:"options-chain",status:"stale"}),
    ]));
  });

  it("keeps current analysis usable when the historical options source fails",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      if(url.hostname==="finnhub.io"&&url.pathname==="/api/v1/quote"){
        return new Response(JSON.stringify({
          c:140,t:Math.floor((NOW.getTime()-10_000)/1000),
        }),{status:200});
      }
      if(url.hostname==="finnhub.io"&&url.pathname==="/api/v1/company-news"){
        return new Response(JSON.stringify([]),{status:200});
      }
      if(url.hostname==="finnhub.io"&&url.pathname==="/api/v1/stock/recommendation"){
        return new Response(JSON.stringify([]),{status:200});
      }
      throw new Error("Unexpected URL: "+url.toString());
    });
    const workspace=createTradingWorkspace({
      FINNHUB_API_KEY:"finnhub-key",
    },{fetchImpl,now:fixedNow});
    const result=await workspace.analyze({symbol:"NVDA",expiration:"2027-01-08"});
    expect(result.snapshot.symbol).toBe("NVDA");
    expect(result.snapshot.evidence.some((item)=>item.category==="live-market")).toBe(true);
    expect(result.tradePlan.action).toBe("wait");
  });

  it("returns a neutral/wait result without configured feeds and never makes a network call",async()=>{
    const fetchImpl=vi.fn(async()=>{throw new Error("network should not be called");});
    const workspace=createTradingWorkspace({}, {fetchImpl,now:fixedNow});
    const result=await workspace.analyze({symbol:"SPY"});
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(result.analysis.synthesis.bias).toBe("neutral");
    expect(result.tradePlan.action).toBe("wait");
    expect(result.tradePlan.missing).toEqual(expect.arrayContaining([
      "fresh live reference price","fresh options chain",
    ]));
  });
});
