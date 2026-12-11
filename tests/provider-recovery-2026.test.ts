import { describe, expect, it, vi } from "vitest";
import { collectExtendedWall } from "../src/providers/extended-wall.js";
import { createMarketHandler } from "../src/api/market.js";
import type { FetchLike } from "../src/providers/types.js";
const fixedNow=()=>new Date("2026-12-11T04:00:00Z");

describe("correct use of configured provider keys",()=>{
  it("queries the documented /v1/news Mediastack route and rejects provider error envelopes",async()=>{
    const calls:string[]=[];
    const fetchImpl:FetchLike=async(input)=>{
      const url=new URL(String(input));calls.push(url.pathname);
      return new Response(JSON.stringify({data:[{title:"US futures gain",published_at:"2026-12-10T21:00:00Z",url:"https://example.com/news"}]}),{status:200});
    };
    const result=await collectExtendedWall({MEDIASTACK_API_KEY:"example"},"daily",{fetchImpl,now:fixedNow});
    expect(calls).toEqual(["/v1/news"]);
    expect(result.items).toEqual([expect.objectContaining({source:"Mediastack",label:"US futures gain"})]);
    const bad=await collectExtendedWall({MEDIASTACK_API_KEY:"example"},"daily",{
      fetchImpl:async()=>new Response(JSON.stringify({error:{code:"function_access_restricted",info:"Plan does not permit access"}}),{status:200}),
      now:fixedNow,
    });
    expect(bad.failures[0]?.message).toContain("Plan does not permit access");
    expect(bad.items).toHaveLength(0);
  });

  it("uses Tiingo free end-of-day quotes rather than repeatedly calling forbidden news",async()=>{
    const calls:string[]=[];
    const fetchImpl:FetchLike=async(input,init)=>{
      const url=new URL(String(input));calls.push(url.pathname);
      expect(new Headers(init?.headers).get("Authorization")).toBe("Token example");
      return new Response(JSON.stringify([{date:"2026-12-10T00:00:00Z",close:703.14,adjClose:703.14}]),{status:200});
    };
    const daily=await collectExtendedWall({TIINGO_API_KEY:"example"},"daily",{fetchImpl,now:fixedNow});
    expect(calls).toEqual(["/tiingo/daily/SPY/prices"]);
    expect(daily.items).toEqual([expect.objectContaining({source:"Tiingo",kind:"market",symbol:"SPY",value:703.14})]);
    const news=await collectExtendedWall({TIINGO_API_KEY:"example"},"news",{fetchImpl,now:fixedNow});
    expect(news.sources.some(x=>x.id==="tiingo")).toBe(false);
    expect(JSON.stringify(daily)).not.toContain("example");
  });

  it("explains Alpha Vantage HTTP-200 quota/entitlement responses instead of saying only no series",async()=>{
    const result=await collectExtendedWall({ALPHAVANTAGE_API_KEY:"example"},"daily",{
      fetchImpl:async()=>new Response(JSON.stringify({Information:"Thank you for using Alpha Vantage! Our standard API call frequency has been exceeded."}),{status:200}),
      now:fixedNow,
    });
    expect(result.failures[0]?.source).toBe("Alpha Vantage");
    expect(result.failures[0]?.message).toContain("frequency has been exceeded");
    expect(result.failures[0]?.message).not.toContain("no daily time series");
  });

  it("caches successful BLS data and avoids repeated upstream queries across wall loads",async()=>{
    let calls=0;
    const fetchImpl:FetchLike=async()=>{calls++;
      return new Response(JSON.stringify({status:"REQUEST_SUCCEEDED",Results:{series:[{seriesID:"LNS14000000",data:[{value:"4.2",periodName:"November",year:"2026"}]}]}}),{status:200});
    };
    for(let n=0;n<3;n++){
      const result=await collectExtendedWall({BLS_API_KEY:"cache-example"},"macro",{fetchImpl,now:fixedNow});
      expect(result.items).toEqual([expect.objectContaining({source:"U.S. Bureau of Labor Statistics",value:4.2})]);
    }
    expect(calls).toBe(1);
  });

  it("falls back from failed Twelve Data to one of six configured Massive keys using actual market bars",async()=>{
    const calls:string[]=[];
    const fetchImpl:FetchLike=async(input,init)=>{
      const url=new URL(String(input));calls.push(url.hostname+url.pathname);
      if(url.hostname==="api.twelvedata.com")
        return new Response(JSON.stringify({code:429,message:"credits exceeded",status:"error"}),{status:429});
      if(url.hostname==="api.massive.com"){
        expect(new Headers(init?.headers).get("Authorization")).toMatch(/^Bearer massive-/);
        return new Response(JSON.stringify({status:"OK",results:[
          {t:Date.parse("2026-12-10T20:55:00Z"),o:701,h:704,l:700,c:703,v:10000},
          {t:Date.parse("2026-12-10T21:00:00Z"),o:703,h:705,l:702,c:704,v:11000},
        ]}),{status:200});
      }
      throw Error("Unexpected URL: "+url.origin+url.pathname);
    };
    const handler=createMarketHandler({TWELVEDATA_API_KEY:"twelve",MASSIVE_API_KEY:"massive-one",MASSIVE_API_KEY_2:"massive-two"},{fetchImpl,now:fixedNow});
    const response=await handler(new Request("https://example.test/api/market?symbol=SPY"));
    const body=await response.json();
    expect(body.bars).toHaveLength(2);
    expect(body.barSource).toBe("Massive");
    expect(body.failures).toEqual(expect.arrayContaining([expect.objectContaining({source:"Twelve Data"})]));
    expect(body.providerStatus).toEqual(expect.arrayContaining([expect.objectContaining({id:"massive",configured:true})]));
    expect(calls.some(x=>x.startsWith("api.massive.com/v2/aggs/ticker/SPY/"))).toBe(true);
  });
});
