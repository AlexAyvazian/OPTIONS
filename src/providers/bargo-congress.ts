import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE="Bargo Congress";
const DEFAULT_BASE_URL="https://www.bargo.ai/free-apis/congress/v1";

export interface CongressTrade {
  member:string|null;
  chamber:"house"|"senate"|null;
  state:string|null;
  ticker:string;
  asset:string|null;
  type:string|null;
  amountRange:string|null;
  transactionDate:string|null;
  disclosureDate:string|null;
  filingUrl:string|null;
}

export interface BargoCongressClientOptions {
  fetchImpl?:FetchLike;
  now?:Clock;
  baseUrl?:string;
}

export interface BargoCongressClient {
  getTrades(symbol:string,limit?:number):Promise<ProviderEnvelope<CongressTrade[]>>;
}

function required(name:string,value:string):string{
  const clean=value.trim();
  if(!clean) throw new Error(name+" is required");
  return clean;
}

function stringOrNull(value:unknown):string|null{
  return typeof value==="string"&&value.trim()?value.trim():null;
}

function chamber(value:unknown):"house"|"senate"|null{
  const clean=stringOrNull(value)?.toLowerCase();
  return clean==="house"||clean==="senate"?clean:null;
}

export function createBargoCongressClient(
  options:BargoCongressClientOptions={},
):BargoCongressClient{
  const fetchImpl=options.fetchImpl??fetch;
  const now=options.now??(()=>new Date());
  const baseUrl=(options.baseUrl??DEFAULT_BASE_URL).replace(/\/$/,"");

  return {
    async getTrades(symbol,requestedLimit=100){
      const ticker=required("Symbol",symbol).toUpperCase();
      const limit=Math.max(1,Math.min(100,Math.trunc(requestedLimit)));
      const url=new URL(baseUrl+"/trades/"+encodeURIComponent(ticker));
      url.searchParams.set("limit",String(limit));

      const raw=await requestJson<any>({
        source:SOURCE,url,fetchImpl,
        init:{method:"GET",headers:{Accept:"application/json"}},
      });

      const rows=Array.isArray(raw?.trades)?raw.trades:[];
      const data:CongressTrade[]=rows.map((row:any)=>({
        member:stringOrNull(row?.member),
        chamber:chamber(row?.chamber),
        state:stringOrNull(row?.state),
        ticker:typeof row?.ticker==="string"&&row.ticker.trim()
          ?row.ticker.trim().toUpperCase()
          :ticker,
        asset:stringOrNull(row?.asset),
        type:stringOrNull(row?.type),
        amountRange:stringOrNull(row?.amount_range),
        transactionDate:stringOrNull(row?.transaction_date),
        disclosureDate:stringOrNull(row?.disclosure_date),
        filingUrl:stringOrNull(row?.filing_portal),
      }));

      return {
        source:SOURCE,
        category:"congress-trades",
        retrievedAt:now().toISOString(),
        data,
        raw,
      };
    },
  };
}
