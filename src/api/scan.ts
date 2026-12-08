import {
  createProviderRuntime,
  type Environment,
  type ProviderRuntimeOptions,
} from "../config/provider-runtime.js";
import { scanMarket } from "../intelligence/market-scanner.js";
import { createYahooChartClient } from "../providers/yahoo-chart.js";
import { createMassiveScannerClient } from "../providers/massive-scanner.js";

export type ScanHandler=(request:Request)=>Promise<Response>;

const DEFAULT_STOCKS=[
  "SPY","QQQ","NVDA","TSLA","AMD","AAPL","AMZN","META","MSFT","PLTR",
];
const DEFAULT_FUTURES=["ES","NQ","YM","RTY","CL","GC","SI","ZN"];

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

function latestBarTime(value:unknown):number|null{
  if(!Array.isArray(value)) return null;
  let latest:number|null=null;
  for(const row of value){
    if(!row||typeof row!=="object"||Array.isArray(row)) continue;
    const timestamp=(row as Record<string,unknown>).timestamp;
    if(typeof timestamp!=="string") continue;
    const parsed=Date.parse(timestamp);
    if(!Number.isFinite(parsed)) continue;
    latest=latest==null?parsed:Math.max(latest,parsed);
  }
  return latest;
}

function requireIntradayFreshness(
  source:string,
  envelope:{data:unknown},
  current:Date,
):void{
  const latest=latestBarTime(envelope.data);
  if(latest==null) throw new Error(source+" returned no timestamped bars");
  const ageMs=Math.max(0,current.getTime()-latest);
  const maxAgeMs=90*60_000;
  if(ageMs>maxAgeMs){
    const ageMinutes=Math.round(ageMs/60_000);
    throw new Error(source+" bars are "+ageMinutes+" minutes old; intraday scanner requires <= 90 minutes");
  }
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

    const barsClient={
      async getTimeSeries(symbol:string,query?:{
        interval?:string;
        outputsize?:number;
        assetType?:"stock"|"future";
      }){
        const failures:string[]=[];

        if(massiveScanner){
          try{
            const envelope=await massiveScanner.getTimeSeries(symbol,query);
            requireIntradayFreshness("Massive",envelope,now());
            return envelope;
          }catch(error){
            failures.push("Massive: "+(error instanceof Error?error.message:String(error)));
          }
        }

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
      :csv(url.searchParams.get("futures"),configuredFutures).slice(0,10);

    if(stocks.length+futures.length===0){
      return json({error:"scanner universe is empty"},400);
    }
    if(stocks.length+futures.length>24){
      return json({error:"scanner supports at most 24 symbols per request"},400);
    }

    try{
      const result=await scanMarket({
        stocks,
        futures,
        barsClient,
        sourceName,
        now,
      });
      const providerStatus=[
        {
          id:"massive",
          name:"Massive",
          configured:Boolean(massiveScanner),
          missing:massiveScanner?[]:["MASSIVE_API_KEY"],
          access:"scanner-primary",
          detail:massiveScanner
            ?massiveKeys.length+" key"+(massiveKeys.length===1?"":"s")+" configured"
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
