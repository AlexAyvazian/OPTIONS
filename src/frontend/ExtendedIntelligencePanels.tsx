import { useEffect, useMemo, useState } from "react";
import { apiUrl } from "./api.js";
import { ReadyAnimatedFeed, ReadyNumber, ReadyPanel } from "./ReadyWallComponents.js";

type ExtendedWallScope="fast"|"news"|"macro"|"daily";

type ExtendedWallItem={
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
};

type SourceStatus={
  id:string;
  name:string;
  scope:ExtendedWallScope;
  configured:boolean;
  active:boolean;
  note:string;
};

type ExtendedWallResponse={
  generatedAt:string;
  scope:ExtendedWallScope;
  items:ExtendedWallItem[];
  sources:SourceStatus[];
  failures:Array<{source:string;message:string}>;
};

function useExtendedWall(scope:ExtendedWallScope,intervalMs:number){
  const [data,setData]=useState<ExtendedWallResponse|null>(null);
  const [error,setError]=useState<string|null>(null);

  useEffect(()=>{
    let cancelled=false;
    let controller:AbortController|null=null;

    const load=async()=>{
      controller?.abort();
      controller=new AbortController();
      try{
        const response=await fetch(apiUrl("/api/wall?scope="+scope),{
          headers:{Accept:"application/json"},
          signal:controller.signal,
          cache:"default",
        });
        if(!response.ok)throw new Error(String(response.status)+" "+response.statusText);
        const body=await response.json() as ExtendedWallResponse;
        if(cancelled)return;
        setData(body);
        setError(null);
      }catch(reason){
        if(cancelled||controller?.signal.aborted)return;
        setError(reason instanceof Error?reason.message:String(reason));
      }
    };

    void load();
    const timer=window.setInterval(()=>void load(),intervalMs);
    return ()=>{
      cancelled=true;
      controller?.abort();
      window.clearInterval(timer);
    };
  },[scope,intervalMs]);

  return {data,error};
}

const Shell=ReadyPanel;

function formatValue(item:ExtendedWallItem):string{
  if(item.value==null||!Number.isFinite(item.value))return "—";
  const digits=Math.abs(item.value)>=1000?0:Math.abs(item.value)>=100?2:Math.abs(item.value)>=1?2:4;
  const value=item.value.toLocaleString(undefined,{maximumFractionDigits:digits});
  return item.unit?value+" "+item.unit:value;
}

function ageLabel(value:string|null|undefined):string{
  if(!value)return "AUTO";
  const parsed=Date.parse(value);
  if(!Number.isFinite(parsed))return value.slice(0,10);
  const minutes=Math.max(0,Math.round((Date.now()-parsed)/60000));
  if(minutes<60)return minutes+"m";
  const hours=Math.round(minutes/60);
  if(hours<48)return hours+"h";
  return Math.round(hours/24)+"d";
}

function CrossAsset({
  fast,
  daily,
}:{
  fast:ExtendedWallResponse|null;
  daily:ExtendedWallResponse|null;
}){
  const rows=useMemo(
    ()=>[...(fast?.items??[]),...(daily?.items??[])]
      .filter((item)=>item.kind==="market"||item.kind==="crypto"||item.kind==="commodity")
      .slice(0,16),
    [fast,daily],
  );

  return (
    <div className="cross-asset-grid">
      {rows.map((item,index)=>(
        <article className={"cross-asset-cell kind-"+item.kind} key={item.source+"-"+item.label+"-"+index}>
          <div>
            <span>{item.symbol??item.label}</span>
            <small>{item.source}</small>
          </div>
          <strong>
            {item.value==null
              ?"—"
              :<>
                <ReadyNumber
                  value={item.value}
                  decimals={Math.abs(item.value)>=1000?0:Math.abs(item.value)>=1?2:4}
                />
                {item.unit?<small className="ready-unit"> {item.unit}</small>:null}
              </>
            }
          </strong>
          <em className={
            item.changePct==null
              ?""
              :item.changePct>0
                ?"is-positive"
                :item.changePct<0
                  ?"is-negative"
                  :""
          }>
            {item.changePct==null?"":(item.changePct>=0?"+":"")+item.changePct.toFixed(2)+"%"}
          </em>
        </article>
      ))}
      {rows.length===0&&<div className="panel-empty">Connecting cross-asset providers…</div>}
    </div>
  );
}

function NewsWire({
  news,
  daily,
}:{
  news:ExtendedWallResponse|null;
  daily:ExtendedWallResponse|null;
}){
  const rows=useMemo(
    ()=>[...(news?.items??[]),...(daily?.items??[])]
      .filter((item)=>item.kind==="news")
      .sort((a,b)=>(Date.parse(b.publishedAt??"")||0)-(Date.parse(a.publishedAt??"")||0))
      .slice(0,20),
    [news,daily],
  );

  const items=rows.map((item,index)=>({
    id:item.source+"-"+item.label+"-"+index,
    content:(
      <article className="ready-feed-card ready-news-card">
        <div className="news-source">
          <span>{item.source}</span>
          <time>{ageLabel(item.publishedAt)}</time>
        </div>
        {item.url?(
          <a href={item.url} target="_blank" rel="noreferrer">{item.label}</a>
        ):(
          <h3>{item.label}</h3>
        )}
        {item.detail&&<p>{item.detail}</p>}
      </article>
    ),
  }));

  return items.length
    ?<ReadyAnimatedFeed items={items} maxVisible={10}/>
    :<div className="panel-empty">News providers are synchronizing…</div>;
}

function MacroTape({data}:{data:ExtendedWallResponse|null}){
  const rows=(data?.items??[]).slice(0,18);
  const items=rows.map((item,index)=>({
    id:item.source+"-"+item.label+"-"+index,
    content:(
      <article className="ready-feed-card ready-macro-card">
        <div className="macro-source">
          <span>{item.kind.toUpperCase()}</span>
          <small>{item.source}</small>
        </div>
        <h3>{item.label}</h3>
        {item.value!=null&&(
          <strong>
            <ReadyNumber
              value={item.value}
              decimals={Math.abs(item.value)>=1000?0:Math.abs(item.value)>=1?2:4}
            />
            {item.unit?<small className="ready-unit"> {item.unit}</small>:null}
          </strong>
        )}
        {item.detail&&<p>{item.detail}</p>}
        {item.publishedAt&&<time>{item.publishedAt}</time>}
      </article>
    ),
  }));

  return items.length
    ?<ReadyAnimatedFeed items={items} maxVisible={10}/>
    :<div className="panel-empty">Official macro and regulatory feeds are synchronizing…</div>;
}

function ProviderMatrix({
  scopes,
}:{
  scopes:Array<ExtendedWallResponse|null>;
}){
  const sources=useMemo(()=>{
    const byId=new Map<string,SourceStatus&{failed:boolean;failureMessage:string|null}>();
    for(const scope of scopes){
      for(const source of scope?.sources??[]){
        const failure=scope?.failures.find((candidate)=>candidate.source===source.name)??null;
        byId.set(source.id,{
          ...source,
          failed:Boolean(failure),
          failureMessage:failure?.message??null,
        });
      }
    }
    return [...byId.values()];
  },[scopes]);

  return (
    <div className="provider-matrix">
      {sources.map((source)=>(
        <div
          className={"provider-node "+(source.configured?(source.failed?"is-failed":"is-live"):"is-off")}
          key={source.id}
          title={source.failureMessage??source.note}
        >
          <span className="provider-light"/>
          <div>
            <strong>{source.name}</strong>
            <small>
              {source.scope.toUpperCase()} · {source.configured?(source.failed?"FAILED":"LIVE"):"NO KEY"}
            </small>
          </div>
        </div>
      ))}
      {sources.length===0&&<div className="panel-empty">Reading provider configuration…</div>}
    </div>
  );
}

export function ExtendedIntelligencePanels(){
  const fast=useExtendedWall("fast",300_000);
  const news=useExtendedWall("news",1_800_000);
  const macro=useExtendedWall("macro",7_200_000);
  const daily=useExtendedWall("daily",43_200_000);

  const scopeData=[fast.data,news.data,macro.data,daily.data];
  const transportErrors=[fast.error,news.error,macro.error,daily.error].filter(Boolean).length;
  const configuredById=new Map(
    scopeData
      .flatMap((scope)=>scope?.sources??[])
      .filter((source)=>source.configured)
      .map((source)=>[source.id,source] as const),
  );
  const failedNames=new Set(
    scopeData.flatMap((scope)=>scope?.failures.map((failure)=>failure.source)??[]),
  );
  const configured=[...configuredById.values()];
  const providerFailures=configured.filter((source)=>failedNames.has(source.name)).length;
  const liveProviders=configured.length-providerFailures;
  const failedProviders=providerFailures+transportErrors;

  return (
    <div className="extended-intel-grid">
      <Shell
        id="news"
        className="panel-newswire"
        eyebrow="MULTI-SOURCE CORROBORATION"
        title="Live News Wire"
        status={<span>{news.data?.items.length??0} ITEMS</span>}
      >
        <NewsWire news={news.data} daily={daily.data}/>
      </Shell>

      <Shell
        id="macro"
        className="panel-macro"
        eyebrow="OFFICIAL DATA"
        title="Macro + Regulatory"
        status={<span>{macro.data?.items.length??0} SIGNALS</span>}
      >
        <MacroTape data={macro.data}/>
      </Shell>

      <Shell
        id="global"
        className="panel-crossasset"
        eyebrow="CROSS-ASSET"
        title="Global Tape"
        status={<span>{(fast.data?.items.length??0)+(daily.data?.items.length??0)} QUOTES</span>}
      >
        <CrossAsset fast={fast.data} daily={daily.data}/>
      </Shell>

      <Shell
        id="providers"
        className="panel-providers"
        eyebrow="SOURCE HEALTH"
        title="Provider Matrix"
        status={<span>{liveProviders} LIVE · {failedProviders} FAILED</span>}
      >
        <ProviderMatrix scopes={[fast.data,news.data,macro.data,daily.data]}/>
      </Shell>
    </div>
  );
}
