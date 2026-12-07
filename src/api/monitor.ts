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
  if(numeric!=null&&numeric>0){
    return numeric>=1e12?numeric:numeric*1000;
  }
  if(typeof value==="string"){
    const parsed=Date.parse(value);
    return Number.isFinite(parsed)?parsed:null;
  }
  return null;
}

function quoteFrom(
  rows:unknown[],
  symbol:string,
  now:Date,
):MonitorQuote|null{
  const normalized=symbol.trim().toUpperCase();
  for(const raw of rows){
    if(!raw||typeof raw!=="object"||Array.isArray(raw)) continue;
    const row=raw as Record<string,unknown>;
    const rowSymbol=typeof row.symbol==="string"?row.symbol.trim().toUpperCase():"";
    if(rowSymbol!==normalized) continue;

    const tradeMs=timestampMs(row.trade_date);
    const ageMs=tradeMs==null?null:Math.max(0,now.getTime()-tradeMs);
    return {
      symbol:rowSymbol,
      last:numberOrNull(row.last),
      bid:numberOrNull(row.bid),
      ask:numberOrNull(row.ask),
      volume:numberOrNull(row.volume),
      tradeTimestamp:tradeMs==null?null:new Date(tradeMs).toISOString(),
      ageMs,
      fresh:ageMs!=null&&ageMs<=30_000,
    };
  }
  return null;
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

    const option=url.searchParams.get("option")?.trim().toUpperCase()||null;
    const tradier=runtime.clients.tradier;
    if(!tradier) return json({error:"Tradier is not configured"},503);

    try{
      const symbols=option?[symbol,option]:[symbol];
      const envelope=await tradier.getQuotes(symbols,true);
      const rows=Array.isArray(envelope.data)?envelope.data:[];
      const observedAt=now();

      return json({
        generatedAt:observedAt.toISOString(),
        underlying:quoteFrom(rows,symbol,observedAt),
        option:option?quoteFrom(rows,option,observedAt):null,
      },200);
    }catch(error){
      return json({
        error:error instanceof Error?error.message:"monitor request failed",
      },502);
    }
  };
}
