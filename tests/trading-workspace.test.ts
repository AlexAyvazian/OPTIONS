import { describe, expect, it, vi } from "vitest";
import { createTradingWorkspace } from "../src/app/trading-workspace.js";

const NOW=new Date("2026-12-07T14:30:00.000Z");
const fixedNow=()=>new Date(NOW);

function fullFetch(){
  return vi.fn(async(input:string|URL|Request)=>{
    const url=new URL(String(input));

    if(url.hostname==="api.tradier.com"&&url.pathname==="/v1/markets/quotes"){
      return new Response(JSON.stringify({quotes:{quote:{
        symbol:"NVDA",last:140,trade_date:NOW.getTime()-10_000,
      }}}),{status:200});
    }
    if(url.hostname==="api.tradier.com"&&url.pathname==="/v1/markets/options/expirations"){
      return new Response(JSON.stringify({expirations:{expiration:[
        {date:"2026-12-18"},{date:"2027-01-08"},{date:"2027-02-19"},
      ]}}),{status:200});
    }
    if(url.hostname==="api.tradier.com"&&url.pathname==="/v1/markets/options/chains"){
      const expiration=url.searchParams.get("expiration");
      return new Response(JSON.stringify({options:{option:[
        {
          symbol:"NVDA270108C00140000",option_type:"call",strike:140,
          expiration_date:expiration,bid:2.5,ask:2.6,volume:900,open_interest:4000,
          trade_date:NOW.getTime()-10_000,
          greeks:{mid_iv:.4,delta:.52,gamma:.04,theta:-.11,vega:.08},
        },
        {
          symbol:"NVDA270108P00140000",option_type:"put",strike:140,
          expiration_date:expiration,bid:2.4,ask:2.5,volume:700,open_interest:3500,
          trade_date:NOW.getTime()-10_000,
          greeks:{mid_iv:.41,delta:-.48,gamma:.04,theta:-.10,vega:.08},
        },
      ]}}),{status:200});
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
  it("turns free raw evidence into a deterministic options trade plan",async()=>{
    const fetchImpl=fullFetch();
    const workspace=createTradingWorkspace({
      TRADIER_ACCESS_TOKEN:"tradier-key",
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
    expect(result.options.sources.find((item)=>item.source==="Tradier")?.liquidity).toBe("tight");
    expect(result.tradePlan.action).toBe("enter");
    expect(result.tradePlan.direction).toBe("bullish");
    expect(result.tradePlan.contract).toMatchObject({
      source:"Tradier",type:"call",strike:140,ask:2.6,maxLossPerContract:260,
    });
    expect(result.tradePlan.positionSize?.contracts).toBe(1);
    expect(result.aiDecision.status).toBe("unconfigured");
  });

  it("keeps analysis usable when a public source fails",async()=>{
    const fetchImpl=fullFetch();
    fetchImpl.mockImplementationOnce(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      if(url.hostname==="api.tradier.com"&&url.pathname==="/v1/markets/quotes"){
        return new Response(JSON.stringify({quotes:{quote:{
          symbol:"NVDA",last:140,trade_date:NOW.getTime()-10_000,
        }}}),{status:200});
      }
      throw new Error("Unexpected first call "+url.toString());
    });
    const workspace=createTradingWorkspace({
      TRADIER_ACCESS_TOKEN:"tradier-key",
    },{fetchImpl,now:fixedNow});
    const result=await workspace.analyze({symbol:"NVDA",expiration:"2027-01-08"});
    expect(result.snapshot.symbol).toBe("NVDA");
    expect(result.snapshot.evidence.some((item)=>item.category==="live-market")).toBe(true);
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
