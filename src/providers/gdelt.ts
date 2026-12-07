import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";
import type { NewsArticle } from "./the-news-api.js";

const SOURCE="GDELT";
const DEFAULT_BASE_URL="https://api.gdeltproject.org";

export interface GdeltClient {
  search(symbol:string,limit?:number):Promise<ProviderEnvelope<NewsArticle[]>>;
}

export interface GdeltClientOptions {
  fetchImpl?:FetchLike;
  now?:Clock;
  baseUrl?:string;
}

function required(name:string,value:string):string{
  const clean=value.trim();
  if(!clean) throw new Error(name+" is required");
  return clean;
}

function gdeltTimestamp(value:unknown):string|null{
  if(typeof value!=="string") return null;
  const clean=value.trim();
  const match=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(clean);
  if(!match) return null;
  const parsed=Date.UTC(
    Number(match[1]),Number(match[2])-1,Number(match[3]),
    Number(match[4]),Number(match[5]),Number(match[6]),
  );
  return Number.isFinite(parsed)?new Date(parsed).toISOString():null;
}

export function createGdeltClient(options:GdeltClientOptions={}):GdeltClient{
  const fetchImpl=options.fetchImpl??fetch;
  const now=options.now??(()=>new Date());
  const baseUrl=(options.baseUrl??DEFAULT_BASE_URL).replace(/\/$/,"");

  return {
    async search(symbol,requestedLimit=20){
      const normalized=required("Symbol",symbol).toUpperCase();
      const limit=Math.max(1,Math.min(250,Math.trunc(requestedLimit)));
      const url=new URL(baseUrl+"/api/v2/doc/doc");
      url.searchParams.set("query",normalized+" (stock OR shares OR earnings OR company)");
      url.searchParams.set("mode","artlist");
      url.searchParams.set("maxrecords",String(limit));
      url.searchParams.set("timespan","24h");
      url.searchParams.set("sort","datedesc");
      url.searchParams.set("format","json");

      const raw=await requestJson<any>({
        source:SOURCE,url,fetchImpl,
        init:{method:"GET",headers:{Accept:"application/json"}},
      });
      const rows=Array.isArray(raw?.articles)?raw.articles:[];
      const data:NewsArticle[]=rows
        .map((row:any)=>{
          const title=typeof row?.title==="string"?row.title.trim():"";
          const articleUrl=typeof row?.url==="string"?row.url.trim():"";
          if(!title||!articleUrl) return null;
          return {
            id:null,
            title,
            description:null,
            url:articleUrl,
            publishedAt:gdeltTimestamp(row?.seendate),
            source:typeof row?.domain==="string"?row.domain:null,
          };
        })
        .filter((row:NewsArticle|null):row is NewsArticle=>row!=null);

      return {source:SOURCE,category:"news",retrievedAt:now().toISOString(),data,raw};
    },
  };
}
