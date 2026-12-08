import {
  createProviderRuntime,
  type Environment,
  type ProviderRuntimeOptions,
} from "../config/provider-runtime.js";
import {
  scanDailyStocks,
  scanMarket,
  type MarketScanFailure,
  type MarketScanItem,
} from "../intelligence/market-scanner.js";
import { createYahooChartClient } from "../providers/yahoo-chart.js";
import { createMassiveScannerClient } from "../providers/massive-scanner.js";

export type ScanHandler=(request:Request)=>Promise<Response>;

const DEFAULT_STOCKS=[
  "SPY","QQQ","NVDA","TSLA","AMD","AAPL","AMZN","META","MSFT","PLTR",
];
const DEFAULT_FUTURES=["ES","NQ","YM","RTY"];

function json(body:unknown,status:number):Response{
  return new Response(JSON.stringify(body),{
    status,
    headers:{
      "content-type":"application/json; charset=utf-8",
      "cache-control":"no-store",
    },
  });
}

function csv(value:string|null|undefined,fallback:string[]):string[]{
  const input=value==null||!value.trim()?fallback:value.split(",");
  const seen=new Set<string>();
  const result:string[]=[];
  for(const raw of input){
    const symbol=raw.trim().toUpperCase();
    if(!symbol||seen.has(symbol)) continue;
    if(!/^[A-Z0-9.=_-]{1,15}$/.test(symbol)) continue;
    seen.add(symbol);
    result.push(symbol);
  }
  return result;
}

export function createScanHandler(
  env:Environment,
  options:ProviderRuntimeOptions={},
):ScanHandler{
  const runtime=createProviderRuntime(env,options);
  const now=options.now??(()=>new Date());

  const massiveKeys=Object.entries(env)
    .filter(([name,value])=>/^MASSIVE_API_KEY(?:_\d+)?$/.test(name)&&Boolean(value?.trim()))
    .sort(([a],[b])=>{
      if(a==="MASSIVE_API_KEY") return -1;
      if(b==="MASSIVE_API_KEY") return 1;
      const ai=Number(a.match(/_(\d+)$/)?.[1]??0);
      const bi=Number(b.match(/_(\d+)$/)?.[1]??0);
      return ai-bi;
    })
    .map(([,value])=>value!.trim());

  const massiveScanner=massiveKeys.length
    ?createMassiveScannerClient({
        apiKeys:massiveKeys,
        fetchImpl:options.fetchImpl,
        now,
      })
    :null;

  return async(request)=>{
    if(request.method.toUpperCase()!=="GET"){
      return json({error:"method not allowed"},405);
    }

    const twelveData=runtime.clients.twelveData;
    const yahooChart=createYahooChartClient({
      fetchImpl:options.fetchImpl,
      now,
    });

    const fallbackBarsClient={
      async getTimeSeries(symbol:string,query?:{
        interval?:string;
        outputsize?:number;
        assetType?:"stock"|"future";
      }){
        const failures:string[]=[];
        if(twelveData){
          try{
            return await twelveData.getTimeSeries(symbol,{
              interval:query?.interval==="5m"?"5min":query?.interval,
              outputsize:query?.outputsize,
            });
          }catch(error){
            failures.push("Twelve Data: "+(error instanceof Error?error.message:String(error)));
          }
        }
        try{
          return await yahooChart.getTimeSeries(symbol,query);
        }catch(error){
          failures.push("Yahoo Finance: "+(error instanceof Error?error.message:String(error)));
          throw new Error(failures.join(" | "));
        }
      },
    };

    const barsClient={
      async getTimeSeries(symbol:string,query?:{
        interval?:string;
        outputsize?:number;
        assetType?:"stock"|"future";
      }){
        const failures:string[]=[];
        if(massiveScanner){
          try{
            return await massiveScanner.getTimeSeries(symbol,query);
          }catch(error){
            failures.push("Massive: "+(error instanceof Error?error.message:String(error)));
          }
        }
        try{
          return await fallbackBarsClient.getTimeSeries(symbol,query);
        }catch(error){
          failures.push(error instanceof Error?error.message:String(error));
          throw new Error(failures.join(" | "));
        }
      },
    };

    const sourceName=massiveScanner
      ?"Massive primary; Twelve Data/Yahoo fallback"
      :twelveData
        ?"Twelve Data primary; Yahoo fallback"
        :"Yahoo Finance chart (unofficial)";

    const url=new URL(request.url);
    const scope=(url.searchParams.get("scope")||"all").trim().toLowerCase();
    if(!["all","stocks","futures"].includes(scope)){
      return json({error:"scope must be all, stocks, or futures"},400);
    }

    const configuredStocks=csv(env.OPTIONGUARD_SCAN_STOCKS,DEFAULT_STOCKS);
    const configuredFutures=csv(env.OPTIONGUARD_SCAN_FUTURES,DEFAULT_FUTURES);
    const stocks=scope==="futures"
      ?[]
      :csv(url.searchParams.get("stocks"),configuredStocks).slice(0,16);
    const futures=scope==="stocks"
      ?[]
      :csv(url.searchParams.get("futures"),configuredFutures)
        .slice(0,massiveScanner?4:10);

    if(stocks.length+futures.length===0){
      return json({error:"scanner universe is empty"},400);
    }
    if(stocks.length+futures.length>24){
      return json({error:"scanner supports at most 24 symbols per request"},400);
    }

    try{
      const stockItems:MarketScanItem[]=[];
      const stockFailures:MarketScanFailure[]=[];
      let usedMassiveStockBulk=false;

      if(stocks.length>0){
        if(massiveScanner){
          try{
            const envelope=await massiveScanner.getGroupedStockDaily(stocks);
            const scored=scanDailyStocks(envelope.data);
            stockItems.push(...scored);
            usedMassiveStockBulk=true;
            const seen=new Set(scored.map(item=>item.symbol));
            for(const symbol of stocks){
              if(!seen.has(symbol)){
                stockFailures.push({
                  symbol,
                  assetType:"stock",
                  message:"Massive grouped daily response did not include this symbol.",
                });
              }
            }
          }catch(error){
            const fallback=await scanMarket({
              stocks,
              futures:[],
              barsClient:fallbackBarsClient,
              sourceName:twelveData
                ?"Twelve Data primary; Yahoo fallback"
                :"Yahoo Finance chart (unofficial)",
              now,
            });
            stockItems.push(...fallback.items);
            stockFailures.push(...fallback.failures);
          }
        }else{
          const fallback=await scanMarket({
            stocks,
            futures:[],
            barsClient:fallbackBarsClient,
            sourceName,
            now,
          });
          stockItems.push(...fallback.items);
          stockFailures.push(...fallback.failures);
        }
      }

      const futureResult=futures.length>0
        ?await scanMarket({
            stocks:[],
            futures,
            barsClient,
            sourceName,
            now,
          })
        :null;

      const items=[
        ...stockItems,
        ...(futureResult?.items??[]),
      ].sort((a,b)=>b.strength-a.strength||a.symbol.localeCompare(b.symbol));
      const failures=[
        ...stockFailures,
        ...(futureResult?.failures??[]),
      ];
      const result={
        generatedAt:now().toISOString(),
        source:massiveScanner
          ?"Massive latest-available data with fallback providers"
          :sourceName,
        interval:stocks.length>0&&futures.length>0
          ?"mixed" as const
          :usedMassiveStockBulk
            ?"session" as const
            :"5min" as const,
        methodology:usedMassiveStockBulk
          ?(
              "Stocks use Massive's latest available completed session and are scored from session open/close, VWAP, range position and daily move. "+
              (futures.length
                ?"Futures use 5-minute aggregate bars at the recency included by the connected plan. "
                :"")+
              "Scores are directional strength indexes, not probabilities or trade instructions."
            )
          :(futureResult?.methodology??"No scanner methodology was available."),
        items,
        bullish:items.filter(item=>item.direction==="bullish"),
        bearish:items.filter(item=>item.direction==="bearish"),
        neutral:items.filter(item=>item.direction==="neutral"),
        failures,
      };
      const providerStatus=[
        {
          id:"massive",
          name:"Massive",
          configured:Boolean(massiveScanner),
          missing:massiveScanner?[]:["MASSIVE_API_KEY"],
          access:"scanner-primary",
          detail:massiveScanner
            ?massiveKeys.length+" key"+(massiveKeys.length===1?"":"s")+" configured · account limits are shared"
            :"Not configured",
        },
        ...runtime.status,
        {
          id:"yahooChart",
          name:"Yahoo Finance chart",
          configured:true,
          missing:[],
          access:"free-keyless",
          detail:"Automatic market-data fallback",
        },
      ];
      return json({
        request:{scope,stocks,futures},
        providerStatus,
        result,
      },200);
    }catch(error){
      return json({
        error:error instanceof Error?error.message:"market scan failed",
      },500);
    }
  };
}
