import {
  createProviderRuntime,
  type Environment,
  type ProviderRuntimeOptions,
} from "../config/provider-runtime.js";
import { ProviderHttpError } from "../providers/http.js";
import { createMassiveScannerClient } from "../providers/massive-scanner.js";

export type MarketHandler=(request:Request)=>Promise<Response>;

interface MarketBar {
  timestamp:string;
  open:number;
  high:number;
  low:number;
  close:number;
  volume:number|null;
}

interface MarketQuote {
  price:number;
  change:number|null;
  changePct:number|null;
  open:number|null;
  high:number|null;
  low:number|null;
  previousClose:number|null;
  timestamp:string|null;
}

interface MarketFailure {
  source:string;
  operation:string;
  message:string;
  status?:number;
}

function json(body:unknown,status=200):Response{
  return new Response(JSON.stringify(body),{
    status,
    headers:{
      "content-type":"application/json; charset=utf-8",
      "cache-control":"public, max-age=60, stale-while-revalidate=120",
    },
  });
}

function numberOrNull(value:unknown):number|null{
  const numeric=typeof value==="number"
    ?value
    :typeof value==="string"&&value.trim()
      ?Number(value)
      :NaN;
  return Number.isFinite(numeric)?numeric:null;
}

function textOrNull(value:unknown):string|null{
  return typeof value==="string"&&value.trim()?value.trim():null;
}

function record(value:unknown):Record<string,unknown>|null{
  return value!=null&&typeof value==="object"&&!Array.isArray(value)
    ?value as Record<string,unknown>
    :null;
}

function barsFrom(value:unknown):MarketBar[]{
  if(!Array.isArray(value))return [];
  return value.flatMap((item)=>{
    const row=record(item);
    if(!row)return [];
    const timestamp=textOrNull(row.timestamp);
    const open=numberOrNull(row.open);
    const high=numberOrNull(row.high);
    const low=numberOrNull(row.low);
    const close=numberOrNull(row.close);
    if(!timestamp||open==null||high==null||low==null||close==null)return [];
    return [{
      timestamp,
      open,
      high,
      low,
      close,
      volume:numberOrNull(row.volume),
    }];
  }).sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
}

function quoteFrom(value:unknown):MarketQuote|null{
  if(!Array.isArray(value))return null;
  const row=record(value[0]);
  if(!row)return null;
  const price=numberOrNull(row.c);
  if(price==null)return null;
  const unix=numberOrNull(row.t);
  return {
    price,
    change:numberOrNull(row.d),
    changePct:numberOrNull(row.dp),
    open:numberOrNull(row.o),
    high:numberOrNull(row.h),
    low:numberOrNull(row.l),
    previousClose:numberOrNull(row.pc),
    timestamp:unix!=null?new Date(unix*1000).toISOString():null,
  };
}

function failure(source:string,operation:string,error:unknown):MarketFailure{
  const result:MarketFailure={
    source:error instanceof ProviderHttpError?error.source:source,
    operation,
    message:error instanceof Error?error.message:String(error),
  };
  if(error instanceof ProviderHttpError)result.status=error.status;
  return result;
}

export function createMarketHandler(
  env:Environment,
  options:ProviderRuntimeOptions={},
):MarketHandler{
  const runtime=createProviderRuntime(env,options);
  const now=options.now??(()=>new Date());

  // Reuse the exact multi-key Massive configuration already used by /api/scan.
  // Keep the newer intraday Twelve Data feed primary; Massive is an optional
  // fallback when Twelve Data has no candles or reaches its quota.
  const massiveKeys=Object.entries(env)
    .filter(([name,value])=>/^MASSIVE_API_KEY(?:_\\d+)?$/.test(name)&&Boolean(value?.trim()))
    .sort(([a],[b])=>{
      if(a==="MASSIVE_API_KEY")return -1;
      if(b==="MASSIVE_API_KEY")return 1;
      return Number(a.match(/_(\\d+)$/)?.[1]??0)-Number(b.match(/_(\\d+)$/)?.[1]??0);
    })
    .map(([,value])=>value!.trim());
  const massiveScanner=massiveKeys.length
    ?createMassiveScannerClient({apiKeys:massiveKeys,fetchImpl:options.fetchImpl,now})
    :null;

  return async(request)=>{
    if(request.method.toUpperCase()!=="GET"){
      return json({error:"method not allowed"},405);
    }

    const url=new URL(request.url);
    const symbol=url.searchParams.get("symbol")?.trim().toUpperCase();
    if(!symbol){
      return json({error:"symbol query parameter is required"},400);
    }

    let bars:MarketBar[]=[];
    let barSource:string|null=null;
    let quote:MarketQuote|null=null;
    const failures:MarketFailure[]=[];

    const tasks:Array<Promise<void>>=[];

    if(runtime.clients.twelveData){
      tasks.push((async()=>{
        try{
          const envelope=await runtime.clients.twelveData!.getTimeSeries(symbol,{
            interval:"5min",
            outputsize:100,
          });
          bars=barsFrom(envelope.data);
          if(bars.length>0)barSource="Twelve Data";
        }catch(error){
          failures.push(failure("Twelve Data","5-minute-bars",error));
        }
      })());
    }

    if(runtime.clients.finnhub){
      tasks.push((async()=>{
        try{
          const envelope=await runtime.clients.finnhub!.getQuote(symbol);
          quote=quoteFrom(envelope.data);
        }catch(error){
          failures.push(failure("Finnhub","quote",error));
        }
      })());
    }

    await Promise.all(tasks);

    if(bars.length===0 && massiveScanner){
      try{
        const envelope=await massiveScanner.getTimeSeries(symbol,{
          assetType:"stock",
          interval:"5min",
          outputsize:100,
        });
        bars=barsFrom(envelope.data);
        if(bars.length===0)throw new Error("Massive returned no usable stock candlesticks");
        barSource="Massive";
      }catch(error){
        failures.push(failure("Massive","5-minute-bars",error));
      }
    }

    return json({
      generatedAt:now().toISOString(),
      symbol,
      bars,
      barSource,
      quote,
      providerStatus:[
        ...runtime.status.filter((provider)=>
          provider.id==="twelveData"||provider.id==="finnhub"
        ),
        {
          id:"massive",
          name:"Massive",
          configured:Boolean(massiveScanner),
          missing:massiveScanner?[]:["MASSIVE_API_KEY"],
          access:"scanner-and-chart-fallback",
        },
      ],
      failures,
    });
  };
}
