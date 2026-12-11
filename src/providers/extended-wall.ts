import type { Environment } from "../config/provider-runtime.js";
import type { Clock, FetchLike } from "./types.js";
import { createFredClient } from "./fred.js";
import { ProviderHttpError } from "./http.js";

export type ExtendedWallScope="fast"|"news"|"macro"|"daily";

export interface ExtendedWallItem {
  source:string;
  kind:"market"|"crypto"|"news"|"macro"|"government"|"commodity"|"regulatory";
  label:string;
  value?:number|null;
  unit?:string|null;
  changePct?:number|null;
  symbol?:string|null;
  detail?:string|null;
  publishedAt?:string|null;
  url?:string|null;
  metadata?:Record<string,string|number|boolean|null>;
}

export interface ExtendedSourceStatus {
  id:string;
  name:string;
  scope:ExtendedWallScope;
  configured:boolean;
  active:boolean;
  note:string;
}

export interface ExtendedWallFailure {
  source:string;
  message:string;
}

export interface ExtendedWallResult {
  generatedAt:string;
  scope:ExtendedWallScope;
  items:ExtendedWallItem[];
  sources:ExtendedSourceStatus[];
  failures:ExtendedWallFailure[];
}

export interface ExtendedWallOptions {
  fetchImpl?:FetchLike;
  now?:Clock;
}

type SourceDefinition={
  id:string;
  name:string;
  scope:ExtendedWallScope;
  keys:string[];
  note:string;
  run:(key:string,fetchImpl:FetchLike,now:Date,env:Environment)=>Promise<ExtendedWallItem[]>;
};

function envValue(env:Environment,key:string):string|undefined{
  const candidate=env[key]?.trim();
  return candidate||undefined;
}

function firstEnv(env:Environment,keys:string[]):string|undefined{
  for(const key of keys){
    const candidate=envValue(env,key);
    if(candidate)return candidate;
  }
  return undefined;
}

function numberValue(value:unknown):number|null{
  if(typeof value==="number"&&Number.isFinite(value))return value;
  if(typeof value==="string"&&value.trim()){
    const parsed=Number(value.replaceAll(",",""));
    return Number.isFinite(parsed)?parsed:null;
  }
  return null;
}

function textValue(value:unknown):string|null{
  return typeof value==="string"&&value.trim()?value.trim():null;
}

function objectValue(value:unknown):Record<string,unknown>|null{
  return value!=null&&typeof value==="object"&&!Array.isArray(value)
    ?value as Record<string,unknown>
    :null;
}

async function jsonRequest(
  source:string,
  fetchImpl:FetchLike,
  input:string|URL,
  init?:RequestInit,
):Promise<unknown>{
  const response=await fetchImpl(input,init);
  const text=await response.text();
  let body:unknown=null;
  if(text){
    try{body=JSON.parse(text);}catch{body=text;}
  }
  if(!response.ok){
    const record=objectValue(body);
    const problem=objectValue(record?.error);
    const detail=(
      textValue(problem?.message)
      ??textValue(problem?.detail)
      ??textValue(record?.message)
      ??textValue(record?.error)
      ??textValue(record?.detail)
      ??(typeof body==="string"?body.slice(0,180):null)
      ??response.statusText
    )?.slice(0,180);
    throw new Error(source+" HTTP "+response.status+(detail?": "+detail:""));
  }
  return body;
}

function latestSeriesPoint(series:unknown):Record<string,unknown>|null{
  const row=objectValue(series);
  const data=Array.isArray(row?.data)?row.data:[];
  return data.map(objectValue).find(Boolean)??null;
}

async function alpaca(
  key:string,
  fetchImpl:FetchLike,
  _now:Date,
  env:Environment,
):Promise<ExtendedWallItem[]>{
  const secret=firstEnv(env,["ALPACA_API_SECRET","ALPACA_SECRET_KEY"]);
  if(!secret)throw new Error("ALPACA_API_SECRET is not configured");
  const url=new URL("https://data.alpaca.markets/v2/stocks/quotes/latest");
  url.searchParams.set("symbols","SPY,QQQ,DIA,IWM,NVDA,AAPL,MSFT");
  url.searchParams.set("feed","iex");
  const raw=objectValue(await jsonRequest("Alpaca",fetchImpl,url,{
    headers:{
      Accept:"application/json",
      "APCA-API-KEY-ID":key,
      "APCA-API-SECRET-KEY":secret,
    },
  }));
  const quotes=objectValue(raw?.quotes)??{};
  return Object.entries(quotes).flatMap(([symbol,value])=>{
    const quote=objectValue(value);
    if(!quote)return [];
    const bid=numberValue(quote.bp);
    const ask=numberValue(quote.ap);
    const price=bid!=null&&ask!=null?(bid+ask)/2:ask??bid;
    const item:ExtendedWallItem={
      source:"Alpaca IEX",
      kind:"market",
      label:symbol+" top of book",
      symbol,
      value:price,
      unit:"USD",
      detail:bid!=null&&ask!=null?"Bid "+bid+" · Ask "+ask:null,
      publishedAt:textValue(quote.t),
    };
    return [item];
  });
}

async function coinMarketCap(
  key:string,
  fetchImpl:FetchLike,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://pro-api.coinmarketcap.com/v3/cryptocurrency/quotes/latest");
  // IDs avoid ambiguous legacy symbols such as inactive SOL tokens.
  url.searchParams.set("id","1,1027,5426");
  url.searchParams.set("convert","USD");
  const raw=objectValue(await jsonRequest("CoinMarketCap",fetchImpl,url,{
    headers:{Accept:"application/json","X-CMC_PRO_API_KEY":key},
  }));
  const rows=Array.isArray(raw?.data)?raw.data:[];
  const items=rows.map(objectValue).filter(Boolean).flatMap((row)=>{
    if(numberValue(row?.is_active)===0)return [];
    const symbol=textValue(row?.symbol);
    const quotes=Array.isArray(row?.quote)?row.quote:[];
    const usd=quotes.map(objectValue).find((quote)=>textValue(quote?.symbol)==="USD")??null;
    const price=numberValue(usd?.price);
    if(!symbol||price==null)return [];
    const item:ExtendedWallItem={
      source:"CoinMarketCap",
      kind:"crypto",
      label:textValue(row?.name)??symbol,
      symbol,
      value:price,
      unit:"USD",
      changePct:numberValue(usd?.percent_change_24h),
      publishedAt:textValue(usd?.last_updated)??textValue(row?.last_updated),
    };
    return [item];
  });
  if(items.length===0)throw new Error("CoinMarketCap returned no usable USD quotes");
  return items;
}

async function fmp(
  key:string,
  fetchImpl:FetchLike,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://financialmodelingprep.com/stable/quote");
  url.searchParams.set("symbol","SPY");
  url.searchParams.set("apikey",key);
  const raw=await jsonRequest("FMP",fetchImpl,url);
  const rows=Array.isArray(raw)?raw:[];
  const items=rows.map(objectValue).filter(Boolean).flatMap((row)=>{
    const symbol=textValue(row?.symbol);
    const price=numberValue(row?.price);
    if(!symbol||price==null)return [];
    const timestamp=numberValue(row?.timestamp);
    const item:ExtendedWallItem={
      source:"Financial Modeling Prep",
      kind:"market",
      label:textValue(row?.name)??symbol,
      symbol,
      value:price,
      unit:"USD",
      changePct:numberValue(row?.changePercentage),
      detail:textValue(row?.exchange),
      publishedAt:timestamp!=null?new Date(timestamp*1000).toISOString():null,
    };
    return [item];
  });
  if(items.length===0)throw new Error("FMP returned no usable quote");
  return items;
}

async function gnews(
  key:string,
  fetchImpl:FetchLike,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://gnews.io/api/v4/search");
  url.searchParams.set("q","(stock market OR Federal Reserve OR tariffs OR earnings)");
  url.searchParams.set("lang","en");
  url.searchParams.set("max","10");
  url.searchParams.set("apikey",key);
  const raw=objectValue(await jsonRequest("GNews",fetchImpl,url));
  const rows=Array.isArray(raw?.articles)?raw.articles:[];
  return rows.map(objectValue).filter(Boolean).map((row)=>({
    source:"GNews",
    kind:"news" as const,
    label:textValue(row?.title)??"Market headline",
    detail:textValue(row?.description),
    publishedAt:textValue(row?.publishedAt),
    url:textValue(row?.url),
  }));
}

async function newsData(
  key:string,
  fetchImpl:FetchLike,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://newsdata.io/api/2/news");
  url.searchParams.set("apikey",key);
  url.searchParams.set("q","stock market OR Federal Reserve OR tariffs OR earnings");
  url.searchParams.set("language","en");
  url.searchParams.set("size","10");
  const raw=objectValue(await jsonRequest("NewsData.io",fetchImpl,url));
  const rows=Array.isArray(raw?.results)?raw.results:[];
  return rows.map(objectValue).filter(Boolean).map((row)=>({
    source:"NewsData.io",
    kind:"news" as const,
    label:textValue(row?.title)??"Market headline",
    detail:textValue(row?.description),
    publishedAt:textValue(row?.pubDate)??textValue(row?.pubdate),
    url:textValue(row?.link),
  }));
}

// Tiingo news can return 403 when the key lacks News access. Instead of
// repeatedly requesting a forbidden product, use the documented free EOD endpoint.
async function tiingo(
  key:string,
  fetchImpl:FetchLike,
  now:Date,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://api.tiingo.com/tiingo/daily/SPY/prices");
  const start=new Date(now.getTime()-12*24*60*60*1000).toISOString().slice(0,10);
  url.searchParams.set("startDate",start);
  const raw=await jsonRequest("Tiingo",fetchImpl,url,{
    headers:{Accept:"application/json",Authorization:"Token "+key},
  });
  const rows=Array.isArray(raw)?raw.map(objectValue).filter(Boolean):[];
  const ordered=rows.filter(row=>textValue(row?.date)&&numberValue(row?.close)!=null)
    .sort((a,b)=>Date.parse(textValue(a?.date)??"")-Date.parse(textValue(b?.date)??""));
  const last=ordered.at(-1);
  const previous=ordered.at(-2);
  const close=numberValue(last?.close);
  const previousClose=numberValue(previous?.close);
  if(close==null||!last)throw new Error("Tiingo returned no usable end-of-day prices; check account access");
  const changePct=previousClose!=null&&previousClose!==0
    ?((close-previousClose)/previousClose)*100
    :null;
  return [{
    source:"Tiingo",
    kind:"market",
    symbol:"SPY",
    label:"SPY end-of-day close",
    value:close,
    unit:"USD",
    changePct,
    detail:"Tiingo end-of-day (not a live quote)",
    publishedAt:textValue(last?.date),
  }];
}

async function bls(
  key:string,
  fetchImpl:FetchLike,
  now:Date,
):Promise<ExtendedWallItem[]>{
  const endYear=now.getUTCFullYear();
  const raw=objectValue(await jsonRequest(
    "BLS",
    fetchImpl,
    "https://api.bls.gov/publicAPI/v2/timeseries/data/",
    {
      method:"POST",
      headers:{Accept:"application/json","Content-Type":"application/json"},
      body:JSON.stringify({
        seriesid:["CUUR0000SA0","LNS14000000","CES0000000001"],
        startyear:String(endYear-1),
        endyear:String(endYear),
        registrationkey:key,
      }),
    },
  ));
  if(raw?.status==="REQUEST_FAILED"){
    const problems=Array.isArray(raw.message)?raw.message.filter(value=>typeof value==="string").join("; "):"request rejected";
    throw new Error("BLS: "+problems.slice(0,160));
  }
  const results=objectValue(raw?.Results);
  const series=Array.isArray(results?.series)?results.series:[];
  const labels:Record<string,{label:string;unit:string}>={
    CUUR0000SA0:{label:"Consumer Price Index",unit:"index"},
    LNS14000000:{label:"Unemployment Rate",unit:"%"},
    CES0000000001:{label:"Nonfarm Payroll Employment",unit:"thousands"},
  };
  return series.map(objectValue).filter(Boolean).flatMap((row)=>{
    const id=textValue(row?.seriesID);
    const point=latestSeriesPoint(row);
    if(!id||!point)return [];
    const meta=labels[id]??{label:id,unit:""};
    const item:ExtendedWallItem={
      source:"U.S. Bureau of Labor Statistics",
      kind:"macro",
      label:meta.label,
      value:numberValue(point.value),
      unit:meta.unit,
      detail:[textValue(point.periodName),textValue(point.year)].filter(Boolean).join(" "),
    };
    return [item];
  });
}

type BlsCacheState={
  until:number;
  retryAfter:number;
  items:ExtendedWallItem[];
  pending?:Promise<ExtendedWallItem[]>;
};
const blsCache=new WeakMap<FetchLike,Map<string,BlsCacheState>>();

// BLS publishes monthly, so refreshing its numbers on every page request is
// unnecessary and can trigger its 429 request-per-second protection.
// When the direct BLS API is rate-limited, use FRED's independently hosted
// copies of BLS series. These are labelled as FRED (not passed off as BLS API).
async function fredBlsFallback(
  key:string,
  fetchImpl:FetchLike,
  now:Date,
):Promise<ExtendedWallItem[]>{
  const client=createFredClient({apiKey:key,fetchImpl,now:()=>now});
  const series=[
    {id:"UNRATE",label:"Unemployment Rate (seasonally adjusted)",unit:"%"},
    {id:"CPIAUCSL",label:"Consumer Price Index (seasonally adjusted)",unit:"index 1982-84=100"},
    {id:"PAYEMS",label:"Nonfarm Payroll Employment (seasonally adjusted)",unit:"thousands"},
  ];
  const rows=await Promise.all(series.map(async spec=>{
    const envelope=await client.getObservations(spec.id,{sortOrder:"desc",limit:6});
    const latest=envelope.data
      .filter(row=>row.value!=null&&Number.isFinite(Date.parse(row.date)))
      .sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))[0];
    if(!latest||latest.value==null)throw new Error("FRED: no usable "+spec.id+" observations");
    return {
      source:"FRED (BLS series)",
      kind:"macro" as const,
      label:spec.label,
      symbol:spec.id,
      value:latest.value,
      unit:spec.unit,
      detail:"BLS observation "+latest.date+" · served by FRED after BLS API rate limit",
      publishedAt:latest.date+"T00:00:00.000Z",
      metadata:{fallbackFrom:"BLS",seriesId:spec.id},
    };
  }));
  return rows;
}

async function blsCautious(
  key:string,
  fetchImpl:FetchLike,
  now:Date,
  env:Environment,
):Promise<ExtendedWallItem[]>{
  let byKey=blsCache.get(fetchImpl);
  if(!byKey){byKey=new Map();blsCache.set(fetchImpl,byKey);}
  let state=byKey.get(key);
  if(!state){
    state={until:0,retryAfter:0,items:[]};
    byKey.set(key,state);
  }
  if(state.until>now.getTime())return state.items;
  if(state.pending)return state.pending;
  if(state.retryAfter>now.getTime()){
    throw new Error("BLS HTTP 429; temporarily paused requests after provider rate limit");
  }
  const local=state;
  const pending=(async()=>{
    let items:ExtendedWallItem[];
    try{
      items=await bls(key,fetchImpl,now);
    }catch(error){
      if(!(error instanceof Error)||!(/\b429\b/.test(error.message)))throw error;
      local.retryAfter=now.getTime()+10*60*1000;
      const fredKey=firstEnv(env,["FRED_API_KEY"]);
      if(!fredKey)throw error;
      try{
        items=await fredBlsFallback(fredKey,fetchImpl,now);
      }catch(fredError){
        // No fabricated figures. Include only the FRED status code, not its
        // response body, which could echo the API key.
        const status=fredError instanceof ProviderHttpError
          ?fredError.status
          :Number(/HTTP\s+(\d+)/.exec(fredError instanceof Error?fredError.message:"")?.[1]??NaN);
        const code=Number.isFinite(status)?"FRED HTTP "+status:"FRED unavailable";
        const safeReason=(fredError instanceof Error?fredError.message:"request failed")
          .replaceAll(fredKey,"[redacted]")
          .replaceAll(encodeURIComponent(fredKey),"[redacted]")
          .slice(0,140);
        throw new Error((error instanceof Error?error.message:"BLS HTTP 429")+"; "+code+" fallback unavailable: "+safeReason);
      }
    }
    if(items.length===0)throw new Error("BLS/FRED returned no usable series");
    local.items=items;
    local.until=now.getTime()+2*60*60*1000;
    return items;
  })().finally(()=>{local.pending=undefined;});
  local.pending=pending;
  return pending;
}

async function bea(
  key:string,
  fetchImpl:FetchLike,
  now:Date,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://apps.bea.gov/api/data/");
  url.searchParams.set("UserID",key);
  url.searchParams.set("method","GetData");
  url.searchParams.set("datasetname","NIPA");
  url.searchParams.set("TableName","T10101");
  url.searchParams.set("Frequency","Q");
  url.searchParams.set("Year",String(now.getUTCFullYear()));
  url.searchParams.set("ResultFormat","JSON");
  const raw=objectValue(await jsonRequest("BEA",fetchImpl,url));
  const beaApi=objectValue(raw?.BEAAPI);
  const results=objectValue(beaApi?.Results);
  const data=Array.isArray(results?.Data)?results.Data:[];
  const rows=data.map(objectValue).filter(Boolean);
  const preferred=rows.find((row)=>textValue(row?.LineNumber)==="1")??rows[0];
  if(!preferred)return [];
  return [{
    source:"U.S. Bureau of Economic Analysis",
    kind:"macro",
    label:textValue(preferred?.LineDescription)??"Gross Domestic Product",
    value:numberValue(preferred?.DataValue),
    unit:textValue(preferred?.UNIT_MULT)==="6"?"millions USD":null,
    detail:[textValue(preferred?.TimePeriod),textValue(preferred?.CL_UNIT)].filter(Boolean).join(" · "),
  }];
}

async function census(
  key:string,
  fetchImpl:FetchLike,
  now:Date,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://api.census.gov/data/timeseries/eits/resconst");
  url.searchParams.set("get","cell_value,data_type_code,time_slot_id,category_code,seasonally_adj");
  url.searchParams.set("time","from "+now.getUTCFullYear());
  url.searchParams.set("key",key);
  const raw=await jsonRequest("Census",fetchImpl,url);
  if(!Array.isArray(raw)||raw.length<2||!Array.isArray(raw[0]))return [];
  const headers=raw[0] as unknown[];
  const valueIndex=headers.findIndex((value)=>value==="cell_value");
  const typeIndex=headers.findIndex((value)=>value==="data_type_code");
  const timeIndex=headers.findIndex((value)=>value==="time");
  return raw.slice(1,7).filter(Array.isArray).map((row)=>{
    const array=row as unknown[];
    return {
      source:"U.S. Census Bureau",
      kind:"macro" as const,
      label:"Residential construction "+String(array[typeIndex]??"indicator"),
      value:numberValue(array[valueIndex]),
      unit:null,
      detail:String(array[timeIndex]??""),
    };
  });
}

async function eia(
  key:string,
  fetchImpl:FetchLike,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://api.eia.gov/v2/seriesid/PET.RWTC.D");
  url.searchParams.set("api_key",key);
  const raw=objectValue(await jsonRequest("EIA",fetchImpl,url));
  const response=objectValue(raw?.response);
  const data=Array.isArray(response?.data)?response.data:[];
  const row=data.map(objectValue).filter(Boolean)[0];
  if(!row)return [];
  return [{
    source:"U.S. Energy Information Administration",
    kind:"commodity",
    label:"WTI crude oil spot",
    symbol:"WTI",
    value:numberValue(row.value)??numberValue(row.price),
    unit:"USD/bbl",
    detail:textValue(row.period),
  }];
}

async function congress(
  key:string,
  fetchImpl:FetchLike,
  now:Date,
):Promise<ExtendedWallItem[]>{
  const cutoff=now.getTime()-14*24*60*60*1000;
  const url=new URL("https://api.congress.gov/v3/bill");
  url.searchParams.set("format","json");
  url.searchParams.set("limit","30");
  url.searchParams.set("fromDateTime",new Date(cutoff).toISOString().replace(/\.\d{3}Z$/,"Z"));
  // /v3/bill is already sorted by latest action and the official OpenAPI
  // lists no sort query parameter for this endpoint.
  url.searchParams.set("api_key",key);
  const raw=objectValue(await jsonRequest("Congress.gov",fetchImpl,url));
  const rows=Array.isArray(raw?.bills)?raw.bills:[];
  const marketRelated=/\b(financial|market|trading|investor|investment|securit(?:y|ies)|stock|bank(?:s|ing)?|inflation|monetary|federal reserve|interest rate|tariff|trade|tax(?:es|ation)?|fiscal|budget|energy|oil|natural gas|crypto|digital asset|semiconductor|housing|employment|labor|treasury)\b/i;
  return rows.map(objectValue).filter(Boolean).filter((row)=>{
    const action=objectValue(row?.latestAction);
    const timestamp=Date.parse(textValue(action?.actionDate)??"");
    const description=[textValue(row?.title),textValue(action?.text)].filter(Boolean).join(" ");
    return Number.isFinite(timestamp)
      && timestamp>=cutoff
      && timestamp<=now.getTime()+24*60*60*1000
      && marketRelated.test(description);
  }).map((row)=>({
    source:"Congress.gov",
    kind:"government" as const,
    label:textValue(row?.title)??"Congressional bill",
    detail:[
      textValue(row?.type),
      numberValue(row?.number)?.toString()??null,
      textValue(objectValue(row?.latestAction)?.text),
    ].filter(Boolean).join(" · "),
    publishedAt:textValue(objectValue(row?.latestAction)?.actionDate),
    url:textValue(row?.url),
  }));
}

async function openFda(
  key:string,
  fetchImpl:FetchLike,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://api.fda.gov/drug/enforcement.json");
  url.searchParams.set("api_key",key);
  url.searchParams.set("limit","10");
  url.searchParams.set("sort","report_date:desc");
  const raw=objectValue(await jsonRequest("openFDA",fetchImpl,url));
  const rows=Array.isArray(raw?.results)?raw.results:[];
  return rows.map(objectValue).filter(Boolean).map((row)=>({
    source:"openFDA",
    kind:"regulatory" as const,
    label:textValue(row?.product_description)??"FDA drug enforcement event",
    detail:textValue(row?.reason_for_recall),
    publishedAt:textValue(row?.report_date),
    metadata:{
      classification:textValue(row?.classification),
      status:textValue(row?.status),
      recallingFirm:textValue(row?.recalling_firm),
    },
  }));
}

async function alphaVantage(
  key:string,
  fetchImpl:FetchLike,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://www.alphavantage.co/query");
  url.searchParams.set("function","TIME_SERIES_DAILY");
  url.searchParams.set("symbol","SPY");
  url.searchParams.set("outputsize","compact");
  url.searchParams.set("apikey",key);
  const raw=objectValue(await jsonRequest("Alpha Vantage",fetchImpl,url));
  // Alpha Vantage returns quota and plan restrictions as HTTP 200 JSON.
  const message=textValue(raw?.["Information"])??textValue(raw?.["Note"])??textValue(raw?.["Error Message"]);
  if(message)throw new Error("Alpha Vantage: "+message.slice(0,190));
  const series=objectValue(raw?.["Time Series (Daily)"]);
  if(!series)throw new Error("Alpha Vantage returned no daily time series");

  const latestDate=Object.keys(series).sort().at(-1);
  const row=latestDate?objectValue(series[latestDate]):null;
  const close=numberValue(row?.["4. close"]);
  if(!latestDate||close==null)throw new Error("Alpha Vantage returned no usable daily close");

  const dates=Object.keys(series).sort();
  const previousDate=dates.length>1?dates.at(-2):null;
  const previousRow=previousDate?objectValue(series[previousDate]):null;
  const previousClose=numberValue(previousRow?.["4. close"]);
  const changePct=previousClose!=null&&previousClose!==0
    ?((close-previousClose)/previousClose)*100
    :null;

  return [{
    source:"Alpha Vantage",
    kind:"market",
    label:"SPY daily reference",
    symbol:"SPY",
    value:close,
    unit:"USD",
    changePct,
    detail:latestDate+" daily close",
    publishedAt:latestDate+"T00:00:00.000Z",
  }];
}

type AlphaCacheState={
  until:number;
  items:ExtendedWallItem[];
  failure:string|null;
  pending?:Promise<ExtendedWallItem[]>;
};
const alphaCache=new WeakMap<FetchLike,Map<string,AlphaCacheState>>();

// Alpha Vantage has a small free daily quota. Cache completed daily values
// and do not keep spending calls after its HTTP-200 quota response.
async function alphaCautious(
  key:string,
  fetchImpl:FetchLike,
  now:Date,
):Promise<ExtendedWallItem[]>{
  let entries=alphaCache.get(fetchImpl);
  if(!entries){entries=new Map();alphaCache.set(fetchImpl,entries);}
  let state=entries.get(key);
  if(!state){
    state={until:0,items:[],failure:null};
    entries.set(key,state);
  }
  if(state.until>now.getTime()){
    if(state.failure)throw new Error(state.failure);
    return state.items;
  }
  if(state.pending)return state.pending;
  const local=state;
  const pending=alphaVantage(key,fetchImpl).then(items=>{
    local.items=items;
    local.failure=null;
    local.until=now.getTime()+6*60*60*1000;
    return items;
  }).catch(error=>{
    const message=error instanceof Error?error.message:String(error);
    local.failure=message.replaceAll(key,"[redacted]");
    const dailyLimit=/rate limit|requests per day|frequency has been exceeded/i.test(message);
    const shortCooldown=10*60*1000;
    local.until=dailyLimit
      ?Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+1,0,5)
      :now.getTime()+shortCooldown;
    throw error;
  }).finally(()=>{local.pending=undefined;});
  local.pending=pending;
  return pending;
}

async function metals(
  key:string,
  fetchImpl:FetchLike,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://api.metals.dev/v1/latest");
  url.searchParams.set("api_key",key);
  url.searchParams.set("currency","USD");
  url.searchParams.set("unit","toz");
  const raw=objectValue(await jsonRequest("Metals.dev",fetchImpl,url));
  const metalsObject=objectValue(raw?.metals)??objectValue(raw?.rates)??{};
  const names:Record<string,string>={
    gold:"Gold",silver:"Silver",platinum:"Platinum",palladium:"Palladium",copper:"Copper",
  };
  return Object.entries(metalsObject).flatMap(([symbol,value])=>{
    const clean=symbol.toLowerCase();
    if(!(clean in names))return [];
    const numeric=numberValue(value);
    if(numeric==null)return [];
    const item:ExtendedWallItem={
      source:"Metals.dev",
      kind:"commodity",
      label:names[clean]!,
      symbol:clean.toUpperCase(),
      value:numeric,
      unit:"USD/toz",
      publishedAt:textValue(raw?.timestamp)??textValue(raw?.date),
    };
    return [item];
  });
}

async function mediaStack(
  key:string,
  fetchImpl:FetchLike,
):Promise<ExtendedWallItem[]>{
  const url=new URL("https://api.mediastack.com/v1/news");
  url.searchParams.set("access_key",key);
  // Mediastack accepts plural countries/languages plus one broad category.
  // The old comma-separated keyword filter and singular names returned no news.
  url.searchParams.set("countries","us");
  url.searchParams.set("languages","en");
  url.searchParams.set("categories","business");
  url.searchParams.set("limit","10");
  const raw=objectValue(await jsonRequest("Mediastack",fetchImpl,url));
  const problem=objectValue(raw?.error);
  if(problem){
    const info=textValue(problem.info)??textValue(problem.message)??textValue(problem.code)??"provider refused request";
    throw new Error("Mediastack: "+info.slice(0,180));
  }
  const rows=Array.isArray(raw?.data)?raw.data:[];
  const items=rows.map(objectValue).filter(Boolean).map((row)=>({
    source:"Mediastack",
    kind:"news" as const,
    label:textValue(row?.title)??"Market headline",
    detail:textValue(row?.description),
    publishedAt:textValue(row?.published_at),
    url:textValue(row?.url),
  }));
  if(items.length===0)throw new Error("Mediastack returned no usable articles");
  return items;
}

const SOURCES:SourceDefinition[]=[
  {
    id:"alpaca",name:"Alpaca IEX",scope:"fast",
    keys:["ALPACA_API_KEY","ALPACA_API_KEY_ID"],
    note:"IEX top-of-book quotes for liquid equity references.",
    run:alpaca,
  },
  {
    id:"coinMarketCap",name:"CoinMarketCap",scope:"fast",
    keys:["COINMARKETCAP_API_KEY"],
    note:"BTC, ETH and SOL market quotes.",
    run:(key,fetchImpl)=>coinMarketCap(key,fetchImpl),
  },
  {
    id:"fmp",name:"Financial Modeling Prep",scope:"news",
    keys:["FMP_API_KEY"],
    note:"Major-index snapshots, conservatively polled for the free quota.",
    run:(key,fetchImpl)=>fmp(key,fetchImpl),
  },
  {
    id:"gnews",name:"GNews",scope:"news",
    keys:["GNEWS_API_KEY"],
    note:"Independent market-news redundancy.",
    run:(key,fetchImpl)=>gnews(key,fetchImpl),
  },
  {
    id:"newsData",name:"NewsData.io",scope:"news",
    keys:["NEWSDATA_API_KEY"],
    note:"Delayed free-plan market/news redundancy.",
    run:(key,fetchImpl)=>newsData(key,fetchImpl),
  },
  {
    id:"tiingo",name:"Tiingo",scope:"daily",
    keys:["TIINGO_API_KEY"],
    note:"SPY end-of-day reference; news endpoint returned 403 for this account.",
    run:(key,fetchImpl,now)=>tiingo(key,fetchImpl,now),
  },
  {
    id:"bls",name:"BLS",scope:"macro",
    keys:["BLS_API_KEY","BLS_API-KEY"],
    note:"CPI, unemployment and payroll reference series.",
    run:(key,fetchImpl,now,env)=>blsCautious(key,fetchImpl,now,env),
  },
  {
    id:"bea",name:"BEA",scope:"macro",
    keys:["BEA_API_KEY"],
    note:"Official NIPA/GDP data.",
    run:bea,
  },
  {
    id:"census",name:"Census",scope:"macro",
    keys:["CENSUS_API_KEY"],
    note:"Official Census economic-indicator context.",
    run:census,
  },
  {
    id:"eia",name:"EIA",scope:"macro",
    keys:["EIA_API_KEY"],
    note:"Official energy data, beginning with WTI spot.",
    run:(key,fetchImpl)=>eia(key,fetchImpl),
  },
  {
    id:"congress",name:"Congress.gov",scope:"macro",
    keys:["CONGRESS_API_KEY","DATA_API_KEY"],
    note:"Latest federal legislation from Congress.gov.",
    run:(key,fetchImpl,now)=>congress(key,fetchImpl,now),
  },
  {
    id:"openFda",name:"openFDA",scope:"macro",
    keys:["OPENFDA_API_KEY"],
    note:"FDA drug-enforcement events for biotech/pharma catalysts.",
    run:(key,fetchImpl)=>openFda(key,fetchImpl),
  },
  {
    id:"alphaVantage",name:"Alpha Vantage",scope:"daily",
    keys:["ALPHAVANTAGE_API_KEY","ALPHA_VANTAGE_API_KEY"],
    note:"Low-frequency SPY daily reference on the free quota.",
    run:(key,fetchImpl,now)=>alphaCautious(key,fetchImpl,now),
  },
  {
    id:"metals",name:"Metals.dev",scope:"daily",
    keys:["METALD_API_KEY","METALS_API_KEY"],
    note:"Low-frequency precious and industrial metals snapshot.",
    run:(key,fetchImpl)=>metals(key,fetchImpl),
  },
  {
    id:"mediastack",name:"Mediastack",scope:"daily",
    keys:["MEDIASTACK_API_KEY"],
    note:"Low-frequency news redundancy for the 100-request monthly quota.",
    run:(key,fetchImpl)=>mediaStack(key,fetchImpl),
  },
];

export function extendedSourceStatus(env:Environment):ExtendedSourceStatus[]{
  return SOURCES.map((source)=>{
    const configured=Boolean(firstEnv(env,source.keys));
    return {
      id:source.id,
      name:source.name,
      scope:source.scope,
      configured,
      active:configured,
      note:source.note,
    };
  });
}

export async function collectExtendedWall(
  env:Environment,
  scope:ExtendedWallScope,
  options:ExtendedWallOptions={},
):Promise<ExtendedWallResult>{
  const fetchImpl=options.fetchImpl??fetch;
  const now=(options.now??(()=>new Date()))();
  const selected=SOURCES.filter((source)=>source.scope===scope);
  const items:ExtendedWallItem[]=[];
  const failures:ExtendedWallFailure[]=[];

  await Promise.all(selected.map(async(source)=>{
    const key=firstEnv(env,source.keys);
    if(!key)return;
    try{
      items.push(...await source.run(key,fetchImpl,now,env));
    }catch(error){
      failures.push({
        source:source.name,
        message:error instanceof Error
          ?error.message.replaceAll(key,"[redacted]").replaceAll(encodeURIComponent(key),"[redacted]")
          :"provider request failed",
      });
    }
  }));

  return {
    generatedAt:now.toISOString(),
    scope,
    items,
    sources:extendedSourceStatus(env).filter((source)=>source.scope===scope),
    failures,
  };
}
