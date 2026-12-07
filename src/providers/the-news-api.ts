import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE="The News API";
const DEFAULT_BASE_URL="https://api.thenewsapi.com";

export interface NewsArticle {
  id: string | null;
  title: string;
  description: string | null;
  url: string;
  publishedAt: string | null;
  source: string | null;
}

export interface TheNewsApiClient {
  search(symbol:string,publishedAfter?:Date,limit?:number):Promise<ProviderEnvelope<NewsArticle[]>>;
}

export interface TheNewsApiClientOptions {
  apiToken:string;
  fetchImpl?:FetchLike;
  now?:Clock;
  baseUrl?:string;
}

function required(name:string,value:string):string {
  const clean=value.trim();
  if(!clean) throw new Error(name+" is required");
  return clean;
}

function iso(value:unknown):string|null {
  if(typeof value!=="string") return null;
  const parsed=Date.parse(value);
  return Number.isFinite(parsed)?new Date(parsed).toISOString():null;
}

export function createTheNewsApiClient(options:TheNewsApiClientOptions):TheNewsApiClient {
  const apiToken=required("The News API token",options.apiToken);
  const fetchImpl=options.fetchImpl??fetch;
  const now=options.now??(()=>new Date());
  const baseUrl=(options.baseUrl??DEFAULT_BASE_URL).replace(/\/$/,"");

  return {
    async search(symbol,publishedAfter,requestedLimit=20){
      const normalized=required("Symbol",symbol).toUpperCase();
      const limit=Math.max(1,Math.min(100,Math.trunc(requestedLimit)));
      const url=new URL(baseUrl+"/v1/news/all");
      url.searchParams.set("api_token",apiToken);
      url.searchParams.set("search",normalized);
      url.searchParams.set("language","en");
      url.searchParams.set("limit",String(limit));
      if(publishedAfter) url.searchParams.set("published_after",publishedAfter.toISOString());

      const raw=await requestJson<any>({
        source:SOURCE,url,fetchImpl,
        init:{method:"GET",headers:{Accept:"application/json"}},
      });
      const rows=Array.isArray(raw?.data)?raw.data:[];
      const data:NewsArticle[]=rows
        .map((row:any)=>{
          const title=typeof row?.title==="string"?row.title.trim():"";
          const articleUrl=typeof row?.url==="string"?row.url.trim():"";
          if(!title||!articleUrl) return null;
          return {
            id:typeof row?.uuid==="string"?row.uuid:null,
            title,
            description:typeof row?.description==="string"?row.description:null,
            url:articleUrl,
            publishedAt:iso(row?.published_at),
            source:typeof row?.source==="string"?row.source:null,
          };
        })
        .filter((row:NewsArticle|null):row is NewsArticle=>row!=null);

      return {source:SOURCE,category:"news",retrievedAt:now().toISOString(),data,raw};
    },
  };
}
