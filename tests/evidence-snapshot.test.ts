import { describe, expect, it, vi } from "vitest";
import { buildEvidenceSnapshot } from "../src/intelligence/evidence-snapshot.js";
import { ProviderHttpError } from "../src/providers/http.js";
import type { ProviderEnvelope } from "../src/providers/types.js";

const fixedNow=()=>new Date("2026-12-07T14:30:00Z");

const envelope=<T>(
  source:string,
  category:ProviderEnvelope<T>["category"],
  data:T,
):ProviderEnvelope<T>=>({
  source,category,retrievedAt:"2026-12-07T14:29:00.000Z",data,
  raw:{source,category,data},
});

describe("buildEvidenceSnapshot free-first orchestration",()=>{
  it("auto-selects a roughly 30-DTE Tradier expiration and collects the live chain",async()=>{
    const tradier={
      getQuotes:vi.fn(async()=>envelope("Tradier","live-market",[
        {symbol:"NVDA",last:190,trade_date:1796653790000},
      ])),
      getOptionExpirations:vi.fn(async()=>envelope("Tradier","options-expirations",[
        {date:"2026-12-11"},{date:"2026-12-18"},{date:"2027-01-08"},{date:"2027-02-19"},
      ])),
      getOptionChain:vi.fn(async(_symbol:string,expiration:string)=>
        envelope("Tradier","options-chain",[
          {symbol:"NVDA270108C00190000",expiration_date:expiration,strike:190,
           bid:5,ask:5.2,trade_date:1796653790000},
        ]),
      ),
    };

    const result=await buildEvidenceSnapshot({
      symbol:" nvda ",clients:{tradier},now:fixedNow,
      macroSeries:[],
      socialHandles:[],
    });

    expect(result.symbol).toBe("NVDA");
    expect(result.selectedExpiration).toBe("2027-01-08");
    expect(tradier.getOptionChain).toHaveBeenCalledWith("NVDA","2027-01-08",true);
    expect(result.evidence.map((item)=>item.category)).toEqual([
      "live-market","options-expirations","options-chain",
    ]);
  });

  it("collects free bars, analyst/news, public social, macro and optional ownership evidence independently",async()=>{
    const twelveData={
      getTimeSeries:vi.fn(async()=>envelope("Twelve Data","market-bars",[
        {symbol:"NVDA",timestamp:"2026-12-07T14:25:00Z",close:190},
      ])),
    };
    const finnhub={
      getQuote:vi.fn(async()=>envelope("Finnhub","live-market",[
        {symbol:"NVDA",c:190.1,t:1796653500},
      ])),
      getCompanyNews:vi.fn(async()=>envelope("Finnhub","news",[
        {headline:"Nvidia headline"},
      ])),
      getRecommendationTrends:vi.fn(async()=>envelope("Finnhub","analyst-ratings",[
        {symbol:"NVDA",strongBuy:10,buy:50,hold:20,sell:5,strongSell:0},
      ])),
    };
    const theNewsApi={
      search:vi.fn(async()=>envelope("The News API","news",[{title:"Story"}])),
    };
    const currents={
      search:vi.fn(async()=>envelope("Currents","news",[{title:"Story 2"}])),
    };
    const gdelt={
      search:vi.fn(async()=>envelope("GDELT","news",[{title:"Story 3"}])),
    };
    const truthSocial={
      getPublicPosts:vi.fn(async()=>envelope("Truth Social","social-announcement",[
        {id:"1",authorHandle:"realDonaldTrump",timestamp:"2026-12-07T14:20:00Z",text:"Tariff announcement"},
      ])),
    };
    const fmp={
      getInsiderTrades:vi.fn(async()=>envelope("Financial Modeling Prep","insider-trades",[])),
      getInsiderStatistics:vi.fn(async()=>envelope("Financial Modeling Prep","insider-statistics",[])),
      getSenateTrades:vi.fn(async()=>envelope("Financial Modeling Prep","senate-trades",[])),
      getHouseTrades:vi.fn(async()=>envelope("Financial Modeling Prep","house-trades",[])),
    };
    const fred={
      getObservations:vi.fn(async(seriesId:string)=>
        envelope("FRED","macro",[{seriesId,value:"4.1"}]),
      ),
    };

    const result=await buildEvidenceSnapshot({
      symbol:"NVDA",
      clients:{twelveData,finnhub,theNewsApi,currents,gdelt,truthSocial,fmp,fred},
      now:fixedNow,
    });

    expect(result.failures).toEqual([]);
    expect(result.evidence.map((item)=>item.source)).toEqual([
      "Twelve Data",
      "Finnhub","Finnhub","Finnhub",
      "The News API","Currents","GDELT","Truth Social",
      "Financial Modeling Prep","Financial Modeling Prep",
      "Financial Modeling Prep","Financial Modeling Prep",
      "FRED","FRED","FRED",
    ]);
    expect(twelveData.getTimeSeries).toHaveBeenCalledWith("NVDA",{interval:"5min",outputsize:100});
    expect(finnhub.getCompanyNews).toHaveBeenCalledWith("NVDA","2026-12-04","2026-12-07");
    expect(truthSocial.getPublicPosts).toHaveBeenCalledWith("realDonaldTrump",20);
    expect(fred.getObservations).toHaveBeenCalledTimes(3);
    expect(fred.getObservations).toHaveBeenCalledWith("DGS10",{limit:20,sortOrder:"desc"});
    expect(fred.getObservations).toHaveBeenCalledWith("VIXCLS",{limit:20,sortOrder:"desc"});
    expect(fred.getObservations).toHaveBeenCalledWith("FEDFUNDS",{limit:20,sortOrder:"desc"});
  });

  it("keeps successful evidence and redacts query credentials when another source fails",async()=>{
    const gdelt={
      search:vi.fn(async()=>envelope("GDELT","news",[{title:"success"}])),
    };
    const theNewsApi={
      search:vi.fn(async()=>{
        throw new Error("network failed https://example.test/?api_token=super-secret&x=1");
      }),
    };

    const result=await buildEvidenceSnapshot({
      symbol:"AAPL",clients:{gdelt,theNewsApi},now:fixedNow,
    });

    expect(result.evidence).toHaveLength(1);
    expect(result.failures).toHaveLength(1);
    expect(result.failures[0].message).not.toContain("super-secret");
    expect(result.failures[0].message).toContain("[redacted]");
  });

  it("retains HTTP status for provider failures",async()=>{
    const truthSocial={
      getPublicPosts:vi.fn(async()=>{
        throw new ProviderHttpError({
          source:"Truth Social",status:503,statusText:"Service Unavailable",body:null,
        });
      }),
    };
    const result=await buildEvidenceSnapshot({
      symbol:"SPY",clients:{truthSocial},now:fixedNow,
    });
    expect(result.failures[0]).toMatchObject({
      source:"Truth Social",operation:"posts:@realDonaldTrump",status:503,
    });
  });

  it("requires a ticker symbol",async()=>{
    await expect(buildEvidenceSnapshot({
      symbol:"   ",clients:{},now:fixedNow,
    })).rejects.toThrow(/symbol/i);
  });
});
