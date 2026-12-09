import { describe, expect, it } from "vitest";
import { collectExtendedWall } from "../src/providers/extended-wall.js";
import type { FetchLike } from "../src/providers/types.js";

describe("collectExtendedWall",()=>{
  it("normalizes configured fast-market sources without exposing credentials",async()=>{
    const calls:Array<{url:string;headers:Headers}>=[];
    const fetchImpl:FetchLike=async(input,init)=>{
      const url=String(input);
      calls.push({url,headers:new Headers(init?.headers)});
      if(url.includes("alpaca.markets")){
        return new Response(JSON.stringify({
          quotes:{
            SPY:{bp:650.10,ap:650.14,t:"2026-12-09T00:40:00Z"},
            QQQ:{bp:610.20,ap:610.28,t:"2026-12-09T00:40:01Z"},
          },
        }),{status:200,headers:{"content-type":"application/json"}});
      }
      if(url.includes("coinmarketcap.com")){
        return new Response(JSON.stringify({
          data:{
            BTC:{name:"Bitcoin",quote:{USD:{price:92000,percent_change_24h:1.8,last_updated:"2026-12-09T00:40:00Z"}}},
            ETH:{name:"Ethereum",quote:{USD:{price:3400,percent_change_24h:-0.7,last_updated:"2026-12-09T00:40:00Z"}}},
          },
        }),{status:200,headers:{"content-type":"application/json"}});
      }
      return new Response("not found",{status:404});
    };

    const result=await collectExtendedWall({
      ALPACA_API_KEY:"alpaca-key",
      ALPACA_API_SECRET:"alpaca-secret",
      COINMARKETCAP_API_KEY:"cmc-key",
    },"fast",{fetchImpl,now:()=>new Date("2026-12-09T00:45:00Z")});

    expect(result.failures).toEqual([]);
    expect(result.items).toEqual(expect.arrayContaining([
      expect.objectContaining({source:"Alpaca IEX",symbol:"SPY",value:650.12}),
      expect.objectContaining({source:"CoinMarketCap",symbol:"BTC",value:92000,changePct:1.8}),
    ]));
    expect(result.sources).toEqual(expect.arrayContaining([
      expect.objectContaining({id:"alpaca",configured:true}),
      expect.objectContaining({id:"coinMarketCap",configured:true}),
    ]));

    const alpacaCall=calls.find((call)=>call.url.includes("alpaca.markets"));
    const cmcCall=calls.find((call)=>call.url.includes("coinmarketcap.com"));
    expect(alpacaCall?.headers.get("APCA-API-KEY-ID")).toBe("alpaca-key");
    expect(alpacaCall?.headers.get("APCA-API-SECRET-KEY")).toBe("alpaca-secret");
    expect(cmcCall?.headers.get("X-CMC_PRO_API_KEY")).toBe("cmc-key");
    expect(JSON.stringify(result)).not.toContain("alpaca-key");
    expect(JSON.stringify(result)).not.toContain("alpaca-secret");
    expect(JSON.stringify(result)).not.toContain("cmc-key");
  });

  it("isolates a provider failure instead of failing the whole wall scope",async()=>{
    const fetchImpl:FetchLike=async(input)=>{
      const url=String(input);
      if(url.includes("coinmarketcap.com")){
        return new Response("quota",{status:429,statusText:"Too Many Requests"});
      }
      return new Response(JSON.stringify({quotes:{SPY:{bp:650,ap:650.2,t:"2026-12-09T00:40:00Z"}}}),{status:200});
    };

    const result=await collectExtendedWall({
      ALPACA_API_KEY:"a",
      ALPACA_API_SECRET:"b",
      COINMARKETCAP_API_KEY:"c",
    },"fast",{fetchImpl});

    expect(result.items).toEqual(expect.arrayContaining([
      expect.objectContaining({source:"Alpaca IEX",symbol:"SPY"}),
    ]));
    expect(result.failures).toEqual([
      expect.objectContaining({source:"CoinMarketCap",message:expect.stringContaining("429")}),
    ]);
  });
});
