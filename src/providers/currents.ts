import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";
import type { NewsArticle } from "./the-news-api.js";

const SOURCE="Currents";
const DEFAULT_BASE_URL="https://api.currentsapi.services";

export interface CurrentsClient {
  search(
    symbol:string,
    startDate?:Date,
    endDate?:Date,
    limit?:number,
  ):Promise<ProviderEnvelope<NewsArticle[]>>;
}

export interface CurrentsClientOptions {
  apiKey:string;
  fetchImpl?:FetchLike;
  now?:Clock;
  baseUrl?:string;
}

function required(name:string,value:string):string{
  const clean=value.trim();
  if(!clean) throw new Error(name+" is required");
  return clean;
}

function iso(value:unknown):string|null{
  if(typeof value!=="string") return null;
  const parsed=Date.parse(value);
  return Number.isFinite(parsed)?new Date(parsed).toISOString():null;
}

export function createCurrentsClient(options:CurrentsClientOptions):CurrentsClient{
  const apiKey=required("Currents API key",options.apiKey);
  const fetchImpl=options.fetchImpl??fetch;
  const now=options.now??(()=>new Date());
  const baseUrl=(options.baseUrl??DEFAULT_BASE_URL).replace(/\/$/,"");

  return {
    async search(symbol,startDate,endDate,requestedLimit=20){
      const normalized=required("Symbol",symbol).toUpperCase();
      const limit=Math.max(1,Math.min(200,Math.trunc(requestedLimit)));
      const url=new URL(baseUrl+"/v1/search");
      url.searchParams.set("keywords",normalized);
      url.searchParams.set("language","en");
      url.searchParams.set("page_size",String(limit));
      if(startDate) url.searchParams.set("start_date",startDate.toISOString());
      if(endDate) url.searchParams.set("end_date",endDate.toISOString());

      const raw=await requestJson<any>({
        source:SOURCE,url,fetchImpl,
        init:{
          method:"GET",
          headers:{Accept:"application/json",Authorization:"Bearer "+apiKey},
        },
      });
      const rows=Array.isArray(raw?.news)?raw.news:[];
      const data:NewsArticle[]=rows
        .map((row:any)=>{
          const title=typeof row?.title==="string"?row.title.trim():"";
          const articleUrl=typeof row?.url==="string"?row.url.trim():"";
          if(!title||!articleUrl) return null;
          return {
            id:typeof row?.id==="string"?row.id:null,
            title,
            description:typeof row?.description==="string"?row.description:null,
            url:articleUrl,
            publishedAt:iso(row?.published),
            source:typeof row?.author==="string"?row.author:null,
          };
        })
        .filter((row:NewsArticle|null):row is NewsArticle=>row!=null);

      return {source:SOURCE,category:"news",retrievedAt:now().toISOString(),data,raw};
    },
  };
}
