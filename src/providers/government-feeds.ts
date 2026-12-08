import type { Clock, FetchLike } from "./types.js";

export interface GovernmentAnnouncement {
  source:string;
  title:string;
  url:string;
  publishedAt:string|null;
  summary:string|null;
}

export interface GovernmentFeedResult {
  source:string;
  items:GovernmentAnnouncement[];
  error:string|null;
}

export interface GovernmentFeedsClientOptions {
  fetchImpl?:FetchLike;
  now?:Clock;
}

export interface GovernmentFeedsClient {
  getAnnouncements():Promise<{
    items:GovernmentAnnouncement[];
    feeds:GovernmentFeedResult[];
  }>;
}

const FEEDS=[
  {
    source:"Federal Reserve",
    url:"https://www.federalreserve.gov/feeds/press_all.xml",
    kind:"rss" as const,
  },
  {
    source:"SEC",
    url:"https://www.sec.gov/news/pressreleases.rss",
    kind:"rss" as const,
  },
  {
    source:"U.S. Treasury",
    url:"https://home.treasury.gov/news/press-releases",
    kind:"treasury" as const,
  },
];

function decode(value:string):string{
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1")
    .replace(/&amp;/g,"&")
    .replace(/&lt;/g,"<")
    .replace(/&gt;/g,">")
    .replace(/&quot;/g,'"')
    .replace(/&#39;|&apos;/g,"'")
    .replace(/<[^>]+>/g," ")
    .replace(/\s+/g," ")
    .trim();
}

function iso(value:string):string|null{
  const parsed=Date.parse(decode(value));
  return Number.isFinite(parsed)?new Date(parsed).toISOString():null;
}

function tag(item:string,name:string):string{
  const pattern=new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)<\\/"+name+">","i");
  return pattern.exec(item)?.[1]?.trim()??"";
}

function parseRss(source:string,xml:string):GovernmentAnnouncement[]{
  const entries=xml.match(/<item\b[\s\S]*?<\/item>/gi)??[];
  return entries
    .map((item):GovernmentAnnouncement|null=>{
      const title=decode(tag(item,"title"));
      const url=decode(tag(item,"link"));
      if(!title||!url)return null;
      return {
        source,
        title,
        url,
        publishedAt:iso(tag(item,"pubDate")||tag(item,"date")),
        summary:decode(tag(item,"description"))||null,
      };
    })
    .filter((item):item is GovernmentAnnouncement=>item!=null);
}

function parseTreasury(html:string):GovernmentAnnouncement[]{
  const items:GovernmentAnnouncement[]=[];
  const linkPattern=/<a\b[^>]*href=["']([^"']*\/news\/press-releases\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match:RegExpExecArray|null;
  while((match=linkPattern.exec(html))&&items.length<25){
    const relative=match[1]??"";
    const title=decode(match[2]??"");
    if(!relative||!title||items.some(item=>item.url.endsWith(relative)))continue;
    const context=html.slice(Math.max(0,match.index-800),match.index+200);
    const timeMatch=/<time\b[^>]*datetime=["']([^"']+)["'][^>]*>/i.exec(context);
    items.push({
      source:"U.S. Treasury",
      title,
      url:new URL(relative,"https://home.treasury.gov").toString(),
      publishedAt:timeMatch?iso(timeMatch[1]??""):null,
      summary:null,
    });
  }
  return items;
}

export function createGovernmentFeedsClient(
  options:GovernmentFeedsClientOptions={},
):GovernmentFeedsClient{
  const rawFetch=options.fetchImpl??fetch;
  const fetchImpl:FetchLike=(input,init)=>
    Reflect.apply(rawFetch,globalThis,[input,init]);

  return {
    async getAnnouncements(){
      const settled=await Promise.all(FEEDS.map(async feed=>{
        try{
          const response=await fetchImpl(feed.url,{
            method:"GET",
            headers:{
              Accept:feed.kind==="rss"
                ?"application/rss+xml, application/xml, text/xml, */*"
                :"text/html, */*",
              "User-Agent":"OptionGuard/1.0",
            },
          });
          if(!response.ok){
            throw new Error("HTTP "+response.status+" "+response.statusText);
          }
          const body=await response.text();
          const items=feed.kind==="rss"
            ?parseRss(feed.source,body)
            :parseTreasury(body);
          return {
            source:feed.source,
            items,
            error:null,
          } satisfies GovernmentFeedResult;
        }catch(error){
          return {
            source:feed.source,
            items:[],
            error:error instanceof Error?error.message:String(error),
          } satisfies GovernmentFeedResult;
        }
      }));

      const items=settled
        .flatMap(feed=>feed.items)
        .sort((a,b)=>
          (b.publishedAt?Date.parse(b.publishedAt):0)-
          (a.publishedAt?Date.parse(a.publishedAt):0)
        )
        .slice(0,40);

      return {items,feeds:settled};
    },
  };
}
