import {
  createProviderRuntime,
  type Environment,
  type ProviderRuntimeOptions,
} from "../config/provider-runtime.js";

export type MonitorHandler=(request:Request)=>Promise<Response>;

interface MonitorQuote {
  symbol:string;
  last:number|null;
  bid:number|null;
  ask:number|null;
  volume:number|null;
  tradeTimestamp:string|null;
  ageMs:number|null;
  fresh:boolean;
}

function json(body:unknown,status:number):Response{
  return new Response(JSON.stringify(body),{
    status,
    headers:{
      "content-type":"application/json; charset=utf-8",
      "cache-control":"no-store",
    },
  });
}

function numberOrNull(value:unknown):number|null{
  const numeric=
    typeof value==="number"
      ?value
      :typeof value==="string"&&value.trim()
        ?Number(value)
        :NaN;
  return Number.isFinite(numeric)?numeric:null;
}

function timestampMs(value:unknown):number|null{
  const numeric=numberOrNull(value);
  if(numeric!=null&&numeric>0) return numeric>=1e12?numeric:numeric*1000;
  return null;
}

function finnhubQuote(rows:unknown[],symbol:string,now:Date):MonitorQuote|null{
  const row=rows.find((value)=>value&&typeof value==="object"&&!Array.isArray(value)) as Record<string,unknown>|undefined;
  if(!row) return null;
  const tradeMs=timestampMs(row.t);
  const ageMs=tradeMs==null?null:Math.max(0,now.getTime()-tradeMs);
  return {
    symbol:symbol.trim().toUpperCase(),
    last:numberOrNull(row.c),
    bid:null,
    ask:null,
    volume:null,
    tradeTimestamp:tradeMs==null?null:new Date(tradeMs).toISOString(),
    ageMs,
    fresh:ageMs!=null&&ageMs<=30_000,
  };
}

export function createMonitorHandler(
  env:Environment,
  options:ProviderRuntimeOptions={},
):MonitorHandler{
  const runtime=createProviderRuntime(env,options);
  const now=options.now??(()=>new Date());

  return async(request)=>{
    if(request.method.toUpperCase()!=="GET"){
      return json({error:"method not allowed"},405);
    }

    const url=new URL(request.url);
    const symbol=url.searchParams.get("symbol")?.trim().toUpperCase();
    if(!symbol) return json({error:"symbol query parameter is required"},400);

    const finnhub=runtime.clients.finnhub;
    if(!finnhub) return json({error:"Finnhub is not configured"},503);

    try{
      const envelope=await finnhub.getQuote(symbol);
      const rows=Array.isArray(envelope.data)?envelope.data:[];
      const observedAt=now();
      return json({
        generatedAt:observedAt.toISOString(),
        underlying:finnhubQuote(rows,symbol,observedAt),
        option:null,
        optionQuoteAvailable:false,
        note:"Read-only free stack monitors the underlying only; no brokerage or order API is connected.",
      },200);
    }catch(error){
      return json({
        error:error instanceof Error?error.message:"monitor request failed",
      },502);
    }
  };
}
