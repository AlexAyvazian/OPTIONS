import type { ProviderEnvelope } from "../providers/types.js";

export interface NewsArticleSummary {
  title:string;
  description:string|null;
  url:string|null;
  publishedAt:string|null;
  originalSource:string|null;
  providers:string[];
  catalystTypes:string[];
  direction:null;
}

export interface NewsAnalysis {
  articles:NewsArticleSummary[];
  duplicatesRemoved:number;
  catalystCounts:Record<string,number>;
}

function text(value:unknown):string|null{
  return typeof value==="string"&&value.trim()?value.trim():null;
}

function timestamp(value:unknown):string|null{
  if(typeof value==="number"&&Number.isFinite(value)&&value>0){
    const ms=value>=1e12?value:value*1000;
    return new Date(ms).toISOString();
  }
  if(typeof value!=="string"||!value.trim()) return null;
  if(/^\d+(?:\.\d+)?$/.test(value.trim())){
    return timestamp(Number(value));
  }
  const parsed=Date.parse(value);
  return Number.isFinite(parsed)?new Date(parsed).toISOString():null;
}

function normalizedTitle(value:string):string{
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu," ")
    .trim()
    .replace(/\s+/g," ");
}

function canonicalUrl(value:string|null):string|null{
  if(!value) return null;
  try{
    const url=new URL(value);
    const tracking=[
      "utm_source","utm_medium","utm_campaign","utm_term","utm_content",
      "utm_id","gclid","fbclid","mc_cid","mc_eid",
    ];
    tracking.forEach((key)=>url.searchParams.delete(key));
    url.hash="";
    const query=url.searchParams.toString();
    return url.origin+url.pathname+(query?"?"+query:"");
  }catch{
    return value;
  }
}

function catalystTypes(title:string,description:string|null):string[]{
  const haystack=(title+" "+(description??"")).toLowerCase();
  const types:string[]=[];
  const rules:Array<[string,RegExp]>= [
    ["earnings-guidance",/\b(earnings|guidance|revenue|profit|eps|forecast|outlook)\b/i],
    ["merger-acquisition",/\b(merger|acquisition|acquire|buyout|takeover)\b/i],
    ["partnership",/\b(partnership|partner|alliance|collaboration|deal)\b/i],
    ["product-technology",/\b(launch|chip|gpu|product|platform|ai model|technology)\b/i],
    ["legal-regulatory",/\b(lawsuit|antitrust|investigation|regulator|regulatory|sec probe|doj|ftc|fine)\b/i],
    ["tariff-trade",/\b(tariff|trade war|export control|import restriction|sanction)\b/i],
    ["supply-chain",/\b(supply chain|shortage|factory|production|shipment|supplier)\b/i],
    ["management",/\b(ceo|cfo|executive|resign|appointed|management)\b/i],
    ["analyst",/\b(upgrade|downgrade|price target|analyst|rating)\b/i],
  ];
  for(const [name,pattern] of rules){
    if(pattern.test(haystack)) types.push(name);
  }
  return types;
}

interface Candidate extends NewsArticleSummary {
  canonicalUrl:string|null;
  key:string;
}

function candidateFrom(
  provider:string,
  row:Record<string,unknown>,
):Candidate|null{
  const title=text(row.title)??text(row.headline);
  if(!title) return null;

  const url=text(row.url);
  const canonical=canonicalUrl(url);
  const description=text(row.description)??text(row.summary);
  const publishedAt=
    timestamp(row.publishedAt) ??
    timestamp(row.published_at) ??
    timestamp(row.published) ??
    timestamp(row.datetime) ??
    timestamp(row.seendate);

  const originalSource=
    text(row.source) ??
    text(row.domain) ??
    text(row.author);

  const titleKey=normalizedTitle(title);
  const key=canonical
    ? "url:"+canonical.toLowerCase()
    : "title:"+titleKey;

  return {
    title,
    description,
    url,
    canonicalUrl:canonical,
    publishedAt,
    originalSource,
    providers:[provider],
    catalystTypes:catalystTypes(title,description),
    direction:null,
    key,
  };
}

export function analyzeNewsEvidence(
  evidence:ProviderEnvelope<unknown>[],
):NewsAnalysis{
  const merged=new Map<string,Candidate>();
  let inputCount=0;

  for(const envelope of evidence){
    if(envelope.category!=="news"||!Array.isArray(envelope.data)) continue;

    for(const raw of envelope.data){
      if(!raw||typeof raw!=="object"||Array.isArray(raw)) continue;
      const candidate=candidateFrom(
        envelope.source,
        raw as Record<string,unknown>,
      );
      if(!candidate) continue;
      inputCount+=1;

      let existing=merged.get(candidate.key);

      if(!existing){
        const titleKey="title:"+normalizedTitle(candidate.title);
        existing=[...merged.values()].find(
          (item)=>"title:"+normalizedTitle(item.title)===titleKey,
        );
      }

      if(!existing){
        merged.set(candidate.key,candidate);
        continue;
      }

      existing.providers=[
        ...new Set([...existing.providers,...candidate.providers]),
      ];
      existing.catalystTypes=[
        ...new Set([...existing.catalystTypes,...candidate.catalystTypes]),
      ];

      if(
        candidate.publishedAt &&
        (!existing.publishedAt ||
          Date.parse(candidate.publishedAt)>Date.parse(existing.publishedAt))
      ){
        existing.publishedAt=candidate.publishedAt;
      }

      if(!existing.description&&candidate.description){
        existing.description=candidate.description;
      }
    }
  }

  const articles=[...merged.values()]
    .map(({canonicalUrl:_canonical,key:_key,...article})=>article)
    .sort((a,b)=>
      (b.publishedAt?Date.parse(b.publishedAt):0)-
      (a.publishedAt?Date.parse(a.publishedAt):0)
    );

  const catalystCounts:Record<string,number>={};
  for(const article of articles){
    for(const type of article.catalystTypes){
      catalystCounts[type]=(catalystCounts[type]??0)+1;
    }
  }

  return {
    articles,
    duplicatesRemoved:Math.max(0,inputCount-articles.length),
    catalystCounts,
  };
}
