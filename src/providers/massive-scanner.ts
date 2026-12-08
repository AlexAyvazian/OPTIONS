import { ProviderHttpError, requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE="Massive";
const DEFAULT_BASE_URL="https://api.massive.com";

export interface MassiveScannerBar {
  symbol:string;
  providerSymbol:string;
  timestamp:string;
  open:number|null;
  high:number|null;
  low:number|null;
  close:number|null;
  volume:number|null;
}

export interface MassiveDailyStockBar {
  symbol:string;
  timestamp:string;
  open:number|null;
  high:number|null;
  low:number|null;
  close:number|null;
  volume:number|null;
  vwap:number|null;
}

export interface MassiveScannerClientOptions {
  apiKeys:string[];
  fetchImpl?:FetchLike;
  now?:Clock;
  baseUrl?:string;
}

export interface MassiveScannerClient {
  getTimeSeries(
    symbol:string,
    options?:{
      interval?:string;
      outputsize?:number;
      assetType?:"stock"|"future";
    },
  ):Promise<ProviderEnvelope<MassiveScannerBar[]>>;
  getGroupedStockDaily(
    symbols:string[],
  ):Promise<ProviderEnvelope<MassiveDailyStockBar[]>>;
}

function cleanKeys(values:string[]):string[]{
  return Array.from(new Set(values.map(value=>value.trim()).filter(Boolean)));
}

function required(name:string,value:string):string{
  const clean=value.trim();
  if(!clean) throw new Error(name+" is required");
  return clean;
}

function numberOrNull(value:unknown):number|null{
  const n=typeof value==="number"
    ?value
    :typeof value==="string"&&value.trim()
      ?Number(value)
      :NaN;
  return Number.isFinite(n)?n:null;
}

function isoFromMillis(value:unknown):string|null{
  const n=numberOrNull(value);
  if(n==null||n<=0) return null;
  const date=new Date(n);
  return Number.isFinite(date.getTime())?date.toISOString():null;
}

function isoFromNanos(value:unknown):string|null{
  const n=numberOrNull(value);
  if(n==null||n<=0) return null;
  return isoFromMillis(n/1_000_000);
}

function ymd(date:Date):string{
  return date.toISOString().slice(0,10);
}

function minusDays(date:Date,days:number):Date{
  return new Date(date.getTime()-days*86_400_000);
}

function ymdFromParts(year:number,month:number,day:number):string{
  return [
    String(year).padStart(4,"0"),
    String(month).padStart(2,"0"),
    String(day).padStart(2,"0"),
  ].join("-");
}

function previousWeekday(dateString:string):string{
  const date=new Date(dateString+"T12:00:00.000Z");
  do{
    date.setUTCDate(date.getUTCDate()-1);
  }while(date.getUTCDay()===0||date.getUTCDay()===6);
  return ymd(date);
}

function latestBasicStockDate(current:Date):string{
  const formatter=new Intl.DateTimeFormat("en-US",{
    timeZone:"America/New_York",
    year:"numeric",
    month:"2-digit",
    day:"2-digit",
    weekday:"short",
    hour:"2-digit",
    minute:"2-digit",
    hourCycle:"h23",
  });
  const parts=Object.fromEntries(
    formatter.formatToParts(current)
      .filter(part=>part.type!=="literal")
      .map(part=>[part.type,part.value]),
  ) as Record<string,string>;
  const dateString=ymdFromParts(
    Number(parts.year),
    Number(parts.month),
    Number(parts.day),
  );
  const weekday=parts.weekday;
  const minutes=Number(parts.hour)*60+Number(parts.minute);
  if(weekday==="Sat"||weekday==="Sun")return previousWeekday(dateString);
  if(minutes>=20*60+15)return dateString;
  return previousWeekday(dateString);
}

function thirdFriday(year:number,month:number):Date{
  const first=new Date(Date.UTC(year,month-1,1,12));
  const offset=(5-first.getUTCDay()+7)%7;
  return new Date(Date.UTC(year,month-1,1+offset+14,12));
}

function quarterlyIndexContract(productCode:string,current:Date):string|null{
  if(!["ES","NQ","YM","RTY"].includes(productCode))return null;
  const quarters=[
    {month:3,code:"H"},
    {month:6,code:"M"},
    {month:9,code:"U"},
    {month:12,code:"Z"},
  ];
  const currentMs=current.getTime();
  const startYear=current.getUTCFullYear();
  for(let year=startYear;year<=startYear+1;year+=1){
    for(const quarter of quarters){
      const expiration=thirdFriday(year,quarter.month);
      const rollAt=expiration.getTime()-8*86_400_000;
      if(currentMs<rollAt){
        return productCode+quarter.code+String(year%10);
      }
    }
  }
  return productCode+"H"+String((startYear+2)%10);
}

function results(value:unknown):Record<string,unknown>[]{
  return Array.isArray(value)
    ?value.filter((item):item is Record<string,unknown>=>Boolean(item)&&typeof item==="object"&&!Array.isArray(item))
    :[];
}

function normalizeStockBars(
  symbol:string,
  raw:unknown,
  outputsize:number,
):MassiveScannerBar[]{
  const bars=results((raw as any)?.results).map((row):MassiveScannerBar|null=>{
    const timestamp=isoFromMillis(row.t);
    const close=numberOrNull(row.c);
    if(!timestamp||close==null) return null;
    return {
      symbol,
      providerSymbol:symbol,
      timestamp,
      open:numberOrNull(row.o),
      high:numberOrNull(row.h),
      low:numberOrNull(row.l),
      close,
      volume:numberOrNull(row.v),
    };
  }).filter((row):row is MassiveScannerBar=>row!=null);
  bars.sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
  return bars.slice(Math.max(0,bars.length-outputsize));
}

function normalizeGroupedStockBars(
  requested:Set<string>,
  raw:unknown,
):MassiveDailyStockBar[]{
  return results((raw as any)?.results)
    .map((row):MassiveDailyStockBar|null=>{
      const symbol=typeof row.T==="string"?row.T.trim().toUpperCase():"";
      if(!symbol||!requested.has(symbol))return null;
      const timestamp=isoFromMillis(row.t);
      const close=numberOrNull(row.c);
      if(!timestamp||close==null)return null;
      return {
        symbol,
        timestamp,
        open:numberOrNull(row.o),
        high:numberOrNull(row.h),
        low:numberOrNull(row.l),
        close,
        volume:numberOrNull(row.v),
        vwap:numberOrNull(row.vw),
      };
    })
    .filter((row):row is MassiveDailyStockBar=>row!=null);
}

function normalizeFutureBars(
  symbol:string,
  providerSymbol:string,
  raw:unknown,
  outputsize:number,
):MassiveScannerBar[]{
  const bars=results((raw as any)?.results).map((row):MassiveScannerBar|null=>{
    const timestamp=isoFromNanos(row.window_start);
    const close=numberOrNull(row.close);
    if(!timestamp||close==null) return null;
    return {
      symbol,
      providerSymbol,
      timestamp,
      open:numberOrNull(row.open),
      high:numberOrNull(row.high),
      low:numberOrNull(row.low),
      close,
      volume:numberOrNull(row.volume),
    };
  }).filter((row):row is MassiveScannerBar=>row!=null);
  bars.sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
  return bars.slice(Math.max(0,bars.length-outputsize));
}

export function createMassiveScannerClient(
  options:MassiveScannerClientOptions,
):MassiveScannerClient{
  const keys=cleanKeys(options.apiKeys);
  if(keys.length===0) throw new Error("At least one Massive API key is required");
  const rawFetch=options.fetchImpl??fetch;
  const fetchImpl:FetchLike=(input,init)=>
    Reflect.apply(rawFetch,globalThis,[input,init]);
  const now=options.now??(()=>new Date());
  const baseUrl=(options.baseUrl??DEFAULT_BASE_URL).replace(/\/$/,"");
  let keyCursor=0;
  const contractCache=new Map<string,string>();

  function nextKey():string{
    const key=keys[keyCursor%keys.length]!;
    keyCursor=(keyCursor+1)%keys.length;
    return key;
  }

  async function getJson(url:URL):Promise<any>{
    let lastError:unknown=null;
    const attempted=new Set<string>();
    while(attempted.size<keys.length){
      const key=nextKey();
      if(attempted.has(key)) continue;
      attempted.add(key);
      try{
        return await requestJson<any>({
          source:SOURCE,
          url,
          fetchImpl,
          init:{
            method:"GET",
            headers:{
              Accept:"application/json",
              Authorization:"Bearer "+key,
            },
          },
        });
      }catch(error){
        lastError=error;
        const retryable=
          error instanceof ProviderHttpError&&
          error.status===401;
        if(!retryable) throw error;
      }
    }
    throw lastError instanceof Error
      ?lastError
      :new Error("Massive request failed");
  }

  async function resolveFutureContract(productCode:string):Promise<string>{
    const today=ymd(now());
    const cacheKey=today+":"+productCode;
    const cached=contractCache.get(cacheKey);
    if(cached) return cached;

    const url=new URL(baseUrl+"/futures/v1/contracts");
    url.searchParams.set("product_code",productCode);
    url.searchParams.set("date",today);
    url.searchParams.set("active","true");
    url.searchParams.set("type","single");
    url.searchParams.set("limit","100");
    url.searchParams.set("sort","last_trade_date.asc");
    url.searchParams.set("fields","ticker,days_to_maturity,last_trade_date,type");

    const raw=await getJson(url);
    const candidates=results(raw?.results)
      .map(row=>({
        ticker:typeof row.ticker==="string"?row.ticker.trim().toUpperCase():"",
        days:numberOrNull(row.days_to_maturity),
      }))
      .filter(item=>
        item.ticker.startsWith(productCode)&&
        !item.ticker.includes("-")&&
        item.days!=null&&
        item.days>=0
      )
      .sort((a,b)=>(a.days??Number.MAX_SAFE_INTEGER)-(b.days??Number.MAX_SAFE_INTEGER));

    const preferred=candidates.find(item=>(item.days??0)>2)??candidates[0];
    if(!preferred?.ticker){
      throw new Error("Massive returned no active single contract for "+productCode);
    }
    contractCache.set(cacheKey,preferred.ticker);
    return preferred.ticker;
  }

  return {
    async getGroupedStockDaily(inputSymbols){
      const requested=new Set(
        inputSymbols.map(symbol=>symbol.trim().toUpperCase()).filter(Boolean),
      );
      if(requested.size===0){
        return {
          source:SOURCE,
          category:"market-bars",
          retrievedAt:now().toISOString(),
          data:[],
          raw:{status:"OK",results:[]},
        };
      }

      let date=latestBasicStockDate(now());
      let lastError:unknown=null;
      for(let attempt=0;attempt<4;attempt+=1){
        const url=new URL(
          baseUrl+
          "/v2/aggs/grouped/locale/us/market/stocks/"+
          date,
        );
        url.searchParams.set("adjusted","true");
        try{
          const raw=await getJson(url);
          const data=normalizeGroupedStockBars(requested,raw);
          if(data.length>0){
            return {
              source:SOURCE,
              category:"market-bars",
              retrievedAt:now().toISOString(),
              data,
              raw,
            };
          }
        }catch(error){
          lastError=error;
          if(!(error instanceof ProviderHttpError)||error.status!==403){
            throw error;
          }
        }
        date=previousWeekday(date);
      }
      throw lastError instanceof Error
        ?lastError
        :new Error("Massive returned no grouped daily stock data");
    },

    async getTimeSeries(inputSymbol,requestOptions={}){
      const symbol=required("Symbol",inputSymbol).toUpperCase();
      const assetType=requestOptions.assetType??"stock";
      const outputsize=Math.max(2,Math.min(500,Math.trunc(requestOptions.outputsize??100)));

      if(assetType==="future"){
        const contract=
          quarterlyIndexContract(symbol,now())??
          await resolveFutureContract(symbol);
        const url=new URL(baseUrl+"/futures/v1/aggs/"+encodeURIComponent(contract));
        url.searchParams.set("resolution","5min");
        url.searchParams.set("limit",String(outputsize));
        url.searchParams.set("sort","window_start.desc");
        const raw=await getJson(url);
        const data=normalizeFutureBars(symbol,contract,raw,outputsize);
        if(data.length<2) throw new Error("Massive returned insufficient futures bars for "+symbol);
        return {
          source:SOURCE,
          category:"market-bars",
          retrievedAt:now().toISOString(),
          data,
          raw,
        };
      }

      const end=now();
      const start=minusDays(end,4);
      const url=new URL(
        baseUrl+
        "/v2/aggs/ticker/"+
        encodeURIComponent(symbol)+
        "/range/5/minute/"+
        ymd(start)+
        "/"+
        ymd(end),
      );
      url.searchParams.set("adjusted","true");
      url.searchParams.set("sort","desc");
      url.searchParams.set("limit",String(outputsize));
      const raw=await getJson(url);
      const data=normalizeStockBars(symbol,raw,outputsize);
      if(data.length<2) throw new Error("Massive returned insufficient stock bars for "+symbol);
      return {
        source:SOURCE,
        category:"market-bars",
        retrievedAt:now().toISOString(),
        data,
        raw,
      };
    },
  };
}
