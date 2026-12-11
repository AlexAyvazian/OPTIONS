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
          data:[
            {
              id:1,
              name:"Bitcoin",
              symbol:"BTC",
              is_active:1,
              quote:[{
                id:2781,
                symbol:"USD",
                price:92000,
                percent_change_24h:1.8,
                last_updated:"2026-12-09T00:40:00Z",
              }],
            },
            {
              id:1027,
              name:"Ethereum",
              symbol:"ETH",
              is_active:1,
              quote:[{
                id:2781,
                symbol:"USD",
                price:3400,
                percent_change_24h:-0.7,
                last_updated:"2026-12-09T00:40:00Z",
              }],
            },
            {
              id:5426,
              name:"Solana",
              symbol:"SOL",
              is_active:1,
              quote:[{
                id:2781,
                symbol:"USD",
                price:104.5,
                percent_change_24h:2.2,
                last_updated:"2026-12-09T00:40:00Z",
              }],
            },
          ],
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
      expect.objectContaining({source:"CoinMarketCap",symbol:"SOL",value:104.5,changePct:2.2}),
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
    expect(cmcCall?.url).toContain("id=1%2C1027%2C5426");
    expect(JSON.stringify(result)).not.toContain("alpaca-key");
    expect(JSON.stringify(result)).not.toContain("alpaca-secret");
    expect(JSON.stringify(result)).not.toContain("cmc-key");
  });

  it("uses current free-friendly FMP quote and news provider endpoints",async()=>{
    const calls:string[]=[];
    const fetchImpl:FetchLike=async(input)=>{
      const url=String(input);
      calls.push(url);

      if(url.includes("financialmodelingprep.com")){
        return new Response(JSON.stringify([
          {
            symbol:"SPY",
            name:"SPDR S&P 500 ETF Trust",
            price:721.14,
            changePercentage:-0.51,
            exchange:"NYSE Arca",
            timestamp:1796763600,
          },
        ]),{status:200});
      }
      if(url.includes("gnews.io")){
        return new Response(JSON.stringify({articles:[]}),{status:200});
      }
      if(url.includes("newsdata.io")){
        return new Response(JSON.stringify({results:[]}),{status:200});
      }
      if(url.includes("tiingo.com")){
        return new Response(JSON.stringify([]),{status:200});
      }
      return new Response("not found",{status:404});
    };

    const result=await collectExtendedWall({
      FMP_API_KEY:"fmp",
      GNEWS_API_KEY:"g",
      NEWSDATA_API_KEY:"n",
      TIINGO_API_KEY:"t",
    },"news",{fetchImpl});

    expect(result.failures).toEqual([]);
    expect(result.items).toEqual(expect.arrayContaining([
      expect.objectContaining({
        source:"Financial Modeling Prep",
        symbol:"SPY",
        value:721.14,
        changePct:-0.51,
      }),
    ]));
    expect(calls.some((url)=>url.includes("/stable/quote?")&&url.includes("symbol=SPY"))).toBe(true);
  });

  it("uses Alpha Vantage daily history and the current Mediastack host",async()=>{
    const calls:string[]=[];
    const fetchImpl:FetchLike=async(input)=>{
      const url=String(input);
      calls.push(url);

      if(url.includes("alphavantage.co")){
        return new Response(JSON.stringify({
          "Meta Data":{"2. Symbol":"SPY"},
          "Time Series (Daily)":{
            "2026-12-08":{
              "1. open":"720.00",
              "2. high":"724.00",
              "3. low":"718.00",
              "4. close":"721.14",
              "5. volume":"80000000",
            },
            "2026-12-07":{
              "1. open":"717.00",
              "2. high":"722.00",
              "3. low":"716.00",
              "4. close":"718.00",
              "5. volume":"75000000",
            },
          },
        }),{status:200});
      }
      if(url.includes("metals.dev")){
        return new Response(JSON.stringify({metals:{gold:3750}}),{status:200});
      }
      if(url.includes("mediastack.com")){
        return new Response(JSON.stringify({
          data:[{
            title:"Markets prepare for the Fed",
            description:"Investors await the rate decision.",
            published_at:"2026-12-08T22:00:00Z",
            url:"https://example.com/markets",
          }],
        }),{status:200});
      }
      return new Response("not found",{status:404});
    };

    const result=await collectExtendedWall({
      ALPHAVANTAGE_API_KEY:"alpha",
      METALD_API_KEY:"metals",
      MEDIASTACK_API_KEY:"media",
    },"daily",{fetchImpl});

    expect(result.failures).toEqual([]);
    expect(result.items).toEqual(expect.arrayContaining([
      expect.objectContaining({
        source:"Alpha Vantage",
        symbol:"SPY",
        value:721.14,
        detail:"2026-12-08 daily close",
      }),
      expect.objectContaining({
        source:"Mediastack",
        kind:"news",
        label:"Markets prepare for the Fed",
      }),
    ]));
    expect(calls.some((url)=>url.includes("function=TIME_SERIES_DAILY"))).toBe(true);
    expect(calls.some((url)=>url.startsWith("https://api.mediastack.com/v1/news?"))).toBe(true);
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
