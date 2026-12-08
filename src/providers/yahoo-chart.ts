import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE="Yahoo Finance chart (unofficial)";
const BASE_URLS=[
  "https://query1.finance.yahoo.com",
  "https://query2.finance.yahoo.com",
];

const FUTURES_SYMBOLS:Record<string,string>={
  ES:"ES=F",
  NQ:"NQ=F",
  YM:"YM=F",
  RTY:"RTY=F",
  CL:"CL=F",
  GC:"GC=F",
  SI:"SI=F",
  ZN:"ZN=F",
};

export interface YahooChartBar {
  symbol:string;
  providerSymbol:string;
  timestamp:string;
  open:number|null;
  high:number|null;
  low:number|null;
  close:number|null;
  volume:number|null;
}

export interface YahooChartClientOptions {
  fetchImpl?:FetchLike;
  now?:Clock;
  baseUrls?:string[];
}

export interface YahooChartClient {
  getTimeSeries(
    symbol:string,
    options?:{
      interval?:string;
      outputsize?:number;
      assetType?:"stock"|"future";
    },
  ):Promise<ProviderEnvelope<YahooChartBar[]>>;
}

function required(name:string,value:string):string{
  const clean=value.trim();
  if(!clean) throw new Error(name+" is required");
  return clean;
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

function providerSymbol(symbol:string,assetType:"stock"|"future"):string{
  if(assetType!=="future") return symbol;
  if(symbol.includes("=")) return symbol;
  return FUTURES_SYMBOLS[symbol]??(symbol+"=F");
}

function rowsFrom(
  raw:any,
  requestedSymbol:string,
  mappedSymbol:string,
  outputsize:number,
):YahooChartBar[]{
  const result=Array.isArray(raw?.chart?.result)?raw.chart.result[0]:null;
  if(!result||typeof result!=="object") return [];
  const timestamps=Array.isArray(result.timestamp)?result.timestamp:[];
  const quote=
    Array.isArray(result?.indicators?.quote)
      ?result.indicators.quote[0]
      :null;
  if(!quote||typeof quote!=="object") return [];

  const opens=Array.isArray(quote.open)?quote.open:[];
  const highs=Array.isArray(quote.high)?quote.high:[];
  const lows=Array.isArray(quote.low)?quote.low:[];
  const closes=Array.isArray(quote.close)?quote.close:[];
  const volumes=Array.isArray(quote.volume)?quote.volume:[];

  const rows:YahooChartBar[]=[];
  for(let index=0;index<timestamps.length;index+=1){
    const seconds=numberOrNull(timestamps[index]);
    const close=numberOrNull(closes[index]);
    if(seconds==null||seconds<=0||close==null) continue;
    rows.push({
      symbol:requestedSymbol,
      providerSymbol:mappedSymbol,
      timestamp:new Date(seconds*1000).toISOString(),
      open:numberOrNull(opens[index]),
      high:numberOrNull(highs[index]),
      low:numberOrNull(lows[index]),
      close,
      volume:numberOrNull(volumes[index]),
    });
  }
  rows.sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
  return rows.slice(Math.max(0,rows.length-outputsize));
}

export function createYahooChartClient(
  options:YahooChartClientOptions={},
):YahooChartClient{
  const rawFetch=options.fetchImpl??fetch;
  const fetchImpl:FetchLike=(input,init)=>
    Reflect.apply(rawFetch,globalThis,[input,init]);
  const now=options.now??(()=>new Date());
  const bases=(options.baseUrls??BASE_URLS).map(value=>value.replace(/\/$/,""));

  return {
    async getTimeSeries(inputSymbol,requestOptions={}){
      const symbol=required("Symbol",inputSymbol).toUpperCase();
      const assetType=requestOptions.assetType??"stock";
      const mapped=providerSymbol(symbol,assetType);
      const interval=requestOptions.interval?.trim()||"5m";
      const outputsize=Math.max(
        30,
        Math.min(500,Math.trunc(requestOptions.outputsize??100)),
      );

      let lastError:unknown=null;
      for(const baseUrl of bases){
        const url=new URL(
          baseUrl+"/v8/finance/chart/"+encodeURIComponent(mapped),
        );
        url.searchParams.set("range","1d");
        url.searchParams.set("interval",interval);
        url.searchParams.set("includePrePost","true");
        url.searchParams.set("events","history");

        try{
          const raw=await requestJson<any>({
            source:SOURCE,
            url,
            fetchImpl,
            init:{method:"GET",headers:{Accept:"application/json"}},
          });
          const chartError=raw?.chart?.error;
          if(chartError){
            const description=
              typeof chartError.description==="string"
                ?chartError.description
                :"Yahoo Finance chart error";
            throw new Error(SOURCE+": "+description);
          }
          const data=rowsFrom(raw,symbol,mapped,outputsize);
          if(data.length===0){
            throw new Error(SOURCE+": no usable 5-minute bars for "+symbol);
          }
          return {
            source:SOURCE,
            category:"market-bars",
            retrievedAt:now().toISOString(),
            data,
            raw,
          };
        }catch(error){
          lastError=error;
        }
      }

      throw lastError instanceof Error
        ?lastError
        :new Error(SOURCE+" request failed");
    },
  };
}
