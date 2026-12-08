import {
  createProviderRuntime,
  type Environment,
  type ProviderRuntimeOptions,
} from "../config/provider-runtime.js";
import { deriveSocialCatalysts } from "../intelligence/social-catalysts.js";
import { createGovernmentFeedsClient } from "../providers/government-feeds.js";
import type { GovernmentAnnouncement } from "../providers/government-feeds.js";
import type { ProviderEnvelope } from "../providers/types.js";

export type PulseHandler=(request:Request)=>Promise<Response>;

interface NetworkNode {
  id:string;
  label:string;
  type:"source"|"event"|"topic"|"asset";
  group:"social"|"government";
}

interface NetworkEdge {
  source:string;
  target:string;
  kind:"published"|"topic"|"asset";
}

const GOV_TOPICS:Array<{
  topic:string;
  pattern:RegExp;
  assets:string[];
}>=[
  {
    topic:"monetary-policy",
    pattern:/\b(federal reserve|fomc|monetary|interest rate|interest rates|rate decision|inflation|liquidity)\b/i,
    assets:["SPY","QQQ","TLT","IWM","KRE"],
  },
  {
    topic:"trade-sanctions",
    pattern:/\b(tariff|tariffs|sanction|sanctions|ofac|trade|export control|import restriction)\b/i,
    assets:["SPY","QQQ","XLE","USO","GLD"],
  },
  {
    topic:"market-regulation",
    pattern:/\b(sec|securities|market structure|exchange|broker|clearing|listing|investor|capital market)\b/i,
    assets:["SPY","QQQ","XLF","COIN"],
  },
  {
    topic:"banking-liquidity",
    pattern:/\b(bank|banking|capital requirement|liquidity|credit|lending|treasury market)\b/i,
    assets:["XLF","KRE","TLT","SPY"],
  },
  {
    topic:"crypto-regulation",
    pattern:/\b(crypto|bitcoin|ethereum|digital asset|stablecoin)\b/i,
    assets:["BTC","ETH","COIN","MSTR"],
  },
  {
    topic:"energy-policy",
    pattern:/\b(oil|crude|energy|petroleum|natural gas|drilling)\b/i,
    assets:["XLE","USO","XOM","CVX"],
  },
];

function json(body:unknown,status=200):Response{
  return new Response(JSON.stringify(body),{
    status,
    headers:{
      "content-type":"application/json; charset=utf-8",
      "cache-control":"no-store",
    },
  });
}

function slug(value:string):string{
  return value.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
}

function addNode(
  nodes:Map<string,NetworkNode>,
  node:NetworkNode,
):void{
  if(!nodes.has(node.id))nodes.set(node.id,node);
}

function governmentLinks(items:GovernmentAnnouncement[]):{
  events:Array<GovernmentAnnouncement&{topics:string[];affectedAssets:string[]}>;
  nodes:NetworkNode[];
  edges:NetworkEdge[];
}{
  const nodes=new Map<string,NetworkNode>();
  const edges:NetworkEdge[]=[];
  const events=items.map((item,index)=>{
    const haystack=item.title+" "+(item.summary??"");
    const matched=GOV_TOPICS.filter(rule=>rule.pattern.test(haystack));
    const topics=[...new Set(matched.map(rule=>rule.topic))];
    const affectedAssets=[...new Set(matched.flatMap(rule=>rule.assets))];
    const sourceId="gov-source:"+slug(item.source);
    const eventId="gov-event:"+index+":"+slug(item.title).slice(0,42);

    addNode(nodes,{id:sourceId,label:item.source,type:"source",group:"government"});
    addNode(nodes,{id:eventId,label:item.title,type:"event",group:"government"});
    edges.push({source:sourceId,target:eventId,kind:"published"});

    for(const topic of topics){
      const topicId="gov-topic:"+topic;
      addNode(nodes,{id:topicId,label:topic,type:"topic",group:"government"});
      edges.push({source:eventId,target:topicId,kind:"topic"});
      for(const asset of affectedAssets){
        const assetId="gov-asset:"+asset;
        addNode(nodes,{id:assetId,label:asset,type:"asset",group:"government"});
        edges.push({source:topicId,target:assetId,kind:"asset"});
      }
    }

    return {...item,topics,affectedAssets};
  });

  return {events,nodes:[...nodes.values()],edges};
}

function socialNetwork(
  analysis:ReturnType<typeof deriveSocialCatalysts>,
):{nodes:NetworkNode[];edges:NetworkEdge[]}{
  const nodes=new Map<string,NetworkNode>();
  const edges:NetworkEdge[]=[];

  analysis.events.slice(0,20).forEach((event,index)=>{
    const sourceLabel=event.authorHandle
      ?"@"+event.authorHandle
      :event.source;
    const sourceId="social-source:"+slug(sourceLabel);
    const eventId="social-event:"+index+":"+slug(event.rawText).slice(0,42);
    addNode(nodes,{id:sourceId,label:sourceLabel,type:"source",group:"social"});
    addNode(nodes,{
      id:eventId,
      label:event.rawText.length>72?event.rawText.slice(0,69)+"…":event.rawText,
      type:"event",
      group:"social",
    });
    edges.push({source:sourceId,target:eventId,kind:"published"});

    for(const topic of event.topics){
      const topicId="social-topic:"+topic;
      addNode(nodes,{id:topicId,label:topic,type:"topic",group:"social"});
      edges.push({source:eventId,target:topicId,kind:"topic"});
      const assets=event.affectedAssets;
      for(const asset of assets){
        const assetId="social-asset:"+asset;
        addNode(nodes,{id:assetId,label:asset,type:"asset",group:"social"});
        edges.push({source:topicId,target:assetId,kind:"asset"});
      }
    }
  });

  return {nodes:[...nodes.values()],edges};
}

export function createPulseHandler(
  env:Environment,
  options:ProviderRuntimeOptions={},
):PulseHandler{
  const now=options.now??(()=>new Date());
  const runtime=createProviderRuntime(env,options);
  const government=createGovernmentFeedsClient({
    fetchImpl:options.fetchImpl,
    now,
  });

  return async(request)=>{
    if(request.method.toUpperCase()!=="GET"){
      return json({error:"method not allowed"},405);
    }

    const failures:Array<{source:string;message:string}>=[];
    let socialEnvelope:ProviderEnvelope<unknown>|null=null;

    if(runtime.clients.truthSocial){
      try{
        socialEnvelope=await runtime.clients.truthSocial.getPublicPosts(
          "realDonaldTrump",
          20,
        );
      }catch(error){
        failures.push({
          source:"Truth Social",
          message:error instanceof Error?error.message:String(error),
        });
      }
    }

    const socialEvidence=socialEnvelope?[socialEnvelope]:[];
    const socialAnalysis=deriveSocialCatalysts(
      socialEvidence,
      "__DASHBOARD__",
      now(),
    );
    const socialGraph=socialNetwork(socialAnalysis);

    const gov=await government.getAnnouncements();
    for(const feed of gov.feeds){
      if(feed.error){
        failures.push({source:feed.source,message:feed.error});
      }
    }
    const govLinks=governmentLinks(gov.items);

    return json({
      generatedAt:now().toISOString(),
      social:{
        posts:socialEnvelope?.data??[],
        events:socialAnalysis.events,
        highestSeverity:socialAnalysis.highestSeverity,
      },
      government:{
        items:govLinks.events,
        feeds:gov.feeds.map(feed=>({
          source:feed.source,
          ok:feed.error==null,
          count:feed.items.length,
          error:feed.error,
        })),
      },
      network:{
        nodes:[...socialGraph.nodes,...govLinks.nodes],
        edges:[...socialGraph.edges,...govLinks.edges],
      },
      failures,
    });
  };
}
