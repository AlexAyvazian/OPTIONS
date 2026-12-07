import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE="MarketData.app";
const DEFAULT_BASE_URL="https://api.marketdata.app/v1";

type JsonRecord=Record<string,unknown>;
type JsonObject=Record<string,unknown>;

export interface MarketDataClientOptions {
  token:string;
  fetchImpl?:FetchLike;
  now?:Clock;
  baseUrl?:string;
}

export interface MarketDataClient {
  getOptionExpirations(symbol:string):Promise<ProviderEnvelope<JsonRecord[]>>;
  getOptionChain(symbol:string,expiration:string):Promise<ProviderEnvelope<JsonRecord[]>>;
}

function required(name:string,value:string):string{
  const clean=value.trim();
  if(!clean) throw new Error(name+" is required");
  return clean;
}

function ticker(value:string):string{
  return required("Symbol",value).toUpperCase();
}

function success(raw:unknown):JsonObject{
  if(!raw||typeof raw!=="object"||Array.isArray(raw)) throw new Error("MarketData.app returned an invalid payload");
  const object=raw as JsonObject;
  if(object.s==="error") throw new Error(typeof object.errmsg==="string"?object.errmsg:"MarketData.app request failed");
  return object;
}

function at(raw:JsonObject,key:string,index:number):unknown{
  const value=raw[key];
  return Array.isArray(value)?value[index]:undefined;
}

function chainRows(raw:JsonObject):JsonRecord[]{
  const symbols=Array.isArray(raw.optionSymbol)?raw.optionSymbol:[];
  return symbols.map((symbol,index)=>({
    symbol,
    option_type:at(raw,"side",index),
    strike:at(raw,"strike",index),
    expiration:
      typeof at(raw,"expiration",index)==="number"
        ?new Date(Number(at(raw,"expiration",index))*1000).toISOString().slice(0,10)
        :at(raw,"expiration",index),
    bid:at(raw,"bid",index),
    ask:at(raw,"ask",index),
    last:at(raw,"last",index),
    volume:at(raw,"volume",index),
    open_interest:at(raw,"openInterest",index),
    iv:at(raw,"iv",index),
    delta:at(raw,"delta",index),
    gamma:at(raw,"gamma",index),
    theta:at(raw,"theta",index),
    vega:at(raw,"vega",index),
    updated:at(raw,"updated",index),
  }));
}

export function createMarketDataClient(options:MarketDataClientOptions):MarketDataClient{
  const token=required("MarketData token",options.token);
  const fetchImpl=options.fetchImpl??fetch;
  const now=options.now??(()=>new Date());
  const baseUrl=(options.baseUrl??DEFAULT_BASE_URL).replace(/\/$/,"");
  const headers={Accept:"application/json",Authorization:"Bearer "+token};

  return {
    async getOptionExpirations(symbol){
      const normalized=ticker(symbol);
      const url=new URL(baseUrl+"/options/expirations/"+encodeURIComponent(normalized)+"/");
      const raw=success(await requestJson<unknown>({
        source:SOURCE,url,fetchImpl,init:{method:"GET",headers},
      }));
      const expirations=Array.isArray(raw.expirations)
        ?raw.expirations.filter((value):value is string=>typeof value==="string").map((date)=>({date}))
        :[];
      return {
        source:SOURCE,
        category:"options-expirations",
        retrievedAt:now().toISOString(),
        data:expirations,
        raw,
      };
    },

    async getOptionChain(symbol,expiration){
      const normalized=ticker(symbol);
      const url=new URL(baseUrl+"/options/chain/"+encodeURIComponent(normalized)+"/");
      url.searchParams.set("expiration",required("Expiration",expiration));
      url.searchParams.set("mode","historical");
      const raw=success(await requestJson<unknown>({
        source:SOURCE,url,fetchImpl,init:{method:"GET",headers},
      }));
      return {
        source:SOURCE,
        category:"options-chain",
        retrievedAt:now().toISOString(),
        data:chainRows(raw),
        raw,
      };
    },
  };
}
